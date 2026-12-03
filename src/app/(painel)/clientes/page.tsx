import Link from "next/link";

import { Icone } from "@/components/icones";
import { Avatar, Cabecalho, Vazio } from "@/components/ui";
import { ehStatusCliente, resumoClientes, STATUS_CLIENTE } from "@/lib/clientes";
import { db } from "@/lib/db";
import { brl } from "@/lib/etapas";
import { numeroLegivel } from "@/lib/telefone";

export const metadata = { title: "Clientes" };

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { q = "", status = "" } = await searchParams;
  const busca = q.trim().slice(0, 100);
  const filtro = ehStatusCliente(status) ? status : null;
  const [lista, resumo] = await Promise.all([
    db.cliente.findMany({
      where: { ...(filtro ? { status: filtro } : {}), ...(busca ? { OR: [{ nome: { contains: busca } }, { cidade: { contains: busca } }] } : {}) },
      orderBy: { criadoEm: "desc" },
      take: 200,
      include: { _count: { select: { sites: true } } },
    }),
    resumoClientes(),
  ]);
  const cor = Object.fromEntries(STATUS_CLIENTE.map((s) => [s.id, s]));
  const aba = (id: string, nome: string) => {
    const ativo = (filtro ?? "") === id;
    const p = new URLSearchParams({ ...(busca ? { q: busca } : {}), ...(id ? { status: id } : {}) }).toString();
    return (
      <Link key={id || "todos"} href={`/clientes${p ? `?${p}` : ""}`} aria-current={ativo ? "page" : undefined} className={`btn btn-sm ${ativo ? "btn-acao" : "btn-linha"}`}>
        {nome}
      </Link>
    );
  };

  return (
    <>
      <Cabecalho
        sobre="Dinheiro"
        titulo="Clientes"
        sub="Quem já comprou: contato, mensalidade e anotações. Negócio fechado vira cliente pela ficha dele."
        acoes={
          <Link href="/clientes/novo" className="btn btn-acao">
            <Icone nome="mais" /> Cadastrar cliente
          </Link>
        }
      />

      <section className="escalonado mb-8 grid gap-4 sm:grid-cols-3">
        <div className="caixa hachura p-5">
          <p className="rotulo">Ativos</p>
          <p className="num mt-2 text-[30px] font-medium leading-none">{resumo.ativos}</p>
          <p className="mt-2 text-[13px] text-tinta-3">de {resumo.total} cadastrados</p>
        </div>
        <div className="caixa hachura p-5">
          <p className="rotulo">Mensalidades</p>
          <p className="num mt-2 text-[30px] font-medium leading-none text-ok">{brl(resumo.mensalCentavos)}</p>
          <p className="mt-2 text-[13px] text-tinta-3">por mês, somando os ativos</p>
        </div>
        <div className="caixa hachura p-5">
          <p className="rotulo">Ticket médio</p>
          <p className="num mt-2 text-[30px] font-medium leading-none">{resumo.comMensalidade ? brl(Math.round(resumo.mensalCentavos / resumo.comMensalidade)) : "—"}</p>
          <p className="mt-2 text-[13px] text-tinta-3">por cliente ativo com mensalidade</p>
        </div>
      </section>

      <form className="mb-4 flex flex-wrap items-center gap-2" role="search">
        {filtro && <input type="hidden" name="status" value={filtro} />}
        <input name="q" defaultValue={busca} className="campo max-w-[320px]" placeholder="Buscar por nome ou cidade" aria-label="Buscar cliente" />
        <button className="btn btn-linha">Buscar</button>
        <span className="ml-auto flex flex-wrap gap-1.5">
          {aba("", "Todos")}
          {STATUS_CLIENTE.map((s) => aba(s.id, s.nome))}
        </span>
      </form>

      {lista.length ? (
        <ul className="caixa escalonado divide-y divide-linha">
          {lista.map((c) => (
            <li key={c.id}>
              <Link href={`/clientes/${c.id}`} className="flex flex-wrap items-center gap-4 px-5 py-4 hover:bg-rebaixo/50">
                <Avatar nome={c.nome} tamanho={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{c.nome}</span>
                  <span className="block truncate text-[13px] text-tinta-3">
                    {[c.cidade, c.whatsapp && numeroLegivel(c.whatsapp), c._count.sites ? `${c._count.sites} ${c._count.sites === 1 ? "site" : "sites"}` : null, c.negocioId ? "veio da esteira" : null].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className={`selo ${cor[c.status]?.cor ?? ""}`}>{cor[c.status]?.nome ?? c.status}</span>
                <span className="num w-[120px] text-right text-[16px] font-medium">
                  {c.valorMensal != null ? (
                    <>
                      {brl(c.valorMensal)}
                      <span className="font-sans text-[12px] text-tinta-3">/mês</span>
                    </>
                  ) : (
                    <span className="font-sans text-[13px] text-tinta-3">sem mensalidade</span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : busca || filtro ? (
        <Vazio icone="busca" titulo="Nenhum cliente com esse filtro" texto="Tire o filtro ou busque outro nome." />
      ) : (
        <Vazio icone="usuarios" titulo="Nenhum cliente ainda" texto="Cadastre à mão, ou abra um negócio fechado na esteira e use “Virar cliente”." acao={<Link href="/clientes/novo" className="btn btn-acao">Cadastrar cliente</Link>} />
      )}
    </>
  );
}
