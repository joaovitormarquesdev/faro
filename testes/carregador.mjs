// Deixa o `node --test` carregar o código do app: resolve "@/…" para src/, completa
// a extensão .ts e troca módulos que só funcionam no servidor (banco, "server-only") por vazios.
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { dirname, resolve as juntar } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const src = juntar(dirname(fileURLToPath(import.meta.url)), "../src");
const VAZIOS = {
  "server-only": "export {};",
  "@/lib/db": "export const db = new Proxy({}, { get() { throw new Error('Sem banco nos testes de unidade.'); } });",
};
const arquivo = (base) => [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((c) => /\.[cm]?[jt]sx?$/.test(c) && existsSync(c));

registerHooks({
  resolve(nome, contexto, proximo) {
    if (nome in VAZIOS) return { url: `data:text/javascript,${encodeURIComponent(VAZIOS[nome])}`, shortCircuit: true };
    const relativo = /^\.\.?\//.test(nome) && contexto.parentURL?.startsWith("file:");
    const base = nome.startsWith("@/") ? juntar(src, nome.slice(2)) : relativo ? juntar(dirname(fileURLToPath(contexto.parentURL)), nome) : null;
    const achado = base && arquivo(base);
    return achado ? { url: pathToFileURL(achado).href, shortCircuit: true } : proximo(nome, contexto);
  },
});
