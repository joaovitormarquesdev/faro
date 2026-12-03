/**
 * CPF e CNPJ do cliente. A validação e a máscara vêm do modelo de contrato do
 * painel-crm-sites (lib/contrato/modelo.ts, MIT); aqui só a ponte para o
 * tipo de pessoa do Garimpo ("PF" | "PJ"). O CNPJ aceita letras (alfanumérico de 2026).
 */
import { cnpjValido, cpfValido, mascararDocumento, soCnpj, soDigitos } from "@/lib/contrato/modelo";

export { cnpjValido, cpfValido, soCnpj, soDigitos };

const pessoa = (tipo: "PF" | "PJ") => (tipo === "PF" ? "pf" : "pj");

/** Máscara progressiva enquanto digita (000.000.000-00 ou 00.000.000/0000-00). */
export const mascarar = (tipo: "PF" | "PJ", valor: string) => mascararDocumento(pessoa(tipo), valor);

/** Só o que conta: dígitos no CPF; letras maiúsculas e dígitos no CNPJ. */
export const limparDocumento = (tipo: "PF" | "PJ", raw: string) => (tipo === "PF" ? soDigitos(raw) : soCnpj(raw));

/** Confere o documento do tipo de pessoa. Devolve o documento limpo ou null (vazio). Lança com a mensagem se inválido. */
export function documentoDe(tipo: "PF" | "PJ", raw: string | null | undefined): string | null {
  const d = limparDocumento(tipo, raw ?? "");
  if (!d) return null;
  if (tipo === "PF" && !cpfValido(d)) throw new Error("CPF inválido. Confira os 11 números.");
  if (tipo === "PJ" && !cnpjValido(d)) throw new Error("CNPJ inválido. Confira os 14 caracteres.");
  return d;
}

export function documentoLegivel(raw: string | null | undefined): string {
  const d = soCnpj(raw ?? "");
  if (/^\d{11}$/.test(d)) return mascararDocumento("pf", d);
  if (d.length === 14) return mascararDocumento("pj", d);
  return raw ?? "";
}
