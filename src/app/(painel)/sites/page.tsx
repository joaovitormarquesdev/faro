import Link from "next/link";

import { testarAgora } from "@/acoes/clientes";
import { Enviar, Form } from "@/components/cliente";
import { BarrasChecagens, BarrasHorizontais } from "@/components/monitor/barras";
import { CidadeSites } from "@/components/monitor/cidade";
import { MonitoramentoDesligado } from "@/components/monitor/desligado";
import { Aviso, Cabecalho, quando, Vazio } from "@/components/ui";
import { monitoramentoLigado, testeAutomaticoPausado } from "@/lib/config";
import { db } from "@/lib/db";
import { numero, pct, uptimeDosSites } from "@/lib/monitor-leitura";

export const metadata = { title: "Sites" };

const FILTROS = [
  { id: "todos", nome: "Todos" },
  { id: "fora", nome: "Fora do ar" },
  { id: "sem", nome: "Sem monitorar" },
] as const;

/** Cor da disponibilidade, como tomUptime do painel: ≥ 99,5 bom, ≥ 97 atenção, abaixo ruim. */
const tomUptime = (v: number | null) => (v == null ? "text-tinta-3" : v >= 99.5 ? "text-ok" : v >= 97 ? "text-alerta" : "text-erro");

function Status({ s }: { s: { monitorar: boolean; statusAtual: string | null } }) {
  if (!s.monitorar) return <span className="selo">Sem monitorar</span>;
  if (s.statusAtual === "NO_AR") return <span className="selo selo-ok">No ar</span>;
  if (s.statusAtual === "FORA") return <span className="selo selo-erro">Fora do ar</span>;
  return <span className="selo">Ainda não testado</span>;
}

/**
 * Saúde dos sites dos clientes. Mesma disposição de app/(painel)/sites/page.tsx do
 * painel-crm-sites (MIT): números, cidade + "mais lentos", filtros e lista com as
 * últimas checagens; visual do Garimpo.
 */
