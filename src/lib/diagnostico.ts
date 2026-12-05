import "server-only";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import { db } from "@/lib/db";
import { chamarIa, ErroIa } from "@/lib/ia/modelo";
import { registrarEvento, type Autor } from "@/lib/negocios";

/** Diagnóstico do site atual do negócio: os erros que o vendedor aponta ao dono. */

const MAX_DOWNLOAD = 2_000_000;

/** IP de rede interna ou da própria máquina: o Faro não baixa página daí. */
export function ipInterno(ip: string): boolean {
  const v4 = ip.replace(/^::ffff:/i, "");
  if (isIP(v4) === 4) {
    const [a, b] = v4.split(".").map(Number) as [number, number];
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  const s = ip.toLowerCase();
  return s === "::" || s === "::1" || s.startsWith("fc") || s.startsWith("fd") || s.startsWith("fe80");
}

async function baixarPagina(endereco: string): Promise<{ html: string; ms: number; url: URL }> {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(endereco) ? endereco : `https://${endereco}`);
  } catch {
    throw new Error(`Link inválido: ${endereco}`);
  }
  const ini = Date.now();
  let r: Response | null = null;
  // Segue os redirecionamentos à mão para conferir cada destino contra IP interno.
  for (let pulos = 0; ; pulos++) {
    if (!/^https?:$/.test(url.protocol)) throw new Error(`Link inválido: ${url.href}`);
    const ips = await lookup(url.hostname, { all: true }).catch(() => []);
    if (!ips.length) throw new Error(`Não achei o site ${url.hostname}.`);
    if (ips.some((i) => ipInterno(i.address))) throw new Error(`${url.hostname} é um endereço interno; use um site público.`);
    r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15_000), headers: { "user-agent": "Mozilla/5.0 (Faro; diagnostico de site)", accept: "text/html" } }).catch(() => null);
    const destino = r && r.status >= 300 && r.status < 400 ? r.headers.get("location") : null;
    if (!destino) break;
    if (pulos >= 5) throw new Error(`${url.hostname} redireciona demais.`);
    url = new URL(destino, url);
  }
  if (!r?.ok) throw new Error(`Não consegui abrir ${url.hostname}${r ? ` (${r.status})` : ""}.`);
  if (!/html/i.test(r.headers.get("content-type") ?? "")) throw new Error(`${url.hostname} não devolveu uma página HTML.`);
  const html = (await r.text()).slice(0, MAX_DOWNLOAD);
  return { html, ms: Date.now() - ini, url };
}

