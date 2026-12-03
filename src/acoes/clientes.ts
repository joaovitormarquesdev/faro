"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { Resultado } from "@/components/cliente";
import { adicionarSite, anotarCliente, apagarClienteDe, clienteDeNegocio, criarCliente, editarClienteDados, editarSite, ErroCliente, removerSite } from "@/lib/clientes";
import { monitoramentoLigado } from "@/lib/config";
import { db } from "@/lib/db";
import { testarSite } from "@/lib/monitor";
import { exigirUsuario } from "@/lib/sessao";

const eu = async () => {
  const u = await exigirUsuario();
  return { agente: "VOCE", agenteNome: u.nome };
};
// Só mensagens nossas chegam ao usuário; erro do banco vira texto genérico (e vai para o log).
const falha = (e: unknown): Resultado => {
  if (e instanceof ErroCliente) return { ok: false, mensagem: e.message };
  console.error("[clientes]", e);
  return { ok: false, mensagem: "Não deu para salvar. Recarregue a página e tente de novo." };
};
const campos = (f: FormData) => Object.fromEntries([...f.entries()].filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, String(v)]));

export async function novoCliente(_: Resultado, f: FormData): Promise<Resultado> {
  const autor = await eu();
  try {
    const c = await criarCliente(campos(f), autor);
    revalidatePath("/clientes");
    return { ok: true, ir: `/clientes/${c.id}` };
  } catch (e) {
    return falha(e);
  }
}

export async function editarCliente(id: string, _: Resultado, f: FormData): Promise<Resultado> {
  await exigirUsuario();
  try {
    await editarClienteDados(id, campos(f), false);
    revalidatePath(`/clientes/${id}`);
    revalidatePath("/clientes");
    return { ok: true, mensagem: "Salvo." };
  } catch (e) {
    return falha(e);
  }
}

export async function anotarNoCliente(id: string, _: Resultado, f: FormData): Promise<Resultado> {
  const autor = await eu();
  try {
    await anotarCliente(id, String(f.get("texto") ?? ""), autor);
    revalidatePath(`/clientes/${id}`);
    return { ok: true };
  } catch (e) {
    return falha(e);
  }
}

export async function apagarCliente(id: string) {
  const autor = await eu();
  // Já apagado (outra aba, segundo clique): só volta para a lista.
  await apagarClienteDe(id, autor).catch(() => null);
  revalidatePath("/clientes");
  redirect("/clientes");
}

/**
 * "Virar cliente" no negócio fechado. Portado do `converterLead` do
 * painel-crm-sites (lib/actions/vendas.ts + função SQL converter_lead):
 * idempotente, anota a origem e leva para a ficha do cliente.
 */
export async function virarCliente(negocioId: string, _: Resultado): Promise<Resultado> {
  const autor = await eu();
  let id = "";
  try {
    id = (await clienteDeNegocio(negocioId, autor)).cliente.id;
  } catch (e) {
    return falha(e);
  }
  revalidatePath("/clientes");
  revalidatePath(`/negocios/${negocioId}`);
  // redirect no servidor (como no painel): o botão some ao revalidar, então não dá para navegar pelo cliente.
  redirect(`/clientes/${id}?novo=1`);
}

export async function novoSite(clienteId: string, _: Resultado, f: FormData): Promise<Resultado> {
  const autor = await eu();
  try {
    // checkbox desmarcado não vem no FormData: manda "" para virar false.
    await adicionarSite(clienteId, { monitorar: "", ...campos(f) }, autor);
    revalidatePath(`/clientes/${clienteId}`);
    return { ok: true, mensagem: "Site cadastrado." };
  } catch (e) {
    return falha(e);
  }
}

export async function apagarSite(siteId: string) {
  const autor = await eu();
  // Já removido (outra aba, segundo clique): não estoura; a página recarrega.
  const s = await removerSite(siteId, autor).catch(() => null);
  if (s) revalidatePath(`/clientes/${s.clienteId}`);
}

export async function mudarSite(siteId: string, _: Resultado, f: FormData): Promise<Resultado> {
  const autor = await eu();
  try {
    const s = await editarSite(siteId, { monitorar: "", ...campos(f) }, autor);
    revalidatePath(`/clientes/${s.clienteId}`);
    return { ok: true, mensagem: "Site salvo." };
  } catch (e) {
    return falha(e);
  }
}

/** Botão "Testar agora" (BotaoTestar/testarSite do painel-crm-sites). */
export async function testarAgora(siteId: string, _: Resultado): Promise<Resultado> {
  await exigirUsuario();
  const s = await db.site.findUnique({ where: { id: siteId }, select: { clienteId: true } });
  if (!s) return { ok: false, mensagem: "Site não encontrado." };
  if (!(await monitoramentoLigado())) return { ok: false, mensagem: "O monitoramento está desligado. Ligue no npm run setup." };
  const r = await testarSite(siteId);
  revalidatePath(`/clientes/${s.clienteId}`);
  revalidatePath("/sites");
  revalidatePath(`/sites/${siteId}`);
  if (!r) return { ok: false, mensagem: "Site não encontrado." };
  return r.ok ? { ok: true, mensagem: `No ar. Respondeu em ${r.ms} ms (HTTP ${r.http}).` } : { ok: false, mensagem: `Fora do ar: ${r.erro}` };
}

