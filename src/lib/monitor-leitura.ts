import { db } from "@/lib/db";

/**
 * Leituras para as telas do monitoramento. Refazem em TypeScript as funções SQL do
 * painel-crm-sites (MIT) — serie_resposta (0006_graficos.sql) e sites_uptime
 * (0004_monitoramento.sql) — para valer igual em SQLite e Postgres.
 */

export type Periodo = "24h" | "7d" | "30d";
export const PERIODOS: Periodo[] = ["24h", "7d", "30d"];
const JANELA: Record<Periodo, number> = { "24h": 24 * 3600e3, "7d": 7 * 86400e3, "30d": 30 * 86400e3 };
/** Tamanho de cada ponto do gráfico, como no painel: 15 min, 2 h, 6 h. */
const PASSO: Record<Periodo, number> = { "24h": 15 * 60e3, "7d": 2 * 3600e3, "30d": 6 * 3600e3 };

export type Faixa = { faixa: Date; mediaMs: number | null; total: number; falhas: number };

/** Pontos do gráfico de tempo de resposta (média só das checagens no ar). */
export function serieResposta(checagens: { criadoEm: Date; ok: boolean; ms: number | null }[], periodo: Periodo, agora = new Date()): Faixa[] {
  const passo = PASSO[periodo];
  const fim = Math.floor(agora.getTime() / passo) * passo;
  const ini = Math.floor((agora.getTime() - JANELA[periodo]) / passo) * passo;
  const mapa = new Map<number, { soma: number; okN: number; total: number; falhas: number }>();
  for (let t = ini; t <= fim; t += passo) mapa.set(t, { soma: 0, okN: 0, total: 0, falhas: 0 });
  for (const c of checagens) {
    const t = Math.floor(c.criadoEm.getTime() / passo) * passo;
    const f = mapa.get(t);
    if (!f) continue;
    f.total++;
    if (c.ok && c.ms != null) {
      f.soma += c.ms;
      f.okN++;
    }
    if (!c.ok) f.falhas++;
  }
  return [...mapa.entries()].map(([t, f]) => ({ faixa: new Date(t), mediaMs: f.okN ? Math.round(f.soma / f.okN) : null, total: f.total, falhas: f.falhas }));
}

export type Uptime = { uptime24h: number | null; uptime7d: number | null; uptime30d: number | null; mediaMs24h: number | null; checagens24h: number };

/** Disponibilidade em % (null = sem checagem no período), por site. */
export async function uptimeDosSites(siteIds: string[], agora = new Date()): Promise<Map<string, Uptime>> {
  const desde = new Date(agora.getTime() - JANELA["30d"]);
  const cs = siteIds.length ? await db.siteChecagem.findMany({ where: { siteId: { in: siteIds }, criadoEm: { gte: desde } }, select: { siteId: true, criadoEm: true, ok: true, ms: true } }) : [];
  const saida = new Map<string, Uptime>();
  for (const id of siteIds) {
    const doSite = cs.filter((c) => c.siteId === id);
    const pct = (ms: number) => {
      const j = doSite.filter((c) => c.criadoEm.getTime() > agora.getTime() - ms);
      return j.length ? Math.round((10000 * j.filter((c) => c.ok).length) / j.length) / 100 : null;
    };
    const d24 = doSite.filter((c) => c.criadoEm.getTime() > agora.getTime() - JANELA["24h"]);
    const okMs = d24.filter((c) => c.ok && c.ms != null);
    saida.set(id, {
      uptime24h: pct(JANELA["24h"]),
      uptime7d: pct(JANELA["7d"]),
      uptime30d: pct(JANELA["30d"]),
      mediaMs24h: okMs.length ? Math.round(okMs.reduce((s, c) => s + (c.ms ?? 0), 0) / okMs.length) : null,
      checagens24h: d24.length,
    });
  }
  return saida;
}

/** "2 h 5 min", "12 min" (como duracao do painel). */
export function duracao(inicio: Date, fim: Date | null = null) {
  const min = Math.max(1, Math.round(((fim ?? new Date()).getTime() - inicio.getTime()) / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h} h ${min % 60} min`;
  return `${Math.floor(h / 24)} dias`;
}

/** Classe da fonte: mono só para número ("sem dados" fica na fonte do texto, como no resto do Garimpo). */
export const numero = (texto: string) => (/^[0-9]/.test(texto) ? "num" : "text-tinta-3");

export const pct = (v: number | null) => (v == null ? "sem dados" : `${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`);