/** Erros que dá para ver só lendo o HTML. Cada item é uma frase curta para o vendedor. */
export function checarSite(html: string, url: URL, ms: number): string[] {
  const h = html.toLowerCase();
  const achados: string[] = [];
  if (url.protocol !== "https:") achados.push("O site não usa HTTPS: o navegador mostra \"não seguro\" para quem entra.");
  if (!/<meta[^>]+name=["']?viewport/.test(h)) achados.push("Não se adapta ao celular (falta a configuração de tela para celular).");
  const titulo = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "";
  if (!titulo) achados.push("A página não tem título: no Google aparece só o endereço.");
  if (!/<meta[^>]+name=["']?description["']?[^>]+content=["'][^"']{20,}/.test(h) && !/<meta[^>]+content=["'][^"']{20,}["'][^>]+name=["']?description/.test(h)) achados.push("Sem descrição para o Google: a busca mostra um trecho qualquer da página.");
  if (!/wa\.me\/|api\.whatsapp\.com|whatsapp:\/\//.test(h)) achados.push("Não tem botão de WhatsApp: quem visita precisa copiar o número.");
  if (!/<form[\s>]/.test(h) && !/wa\.me\/|tel:/.test(h)) achados.push("Não tem formulário nem botão de contato direto.");
  if (!/<h1[\s>]/.test(h)) achados.push("Não tem um título principal (h1), o que atrapalha o Google a entender a página.");
  const imgs = html.match(/<img\b[^>]*>/gi) ?? [];
  const semAlt = imgs.filter((i) => !/\balt=/i.test(i)).length;
  if (semAlt >= 3) achados.push(`${semAlt} imagens sem descrição (alt): ruim para o Google e para quem usa leitor de tela.`);
  if (ms > 3000) achados.push(`Demorou ${(ms / 1000).toFixed(1)} s só para responder: quem está no celular desiste antes.`);
  if (html.length > 1_500_000) achados.push(`A página tem ${(html.length / 1_000_000).toFixed(1)} MB de HTML: pesada para o 4G.`);
  const ano = Number(html.match(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(\d{4})/i)?.[1]);
  if (ano && ano < new Date().getFullYear() - 1) achados.push(`O rodapé ainda diz ${ano}: parece site abandonado.`);
  return achados;
}

/** Nota de desempenho no celular pelo PageSpeed do Google. null se não respondeu (sem chave, a cota pública costuma acabar: PAGESPEED_CHAVE no .env, grátis no Google Cloud). */
async function notaPageSpeed(url: URL): Promise<number | null> {
  const chave = process.env.PAGESPEED_CHAVE?.trim();
  const api = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?strategy=mobile&category=performance&url=${encodeURIComponent(url.href)}${chave ? `&key=${encodeURIComponent(chave)}` : ""}`;
  const r = await fetch(api, { signal: AbortSignal.timeout(90_000) }).catch(() => null);
  const d = r?.ok ? ((await r.json().catch(() => null)) as { lighthouseResult?: { categories?: { performance?: { score?: number } } } } | null) : null;
  const s = d?.lighthouseResult?.categories?.performance?.score;
  return typeof s === "number" ? Math.round(s * 100) : null;
}

/** Mede o site atual do negócio e grava os erros na linha do tempo. */
export async function diagnosticarSite(negocioId: string, autor: Autor): Promise<string> {
  const n = await db.negocio.findUnique({ where: { id: negocioId }, select: { id: true, nome: true, site: true } });
  if (!n) throw new Error("Negócio não encontrado.");
  if (!n.site) throw new Error("Este negócio não tem site para diagnosticar.");
  const pagina = await baixarPagina(n.site);
  const nota = await notaPageSpeed(pagina.url);
  const achados = checarSite(pagina.html, pagina.url, pagina.ms);
  if (nota !== null && nota < 50) achados.unshift(`Nota ${nota} de 100 na velocidade no celular (PageSpeed do Google).`);
  let texto = achados.length ? achados.map((a) => `• ${a}`).join("\n") : "Nenhum erro básico encontrado.";
  if (achados.length) try {
    const r = await chamarIa({
      sistema: "Você ajuda um vendedor de sites a abordar pequenos negócios. Recebe os problemas medidos no site atual do negócio. Escolha de 3 a 5 que mais custam clientes ao dono e explique cada um numa linha, em português simples, sem jargão e sem exagero. Use só os problemas da lista; não invente outros. Responda só com os itens, um por linha, começando com •.",
      mensagens: [{ papel: "usuario", texto: `Negócio: ${n.nome}\nSite: ${pagina.url.href}\n${nota !== null ? `PageSpeed celular: ${nota}/100\n` : ""}Problemas medidos:\n${texto}` }],
      maxTokens: 800,
      uso: { tipo: "diagnostico", negocioId: n.id },
    });
    if (r.texto.trim()) texto = r.texto.trim();
  } catch (e) {
    if (!(e instanceof ErroIa)) throw e; // sem IA ligada: fica a lista medida
  }
  await registrarEvento({ negocioId: n.id, ...autor, tipo: "DIAGNOSTICO", texto: `Diagnóstico do site ${pagina.url.hostname}${nota !== null ? ` (PageSpeed celular ${nota}/100)` : ""}:\n${texto}` });
  return texto;
}
