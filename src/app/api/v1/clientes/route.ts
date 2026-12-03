import { autorDe, corpo, ErroApi, ok, rota } from "@/lib/api";
import { clienteDeNegocio, criarCliente, ehStatusCliente, resumoClientes } from "@/lib/clientes";
import { comRegras } from "@/lib/clientes-api";
import { db } from "@/lib/db";
import { z } from "zod";

export const dynamic = "force-dynamic";

/** Como o listar_clientes do painel-crm-sites: situação, busca e número de sites. */
export const GET = rota(async (req) => {
  const u = new URL(req.url).searchParams;
  const status = u.get("status");
  const q = u.get("q");
  const limite = Math.min(200, Math.max(1, Number(u.get("limite")) || 50));
  if (status && !ehStatusCliente(status)) throw new ErroApi(400, "parametros_invalidos", "status: ATIVO, PAUSADO ou ENCERRADO.");
  const [clientes, resumo] = await Promise.all([
    db.cliente.findMany({
      where: { ...(status ? { status } : {}), ...(q ? { OR: [{ nome: { contains: q } }, { cidade: { contains: q } }] } : {}) },
      orderBy: { criadoEm: "desc" },
      take: limite,
      include: { _count: { select: { sites: true } } },
    }),
    resumoClientes(),
  ]);
  return ok({ resumo, clientes: clientes.map(({ _count, ...c }) => ({ ...c, sites: _count.sites })) });
});

/** Cria um cliente. Com negocioId, faz o "Virar cliente" (negócio FECHADO, sem duplicar). */
export const POST = rota(async (req, quem) => {
  const d = await corpo(req, z.record(z.string(), z.unknown()));
  const { negocioId, ...resto } = d;
  // R11: negocioId null = sem negócio.
  if (negocioId !== undefined && negocioId !== null) {
    if (typeof negocioId !== "string" || !negocioId) throw new ErroApi(400, "parametros_invalidos", "negocioId inválido.");
    const r = await comRegras(() => clienteDeNegocio(negocioId, autorDe(quem), resto));
    return ok({ novo: r.novo, cliente: r.cliente }, r.novo ? 201 : 200);
  }
  const c = await comRegras(() => criarCliente(resto, autorDe(quem)));
  return ok({ novo: true, cliente: c }, 201);
});
