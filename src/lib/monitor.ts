import "server-only";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import { db } from "@/lib/db";

/**
 * Monitoramento dos sites dos clientes. Regra portada do painel-crm-sites (MIT):
 * src/lib/monitor.ts e supabase/functions/monitorar — até 10 s, segue redirecionamento,
 * HTTP abaixo de 400 = no ar, e testa de novo antes de dizer que caiu.
 * O que o painel fazia no gatilho do banco (site_check_registrado) está em registrarChecagem.
 *
 * A mais: nunca abre endereço da rede interna (loopback, privada, link-local), nem
 * depois de um redirecionamento. Sem isso, cadastrar "http://127.0.0.1:3000" faria o
 * servidor do Garimpo abrir a si mesmo ou a rede onde está (SSRF; achado R7 da revisão).
 */

export const TIMEOUT_MS = 10_000;
const MAX_REDIRECIONAMENTOS = 5;
const ESPERA_SEGUNDA_TENTATIVA_MS = 2000;
const AGENTE = "GarimpoMonitor/1.0 (+checagem de disponibilidade)";

export type ResultadoChecagem = { ok: boolean; http: number | null; ms: number | null; erro: string | null };

class EnderecoBloqueado extends Error {}

/** IP que não pode ser aberto: loopback, privado, link-local, CGNAT, multicast, reservado. */
export function ipInterno(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || // CGNAT
      (a === 169 && b === 254) || // link-local (inclui metadados de nuvem)
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  if (v === 6) {
    const x = ip.toLowerCase();
    if (x === "::" || x === "::1") return true;
    const v4 = x.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (v4) return ipInterno(v4[1]);
    return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(x);
  }
  return true;
}

/** Confere o host antes de abrir: resolve o DNS e recusa se algum IP for interno. */
async function conferirHost(url: URL) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (/^localhost$|\.localhost$|\.local$|\.internal$/i.test(host)) throw new EnderecoBloqueado();
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map((r) => r.address);
  if (!ips.length || ips.some(ipInterno)) throw new EnderecoBloqueado();
}

export function traduzirErro(e: unknown): string {
  if (e instanceof EnderecoBloqueado) return "Endereço da rede interna: não é verificado";
  const nome = e instanceof Error ? e.name : "";
  const texto = e instanceof Error ? `${e.message} ${String((e as { cause?: unknown }).cause ?? "")}` : String(e);
  if (nome === "TimeoutError" || nome === "AbortError") return `Sem resposta em ${TIMEOUT_MS / 1000} s`;
  if (/dns|ENOTFOUND|getaddrinfo|lookup address|EAI_AGAIN/i.test(texto)) return "Endereço não encontrado (DNS)";
  if (/certificate|cert|ssl|tls/i.test(texto)) return "Certificado de segurança (SSL) inválido";
  if (/refused|ECONNREFUSED/i.test(texto)) return "Conexão recusada pelo servidor";
  if (/reset|ECONNRESET|closed/i.test(texto)) return "Conexão interrompida";
  return `Falha de conexão: ${texto}`.slice(0, 300);
}

/** Uma tentativa. Redirecionamento seguido à mão, conferindo cada destino. */
export async function checarUmaVez(endereco: string): Promise<ResultadoChecagem> {
  const inicio = performance.now();
  const sinal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    let url = new URL(endereco);
    for (let i = 0; ; i++) {
      if (!["http:", "https:"].includes(url.protocol)) throw new EnderecoBloqueado();
      await conferirHost(url);
      const res = await fetch(url, { method: "GET", redirect: "manual", cache: "no-store", signal: sinal, headers: { "User-Agent": AGENTE, Accept: "text/html,*/*" } });
      await res.body?.cancel();
      const destino = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && destino) {
        if (i >= MAX_REDIRECIONAMENTOS) return { ok: false, http: res.status, ms: Math.round(performance.now() - inicio), erro: "Redirecionamentos demais" };
        url = new URL(destino, url);
        continue;
      }
      const ms = Math.round(performance.now() - inicio);
      return { ok: res.status < 400, http: res.status, ms, erro: res.status < 400 ? null : `HTTP ${res.status}` };
    }
  } catch (e) {
    return { ok: false, http: null, ms: null, erro: traduzirErro(e) };
  }
}

/** Antes de dizer que caiu, tenta de novo uma vez (evita alarme falso por um soluço de rede). */
export async function checar(endereco: string, espera = ESPERA_SEGUNDA_TENTATIVA_MS): Promise<ResultadoChecagem> {
  const primeira = await checarUmaVez(endereco);
  if (primeira.ok || primeira.erro === traduzirErro(new EnderecoBloqueado())) return primeira;
  await new Promise((r) => setTimeout(r, espera));
  return checarUmaVez(endereco);
}

/**
 * Grava a checagem, atualiza o estado do site e abre/fecha a queda.
 * Mesma regra do gatilho site_check_registrado do painel.
 */
export async function registrarChecagem(siteId: string, r: ResultadoChecagem, origem: "agendada" | "manual", quando = new Date()) {
  const novo = r.ok ? "NO_AR" : "FORA";
  return db.$transaction(async (tx) => {
    const site = await tx.site.findUnique({ where: { id: siteId }, select: { statusAtual: true, statusMudouEm: true } });
    if (!site) return null;
    const checagem = await tx.siteChecagem.create({ data: { siteId, criadoEm: quando, ok: r.ok, http: r.http, ms: r.ms, erro: r.erro?.slice(0, 300) ?? null, origem } });
    const mudou = site.statusAtual !== novo;
    await tx.site.update({
      where: { id: siteId },
      data: { statusAtual: novo, ultimoHttp: r.http, ultimoMs: r.ms, ultimoErro: r.erro, ultimaChecagemEm: quando, statusMudouEm: mudou ? quando : site.statusMudouEm },
    });
    if (novo === "FORA" && site.statusAtual !== "FORA") {
      const aberto = await tx.siteIncidente.findFirst({ where: { siteId, fimEm: null }, select: { id: true } });
      if (!aberto) await tx.siteIncidente.create({ data: { siteId, inicioEm: quando, http: r.http, erro: r.erro } });
    } else if (novo === "NO_AR") {
      await tx.siteIncidente.updateMany({ where: { siteId, fimEm: null }, data: { fimEm: quando } });
    }
    return { checagem, mudou, antes: site.statusAtual, agora: novo };
  });
}

/** Checa um site agora (botão "Testar agora" e API) e grava. */
export async function testarSite(siteId: string) {
  const s = await db.site.findUnique({ where: { id: siteId }, select: { url: true } });
  if (!s) return null;
  const r = await checar(s.url);
  await registrarChecagem(siteId, r, "manual");
  return r;
}
