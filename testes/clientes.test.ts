import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { centavosDe, dadosSite, dominioDe, ErroCliente, TETO_CENTAVOS, urlSite } from "@/lib/clientes";

describe("centavosDe", () => {
  const casos: [string | number | null | undefined, number | null][] = [
    [null, null], [undefined, null], ["", null], ["  ", null],
    ["149,90", 14990], ["149.90", 14990], ["1.234,56", 123456], ["1.000", 100000],
    ["R$ 2.500,00", 250000], ["1.5", 150], [149.9, 14990], ["0", 0], [0, 0],
  ];
  for (const [entrada, esperado] of casos) test(`${JSON.stringify(entrada)} → ${esperado}`, () => assert.equal(centavosDe(entrada), esperado));

  test("recusa negativo, texto e valor acima do teto", () => {
    for (const v of ["-1", "abc", -5, "1,2,3", Number.NaN, Infinity]) assert.throws(() => centavosDe(v), ErroCliente, String(v));
    assert.equal(centavosDe("1.000.000,00"), TETO_CENTAVOS);
    assert.throws(() => centavosDe("1.000.000,01"), /alto demais/);
  });
});

describe("urlSite e dominioDe", () => {
  test("completa o https e mantém o caminho", () => {
    assert.equal(urlSite("site.com.br"), "https://site.com.br/");
    assert.equal(urlSite(" http://site.com.br/a "), "http://site.com.br/a");
  });
  test("recusa vazio, sem ponto, credenciais, outro protocolo e endereço longo", () => {
    for (const v of ["", null, "localhost", "https://u:s@site.com", "ftp://site.com", `site.com/${"a".repeat(600)}`]) assert.throws(() => urlSite(v), ErroCliente, String(v).slice(0, 30));
  });
  test("domínio sem o www. do começo, só ele (R3)", () => {
    assert.equal(dominioDe("https://WWW.Site.com.br/x"), "site.com.br");
    assert.equal(dominioDe("https://wwwabc.com.br"), "wwwabc.com.br");
  });
});

describe("dadosSite", () => {
  test("domínio vem do endereço e monitorar liga por padrão", () => {
    const d = dadosSite({ url: "www.loja.com.br", valorImplantacao: "1.200,00" });
    assert.equal(d.dominio, "loja.com.br");
    assert.equal(d.valorImplantacao, 120000);
    assert.equal(d.monitorar, true);
  });
  test("checkbox desmarcado desliga o monitoramento", () => assert.equal(dadosSite({ url: "a.com", monitorar: "" }).monitorar, false));
  test("valor acima do teto em centavos é recusado em português", () => assert.throws(() => dadosSite({ url: "a.com", valorImplantacaoCentavos: TETO_CENTAVOS + 1 }), /alto demais/));
});
