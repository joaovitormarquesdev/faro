/**
 * "Saúde dos sites": uma coluna por site em perspectiva isométrica, em SVG no servidor.
 * Portado do painel-crm-sites (MIT): sites/CidadeIsometrica.tsx e sites/tipos.ts.
 * Altura = tempo de resposta; cor = estado; fora do ar fica na frente com um alerta.
 * (A versão 3D do painel usa three.js, que o Garimpo não tem.)
 */
export type ColunaSite = { id: string; nome: string; cliente: string; status: "NO_AR" | "FORA" | null; ms: number | null };

const ALTURA_FORA = 0.5;
const alturaColuna = (c: ColunaSite, maxMs: number) => (c.status === "FORA" ? ALTURA_FORA : c.ms == null ? 0.08 : Math.min(1, 0.2 + (c.ms / Math.max(maxMs, 1)) * 0.8));
const ordenar = (cs: ColunaSite[]) => [...cs].sort((a, b) => (b.status === "FORA" ? -1 : b.ms ?? 0) - (a.status === "FORA" ? -1 : a.ms ?? 0));
const maiorTempo = (cs: ColunaSite[]) => Math.max(...cs.map((c) => c.ms ?? 0), 300);
const COR = { NO_AR: "#2fb673", FORA: "#ec4f4f", nenhum: "#8b909a" } as const;
const COR_ROTULO_FORA = "#c62f2f";
const cor = (c: ColunaSite) => (c.status === "NO_AR" ? COR.NO_AR : c.status === "FORA" ? COR.FORA : COR.nenhum);
function grade(n: number) {
  const lado = Math.max(1, Math.ceil(Math.sqrt(n)));
  return { lado, pos: (i: number) => ({ col: i % lado, lin: Math.floor(i / lado) }) };
}

export function CidadeSites({ colunas }: { colunas: ColunaSite[] }) {
  const { lado, pos } = grade(colunas.length);
  const maxMs = maiorTempo(colunas);
  const L = 34;
  const A = 17;
  const H = 120;
  const W = lado * L * 2 + 40;
  const ALT = lado * A * 2 + H + 64;
  const ox = W / 2;
  const oy = H + 48;
  const ordem = ordenar(colunas).map((c, i) => ({ c, ...pos(i) })).sort((a, b) => a.col + a.lin - (b.col + b.lin));
  return (
    <svg viewBox={`0 0 ${W} ${ALT}`} className="mx-auto block h-full max-h-[320px] w-full" role="img" aria-label="Colunas dos sites: altura é o tempo de resposta, cor é o estado">
      {Array.from({ length: lado }).flatMap((_, lin) =>
        Array.from({ length: lado }).map((__, col) => {
          const x = ox + (col - lin) * L;
          const y = oy + (col + lin) * A;
          return <polygon key={`p${col}-${lin}`} points={`${x},${y} ${x + L},${y + A} ${x},${y + 2 * A} ${x - L},${y + A}`} fill="var(--color-rebaixo)" stroke="var(--color-linha)" strokeWidth="1" />;
        }),
      )}
      {ordem.map(({ c, col, lin }) => {
        const h = alturaColuna(c, maxMs) * H;
        const x = ox + (col - lin) * L;
        const y = oy + (col + lin) * A + A;
        const l = L * 0.58;
        const a = A * 0.58;
        const k = cor(c);
        const fora = c.status === "FORA";
        return (
          <a key={c.id} href={`/sites/${c.id}`}>
            <title>{`${c.nome} (${c.cliente}): ${fora ? "fora do ar" : c.ms != null ? `${c.ms} ms` : "sem checagem"}`}</title>
            {fora && <ellipse cx={x} cy={y} rx={L * 0.95} ry={A * 0.95} fill="none" stroke={COR.FORA} strokeWidth="3" />}
            <polygon points={`${x - l},${y} ${x},${y + a} ${x},${y + a - h} ${x - l},${y - h}`} fill={k} opacity="0.78" />
            <polygon points={`${x + l},${y} ${x},${y + a} ${x},${y + a - h} ${x + l},${y - h}`} fill={k} opacity="0.58" />
            <polygon points={`${x},${y - a - h} ${x + l},${y - h} ${x},${y + a - h} ${x - l},${y - h}`} fill={k} />
            {/* Alerta redondo (não um selo largo): cabe mesmo com colunas vizinhas fora do ar. */}
            {fora && (
              <g aria-hidden="true">
                <circle cx={x} cy={y - h - a - 16} r="10" fill={COR_ROTULO_FORA} stroke="var(--color-superficie)" strokeWidth="2" />
                <text x={x} y={y - h - a - 12} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">
                  !
                </text>
              </g>
            )}
          </a>
        );
      })}
    </svg>
  );
}
