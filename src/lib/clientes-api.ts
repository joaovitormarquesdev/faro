import "server-only";

import { ErroApi } from "@/lib/api";
import { ErroCliente } from "@/lib/clientes";

/** ErroCliente (regras de lib/clientes) → resposta da API: 404 se não achou, 400 no resto. */
export async function comRegras<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ErroCliente) throw new ErroApi(e.codigo === "nao_encontrado" ? 404 : e.codigo === "documento_duplicado" ? 409 : 400, e.codigo, e.message);
    throw e;
  }
}
