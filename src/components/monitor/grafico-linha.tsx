"use client";
/**
 * Gráfico de linha do tempo de resposta. Portado do GraficoLinha do kit de gráficos do
 * painel-crm-sites (src/components/graficos/kit.tsx, MIT): SVG próprio, dica com toque,
 * tabela oculta para leitor de tela. Sem a animação GSAP (o Garimpo não tem essa dependência).
 */
import { useId, useState } from "react";

export type Ponto = { rotulo: string; valor: number | null; texto: string; alerta?: boolean; detalhe?: string };

const ms = (v: number) => `${Math.round(v).toLocaleString("pt-BR")} ms`;

/** Passo "redondo" para a grade (500, 1.000, 2.500...). */
function passoRedondo(max: number, linhas = 2) {
  const alvo = max / linhas;
  const base = 10 ** Math.floor(Math.log10(Math.max(alvo, 1)));
  for (const m of [1, 2, 2.5, 5, 10]) if (base * m >= alvo) return base * m;
  return base * 10;
}

export function GraficoLinha({ pontos, altura = 180, titulo, rotulosEixoX }: { pontos: Ponto[]; altura?: number; titulo: string; rotulosEixoX?: string[] }) {
  const id = useId().replace(/:/g, "");
  const [foco, setFoco] = useState<number | null>(null);
  const valores = pontos.map((p) => p.valor).filter((v): v is number => v != null);
  const max = Math.max(...valores, 1);
  const passo = passoRedondo(max);
  const topo = Math.ceil(max / passo) * passo;
  const W = 1000;
  const H = 300;
  const x = (i: number) => (pontos.length <= 1 ? W / 2 : (i / (pontos.length - 1)) * W);
  const y = (v: number) => H - (v / topo) * H;

  // segmentos contínuos (valor null interrompe a linha)
  const segmentos: number[][] = [];
  let atual: number[] = [];
  pontos.forEach((p, i) => {
    if (p.valor == null) {
      if (atual.length) segmentos.push(atual);
      atual = [];
    } else atual.push(i);
  });
  if (atual.length) segmentos.push(atual);
  const caminho = (seg: number[]) => seg.map((i, k) => `${k ? "L" : "M"}${x(i).toFixed(1)},${y(pontos[i].valor!).toFixed(1)}`).join("");
  const area = (seg: number[]) => `${caminho(seg)}L${x(seg[seg.length - 1]).toFixed(1)},${H}L${x(seg[0]).toFixed(1)},${H}Z`;

  const mover = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = (e.clientX - r.left) / r.width;
    setFoco(Math.max(0, Math.min(pontos.length - 1, Math.round(f * (pontos.length - 1)))));
  };
  const linhas = [0, 0.5, 1].map((f) => topo * f);

  return (
    <figure className="m-0">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <div className="relative w-[56px] text-right text-[11px] text-tinta-3" style={{ height: altura }} aria-hidden="true">
          {linhas.map((v) => (
            <span key={v} className="num absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${100 - (v / topo) * 100}%` }}>
              {v === 0 ? "0" : ms(v)}
            </span>
          ))}
        </div>
        <div className="relative touch-pan-y" style={{ height: altura }} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setFoco(null)}>
          {linhas.map((v) => (
            <span key={v} aria-hidden="true" className={`absolute inset-x-0 border-t ${v === 0 ? "border-linha-forte" : "border-dashed border-linha"}`} style={{ top: `${100 - (v / topo) * 100}%` }} />
          ))}
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id={`g-${id}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--color-acao)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--color-acao)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {segmentos.map((s, k) => (
              <path key={`a${k}`} d={area(s)} fill={`url(#g-${id})`} />
            ))}
            {segmentos.map((s, k) =>
              s.length > 1 ? <path key={`l${k}`} d={caminho(s)} fill="none" stroke="var(--color-acao)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" /> : null,
            )}
            {pontos.map((p, i) => (p.alerta ? <rect key={`f${i}`} x={x(i) - 3} y={H - 14} width="6" height="14" rx="2" fill="var(--color-erro)" /> : null))}
            {foco != null && <line x1={x(foco)} x2={x(foco)} y1="0" y2={H} stroke="var(--color-tinta-3)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
          </svg>
          {/* ponto solto (vizinhos sem checagem): a linha não aparece, então vira bolinha */}
          {pontos.map((p, i) =>
            p.valor != null && pontos[i - 1]?.valor == null && pontos[i + 1]?.valor == null ? (
              <span key={`p${i}`} aria-hidden="true" className="pointer-events-none absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-acao" style={{ left: `${(x(i) / W) * 100}%`, top: `${(y(p.valor) / H) * 100}%` }} />
            ) : null,
          )}
          {foco != null && pontos[foco].valor != null && (
            <span className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-superficie bg-acao" style={{ left: `${(x(foco) / W) * 100}%`, top: `${(y(pontos[foco].valor!) / H) * 100}%` }} aria-hidden="true" />
          )}
          {foco != null && (
            <div role="status" className="pointer-events-none absolute bottom-full z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-[8px] bg-tinta px-2.5 py-1.5 text-[12px] leading-tight text-fundo shadow-lg" style={{ left: `${Math.min(88, Math.max(12, (x(foco) / W) * 100))}%` }}>
              <span className="font-medium">{pontos[foco].rotulo}</span>: <span className="num">{pontos[foco].texto}</span>
              {pontos[foco].detalhe && <span className="block text-[11px] opacity-75">{pontos[foco].detalhe}</span>}
            </div>
          )}
        </div>
        <span />
        {rotulosEixoX && (
          <div className="mt-2 flex justify-between text-[11px] text-tinta-3" aria-hidden="true">
            {rotulosEixoX.map((r, i) => (
              <span key={i}>{r}</span>
            ))}
          </div>
        )}
      </div>
      <div className="sr-only">
        <table>
          <caption>{titulo}</caption>
          <thead>
            <tr>
              <th>Período</th>
              <th>Valor</th>
            </tr>
          </thead>
          <tbody>
            {pontos.map((p, i) => (
              <tr key={i}>
                <td>{p.rotulo}</td>
                <td>{p.texto}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
