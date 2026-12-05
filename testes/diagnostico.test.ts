import assert from "node:assert/strict";
import { test } from "node:test";

import { checarSite, ipInterno } from "@/lib/diagnostico";

test("ipInterno barra rede local e a própria máquina", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.0.10", "172.20.0.1", "169.254.169.254", "100.64.0.1", "::1", "fd00::1", "::ffff:127.0.0.1"]) assert.ok(ipInterno(ip), ip);
  for (const ip of ["8.8.8.8", "172.32.0.1", "2606:4700::1111"]) assert.ok(!ipInterno(ip), ip);
});

test("checarSite aponta os erros básicos e não acusa site bem feito", () => {
  const ruim = '<html><head></head><body><img src="a.jpg"><img src="b.jpg"><img src="c.jpg"><p>© 2019 Loja</p></body></html>';
  const a = checarSite(ruim, new URL("http://loja.exemplo"), 4200).join("\n");
  for (const t of ["HTTPS", "celular", "título", "descrição", "WhatsApp", "formulário", "h1", "3 imagens", "4.2 s", "2019"]) assert.ok(a.includes(t), t);
  const bom = `<html><head><title>Loja</title><meta name="viewport" content="width=device-width"><meta name="description" content="Loja de roupas no centro de Confresa"></head><body><h1>Loja</h1><a href="https://wa.me/5566">WhatsApp</a><p>© ${new Date().getFullYear()}</p></body></html>`;
  assert.deepEqual(checarSite(bom, new URL("https://loja.exemplo"), 400), []);
});
