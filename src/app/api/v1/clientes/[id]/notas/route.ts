import { z } from "zod";

import { autorDe, corpo, ErroApi, ok, rota } from "@/lib/api";
import { anotarCliente } from "@/lib/clientes";
import { comRegras } from "@/lib/clientes-api";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const POST = rota<{ id: string }>(async (req, quem, { id }) => {
  const { texto } = await corpo(req, z.object({ texto: z.string().trim().min(1).max(4000) }));
  if (!(await db.cliente.findUnique({ where: { id }, select: { id: true } }))) throw new ErroApi(404, "nao_encontrado", "Cliente não encontrado.");
  return ok({ nota: await comRegras(() => anotarCliente(id, texto, autorDe(quem))) }, 201);
});
