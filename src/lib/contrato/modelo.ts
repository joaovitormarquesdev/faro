/*
 * Copiado de painel-crm-sites (https://github.com/d1g4odev/painel-crm-sites),
 * src/lib/contrato/modelo.ts, sem alterações. Licença MIT,
 * Copyright (c) 2026 Contribuidores do Painel. Usado aqui para CPF/CNPJ agora
 * e para o contrato em PDF (entrega 3 do pós-venda).
 */
/**
 * Modelo do contrato de prestação de serviços de criação de sites.
 *
 * Fonte única do texto: a tela (prévia em papel) e o PDF desenham a partir de montarContrato().
 * Arquivo independente: não importa nada do app (pode ser copiado para outro projeto como está).
 *
 * O texto das cláusulas é o do modelo canônico, palavra por palavra, mudando só as lacunas {{...}}.
 * Normalizações já aplicadas no modelo canônico: "LANDING" (não "LANDDING"), sempre "CONTRATADO",
 * o tipo de projeto vem de um campo, listas das cláusulas 1 e 2 marcáveis, entrada e saldo opcionais.
 * As palavras que dependem do gênero do tipo de projeto concordam com ele (generoDoTipo): "um site" / "uma landing page",
 * "do site desenvolvido" / "da landing page desenvolvida".
 * Sem testemunhas.
 */

export const MODELO_VERSAO = 1;

/* ============================================================== dados */

export type Pessoa = "pf" | "pj";
export type Genero = "m" | "f";
export type UnidadePrazo = "dias corridos" | "dias úteis" | "semanas" | "meses";

export type DadosContrato = {
  versao: number;
  contratante_tipo: Pessoa;
  contratante_nome: string;
  contratante_documento: string; // só dígitos
  contratante_endereco: string;
  contratante_representante: string; // só pessoa jurídica
  contratado_tipo: Pessoa;
  contratado_nome: string;
  contratado_documento: string; // só dígitos
  contratado_endereco: string;
  contratado_email: string;
  tipo_projeto: string; // "site", "landing page"...
  tipo_projeto_genero: Genero; // para "um site" / "uma landing page"
  itens_objeto: string[]; // itens marcados da cláusula 1 (texto igual ao de ITENS_OBJETO)
  itens_extras: string[]; // itens livres, entram no fim da lista da cláusula 1
  itens_escopo: string[]; // itens marcados da cláusula 2 (texto igual ao de ITENS_ESCOPO)
  prazo_quantidade: number | null;
  prazo_unidade: UnidadePrazo;
  valor_total_centavos: number | null;
  forma_pagamento: string;
  pagamento_modo: "avista" | "entrada";
  entrada_centavos: number | null;
  saldo_condicao: string; // "na entrega do projeto"
  numero_revisoes: number | null;
  foro_cidade_uf: string;
  local_assinatura: string;
  data: string; // AAAA-MM-DD
};

export const ITENS_OBJETO = [
  "Estrutura de blog;",
  "Área educativa;",
  "Painel administrativo;",
  "Sistema de login e gerenciamento de usuários;",
  "Design personalizado e responsivo;",
  "Integrações necessárias ao projeto;",
  "Funcionalidades específicas previamente acordadas entre as partes.",
] as const;

export const ITENS_ESCOPO = [
  "Criação das páginas principais;",
  "Desenvolvimento de interface personalizada;",
  "Adaptação para dispositivos móveis, tablets e computadores;",
  "Implementação de sistema de autenticação e gerenciamento de usuários;",
  "Integração com plataformas externas, quando previamente prevista no escopo;",
  "Estruturação de blog e/ou área de conteúdo;",
  "Painel administrativo;",
  "Otimizações básicas de SEO e desempenho;",
  "Demais funcionalidades expressamente acordadas entre as partes.",
] as const;

export const TIPOS_PROJETO: { nome: string; genero: Genero }[] = [
  { nome: "site", genero: "m" },
  { nome: "landing page", genero: "f" },
  { nome: "loja virtual", genero: "f" },
  { nome: "web app", genero: "m" },
  { nome: "site e painel administrativo", genero: "m" },
  { nome: "sistema web", genero: "m" },
];

export const FORMAS_PAGAMENTO = ["Pix", "transferência bancária", "boleto bancário", "cartão de crédito"];

