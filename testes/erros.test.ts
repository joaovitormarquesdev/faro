import assert from "node:assert/strict";
import { test } from "node:test";

import { mensagemSegura } from "@/lib/erros";

test("mensagem nossa passa como está, sem código", () => {
  assert.deepEqual(mensagemSegura(new Error("CPF inválido."), "t"), { mensagem: "CPF inválido." });
  assert.deepEqual(mensagemSegura("Sem chave.", "t"), { mensagem: "Sem chave." });
});

test("erro do Prisma vira texto genérico com código (SQL fica só no log)", (t) => {
  t.mock.method(console, "error", () => {});
  const e = Object.assign(new Error("Invalid `prisma.cliente.create()` invocation: Unique constraint failed on SELECT ..."), { name: "PrismaClientKnownRequestError" });
  const r = mensagemSegura(e, "t");
  assert.match(r.mensagem, /^Erro interno\. .*código [0-9a-f]{8}/);
  assert.ok(r.codigo && r.mensagem.includes(r.codigo));
  assert.ok(!r.mensagem.includes("prisma"));
});

test("erro sem texto também ganha código", (t) => {
  t.mock.method(console, "error", () => {});
  assert.ok(mensagemSegura(new Error(""), "t").codigo);
  assert.ok(mensagemSegura(undefined, "t").codigo);
});
