import { z } from "zod";

import { autorDe, corpo, ok, rota } from "@/lib/api";
import { adicionarSite } from "@/lib/clientes";
import { comRegras } from "@/lib/clientes-api";

export const dynamic = "force-dynamic";

export const POST = rota<{ id: string }>(async (req, quem, { id }) => {
  const d = await corpo(req, z.record(z.string(), z.unknown()));
  return ok({ site: await comRegras(() => adicionarSite(id, d, autorDe(quem))) }, 201);
});
