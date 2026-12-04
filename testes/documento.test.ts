import assert from "node:assert/strict";
import { test } from "node:test";

import { cnpjValido, cpfValido, documentoDe, documentoLegivel, mascarar } from "@/lib/documento";

test("CPF válido, com e sem máscara; repetidos e dígito errado não", () => {
  assert.ok(cpfValido("529.982.247-25"));
  assert.ok(cpfValido("52998224725"));
  assert.ok(!cpfValido("529.982.247-24"));
  assert.ok(!cpfValido("111.111.111-11"));
  assert.ok(!cpfValido("123"));
});

test("CNPJ numérico e alfanumérico (2026)", () => {
  assert.ok(cnpjValido("11.222.333/0001-81"));
  assert.ok(!cnpjValido("11.222.333/0001-82"));
  assert.ok(!cnpjValido("00.000.000/0000-00"));
  assert.ok(cnpjValido("12.ABC.345/01DE-35"));
  assert.ok(cnpjValido("12abc34501de35"), "minúsculas viram maiúsculas");
});

test("documentoDe limpa, aceita vazio e explica o erro", () => {
  assert.equal(documentoDe("PF", "529.982.247-25"), "52998224725");
  assert.equal(documentoDe("PJ", ""), null);
  assert.equal(documentoDe("PF", null), null);
  assert.throws(() => documentoDe("PF", "123.456.789-00"), /CPF inválido/);
  assert.throws(() => documentoDe("PJ", "11.222.333/0001-00"), /CNPJ inválido/);
});

test("máscara e leitura", () => {
  assert.equal(mascarar("PF", "52998224725"), "529.982.247-25");
  assert.equal(mascarar("PJ", "11222333000181"), "11.222.333/0001-81");
  assert.equal(documentoLegivel("52998224725"), "529.982.247-25");
  assert.equal(documentoLegivel("11222333000181"), "11.222.333/0001-81");
  assert.equal(documentoLegivel("abc"), "abc");
});
