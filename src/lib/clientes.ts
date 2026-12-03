import "server-only";

import { z } from "zod";

import { db } from "@/lib/db";
import { documentoDe } from "@/lib/documento";
import { registrarEvento, type Autor } from "@/lib/negocios";
import { normalizarNumero } from "@/lib/telefone";

/**
 * Pós-venda: clientes e os sites deles. O painel (acoes/clientes.ts) e a API
 * (/api/v1/clientes) passam por aqui, para as regras serem as mesmas.
 */

export const STATUS_CLIENTE = [
  { id: "ATIVO", nome: "Ativo", cor: "selo-ok" },
  { id: "PAUSADO", nome: "Pausado", cor: "selo-alerta" },
  { id: "ENCERRADO", nome: "Encerrado", cor: "selo-erro" },
] as const;
export type StatusCliente = (typeof STATUS_CLIENTE)[number]["id"];
export const ehStatusCliente = (v: unknown): v is StatusCliente => typeof v === "string" && STATUS_CLIENTE.some((s) => s.id === v);
export const NOME_STATUS_CLIENTE = Object.fromEntries(STATUS_CLIENTE.map((s) => [s.id, s.nome])) as Record<StatusCliente, string>;

export class ErroCliente extends Error {
  readonly codigo: string;
  constructor(codigo: string, mensagem: string) {
    super(mensagem);
    this.codigo = codigo;
  }
}

/** Teto de qualquer valor: R$ 1.000.000,00 (evita estourar a soma em Int de 32 bits no Postgres). */
export const TETO_CENTAVOS = 100_000_000;

/**
 * "1.234,56", "149,90", "149.90", "1.000", 149.9 → centavos. Vazio → null.
 * Com vírgula: pt-BR (ponto é milhar). Só ponto: decimal se tiver 1–2 casas depois dele, senão milhar.
 */
export function centavosDe(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || (typeof v === "string" && !v.trim())) return null;
  let n: number;
  if (typeof v === "number") n = v;
  else {
    let t = String(v).trim().replace(/^R\$\s*/i, "").replace(/\s/g, "");
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    else if (!/^\d+\.\d{1,2}$/.test(t)) t = t.replace(/\./g, "");
    n = /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  }
  if (!Number.isFinite(n) || n < 0) throw new ErroCliente("valor_invalido", "Valor inválido.");
  const c = Math.round(n * 100);
  if (c > TETO_CENTAVOS) throw new ErroCliente("valor_invalido", "Valor alto demais (máximo R$ 1.000.000,00).");
  return c;
}

/** Mensagem do zod em português e com o nome do campo (as nossas, já em português, passam como estão). */
export function mensagemZod(issues: readonly { code: string; path: PropertyKey[]; message: string; input?: unknown; values?: unknown[]; origin?: string; minimum?: unknown; maximum?: unknown }[]) {
  const i = issues[0];
  const campo = i.path.map(String).join(".") || "corpo";
  if (!/^(Invalid|Too |Expected|Unrecognized)/.test(i.message)) return i.path.length ? `${campo}: ${i.message}` : i.message;
  if (i.code === "invalid_type") return i.input === undefined ? `${campo}: obrigatório.` : `${campo}: tipo errado.`;
  if (i.code === "invalid_value" && i.values) return `${campo}: use ${i.values.map(String).join(", ")}.`;
  // Número: diz o limite ("mínimo 0"); texto: longo/curto demais.
  const numero = i.origin === "number" || i.origin === "int" || i.origin === "bigint";
  if (i.code === "too_big") return numero ? `${campo}: máximo ${String(i.maximum)}.` : `${campo}: longo demais.`;
  if (i.code === "too_small") return numero ? `${campo}: mínimo ${String(i.minimum)}.` : `${campo}: curto demais.`;
  return `${campo}: valor inválido.`;
}

