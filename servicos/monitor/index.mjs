/**
 * Monitor do Garimpo: a cada MONITOR_MINUTOS (padrão 5) pede ao sistema para testar
 * todos os sites dos clientes (POST /api/v1/sites/checar com o MONITOR_TOKEN).
 * Quem testa é o próprio Garimpo; este processo só marca a hora. Sem dependências.
 *
 * Na Vercel não precisa deste serviço: um Vercel Cron chamando a mesma rota faz o mesmo.
 */
import { existsSync, readFileSync } from "node:fs";

function lerEnv(arquivo) {
  const env = {};
  if (!existsSync(arquivo)) return env;
  for (const l of readFileSync(arquivo, "utf8").split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m) env[m[1]] = m[2];
  }
  return env;
}

const env = { ...lerEnv(new URL(".env", import.meta.url)), ...process.env };
const URL_APP = (env.MONITOR_APP_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
const TOKEN = env.MONITOR_TOKEN?.trim();
const MINUTOS = Math.min(60, Math.max(1, Number(env.MONITOR_MINUTOS) || 5));

if (!TOKEN) {
  console.log("Sem MONITOR_TOKEN: rode npm run setup e ligue o monitoramento. Saindo.");
  process.exit(0);
}

const hora = () => new Date().toLocaleTimeString("pt-BR");
let rodando = false;

async function rodada() {
  if (rodando) return; // a anterior ainda não acabou (muitos sites lentos)
  rodando = true;
  try {
    const r = await fetch(`${URL_APP}/api/v1/sites/checar`, { method: "POST", headers: { Authorization: `Bearer ${TOKEN}` }, signal: AbortSignal.timeout(280_000) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) console.log(`${hora()} ✗ ${r.status} ${d.mensagem ?? ""}`);
    else if (d.pausado) console.log(`${hora()} · pausado em Conta e sistema, nada testado`);
    else console.log(`${hora()} ✓ ${d.checados} sites: ${d.noAr} no ar, ${d.fora} fora${d.mudaram?.length ? ` · ${d.mudaram.length} mudaram` : ""}`);
  } catch (e) {
    console.log(`${hora()} ✗ sistema não respondeu em ${URL_APP} (${e instanceof Error ? e.message : e}). Tento de novo na próxima.`);
  } finally {
    rodando = false;
  }
}

console.log(`Monitor: testa os sites a cada ${MINUTOS} min em ${URL_APP}`);
setTimeout(rodada, 15_000); // dá tempo do sistema subir junto (npm run tudo)
setInterval(rodada, MINUTOS * 60_000);