/** Palavras que concordam com o gênero do tipo de projeto (artigo, contração e particípio). */
export function generoDoTipo(genero: Genero) {
  const f = genero === "f";
  return { artigo: f ? "uma" : "um", de: f ? "da" : "do", desenvolvido: f ? "desenvolvida" : "desenvolvido" };
}

export function dadosVazios(hoje: string): DadosContrato {
  return {
    versao: MODELO_VERSAO,
    contratante_tipo: "pf",
    contratante_nome: "",
    contratante_documento: "",
    contratante_endereco: "",
    contratante_representante: "",
    contratado_tipo: "pf",
    contratado_nome: "",
    contratado_documento: "",
    contratado_endereco: "",
    contratado_email: "",
    tipo_projeto: "site",
    tipo_projeto_genero: "m",
    itens_objeto: [...ITENS_OBJETO],
    itens_extras: [],
    itens_escopo: [...ITENS_ESCOPO],
    prazo_quantidade: null,
    prazo_unidade: "dias corridos",
    valor_total_centavos: null,
    forma_pagamento: "",
    pagamento_modo: "avista",
    entrada_centavos: null,
    saldo_condicao: "na entrega do projeto",
    numero_revisoes: 2,
    foro_cidade_uf: "",
    local_assinatura: "",
    data: hoje,
  };
}

/** Completa um objeto salvo (versão antiga ou incompleta) com os valores padrão. */
export function normalizarDados(bruto: unknown, hoje: string): DadosContrato {
  const base = dadosVazios(hoje);
  if (!bruto || typeof bruto !== "object") return base;
  const d = { ...base, ...(bruto as Partial<DadosContrato>) };
  const lista = (v: unknown, padrao: string[]) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : padrao);
  return { ...d, versao: MODELO_VERSAO, itens_objeto: lista(d.itens_objeto, base.itens_objeto), itens_extras: lista(d.itens_extras, []), itens_escopo: lista(d.itens_escopo, base.itens_escopo) };
}

/* ============================================================== números e datas por extenso */

const UNIDADES = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "catorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZENAS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const CENTENAS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

function feminino(s: string) {
  return s.replace(/\bum$/, "uma").replace(/\bdois$/, "duas").replace(/entos\b/g, "entas");
}

/** 0 a 999 */
function ate999(n: number, genero: Genero): string {
  if (n === 100) return "cem";
  const c = Math.floor(n / 100);
  const resto = n % 100;
  const partes: string[] = [];
  if (c) partes.push(CENTENAS[c]);
  if (resto) {
    if (resto < 20) partes.push(UNIDADES[resto]);
    else partes.push(DEZENAS[Math.floor(resto / 10)] + (resto % 10 ? ` e ${UNIDADES[resto % 10]}` : ""));
  }
  const s = partes.join(" e ");
  return genero === "f" ? feminino(s) : s;
}

/**
 * Número inteiro por extenso (até 999.999.999.999). genero "f" concorda com substantivo feminino:
 * 2 rodadas -> "duas", 1 semana -> "uma", 200 páginas -> "duzentas".
 */
export function numeroPorExtenso(valor: number, genero: Genero = "m"): string {
  const n = Math.trunc(Math.abs(valor));
  if (n === 0) return "zero";
  const grupos: { v: number; um: string; varios: string }[] = [
    { v: Math.floor(n / 1e9) % 1000, um: "um bilhão", varios: "bilhões" },
    { v: Math.floor(n / 1e6) % 1000, um: "um milhão", varios: "milhões" },
    { v: Math.floor(n / 1e3) % 1000, um: "mil", varios: "mil" },
    { v: n % 1000, um: "", varios: "" },
  ];
  const partes: { texto: string; v: number }[] = [];
  grupos.forEach((g, i) => {
    if (!g.v) return;
    const ultimo = i === 3;
    const gen: Genero = ultimo ? genero : i === 2 ? genero : "m"; // milhões e bilhões são masculinos
    let texto: string;
    if (ultimo) texto = ate999(g.v, gen);
    else if (g.v === 1) texto = g.um;
    else texto = `${ate999(g.v, gen)} ${g.varios}`;
    partes.push({ texto, v: g.v });
  });
  // "mil e quinhentos", "mil e vinte", "mil duzentos e trinta"
  return partes.reduce((acc, p, i) => {
    if (i === 0) return p.texto;
    const usaE = p.v < 100 || p.v % 100 === 0;
    return `${acc}${usaE ? " e " : " "}${p.texto}`;
  }, "");
}

