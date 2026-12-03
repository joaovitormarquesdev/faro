/**
 * Faixas do monitoramento, desenhadas no servidor (sem JavaScript). Portadas do
 * painel-crm-sites (MIT): graficos/BarrasChecagens.tsx e graficos/LinhaIncidentes.tsx.
 */
import { dataHora } from "@/components/ui";
import { duracao } from "@/lib/monitor-leitura";

type Checagem = { id: string; criadoEm: Date; ok: boolean; http: number | null; ms: number | null };

/** Últimas checagens, da mais antiga (esquerda) à mais nova. Altura = tempo; vermelho cheio = fora do ar. */
export function BarrasChecagens({ checagens, total = 36, altura = 28, className = "" }: { checagens: Checagem[]; total?: number; altura?: number; className?: string }) {
  const lista = checagens.slice(-total);
  const vazios = Math.max(0, total - lista.length);
  const maxMs = Math.max(...lista.filter((c) => c.ok).map((c) => c.ms ?? 0), 400);
  const fora = lista.filter((c) => !c.ok).length;
  return (
    <div className={className}>
      <div className="flex items-end gap-[2px]" style={{ height: altura }} role="img" aria-label={lista.length ? `Últimas ${lista.length} checagens: ${lista.length - fora} no ar, ${fora} fora do ar` : "Ainda sem checagens"}>
        {Array.from({ length: vazios }).map((_, i) => (
          <span key={`v${i}`} className="h-[3px] flex-1 rounded-full bg-linha" />
        ))}
        {lista.map((c) => (
          <span
            key={c.id}
            title={`${dataHora(c.criadoEm)}: ${c.ok ? `no ar, ${c.ms} ms (HTTP ${c.http})` : `fora do ar${c.http ? ` (HTTP ${c.http})` : ""}`}`}
            className={`flex-1 rounded-t-[2px] ${c.ok ? "bg-ok opacity-70 hover:opacity-100" : "bg-erro"}`}
            style={{ height: c.ok ? `${Math.max(18, Math.min(100, ((c.ms ?? 0) / maxMs) * 100))}%` : "100%" }}
          />
        ))}
      </div>
    </div>
  );
}

/** Últimos N dias: verde = no ar, vermelho = cada queda. */
export function LinhaIncidentes({ incidentes, dias = 30, agora }: { incidentes: { id: string; inicioEm: Date; fimEm: Date | null; erro: string | null }[]; dias?: number; agora: Date }) {
  const fim = agora.getTime();
  const ini = fim - dias * 86400000;
  const pos = (t: number) => Math.min(100, Math.max(0, ((t - ini) / (fim - ini)) * 100));
  const trechos = incidentes.map((i) => ({ ...i, a: pos(i.inicioEm.getTime()), b: pos(i.fimEm ? i.fimEm.getTime() : fim) })).filter((t) => t.b > 0);
  const marcas = [dias, Math.round((dias * 2) / 3), Math.round(dias / 3), 0];
  return (
    <figure className="m-0">
      <div className="relative h-7 overflow-hidden rounded-[6px] bg-ok/25" role="img" aria-label={`Últimos ${dias} dias: ${trechos.length ? `${trechos.length} quedas` : "nenhuma queda"}`}>
        {trechos.map((t) => (
          <span key={t.id} title={`${dataHora(t.inicioEm)}: fora por ${duracao(t.inicioEm, t.fimEm)}${t.erro ? ` (${t.erro})` : ""}`} className="absolute inset-y-0 bg-erro" style={{ left: `${t.a}%`, width: `max(3px, ${t.b - t.a}%)` }} />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-tinta-3" aria-hidden="true">
        {marcas.map((d) => (
          <span key={d}>{d === 0 ? "hoje" : `há ${d} dias`}</span>
        ))}
      </div>
    </figure>
  );
}

export type BarraH = { rotulo: string; valor: number; texto: string; tom?: "acao" | "ok" | "erro" };

/** Barras deitadas ("Mais lentos agora"). Portada de graficos/kit.tsx BarrasHorizontais do painel, sem gsap. */
export function BarrasHorizontais({ itens, titulo }: { itens: BarraH[]; titulo: string }) {
  const max = Math.max(...itens.map((i) => i.valor), 1);
  const cor = { acao: "bg-acao", ok: "bg-ok", erro: "bg-erro" };
  if (!itens.length) return <p className="text-[13px] text-tinta-3">Nenhum site no ar agora.</p>;
  return (
    <figure className="m-0">
      <ul className="flex flex-col gap-2.5" aria-hidden="true">
        {itens.map((i) => (
          <li key={i.rotulo} className="grid grid-cols-[minmax(76px,auto)_minmax(0,1fr)_auto] items-center gap-3 text-[13px]">
            <span className="max-w-[16ch] truncate text-tinta-2">{i.rotulo}</span>
            <span className="h-2 overflow-hidden rounded-full bg-rebaixo">
              <span className={`block h-full rounded-full ${cor[i.tom ?? "acao"]}`} style={{ width: `${i.valor > 0 ? Math.max(2, (i.valor / max) * 100) : 0}%` }} />
            </span>
            <span className="num text-right font-medium">{i.texto}</span>
          </li>
        ))}
      </ul>
      <table className="sr-only">
        <caption>{titulo}</caption>
        <tbody>
          {itens.map((i) => (
            <tr key={i.rotulo}>
              <th scope="row">{i.rotulo}</th>
              <td>{i.texto}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