export default async function Sites({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  if (!(await monitoramentoLigado())) return <MonitoramentoDesligado />;
  const { ver: verBruto } = await searchParams;
  const ver = FILTROS.find((f) => f.id === verBruto)?.id ?? "todos";

  const [sites, ultimaAuto] = await Promise.all([
    db.site.findMany({
      orderBy: { criadoEm: "asc" },
      include: { cliente: { select: { id: true, nome: true } }, checagens: { orderBy: { criadoEm: "desc" }, take: 36, select: { id: true, criadoEm: true, ok: true, http: true, ms: true } } },
    }),
    db.siteChecagem.findFirst({ where: { origem: "agendada" }, orderBy: { criadoEm: "desc" }, select: { criadoEm: true } }),
  ]);
  const monitorados = sites.filter((s) => s.monitorar);
  const up = await uptimeDosSites(monitorados.map((s) => s.id));
  const fora = monitorados.filter((s) => s.statusAtual === "FORA");
  const noAr = monitorados.filter((s) => s.statusAtual === "NO_AR");
  const ups = monitorados.map((s) => up.get(s.id)?.uptime30d).filter((v): v is number => v != null);
  const media30 = ups.length ? Math.round((100 * ups.reduce((a, b) => a + b, 0)) / ups.length) / 100 : null;
  const tempos = monitorados.map((s) => up.get(s.id)?.mediaMs24h).filter((v): v is number => v != null);
  const tempoMedio = tempos.length ? Math.round(tempos.reduce((a, b) => a + b, 0) / tempos.length) : null;
  const pausado = await testeAutomaticoPausado();
  const autoAtivo = !pausado && !!ultimaAuto &&Date.now() - ultimaAuto.criadoEm.getTime() < 20 * 60e3;
  const nome = (s: (typeof sites)[number]) => s.nome || s.dominio || s.url;

  const lista = ver === "fora" ? fora : ver === "sem" ? sites.filter((s) => !s.monitorar) : sites;
  const contagem = { todos: sites.length, fora: fora.length, sem: sites.length - monitorados.length };

  return (
    <>
      <Cabecalho
        sobre="Dinheiro"
        titulo="Sites"
        sub={
          <span className="inline-flex items-baseline gap-2">
            <span className={`relative -top-px size-2 shrink-0 rounded-full ${autoAtivo ? "bg-ok" : "bg-linha-forte"}`} aria-hidden="true" />
            {pausado ? "Teste automático pausado em Conta e sistema" : autoAtivo ? `Teste automático ligado, última rodada ${quando(ultimaAuto!.criadoEm)}` : "Teste automático desligado"}
          </span>
        }
      />

      {!autoAtivo && !pausado && sites.length > 0 && (
        <div className="mb-5">
          <Aviso>{ultimaAuto ? `O último teste automático foi ${quando(ultimaAuto.criadoEm)}.` : "Ainda não houve teste automático."} Para o Garimpo testar os sites sozinho a cada 5 minutos, rode npm run setup e responda “s” no teste automático (ou chame POST /api/v1/sites/checar num cron). Enquanto isso, use Testar agora.</Aviso>
        </div>
      )}

      {sites.length === 0 ? (
        <Vazio icone="atividade" titulo="Nenhum site cadastrado" texto="Cadastre o site na ficha de um cliente. O Garimpo mostra aqui se ele está no ar e quando caiu." acao={<Link href="/clientes" className="btn btn-acao">Ir para Clientes</Link>} />
      ) : (
        <>
          <section className="escalonado mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="caixa hachura p-4 sm:p-5">
              <p className="rotulo">No ar</p>
              <p className="num mt-2 text-[28px] font-medium leading-none text-ok">
                {noAr.length}
                <span className="ml-1.5 font-sans text-[15px] font-normal text-tinta-3">de {monitorados.length}</span>
              </p>
            </div>
            <div className="caixa hachura p-4 sm:p-5">
              <p className="rotulo">Fora do ar</p>
              <p className={`num mt-2 text-[28px] font-medium leading-none ${fora.length ? "text-erro" : ""}`}>{fora.length}</p>
            </div>
            <div className="caixa hachura p-4 sm:p-5">
              <p className="rotulo">Disponibilidade em 30 dias</p>
              <p className={`mt-2 text-[28px] font-medium leading-none ${numero(pct(media30))}`}>{pct(media30)}</p>
            </div>
            <div className="caixa hachura p-4 sm:p-5">
              <p className="rotulo">Tempo médio de resposta</p>
              <p className={`mt-2 text-[28px] font-medium leading-none ${tempoMedio == null ? "text-tinta-3" : "num"}`}>{tempoMedio == null ? "sem dados" : `${tempoMedio} ms`}</p>
            </div>
          </section>

          <section className="caixa overflow-hidden">
            <div className="grid lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
              <div className="border-linha p-4 sm:p-5 lg:border-r">
                <h2 className="text-[16px]">Saúde dos sites</h2>
                <p className="mt-1 text-[13px] text-tinta-3">Cada coluna é um site. Altura: tempo de resposta. Toque para abrir.</p>
                <div className="h-[240px] sm:h-[300px]">
                  <CidadeSites colunas={monitorados.map((s) => ({ id: s.id, nome: nome(s), cliente: s.cliente.nome, status: s.statusAtual === "NO_AR" || s.statusAtual === "FORA" ? s.statusAtual : null, ms: s.ultimoMs }))} />
                </div>
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-tinta-2">
                  <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-ok" aria-hidden="true" />No ar</li>
                  <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-erro" aria-hidden="true" />Fora do ar</li>
                  <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-linha-forte" aria-hidden="true" />Sem checagem</li>
                </ul>
              </div>
              <div className="border-t border-linha p-4 sm:p-5 lg:border-t-0">
                <h2 className="text-[16px]">Mais lentos agora</h2>
                <div className="mt-4">
                  <BarrasHorizontais
                    titulo="Sites mais lentos"
                    itens={[...noAr]
                      .sort((a, b) => (b.ultimoMs ?? 0) - (a.ultimoMs ?? 0))
                      .slice(0, 5)
                      .map((s) => ({ rotulo: nome(s), valor: s.ultimoMs ?? 0, texto: `${s.ultimoMs ?? 0} ms`, tom: (s.ultimoMs ?? 0) > 800 ? ("erro" as const) : ("acao" as const) }))}
                  />
                </div>
                {fora.length > 0 && (
                  <div className="mt-5 rounded-xl bg-erro-suave px-3 py-2.5 text-[13.5px] text-erro">
                    <p className="font-medium">Fora do ar agora</p>
                    <ul className="mt-1 flex flex-col gap-0.5">
                      {fora.map((s) => (
                        <li key={s.id}>
                          <Link href={`/sites/${s.id}`} className="underline underline-offset-2">{nome(s)}</Link>: {s.ultimoErro ?? "sem resposta"}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </section>

          <nav aria-label="Filtrar sites" className="mb-4 mt-6 flex flex-wrap gap-1.5">
            {FILTROS.map((f) => (
              <Link key={f.id} href={f.id === "todos" ? "/sites" : `/sites?ver=${f.id}`} aria-current={ver === f.id ? "page" : undefined} className={`btn btn-sm ${ver === f.id ? "btn-acao" : "btn-linha"}`}>
                {f.nome} <span className="num opacity-70">{contagem[f.id]}</span>
              </Link>
            ))}
          </nav>

          {lista.length === 0 ? (
            <Vazio icone="escudo" titulo="Nada nesta lista" texto="Nenhum site se encaixa neste filtro agora." />
          ) : (
            <ul className="caixa divide-y divide-linha">
              {lista.map((s) => {
                const u = up.get(s.id);
                return (
                  <li key={s.id} className="grid gap-x-6 gap-y-3 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.3fr)_auto] lg:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/sites/${s.id}`} className="-my-2.5 truncate py-2.5 font-semibold hover:underline">
                          {nome(s)}
                        </Link>
                        <Status s={s} />
                      </div>
                      <p className="mt-0.5 truncate text-[13px] text-tinta-3">
                        <Link href={`/clientes/${s.cliente.id}`} className="hover:text-tinta hover:underline">{s.cliente.nome}</Link> ·{" "}
                        <a href={s.url} target="_blank" rel="noopener noreferrer" className="hover:text-tinta hover:underline">
                          {s.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                        </a>
                      </p>
                      {s.monitorar && s.statusAtual === "FORA" && s.ultimoErro && <p className="mt-1 text-[13px] text-erro">{s.ultimoErro}</p>}
                    </div>

                    {s.monitorar ? (
                      <div className="min-w-0">
                        <BarrasChecagens checagens={[...s.checagens].reverse()} total={36} altura={24} />
                        <dl className="mt-2 grid grid-cols-4 gap-2 text-[12px]">
                          <div>
                            <dt className="text-tinta-3">Resposta</dt>
                            <dd className={`font-medium ${s.ultimoMs != null ? "num" : "text-tinta-3"}`}>{s.ultimoMs != null ? `${s.ultimoMs} ms` : "sem"}</dd>
                          </div>
                          {(
                            [
                              ["24 h", u?.uptime24h ?? null],
                              ["7 dias", u?.uptime7d ?? null],
                              ["30 dias", u?.uptime30d ?? null],
                            ] as const
                          ).map(([r, v]) => (
                            <div key={r}>
                              <dt className="text-tinta-3">{r}</dt>
                              <dd className={`font-medium ${numero(pct(v))} ${tomUptime(v)}`}>{pct(v)}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    ) : (
                      <p className="text-[13px] text-tinta-3">Monitoramento desligado para este site. Ligue em Editar, na ficha do cliente.</p>
                    )}

                    <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-end">
                      <span className="text-[12px] text-tinta-3">{s.ultimaChecagemEm ? `Checado ${quando(s.ultimaChecagemEm)}` : "Nunca checado"}</span>
                      {s.monitorar && (
                        <Form acao={testarAgora.bind(null, s.id)} className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-[12px]">
                          <Enviar className="btn btn-linha btn-sm" pendente="Testando…">Testar agora</Enviar>
                        </Form>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </>
  );
}
