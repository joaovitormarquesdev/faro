import { z } from "zod";

import { autorDe, corpo, ErroApi, ok, rota } from "@/lib/api";
import { apagarClienteDe, editarClienteDados } from "@/lib/clientes";
import { comRegras } from "@/lib/clientes-api";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Ficha: como o detalhe_cliente do painel-crm-sites (contato, sites, anotações) + negócio de origem. */
export const GET = rota<{ id: string }>(async (_, __, { id }) => {
  const c = await db.cliente.findUnique({
    where: { id },
    include: { sites: { orderBy: { criadoEm: "asc" } }, notas: { orderBy: { criadoEm: "desc" } }, negocio: { select: { id: true, nome: true, etapa: true, valorFechado: true } } },
  });
  if (!c) throw new ErroApi(404, "nao_encontrado", "Cliente não encontrado.");
  const { sites, notas, negocio, ...cliente } = c;
  return ok({ cliente, sites, notas, negocio });
});

export const PATCH = rota<{ id: string }>(async (req, _, { id }) => {
  const d = await corpo(req, z.record(z.string(), z.unknown()));
  const atual = await db.cliente.findUnique({ where: { id }, select: { tipoPessoa: true, documento: true } });
  if (!atual) throw new ErroApi(404, "nao_encontrado", "Cliente não encontrado.");
  // Documento e tipo de pessoa são conferidos juntos: o que não vier usa o que o cliente já tem
  // (trocar PJ→PF com o CNPJ antigo é recusado).
  const entrada =
    d.documento !== undefined && d.tipoPessoa === undefined
      ? { ...d, tipoPessoa: atual.tipoPessoa }
      : d.tipoPessoa !== undefined && d.documento === undefined
        ? { ...d, documento: atual.documento }
        : d;
  return ok({ cliente: await comRegras(() => editarClienteDados(id, entrada, true)) });
});

/** Apaga o cliente, os sites e as anotações. O negócio de origem fica. */
export const DELETE = rota<{ id: string }>(async (_, quem, { id }) => {
  await comRegras(() => apagarClienteDe(id, autorDe(quem)));
  return ok();
});
