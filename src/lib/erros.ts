import { randomBytes } from "node:crypto";

/**
 * Texto de erro que pode ir para a tela ou para a API. Mensagens nossas
 * (new Error("CPF inválido…")) passam como estão; as do Prisma expõem SQL e
 * schema, então ficam só no log e o usuário recebe um código para achá-las.
 */
export function mensagemSegura(e: unknown, origem: string): { mensagem: string; codigo?: string } {
  if (e instanceof Error && !e.name.startsWith("PrismaClient") && e.message) return { mensagem: e.message };
  if (typeof e === "string" && e) return { mensagem: e };
  const codigo = randomBytes(4).toString("hex");
  console.error(`[${origem}] ${codigo}`, e);
  return { mensagem: `Erro interno. Veja o log do servidor (código ${codigo}).`, codigo };
}
