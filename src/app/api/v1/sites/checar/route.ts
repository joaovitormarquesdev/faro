import { timingSafeEqual } from "node:crypto";

import { erro, ok, rota } from "@/lib/api";
import { monitoramentoLigado, testeAutomaticoPausado } from "@/lib/config";
import { checarTodos } from "@/lib/monitor";

export const dynamic = "force-dynamic";
// Até 5 sites por vez, 10 s cada (2 tentativas): dá folga para listas grandes.
export const maxDuration = 300;

/** Bearer igual ao MONITOR_TOKEN do .env (o serviço servicos/monitor e crons usam este). */
function tokenDoMonitor(req: Request) {
  const esperado = process.env.MONITOR_TOKEN?.trim();
  const veio = req.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/)?.[1];
  if (!esperado || !veio) return false;
  const a = Buffer.from(veio);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function rodada() {
  if (!(await monitoramentoLigado())) return erro(409, "monitoramento_desligado", "O monitoramento está desligado. Ligue no npm run setup.");
  // Pausado em Conta → Sistema: o serviço continua chamando, mas nada é testado.
  if (await testeAutomaticoPausado()) return ok({ pausado: true, checados: 0 });
  return ok(await checarTodos());
}

const comChave = rota(async () => rodada());

/** Testa todos os sites monitorados agora e apaga checagens com mais de 31 dias. */
export async function POST(req: Request, ctx: { params: Promise<Record<string, string>> }) {
  if (tokenDoMonitor(req)) return rodada();
  return comChave(req, ctx);
}
