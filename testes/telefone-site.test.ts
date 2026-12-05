import assert from "node:assert/strict";
import { test } from "node:test";

import { classificarSite, temSiteProprio } from "@/lib/site";
import { mesmoNumero, normalizarNumero, numeroLegivel, pareceCelular, variantes } from "@/lib/telefone";

test("normalizarNumero põe o 55 e recusa lixo", () => {
  assert.equal(normalizarNumero("(11) 98765-4321"), "5511987654321");
  assert.equal(normalizarNumero("+55 11 98765-4321"), "5511987654321");
  assert.equal(normalizarNumero("011 98765-4321"), "5511987654321");
  assert.equal(normalizarNumero("1234"), null);
  assert.equal(normalizarNumero(null), null);
});

test("celular com e sem o nono dígito é o mesmo número", () => {
  assert.deepEqual(variantes("11987654321"), ["5511987654321", "551187654321"]);
  assert.ok(mesmoNumero("1187654321", ["(11) 98765-4321"]));
  assert.ok(!mesmoNumero("1187654321", ["11 3333-4444"]));
});

test("leitura e celular", () => {
  assert.equal(numeroLegivel("11987654321"), "(11) 98765-4321");
  assert.equal(numeroLegivel("lixo"), "lixo");
  assert.ok(pareceCelular("11987654321"));
  assert.ok(!pareceCelular("1133334444"));
  assert.ok(pareceCelular("+1 415 555 0100"), "fora do Brasil não dá para saber: conta como celular");
});

test("classificarSite separa redes sociais de site próprio", () => {
  assert.equal(classificarSite("").tipo, "nenhum");
  assert.equal(classificarSite("instagram.com/barbearia").rotulo, "só Instagram");
  assert.equal(classificarSite("https://wa.me/5511").tipo, "social");
  assert.equal(classificarSite("https://www.barbearia.com.br").rotulo, "barbearia.com.br");
  assert.ok(temSiteProprio("meninstagramstudio.com.br"), "nome parecido com rede não é rede (R4)");
  assert.ok(!temSiteProprio("javascript:alert(1)"));
});

test("número com + mantém o país (não ganha 55)", () => {
  assert.equal(normalizarNumero("+1 415 555 0100"), "14155550100");
  assert.equal(normalizarNumero("+55 (11) 98765-4321"), "5511987654321");
});