/** Centavos -> "mil duzentos e trinta e quatro reais e cinquenta e seis centavos" */
export function valorPorExtenso(centavos: number): string {
  const total = Math.round(Math.abs(centavos));
  const reais = Math.floor(total / 100);
  const cent = total % 100;
  const partes: string[] = [];
  if (reais) {
    const extenso = numeroPorExtenso(reais);
    const de = reais >= 1e6 && reais % 1e6 === 0 ? " de" : ""; // "um milhão de reais"
    partes.push(`${extenso}${de} ${reais === 1 ? "real" : "reais"}`);
  }
  if (cent) partes.push(`${numeroPorExtenso(cent)} ${cent === 1 ? "centavo" : "centavos"}`);
  return partes.length ? partes.join(" e ") : "zero real";
}

/** Centavos -> "R$ 1.234,56" (sem depender de Intl para ficar igual em qualquer ambiente) */
export function formatarReais(centavos: number): string {
  const total = Math.round(Math.abs(centavos));
  const reais = Math.floor(total / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `R$ ${reais},${String(total % 100).padStart(2, "0")}`;
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "2026-12-01" -> "1º de dezembro de 2026" */
export function dataPorExtenso(iso: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  if (!m) return null;
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia) return null;
  return `${dia === 1 ? "1º" : dia} de ${MESES[mes - 1]} de ${ano}`;
}

/* ============================================================== documentos */

export const soDigitos = (s: string) => (s ?? "").replace(/\D/g, "");

export function cpfValido(valor: string): boolean {
  const d = soDigitos(valor);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (fatorInicial: number, tamanho: number) => {
    let soma = 0;
    for (let i = 0; i < tamanho; i++) soma += Number(d[i]) * (fatorInicial - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(10, 9) === Number(d[9]) && dv(11, 10) === Number(d[10]);
}

/** CNPJ só com o que conta: letras maiúsculas e números (o CNPJ alfanumérico vale a partir de julho de 2026). */
export const soCnpj = (s: string) => (s ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");

/**
 * CNPJ numérico ou alfanumérico (IN RFB 2.229/2024): as 12 primeiras posições
 * aceitam letras, os 2 dígitos verificadores são sempre números. Cada caractere
 * vale o código ASCII menos 48 (0–9 continuam 0–9, A = 17, B = 18...).
 */
export function cnpjValido(valor: string): boolean {
  const d = soCnpj(valor);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(d) || /^(\d)\1{13}$/.test(d)) return false;
  const v = (c: string) => c.charCodeAt(0) - 48;
  const dv = (tamanho: number) => {
    const pesos = tamanho === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = pesos.reduce((s, p, i) => s + v(d[i]) * p, 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dv(12) === Number(d[12]) && dv(13) === Number(d[13]);
}

export const documentoValido = (tipo: Pessoa, valor: string) => (tipo === "pj" ? cnpjValido(valor) : cpfValido(valor));

/** Máscara progressiva: 000.000.000-00 ou 00.000.000/0000-00 (no CNPJ, letras também). */
export function mascararDocumento(tipo: Pessoa, valor: string): string {
  if (tipo === "pj") {
    const c = soCnpj(valor).slice(0, 14);
    return c.replace(/^(\w{2})(\w)/, "$1.$2").replace(/^(\w{2})\.(\w{3})(\w)/, "$1.$2.$3").replace(/\.(\w{3})(\w)/, ".$1/$2").replace(/(\w{4})(\w)/, "$1-$2");
  }
  const d = soDigitos(valor).slice(0, 11);
  return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

export const emailValido = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((s ?? "").trim());

/* ============================================================== campos obrigatórios */

export type CampoId =
  | "contratante_nome"
  | "contratante_documento"
  | "contratante_endereco"
  | "contratante_representante"
  | "contratado_nome"
  | "contratado_documento"
  | "contratado_endereco"
  | "contratado_email"
  | "tipo_projeto"
  | "prazo"
  | "valor_total"
  | "forma_pagamento"
  | "entrada"
  | "saldo_condicao"
  | "numero_revisoes"
  | "foro_cidade_uf"
  | "local_assinatura"
  | "data";

export type Etapa = "contratante" | "contratado" | "projeto" | "pagamento" | "foro";

export type EstadoCampo = { id: CampoId; etapa: Etapa; rotulo: string; vazio: boolean; ok: boolean; erro?: string };

const tem = (s: string) => (s ?? "").trim().length > 0;
const docRotulo = (t: Pessoa) => (t === "pj" ? "CNPJ" : "CPF");

/** Lista os campos que o contrato exige agora (depende de PF/PJ e de à vista/entrada). */
export function estadoDosCampos(d: DadosContrato): EstadoCampo[] {
  const c: EstadoCampo[] = [];
  const add = (id: CampoId, etapa: Etapa, rotulo: string, vazio: boolean, erro?: string) => c.push({ id, etapa, rotulo, vazio, ok: !vazio && !erro, erro: vazio ? undefined : erro });

  add("contratante_nome", "contratante", d.contratante_tipo === "pj" ? "razão social do contratante" : "nome do contratante", !tem(d.contratante_nome));
  add("contratante_documento", "contratante", `${docRotulo(d.contratante_tipo)} do contratante`, !tem(d.contratante_documento), documentoValido(d.contratante_tipo, d.contratante_documento) ? undefined : `${docRotulo(d.contratante_tipo)} inválido`);
  add("contratante_endereco", "contratante", d.contratante_tipo === "pj" ? "sede do contratante" : "endereço do contratante", !tem(d.contratante_endereco));
  if (d.contratante_tipo === "pj") add("contratante_representante", "contratante", "representante do contratante", !tem(d.contratante_representante));

  add("contratado_nome", "contratado", "nome do contratado", !tem(d.contratado_nome));
  add("contratado_documento", "contratado", `${docRotulo(d.contratado_tipo)} do contratado`, !tem(d.contratado_documento), documentoValido(d.contratado_tipo, d.contratado_documento) ? undefined : `${docRotulo(d.contratado_tipo)} inválido`);
  add("contratado_endereco", "contratado", "endereço do contratado", !tem(d.contratado_endereco));
  add("contratado_email", "contratado", "e-mail do contratado", !tem(d.contratado_email), emailValido(d.contratado_email) ? undefined : "e-mail inválido");

  add("tipo_projeto", "projeto", "tipo de projeto", !tem(d.tipo_projeto));
  add("prazo", "pagamento", "prazo", d.prazo_quantidade == null, d.prazo_quantidade != null && (d.prazo_quantidade < 1 || d.prazo_quantidade > 999) ? "prazo inválido" : undefined);
  add("valor_total", "pagamento", "valor total", d.valor_total_centavos == null, d.valor_total_centavos != null && d.valor_total_centavos <= 0 ? "valor precisa ser maior que zero" : undefined);
  add("forma_pagamento", "pagamento", "forma de pagamento", !tem(d.forma_pagamento));
  if (d.pagamento_modo === "entrada") {
    const total = d.valor_total_centavos ?? 0;
    add("entrada", "pagamento", "valor da entrada", d.entrada_centavos == null, d.entrada_centavos != null && (d.entrada_centavos <= 0 || (total > 0 && d.entrada_centavos >= total)) ? "a entrada precisa ser menor que o total" : undefined);
    add("saldo_condicao", "pagamento", "quando o saldo é pago", !tem(d.saldo_condicao));
  }
  add("numero_revisoes", "pagamento", "número de revisões", d.numero_revisoes == null, d.numero_revisoes != null && (d.numero_revisoes < 1 || d.numero_revisoes > 50) ? "entre 1 e 50" : undefined);

  add("foro_cidade_uf", "foro", "foro (cidade/UF)", !tem(d.foro_cidade_uf));
  add("local_assinatura", "foro", "local da assinatura", !tem(d.local_assinatura));
  add("data", "foro", "data", !tem(d.data), dataPorExtenso(d.data) ? undefined : "data inválida");
  return c;
}

export function progresso(d: DadosContrato) {
  const campos = estadoDosCampos(d);
  const ok = campos.filter((c) => c.ok).length;
  return { ok, total: campos.length, faltam: campos.length - ok, completo: ok === campos.length, campos };
}

/* ============================================================== montagem */

/** Lacuna: trecho que vem de um campo. texto null = ainda vazio (a tela mostra o rótulo entre colchetes). */
export type Lacuna = { campo: CampoId; texto: string | null; rotulo: string; invalido?: boolean };
export type Parte = string | Lacuna;
export type Linha = Parte[];

export type Bloco =
  | { tipo: "titulo"; partes: Linha }
  | { tipo: "clausula"; titulo: string }
  | { tipo: "paragrafo"; partes: Linha }
  | { tipo: "lista"; itens: Linha[] }
  | { tipo: "fecho"; partes: Linha }
  | { tipo: "assinaturas"; assinaturas: { papel: "CONTRATANTE" | "CONTRATADO"; linhas: Linha[] }[] };

export type ContratoMontado = { blocos: Bloco[] };

export function montarContrato(d: DadosContrato): ContratoMontado {
  const estado = new Map(estadoDosCampos(d).map((c) => [c.id, c]));
  const lac = (campo: CampoId, texto: string | null, rotulo?: string): Lacuna => {
    const e = estado.get(campo);
    const valor = texto && texto.trim() ? texto : null;
    return { campo, texto: valor, rotulo: rotulo ?? e?.rotulo ?? campo, invalido: !!(valor && e?.erro) };
  };

  const pj = d.contratante_tipo === "pj";
  const tipo = d.tipo_projeto.trim();
  const g = generoDoTipo(d.tipo_projeto_genero);
  const docCte = docRotulo(d.contratante_tipo);
  const docCdo = docRotulo(d.contratado_tipo);
  const fmtDoc = (t: Pessoa, v: string) => ((t === "pj" ? soCnpj(v) : soDigitos(v)) ? mascararDocumento(t, v) : "");
  const reais = (c: number | null) => (c != null && c > 0 ? `${formatarReais(c)} (${valorPorExtenso(c)})` : null);

  const prazo =
    d.prazo_quantidade != null && d.prazo_quantidade > 0
      ? `${d.prazo_quantidade} (${numeroPorExtenso(d.prazo_quantidade, d.prazo_unidade === "semanas" ? "f" : "m")}) ${d.prazo_quantidade === 1 ? { "dias corridos": "dia corrido", "dias úteis": "dia útil", semanas: "semana", meses: "mês" }[d.prazo_unidade] : d.prazo_unidade}`
      : null;
  const saldoCentavos = d.valor_total_centavos != null && d.entrada_centavos != null ? d.valor_total_centavos - d.entrada_centavos : null;
  const saldo = saldoCentavos != null && saldoCentavos > 0 && tem(d.saldo_condicao) ? `${reais(saldoCentavos)}, ${d.saldo_condicao.trim()}` : null;

  const itensObjeto: Linha[] = [
    ...ITENS_OBJETO.filter((i) => d.itens_objeto.includes(i)).map((i) => [i]),
    ...d.itens_extras.map((e) => e.trim()).filter(Boolean).map((e) => [/[.;:!?]$/.test(e) ? e : `${e};`]),
  ];
  const itensEscopo: Linha[] = ITENS_ESCOPO.filter((i) => d.itens_escopo.includes(i)).map((i) => [i]);

  const b: Bloco[] = [];
  const p = (...partes: Parte[]) => b.push({ tipo: "paragrafo", partes });
  const cl = (titulo: string) => b.push({ tipo: "clausula", titulo });

  b.push({ tipo: "titulo", partes: ["CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE CRIAÇÃO E DESENVOLVIMENTO DE ", lac("tipo_projeto", tipo ? tipo.toLocaleUpperCase("pt-BR") : null)] });

  p(
    "CONTRATANTE: ",
    lac("contratante_nome", d.contratante_nome),
    `, inscrito(a) no ${docCte} nº `,
    lac("contratante_documento", fmtDoc(d.contratante_tipo, d.contratante_documento)),
    `, com ${pj ? "sede" : "endereço"} em `,
    lac("contratante_endereco", d.contratante_endereco),
    ...(pj ? [", neste ato representada por ", lac("contratante_representante", d.contratante_representante)] : []),
    ", doravante denominado(a) CONTRATANTE.",
  );
  p(
    "CONTRATADO: ",
    lac("contratado_nome", d.contratado_nome),
    `, inscrito(a) no ${docCdo} nº `,
    lac("contratado_documento", fmtDoc(d.contratado_tipo, d.contratado_documento)),
    ", com endereço em ",
    lac("contratado_endereco", d.contratado_endereco),
    ", e-mail ",
    lac("contratado_email", d.contratado_email),
    ", doravante denominado(a) CONTRATADO.",
  );
  p("As partes acima identificadas têm entre si justo e contratado o presente Contrato de Prestação de Serviços de Criação e Desenvolvimento de ", lac("tipo_projeto", tipo), ", que será regido pelas cláusulas e condições seguintes.");

  cl("CLÁUSULA 1ª – DO OBJETO");
  p("O presente contrato tem por objeto a prestação de serviços de criação, desenvolvimento e implementação de ", lac("tipo_projeto", tipo ? `${g.artigo} ${tipo}` : null), " para a CONTRATANTE, de acordo com as especificações e funcionalidades previamente definidas entre as partes.");
  if (itensObjeto.length) {
    p("O projeto poderá contemplar, conforme escopo contratado:");
    b.push({ tipo: "lista", itens: itensObjeto });
  } else p("O projeto poderá contemplar, conforme escopo contratado.");

  cl("CLÁUSULA 2ª – DO ESCOPO E DAS ESPECIFICAÇÕES");
  p("O desenvolvimento compreenderá as funcionalidades e páginas definidas no escopo aprovado pela CONTRATANTE.");
  if (itensEscopo.length) {
    p("Poderão fazer parte do projeto:");
    b.push({ tipo: "lista", itens: itensEscopo });
  }
  p("Funcionalidades, integrações ou alterações que não estejam previstas no escopo original poderão ser consideradas serviços adicionais e estarão sujeitas a novo orçamento e prazo.");

  cl("CLÁUSULA 3ª – DO PRAZO DE DESENVOLVIMENTO");
  p("O prazo estimado para conclusão do projeto será de ", lac("prazo", prazo), ", contados a partir da confirmação do pagamento inicial e do recebimento, pelo CONTRATADO, de todos os materiais, informações, acessos e aprovações necessários ao desenvolvimento.");
  p("O prazo poderá ser prorrogado caso haja atraso no envio de materiais, informações, acessos ou aprovações que sejam de responsabilidade da CONTRATANTE.");
  p("Entregas parciais poderão ser realizadas durante o desenvolvimento, conforme cronograma estabelecido entre as partes.");

  cl("CLÁUSULA 4ª – DO VALOR E DA FORMA DE PAGAMENTO");
  p("Pela execução dos serviços descritos neste contrato, a CONTRATANTE pagará ao CONTRATADO o valor e nas condições estabelecidas no orçamento ou proposta comercial previamente aprovada pelas partes.");
  p("Valor total: ", lac("valor_total", reais(d.valor_total_centavos)));
  p("Forma de pagamento: ", lac("forma_pagamento", d.forma_pagamento));
  if (d.pagamento_modo === "entrada") {
    p("Pagamento inicial: ", lac("entrada", reais(d.entrada_centavos)));
    p("Saldo: ", lac("saldo_condicao", saldo, "saldo e quando é pago"));
  }
  p("O início do desenvolvimento ficará condicionado à confirmação do pagamento inicial, quando aplicável.");

  cl("CLÁUSULA 5ª – DAS REVISÕES E ALTERAÇÕES");
  p("O projeto incluirá até ", lac("numero_revisoes", d.numero_revisoes != null && d.numero_revisoes > 0 ? `${d.numero_revisoes} (${numeroPorExtenso(d.numero_revisoes, "f")})` : null), " rodadas de revisões, desde que as alterações solicitadas estejam dentro do escopo originalmente contratado.");
  p("Alterações adicionais, mudanças significativas no projeto ou solicitações de novas funcionalidades poderão ser cobradas separadamente.");
  p("Consideram-se alterações fora do escopo aquelas que impliquem criação de novas páginas, funcionalidades, integrações, sistemas ou modificações estruturais não previstas inicialmente.");

  cl("CLÁUSULA 6ª – DA APROVAÇÃO E ENTREGA DO PROJETO");
  p("A CONTRATANTE será responsável por analisar e aprovar as etapas apresentadas pelo CONTRATADO dentro de prazo razoável previamente acordado.");
  p("A ausência de manifestação ou aprovação da CONTRATANTE poderá impactar o cronograma de desenvolvimento e, consequentemente, o prazo final de entrega.");
  p("Considera-se o projeto concluído quando as funcionalidades previstas no escopo contratado forem implementadas e disponibilizadas para avaliação da CONTRATANTE.");

  cl("CLÁUSULA 7ª – DOS DIREITOS AUTORAIS E DA PROPRIEDADE");
  p("Após a quitação integral dos valores contratados, os direitos de uso ", lac("tipo_projeto", tipo ? `${g.de} ${tipo}` : null), ` ${g.desenvolvido} especificamente para a CONTRATANTE serão transferidos à CONTRATANTE, respeitados os direitos de terceiros e as licenças de ferramentas, bibliotecas, frameworks, APIs, imagens, fontes ou outros recursos utilizados no desenvolvimento.`);
  p("O CONTRATADO poderá utilizar imagens, capturas de tela, descrição ou referência ao projeto em seu portfólio profissional, site, redes sociais e materiais de divulgação, salvo se houver acordo escrito entre as partes estabelecendo o contrário.");
  p("Códigos, componentes, bibliotecas, ferramentas, metodologias e recursos previamente desenvolvidos ou pertencentes ao CONTRATADO permanecem de sua propriedade, salvo disposição expressa em contrário.");

  cl("CLÁUSULA 8ª – DAS OBRIGAÇÕES DO CONTRATADO");
  p("São obrigações do CONTRATADO:");
  b.push({
    tipo: "lista",
    itens: [
      ["Executar os serviços de acordo com o escopo aprovado;"],
      ["Cumprir o cronograma estabelecido, observadas as condições deste contrato;"],
      ["Manter comunicação adequada com a CONTRATANTE durante o desenvolvimento;"],
      ["Informar eventuais impedimentos que possam afetar o prazo ou a execução do projeto;"],
      ["Realizar as correções necessárias relacionadas às funcionalidades previstas no escopo."],
    ],
  });

  cl("CLÁUSULA 9ª – DAS OBRIGAÇÕES DA CONTRATANTE");
  p("São obrigações da CONTRATANTE:");
  b.push({
    tipo: "lista",
    itens: [
      ["Fornecer todas as informações, materiais, conteúdos e acessos necessários ao desenvolvimento;"],
      ["Realizar as aprovações e validações dentro dos prazos acordados;"],
      ["Efetuar os pagamentos conforme as condições estabelecidas;"],
      ["Comunicar eventuais problemas ou solicitações de alteração de forma clara;"],
      ["Garantir que possui autorização para utilização dos materiais, imagens, textos, marcas e demais conteúdos fornecidos ao CONTRATADO."],
    ],
  });

  cl("CLÁUSULA 10ª – DA MANUTENÇÃO E SUPORTE");
  p("A manutenção, atualização, hospedagem, suporte técnico contínuo, alterações futuras e inclusão de novas funcionalidades não estão incluídos automaticamente no desenvolvimento inicial, salvo se expressamente previstos na proposta comercial ou no escopo contratado.");
  p("Eventuais serviços posteriores poderão ser contratados separadamente entre as partes.");

  cl("CLÁUSULA 11ª – DA RESCISÃO");
  p("O presente contrato poderá ser rescindido por qualquer das partes mediante comunicação formal.");
  p("Caso a CONTRATANTE solicite a rescisão após o início dos trabalhos, os valores correspondentes aos serviços já executados e às etapas já iniciadas serão devidos, observadas as condições estabelecidas na proposta comercial.");
  p("Caso o CONTRATADO não cumpra injustificadamente as obrigações essenciais previstas neste contrato, a CONTRATANTE poderá solicitar a rescisão, observadas as disposições legais aplicáveis e eventual devolução proporcional referente aos serviços não executados.");

  cl("CLÁUSULA 12ª – DA CONFIDENCIALIDADE");
  p("As partes comprometem-se a manter sigilo sobre informações, documentos, acessos, dados, estratégias, materiais e demais informações confidenciais às quais tenham acesso em razão da execução deste contrato.");
  p("As informações confidenciais não poderão ser divulgadas ou utilizadas para finalidade diversa da execução dos serviços contratados, salvo mediante autorização da parte titular ou quando exigido por lei.");

  cl("CLÁUSULA 13ª – DA PROTEÇÃO DE DADOS");
  p("Caso haja tratamento de dados pessoais durante a execução dos serviços, as partes comprometem-se a observar a legislação aplicável, especialmente a Lei Geral de Proteção de Dados Pessoais (LGPD), adotando medidas razoáveis de segurança e proteção das informações sob sua responsabilidade.");

  cl("CLÁUSULA 14ª – DAS DISPOSIÇÕES GERAIS");
  p("Qualquer alteração nas condições deste contrato deverá ser formalizada e aceita por ambas as partes.");
  p("A eventual tolerância de uma das partes quanto ao descumprimento de qualquer obrigação não será considerada renúncia ao direito de exigir o cumprimento das demais disposições contratuais.");
  p("O presente contrato representa o acordo entre as partes em relação ao objeto contratado, juntamente com a proposta comercial e o escopo previamente aprovado.");

  cl("CLÁUSULA 15ª – DO FORO");
  p("Para dirimir quaisquer dúvidas ou conflitos decorrentes deste contrato, as partes elegem o foro da comarca de ", lac("foro_cidade_uf", d.foro_cidade_uf), ", com renúncia expressa a qualquer outro, por mais privilegiado que seja, ressalvadas as hipóteses em que a legislação aplicável determine foro diverso.");
  p("E, por estarem de acordo com todas as condições estabelecidas neste instrumento, as partes assinam o presente contrato.");

  b.push({ tipo: "fecho", partes: [lac("local_assinatura", d.local_assinatura), ", ", lac("data", dataPorExtenso(d.data)), "."] });

  b.push({
    tipo: "assinaturas",
    assinaturas: [
      { papel: "CONTRATANTE", linhas: [["Nome: ", lac("contratante_nome", d.contratante_nome)], [`${docCte}: `, lac("contratante_documento", fmtDoc(d.contratante_tipo, d.contratante_documento))]] },
      { papel: "CONTRATADO", linhas: [["Nome: ", lac("contratado_nome", d.contratado_nome)], [`${docCdo}: `, lac("contratado_documento", fmtDoc(d.contratado_tipo, d.contratado_documento))]] },
    ],
  });

  return { blocos: b };
}

/* ============================================================== texto simples */

const textoDaLinha = (l: Linha) => l.map((x) => (typeof x === "string" ? x : (x.texto ?? `[${x.rotulo}]`))).join("");

/** Contrato inteiro em texto (botão "Copiar texto"). Lacunas vazias aparecem como [rótulo]. */
export function textoDoContrato(c: ContratoMontado): string {
  const out: string[] = [];
  for (const b of c.blocos) {
    if (b.tipo === "lista") out.push(b.itens.map((i) => `- ${textoDaLinha(i)}`).join("\n"));
    else if (b.tipo === "clausula") out.push(b.titulo);
    else if (b.tipo === "assinaturas")
      out.push(b.assinaturas.map((a) => [a.papel, ...a.linhas.map(textoDaLinha), "Assinatura: ______________________________"].join("\n")).join("\n\n"));
    else out.push(textoDaLinha(b.partes));
  }
  return out.join("\n\n");
}

/** Lacunas ainda vazias no contrato montado (útil para testes e para o estado "completo"). */
export function lacunasVazias(c: ContratoMontado): Lacuna[] {
  const todas: Lacuna[] = [];
  const ver = (l: Linha) => l.forEach((x) => typeof x !== "string" && !x.texto && todas.push(x));
  for (const b of c.blocos) {
    if (b.tipo === "lista") b.itens.forEach(ver);
    else if (b.tipo === "assinaturas") b.assinaturas.forEach((a) => a.linhas.forEach(ver));
    else if (b.tipo !== "clausula") ver(b.partes);
  }
  return todas;
}

/** Nome de arquivo: contrato-<cliente>-<data>.pdf, sem acento nem espaço. */
export function nomeDoArquivo(d: DadosContrato): string {
  const limpo = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);
  return `contrato-${limpo(d.contratante_nome) || "cliente"}-${d.data || "sem-data"}.pdf`;
}
