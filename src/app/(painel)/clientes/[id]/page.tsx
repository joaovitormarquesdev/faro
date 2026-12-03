import { AtSign, CalendarDays, ExternalLink, FileText, Globe, Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { anotarNoCliente, apagarCliente, apagarSite, editarCliente, mudarSite, novoSite, testarAgora } from "@/acoes/clientes";
import { CamposCliente } from "@/components/campos-cliente";
import { CamposSite } from "@/components/campos-site";
import { Confirmar, Enviar, Form } from "@/components/cliente";
import { Expansivel, Gaveta } from "@/components/gaveta";
import { Avatar, Campo, dataHora } from "@/components/ui";
import { STATUS_CLIENTE } from "@/lib/clientes";
import { monitoramentoLigado } from "@/lib/config";
import { db } from "@/lib/db";
import { documentoLegivel } from "@/lib/documento";
import { AGENTES, brl, NOME_ETAPA, type Etapa } from "@/lib/etapas";
import { numeroLegivel } from "@/lib/telefone";

export const metadata = { title: "Cliente" };

export default async function Cliente({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ novo?: string }> }) {
  const { id } = await params;
  const { novo } = await searchParams;
  const c = await db.cliente.findUnique({
    where: { id },
    include: {
      notas: { orderBy: { criadoEm: "desc" } },
      sites: { orderBy: { criadoEm: "asc" } },
      negocio: { select: { id: true, nome: true, etapa: true, valorFechado: true, categoria: true } },
    },
  });
  if (!c) notFound();
  const monitor = await monitoramentoLigado();
  const st = STATUS_CLIENTE.find((s) => s.id === c.status);

  return (
    <>
      <Link href="/clientes" className="mb-5 inline-flex items-center gap-1 text-[13px] font-medium text-tinta-3 hover:text-tinta">
        ← Clientes
      </Link>

      {/* Aviso do painel-crm-sites depois de "Virar cliente". */}
      {novo && (
        <p role="status" className="mb-5 rounded-xl border border-ok/30 bg-ok/10 px-4 py-3 text-[14px] text-tinta-2">
          Cliente criado a partir do negócio fechado. Agora preencha a mensalidade e o vencimento em Editar dados.
        </p>
      )}

      <section className="caixa mb-6 flex flex-wrap items-start gap-5 p-6">
        <Avatar nome={c.nome} tamanho={68} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[28px] leading-tight sm:text-[32px]">{c.nome}</h1>
            <span className={`selo ${st?.cor ?? ""}`}>{st?.nome ?? c.status}</span>
          </div>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-tinta-3">
            <span>{c.tipoPessoa === "PF" ? "Pessoa física" : "Pessoa jurídica"}</span>
            {c.cidade && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {c.cidade}
              </span>
            )}
            {c.inicioEm && <span>cliente desde {c.inicioEm.toLocaleDateString("pt-BR", { timeZone: "UTC" })}</span>}
          </p>
        </div>
        <div className="w-full border-t border-linha pt-4 sm:w-auto sm:border-0 sm:pt-0 sm:text-right">
          <p className="rotulo">Mensalidade</p>
          <p className="num mt-1 text-[26px] font-medium leading-none text-ok">{c.valorMensal != null ? brl(c.valorMensal) : "—"}</p>
          {c.diaVencimento && <p className="mt-1 text-[12px] text-tinta-3">vence todo dia {c.diaVencimento}</p>}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Sites do cliente: campos do FormularioSite do painel-crm-sites. */}
          <section>
            <h2 className="mb-3 text-[17px]">Sites {c.sites.length > 0 && <span className="num text-tinta-3">({c.sites.length})</span>}</h2>
            <div className="caixa divide-y divide-linha">
              {c.sites.length === 0 && <p className="p-5 text-[14px] text-tinta-3">Nenhum site ainda. Cadastre o site deste cliente para acompanhar entrega, hospedagem e, depois, se está no ar.</p>}
              {c.sites.map((s) => (
                <div key={s.id} className="flex flex-wrap items-start gap-3 p-5">
                  <Globe className="mt-0.5 h-4 w-4 shrink-0 text-tinta-3" />
                  <div className="min-w-0 flex-1">
                    <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 break-all font-semibold hover:underline">
                      {s.nome || s.dominio || s.url} <ExternalLink className="h-3.5 w-3.5 shrink-0 text-tinta-3" />
                    </a>
                    <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-tinta-3">
                      {s.nome && s.dominio && <span>{s.dominio}</span>}
                      {s.plataforma && <span>{s.plataforma}</span>}
                      {s.entregueEm && <span>entregue {s.entregueEm.toLocaleDateString("pt-BR", { timeZone: "UTC" })}</span>}
                      {s.valorImplantacao != null ? <span>implantação <span className="num">{brl(s.valorImplantacao)}</span></span> : null}
                      {!s.monitorar && <span>sem monitorar</span>}
                    </p>
                    {/* Estado do monitoramento (como o card do site no painel-crm-sites). */}
                    {monitor && s.monitorar && (
                    <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px]">
                      {s.statusAtual === "NO_AR" && <span className="selo selo-ok">No ar</span>}
                      {s.statusAtual === "FORA" && <span className="selo selo-erro">Fora do ar</span>}
                      {!s.statusAtual && <span className="selo">Ainda não testado</span>}
                      {s.ultimaChecagemEm && (
                        <span className="text-tinta-3">
                          {s.statusAtual === "NO_AR" && s.ultimoMs != null ? <><span className="num">{s.ultimoMs} ms</span> · </> : null}
                          {s.statusAtual === "FORA" && s.ultimoErro ? `${s.ultimoErro} · ` : null}
                          testado {dataHora(s.ultimaChecagemEm)}
                        </span>
                      )}
                    </p>
                    )}
                    {s.observacoes && <p className="mt-1.5 whitespace-pre-line text-[13px] text-tinta-2">{s.observacoes}</p>}
                  </div>
                  <div className="flex w-full flex-wrap items-start gap-2 pl-7">
                  {monitor && s.monitorar && (
                    <>
                      <Form acao={testarAgora.bind(null, s.id)} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
                        <Enviar className="btn btn-linha btn-sm" pendente="Testando…">Testar agora</Enviar>
                      </Form>
                      <Link href={`/sites/${s.id}`} className="btn btn-linha btn-sm">
                        Gráficos
                      </Link>
                    </>
                  )}
                  <Gaveta rotulo="Editar" icone="link" botao="btn btn-linha btn-sm" titulo={`Editar ${s.nome || s.dominio || "site"}`} descricao="Trocar o endereço refaz o domínio se ele ficar em branco.">
                    <Form acao={mudarSite.bind(null, s.id)} fecharAoSalvar className="grid gap-3 sm:grid-cols-2">
                      <CamposSite s={s} />
                      <div className="sm:col-span-2">
                        <Enviar>Salvar site</Enviar>
                      </div>
                    </Form>
                  </Gaveta>
                  <form action={apagarSite.bind(null, s.id)}>
                    <Confirmar texto="Remover? Clique de novo">Remover</Confirmar>
                  </form>
                  </div>
                </div>
              ))}
              <div className="p-5">
                <Expansivel icone="mais" titulo="Cadastrar site" resumo="Endereço, hospedagem, entrega, valor" acao="Abrir">
                  <Form acao={novoSite.bind(null, c.id)} limparAoSalvar className="grid gap-3 sm:grid-cols-2">
                    <CamposSite />
                    <div className="sm:col-span-2">
                      <Enviar>Cadastrar site</Enviar>
                    </div>
                  </Form>
                </Expansivel>
              </div>
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-[17px]">Anotações</h2>
            <div className="caixa p-5">
              <Form acao={anotarNoCliente.bind(null, c.id)} limparAoSalvar className="mb-5 flex gap-2">
                <input name="texto" className="campo" placeholder="Anotar algo sobre este cliente" aria-label="Nova anotação" />
                <Enviar className="btn btn-linha">Anotar</Enviar>
              </Form>
              <ol className="relative ml-1.5 border-l border-linha">
                {c.notas.map((n) => (
                  <li key={n.id} className="relative pb-4 pl-6 last:pb-0">
                    <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-linha-forte ring-4 ring-superficie" />
                    <p className="whitespace-pre-line text-[14px] leading-snug">{n.texto}</p>
                    <p className="mt-0.5 text-[12px] text-tinta-3">
                      {n.agenteNome ?? AGENTES[n.agente] ?? n.agente} · {dataHora(n.criadoEm)}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <section className="caixa p-5">
            <h2 className="mb-4 text-[17px]">Contato</h2>
            <ul className="flex flex-col gap-3.5 text-[14px]">
              <li className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-tinta-3" />
                {c.whatsapp ? (
                  <a href={`https://wa.me/${c.whatsapp}`} target="_blank" rel="noreferrer" className="num hover:underline">
                    {numeroLegivel(c.whatsapp)}
                  </a>
                ) : (
                  <span className="text-tinta-3">Sem WhatsApp</span>
                )}
              </li>
              <li className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-tinta-3" />
                {c.email ? (
                  <a href={`mailto:${c.email}`} className="truncate hover:underline">
                    {c.email}
                  </a>
                ) : (
                  <span className="text-tinta-3">Sem e-mail</span>
                )}
              </li>
              <li className="flex items-start gap-3">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-tinta-3" />
                {c.documento ? <span className="num">{documentoLegivel(c.documento)}</span> : <span className="text-tinta-3">Sem CPF/CNPJ</span>}
              </li>
              {c.representante && (
                <li className="flex items-start gap-3">
                  <AtSign className="mt-0.5 h-4 w-4 shrink-0 text-tinta-3" />
                  <span>Assina: {c.representante}</span>
                </li>
              )}
              {c.endereco && (
                <li className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-tinta-3" />
                  <span>{c.endereco}</span>
                </li>
              )}
              {c.diaVencimento && (
                <li className="flex items-start gap-3">
                  <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-tinta-3" />
                  <span>Mensalidade vence todo dia {c.diaVencimento}</span>
                </li>
              )}
            </ul>
            {c.observacoes && <p className="mt-4 whitespace-pre-line rounded-xl bg-rebaixo/60 px-3.5 py-3 text-[14px] text-tinta-2">{c.observacoes}</p>}
          </section>

          {c.negocio && (
            <section className="caixa p-5">
              <h2 className="mb-2 text-[17px]">Veio da esteira</h2>
              <p className="text-[14px] text-tinta-2">
                <Link href={`/negocios/${c.negocio.id}`} className="link font-semibold">
                  {c.negocio.nome}
                </Link>
                {" · "}
                {NOME_ETAPA[c.negocio.etapa as Etapa] ?? c.negocio.etapa}
                {c.negocio.valorFechado ? (c.negocio.etapa === "FECHADO" ? ` por ${brl(c.negocio.valorFechado)}` : ` · fechado por ${brl(c.negocio.valorFechado)}`) : ""}
              </p>
            </section>
          )}

          <Expansivel icone="usuario" titulo="Editar dados" resumo="Contato, documento, mensalidade, situação">
            <Form acao={editarCliente.bind(null, c.id)} fecharAoSalvar className="grid gap-3">
              <CamposCliente c={c} comStatus />
              <div>
                <Enviar>Salvar</Enviar>
              </div>
            </Form>
          </Expansivel>

          <Expansivel icone="escudo" titulo="Zona de perigo" resumo="Apagar o cliente, os sites e as anotações" acao="Abrir">
            <form action={apagarCliente.bind(null, c.id)}>
              <Confirmar texto="Apagar de vez? Clique de novo">Apagar cliente</Confirmar>
            </form>
          </Expansivel>
          <p className="text-[12px] text-tinta-3">Cadastrado {dataHora(c.criadoEm)}</p>
        </div>
      </div>
    </>
  );
}