const opt = (max: number) => z.string().trim().max(max).nullish();
const dataOpt = z
  .string()
  .trim()
  .nullish()
  .transform((s, ctx) => {
    if (!s) return null;
    // Só AAAA-MM-DD, e o dia precisa existir (31/02 não "rola" para março).
    const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T12:00:00Z`) : new Date(NaN);
    if (!Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) !== s) d.setTime(NaN);
    // Ano fora de 1900–2100 é erro de digitação (ex.: 61120 no campo de data).
    if (Number.isNaN(d.getTime()) || d.getUTCFullYear() < 1900 || d.getUTCFullYear() > 2100) {
      ctx.addIssue({ code: "custom", message: "Data inválida." });
      return z.NEVER;
    }
    return d;
  });

/** Campos aceitos (formulário e API). Valores em reais ("149,90") ou centavos (*Centavos). */
export const esquemaCliente = z.object({
  nome: z.string().trim().min(2, "pelo menos 2 letras.").max(200),
  tipoPessoa: z.enum(["PF", "PJ"]).optional(),
  documento: opt(30),
  representante: opt(200),
  email: z.string().trim().pipe(z.union([z.literal(""), z.email("E-mail inválido.")])).nullish(),
  whatsapp: opt(30),
  cidade: opt(120),
  endereco: opt(300),
  valorMensal: z.union([z.string(), z.number()]).nullish(),
  valorMensalCentavos: z.number().int().min(0).max(TETO_CENTAVOS, "Valor alto demais (máximo R$ 1.000.000,00).").nullish(),
  diaVencimento: z.union([z.string(), z.number()]).nullish(),
  inicioEm: dataOpt,
  status: z.enum(["ATIVO", "PAUSADO", "ENCERRADO"]).optional(),
  observacoes: opt(4000),
});
export type EntradaCliente = z.input<typeof esquemaCliente>;

/** Valida e converte para as colunas do banco. Lança ErroCliente com mensagem em português. */
export function dadosCliente(entrada: unknown, parcial = false) {
  const r = (parcial ? esquemaCliente.partial() : esquemaCliente).safeParse(entrada);
  if (!r.success) throw new ErroCliente("parametros_invalidos", mensagemZod(r.error.issues));
  const d = r.data;
  const out: Record<string, unknown> = {};
  const texto = (k: keyof typeof d) => {
    if (d[k] !== undefined) out[k] = (d[k] as string | null) || null;
  };
  if (d.nome !== undefined) out.nome = d.nome;
  if (d.tipoPessoa !== undefined) out.tipoPessoa = d.tipoPessoa;
  if (d.status !== undefined) out.status = d.status;
  (["representante", "email", "cidade", "endereco", "observacoes"] as const).forEach(texto);
  if (d.documento !== undefined) {
    try {
      out.documento = documentoDe(d.tipoPessoa ?? "PJ", d.documento);
    } catch (e) {
      throw new ErroCliente("documento_invalido", (e as Error).message);
    }
  }
  if (d.whatsapp !== undefined) {
    const w = d.whatsapp ? normalizarNumero(d.whatsapp) : null;
    if (d.whatsapp && !w) throw new ErroCliente("whatsapp_invalido", "WhatsApp inválido. Use DDD + número (ou +código do país).");
    out.whatsapp = w;
  }
  // valorMensalCentavos: null limpa a mensalidade.
  if (d.valorMensalCentavos !== undefined) out.valorMensal = d.valorMensalCentavos;
  else if (d.valorMensal !== undefined) out.valorMensal = centavosDe(d.valorMensal);
  if (d.diaVencimento !== undefined) {
    const dia = d.diaVencimento === null || d.diaVencimento === "" ? null : Number(d.diaVencimento);
    if (dia !== null && (!Number.isInteger(dia) || dia < 1 || dia > 28)) throw new ErroCliente("dia_invalido", "Dia de vencimento: de 1 a 28.");
    out.diaVencimento = dia;
  }
  if (d.inicioEm !== undefined) out.inicioEm = d.inicioEm;
  return out;
}

/** O mesmo CPF/CNPJ não pode estar em dois clientes. */
export async function documentoLivre(documento: unknown, excetoId?: string) {
  if (typeof documento !== "string" || !documento) return;
  const ja = await db.cliente.findFirst({ where: { documento, ...(excetoId ? { NOT: { id: excetoId } } : {}) }, select: { id: true, nome: true } });
  if (ja) throw new ErroCliente("documento_duplicado", `Este CPF/CNPJ já é do cliente ${ja.nome}.`);
}

/** N4: dois cadastros com o mesmo documento ao mesmo tempo passam pela conferência; o @unique do banco segura o segundo. */
function documentoRepetido(e: unknown) {
  const x = e as { code?: string; meta?: { target?: unknown; driverAdapterError?: unknown } } | null;
  return x?.code === "P2002" && JSON.stringify(x.meta ?? {}).includes("documento");
}
async function semDocumentoRepetido<T>(documento: unknown, excetoId: string | undefined, gravar: () => Promise<T>): Promise<T> {
  try {
    return await gravar();
  } catch (e) {
    if (!documentoRepetido(e)) throw e;
    await documentoLivre(documento, excetoId);
    throw new ErroCliente("documento_duplicado", "Este CPF/CNPJ já é de outro cliente.");
  }
}

/** Edita um cliente (painel e API). Campos ausentes ficam como estão se parcial. */
export async function editarClienteDados(id: string, entrada: unknown, parcial: boolean) {
  const dados = dadosCliente(entrada, parcial);
  await documentoLivre(dados.documento, id);
  const c = await semDocumentoRepetido(dados.documento, id, () => db.cliente.update({ where: { id }, data: dados })).catch((e) => {
    if (e instanceof ErroCliente) throw e;
    return null;
  });
  if (!c) throw new ErroCliente("nao_encontrado", "Cliente não encontrado.");
  return c;
}

export async function criarCliente(entrada: unknown, autor: Autor) {
  const dados = dadosCliente(entrada) as { nome: string } & Record<string, unknown>;
  await documentoLivre(dados.documento);
  const c = await semDocumentoRepetido(dados.documento, undefined, () => db.cliente.create({ data: dados }));
  await db.notaCliente.create({ data: { clienteId: c.id, texto: "Cliente cadastrado.", agente: autor.agente, agenteNome: autor.agenteNome ?? null } });
  return c;
}

/**
 * "Virar cliente": cria o cliente a partir de um negócio FECHADO, com nome,
 * WhatsApp, cidade e endereço. Se já virou, devolve o existente (novo: false).
 */
export async function clienteDeNegocio(negocioId: string, autor: Autor, extra: unknown = {}) {
  const n = await db.negocio.findUnique({ where: { id: negocioId }, include: { cliente: true } });
  if (!n) throw new ErroCliente("nao_encontrado", "Negócio não encontrado.");
  if (n.cliente) return { cliente: n.cliente, novo: false };
  if (n.etapa !== "FECHADO") throw new ErroCliente("nao_fechado", "Só negócio fechado vira cliente. Mova para Fechado antes.");
  const base = { nome: n.nome, whatsapp: n.whatsapp, cidade: n.cidade, endereco: n.endereco };
  const dados = dadosCliente({ ...base, ...(extra && typeof extra === "object" ? extra : {}) }) as { nome: string } & Record<string, unknown>;
  await documentoLivre(dados.documento);
  try {
    const cliente = await semDocumentoRepetido(dados.documento, undefined, () => db.$transaction(async (tx) => {
      const c = await tx.cliente.create({ data: { ...dados, negocioId } });
      // Como no plano: o site do negócio (se tiver um endereço válido) já entra na ficha, com o valor fechado como implantação.
      const url = siteDoNegocio(n.site);
      if (url) await tx.site.create({ data: { clienteId: c.id, url, dominio: dominioDe(url), valorImplantacao: n.valorFechado ?? null } });
      await tx.notaCliente.create({ data: { clienteId: c.id, texto: `Virou cliente a partir do negócio${n.valorFechado ? ` fechado por R$ ${(n.valorFechado / 100).toFixed(2).replace(".", ",")}` : ""}.`, agente: autor.agente, agenteNome: autor.agenteNome ?? null } });
      await registrarEvento({ negocioId, ...autor, tipo: "NOTA", texto: "Virou cliente." }, tx);
      return c;
    }));
    return { cliente, novo: true };
  } catch (e) {
    // Dois cliques ao mesmo tempo: o @unique de negocioId segura; devolve o que ficou.
    const ja = await db.cliente.findUnique({ where: { negocioId } });
    if (ja) return { cliente: ja, novo: false };
    throw e;
  }
}

export async function anotarCliente(clienteId: string, texto: string, autor: Autor) {
  const t = texto.trim().slice(0, 4000);
  if (!t) throw new ErroCliente("texto_vazio", "Escreva a nota.");
  if (!(await db.cliente.findUnique({ where: { id: clienteId }, select: { id: true } }))) throw new ErroCliente("nao_encontrado", "Cliente não encontrado.");
  return db.notaCliente.create({ data: { clienteId, texto: t, agente: autor.agente, agenteNome: autor.agenteNome ?? null } });
}

/** Apaga o cliente (sites e anotações vão junto) e deixa um evento no negócio de origem. Lança se não existe. */
export async function apagarClienteDe(id: string, autor: Autor) {
  const c = await db.cliente.findUnique({ where: { id }, select: { nome: true, negocioId: true } });
  if (!c) throw new ErroCliente("nao_encontrado", "Cliente não encontrado.");
  await db.cliente.delete({ where: { id } });
  if (c.negocioId) await registrarEvento({ negocioId: c.negocioId, ...autor, tipo: "NOTA", texto: "Cliente apagado no pós-venda." }).catch(() => null);
}

/** Mensalidade somada dos clientes ativos (centavos). */
export async function resumoClientes() {
  const [ativos, mensal, total] = await Promise.all([
    db.cliente.count({ where: { status: "ATIVO" } }),
    // _count: só quem tem mensalidade entra no ticket médio
    db.cliente.aggregate({ where: { status: "ATIVO", valorMensal: { not: null } }, _sum: { valorMensal: true }, _count: { _all: true } }),
    db.cliente.count(),
  ]);
  return { ativos, total, mensalCentavos: mensal._sum.valorMensal ?? 0, comMensalidade: mensal._count._all };
}

/** Site do negócio vindo do Maps: só entra se for um endereço válido (não Instagram/Facebook). */
function siteDoNegocio(v: string | null | undefined): string | null {
  if (!v) return null;
  try {
    const u = urlSite(v);
    return /(^|\.)(instagram\.com|facebook\.com|fb\.com|wa\.me|linktr\.ee)$/i.test(new URL(u).hostname) ? null : u;
  } catch {
    return null;
  }
}

/** Domínio do endereço, sem o "www." do começo. */
export const dominioDe = (url: string) => new URL(url).hostname.replace(/^www\./i, "").toLowerCase();

/* ---------- Sites do cliente (portado do salvarSite do painel-crm-sites) ---------- */

/** "site.com.br" → "https://site.com.br/". Mesma regra do `url()` do painel. */
export function urlSite(v: string | null | undefined): string {
  let s = (v ?? "").trim();
  if (!s) throw new ErroCliente("url_obrigatoria", "Informe o endereço do site.");
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    // Sem usuário/senha no endereço. IP privado/loopback fica para o monitoramento (entrega 2), que resolve o DNS.
    if (!["http:", "https:"].includes(u.protocol) || !u.hostname.includes(".") || u.username || u.password) throw new Error();
    const t = u.toString();
    if (t.length > 500) throw new ErroCliente("url_invalida", "Endereço longo demais (máximo 500 caracteres).");
    return t;
  } catch (e) {
    if (e instanceof ErroCliente) throw e;
    throw new ErroCliente("url_invalida", "Endereço inválido. Exemplo: https://www.site.com.br");
  }
}

export const esquemaSite = z.object({
  nome: opt(120),
  url: z.string().trim().max(2000).nullish(),
  dominio: opt(253),
  plataforma: opt(80),
  entregueEm: dataOpt,
  valorImplantacao: z.union([z.string(), z.number()]).nullish(),
  valorImplantacaoCentavos: z.number().int().min(0).max(TETO_CENTAVOS, "Valor alto demais (máximo R$ 1.000.000,00).").nullish(),
  monitorar: z.union([z.boolean(), z.literal("on"), z.literal("")]).nullish(),
  observacoes: opt(4000),
});

/** Valida e converte. Domínio em branco: o do endereço, sem "www." (como no painel). */
export function dadosSite(entrada: unknown) {
  const r = esquemaSite.safeParse(entrada);
  if (!r.success) throw new ErroCliente("parametros_invalidos", mensagemZod(r.error.issues));
  const d = r.data;
  const url = urlSite(d.url);
  return {
    nome: d.nome || null,
    url,
    dominio: (d.dominio || new URL(url).hostname.replace(/^www\./, "")).toLowerCase(),
    plataforma: d.plataforma || null,
    entregueEm: d.entregueEm ?? null,
    valorImplantacao: d.valorImplantacaoCentavos ?? centavosDe(d.valorImplantacao ?? null),
    monitorar: d.monitorar === undefined || d.monitorar === null ? true : d.monitorar === true || d.monitorar === "on",
    observacoes: d.observacoes || null,
  };
}

export async function adicionarSite(clienteId: string, entrada: unknown, autor: Autor) {
  const dados = dadosSite(entrada);
  const c = await db.cliente.findUnique({ where: { id: clienteId }, select: { id: true } });
  if (!c) throw new ErroCliente("nao_encontrado", "Cliente não encontrado.");
  return db.$transaction(async (tx) => {
    const s = await tx.site.create({ data: { ...dados, clienteId } });
    await tx.notaCliente.create({ data: { clienteId, texto: `Site cadastrado: ${dados.dominio}.`, agente: autor.agente, agenteNome: autor.agenteNome ?? null } });
    return s;
  });
}

export async function removerSite(siteId: string, autor: Autor) {
  const s = await db.site.findUnique({ where: { id: siteId } });
  if (!s) throw new ErroCliente("nao_encontrado", "Site não encontrado.");
  await db.$transaction([
    db.site.delete({ where: { id: siteId } }),
    db.notaCliente.create({ data: { clienteId: s.clienteId, texto: `Site removido: ${s.dominio ?? s.url}.`, agente: autor.agente, agenteNome: autor.agenteNome ?? null } }),
  ]);
  return s;
}

/** Edita um site (como o salvarSite do painel com id). Campos ausentes ficam como estão. */
export async function editarSite(siteId: string, entrada: unknown, autor: Autor) {
  const s = await db.site.findUnique({ where: { id: siteId } });
  if (!s) throw new ErroCliente("nao_encontrado", "Site não encontrado.");
  const e = (entrada && typeof entrada === "object" ? entrada : {}) as Record<string, unknown>;
  const atual = {
    nome: s.nome,
    url: s.url,
    // Domínio atual só se a URL não mudou: trocar o endereço refaz o domínio.
    dominio: e.url === undefined ? s.dominio : null,
    plataforma: s.plataforma,
    entregueEm: s.entregueEm ? s.entregueEm.toISOString().slice(0, 10) : null,
    valorImplantacaoCentavos: s.valorImplantacao,
    monitorar: s.monitorar,
    observacoes: s.observacoes,
  };
  // Valor em reais (formulário) manda sobre o valor em centavos guardado.
  if (e.valorImplantacao !== undefined && e.valorImplantacaoCentavos === undefined) atual.valorImplantacaoCentavos = null;
  const novo = { ...atual, ...e };
  // N1: o formulário manda o domínio antigo junto; se a URL mudou e o domínio ficou igual, refaz pelo endereço novo.
  const urlMudou = e.url !== undefined && urlSite(String(e.url ?? "")) !== s.url;
  if (urlMudou && typeof e.dominio === "string" && e.dominio.trim().toLowerCase() === (s.dominio ?? "")) novo.dominio = null;
  const dados = dadosSite(novo);
  // N3: grava só o que veio na edição (duas edições ao mesmo tempo não apagam uma à outra).
  const enviado = new Set(Object.keys(e).map((k) => (k === "valorImplantacaoCentavos" ? "valorImplantacao" : k)));
  if (enviado.has("url")) enviado.add("dominio");
  const parcial = Object.fromEntries(Object.entries(dados).filter(([k]) => enviado.has(k)));
  return db.$transaction(async (tx) => {
    const novo = await tx.site.update({ where: { id: siteId }, data: parcial });
    await tx.notaCliente.create({ data: { clienteId: s.clienteId, texto: `Site atualizado: ${dados.dominio}.`, agente: autor.agente, agenteNome: autor.agenteNome ?? null } });
    return novo;
  });
}
