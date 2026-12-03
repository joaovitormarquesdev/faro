import { z } from "zod";

import { autorDe, corpo, ok, rota } from "@/lib/api";
import { editarSite, removerSite } from "@/lib/clientes";
import { comRegras } from "@/lib/clientes-api";

export const dynamic = "force-dynamic";

export const DELETE = rota<{ id: string }>(async (_, quem, { id }) => {
  await comRegras(() => removerSite(id, autorDe(quem)));
  return ok();
});

/** Edita só os campos enviados (url nova sem dominio refaz o domínio). */
export const PATCH = rota<{ id: string }>(async (req, quem, { id }) => {
  const d = await corpo(req, z.record(z.string(), z.unknown()));
  return ok({ site: await comRegras(() => editarSite(id, d, autorDe(quem))) });
});
