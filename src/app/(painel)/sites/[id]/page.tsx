import Link from "next/link";
import { notFound } from "next/navigation";

import { testarAgora } from "@/acoes/clientes";
import { Enviar, Form } from "@/components/cliente";
import { BarrasChecagens, LinhaIncidentes } from "@/components/monitor/barras";
import { MonitoramentoDesligado } from "@/components/monitor/desligado";
import { GraficoLinha } from "@/components/monitor/grafico-linha";
import { monitoramentoLigado } from "@/lib/config";
import { Caixa, dataHora, quando } from "@/components/ui";
import { db } from "@/lib/db";
import { brl } from "@/lib/etapas";
import { duracao, numero, pct, PERIODOS, serieResposta, uptimeDosSites, type Periodo } from "@/lib/monitor-leitura";

export const metadata = { title: "Site" };

const NOME_PERIODO: Record<Periodo, string> = { "24h": "24 horas", "7d": "7 dias", "30d": "30 dias" };

/** Página do site: portada de app/(painel)/sites/[id]/page.tsx do painel-crm-sites. */
export default async function Site({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ periodo?: string }> }) {
  if (!(await monitoramentoLigado())) return <MonitoramentoDesligado />;
  const { id } = await params;
  const sp = await searchParams;
  const periodo = PERIODOS.find((p) => p === sp.periodo) ?? "24h";
  const agora = new Date();
  const s = await db.site.findUnique({
    where: { id },
    include: {
      cliente: { select: { id: true, nome: true } },
      checagens: { where: { criadoEm: { gte: new Date(agora.getTime() - 30 * 86400e3) } }, orderBy: { criadoEm: "asc" }, select: { id: true, criadoEm: true, ok: true, http: true, ms: true } },
      incidentes: { orderBy: { inicioEm: "desc" }, take: 30 },
    },
  });
  if (!s) notFound();
  const u = (await uptimeDosSites([id], agora)).get(id);
  const serie = serieResposta(s.checagens, periodo, agora);
  const hora = (d: Date) => (periodo === "24h" ? d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : dataHora(d));
  const ultimas = s.checagens.slice(-96);

  const info: [string, React.ReactNode][] = [
    ["Cliente", <Link key="c" href={`/clientes/${s.cliente.id}`} className="link font-medium">{s.cliente.nome}</Link>],
    ["Hospedagem", s.plataforma || "não informada"],
    ["Domínio", s.dominio || "não informado"],
    ["Entregue em", s.entregueEm ? s.entregueEm.toLocaleDateString("pt-BR", { timeZone: "UTC" }) : "não informado"],
    ["Implantação", s.valorImplantacao != null ? brl(s.valorImplantacao) : "sem valor"],
  ];

  return (
    <>
      <Link href="/sites" className="mb-5 inline-flex items-center gap-1 text-[13px] font-medium text-tinta-3 hover:text-tinta">
        ← Sites
      </Link>
      <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[28px] leading-tight sm:text-[32px]">{s.nome || s.dominio || s.url}</h1>
            {!s.monitorar ? <span className="selo">Sem monitorar</span> : s.statusAtual === "NO_AR" ? <span className="selo selo-ok">No ar</span> : s.statusAtual === "FORA" ? <span className="selo selo-erro">Fora do ar</span> : <span className="selo">Ainda não testado</span>}
          </div>
          <a href={s.url} target="_blank" rel="noopener noreferrer" className="mt-1 block truncate text-[14px] text-tinta-2 hover:underline">
            {s.url}
          </a>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <Link href={`/clientes/${s.cliente.id}`} className="btn btn-linha">
            Editar na ficha
          </Link>
          {s.monitorar && (
            <Form acao={testarAgora.bind(null, s.id)} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
              <Enviar className="btn btn-acao" pendente="Testando…">Testar agora</Enviar>
            </Form>
          )}
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Caixa icone="atividade" titulo="Últimas checagens" sub={s.ultimaChecagemEm ? `a mais recente ${quando(s.ultimaChecagemEm)}` : "nenhuma ainda"}>
            <div>
              <nav aria-label="Período do gráfico" className="flex flex-wrap gap-1.5">
                {PERIODOS.map((p) => (
                  <Link key={p} href={`/sites/${id}${p === "24h" ? "" : `?periodo=${p}`}`} aria-current={p === periodo ? "page" : undefined} className={`btn btn-sm ${p === periodo ? "btn-acao" : "btn-linha"}`}>
                    {NOME_PERIODO[p]}
                  </Link>
                ))}
              </nav>
            </div>
            <div className="mt-6">
              {serie.some((f) => f.total > 0) ? (
                <GraficoLinha
                  titulo={`Tempo de resposta, ${NOME_PERIODO[periodo]}`}
                  altura={190}
                  pontos={serie.map((f) => ({
                    rotulo: hora(f.faixa),
                    valor: f.mediaMs,
                    texto: f.total === 0 ? "sem checagem" : f.mediaMs != null ? `${f.mediaMs} ms` : "fora do ar",
                    alerta: f.falhas > 0,
                    detalhe: f.falhas > 0 ? `${f.falhas} de ${f.total} checagens falharam` : f.total ? `${f.total} checagens` : undefined,
                  }))}
                  rotulosEixoX={serie.length ? [hora(serie[0].faixa), hora(serie[Math.floor(serie.length / 2)].faixa), "agora"] : []}
                />
              ) : (
                <p className="grid h-[190px] place-items-center rounded-xl bg-rebaixo/60 text-[14px] text-tinta-2">Ainda sem checagens neste período. Use “Testar agora”.</p>
              )}
            </div>
            <div className="mt-5 border-t border-linha pt-4">
              <p className="mb-2 text-[12.5px] text-tinta-3">Últimas {ultimas.length} checagens</p>
              <BarrasChecagens checagens={ultimas} total={96} altura={28} />
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-linha pt-4 sm:grid-cols-4">
              {(
                [
                  ["Últimas 24 h", pct(u?.uptime24h ?? null)],
                  ["7 dias", pct(u?.uptime7d ?? null)],
                  ["30 dias", pct(u?.uptime30d ?? null)],
                  ["Resposta média 24 h", u?.mediaMs24h != null ? `${u.mediaMs24h} ms` : "sem dados"],
                ] as const
              ).map(([r, v]) => (
                <div key={r}>
                  <dt className="text-[12.5px] text-tinta-3">{r}</dt>
                  <dd className={`mt-0.5 text-[18px] font-semibold ${numero(v)}`}>{v}</dd>
                </div>
              ))}
            </dl>
            {s.statusAtual === "FORA" && (
              <p className="mt-4 rounded-xl bg-erro-suave px-3 py-2.5 text-[14px] text-erro">
                Fora do ar {s.statusMudouEm ? `há ${duracao(s.statusMudouEm)}` : ""}: {s.ultimoErro ?? "sem resposta"}
              </p>
            )}
          </Caixa>

          <Caixa icone="escudo" titulo="Quedas" sub="quando o site ficou fora do ar">
            <div>
              <LinhaIncidentes incidentes={s.incidentes} agora={agora} />
            </div>
            {s.incidentes.length === 0 ? (
              <p className="mt-4 text-[14px] text-tinta-2">Nenhuma queda registrada. Ótimo sinal.</p>
            ) : (
              <ul className="mt-4 flex flex-col gap-2">
                {s.incidentes.slice(0, 8).map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-rebaixo/60 px-3 py-2.5 text-[14px]">
                    <span className={`size-2 rounded-full ${i.fimEm ? "bg-tinta-3" : "bg-erro"}`} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{dataHora(i.inicioEm)}</span>
                      <span className="text-tinta-3"> · {i.erro ?? (i.http ? `HTTP ${i.http}` : "sem resposta")}</span>
                    </span>
                    {i.fimEm ? <span className="selo">durou {duracao(i.inicioEm, i.fimEm)}</span> : <span className="selo selo-erro">em andamento, {duracao(i.inicioEm)}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Caixa>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Caixa icone="link" titulo="Dados do site" corpo="px-4 pb-4 pt-1 sm:px-5">
            <dl className="divide-y divide-linha">
              {info.map(([r, v]) => (
                <div key={r} className="flex justify-between gap-4 py-2.5 text-[14px]">
                  <dt className="text-tinta-3">{r}</dt>
                  <dd className="text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </Caixa>
          {s.observacoes && (
            <Caixa titulo="Observações">
              <p className="whitespace-pre-line text-[14px] text-tinta-2">{s.observacoes}</p>
            </Caixa>
          )}
        </div>
      </div>
    </>
  );
}
