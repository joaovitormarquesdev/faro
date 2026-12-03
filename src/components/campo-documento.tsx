"use client";

import { useEffect, useRef } from "react";

import { cnpjValido, cpfValido, mascarar, soDigitos } from "@/lib/documento";

/**
 * CPF/CNPJ conferido no navegador antes de enviar: o formulário não chega ao
 * servidor com documento errado (e não perde o que já foi digitado).
 * O servidor confere de novo (lib/clientes).
 */
export function CampoDocumento({ valor = "" }: { valor?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const conferir = () => {
    const el = ref.current;
    if (!el) return;
    const tipo = (el.form?.elements.namedItem("tipoPessoa") as HTMLSelectElement | null)?.value ?? "PJ";
    const d = soDigitos(el.value);
    // Máscara progressiva do painel-crm-sites (só enquanto digita dígitos).
    if (d) el.value = mascarar(tipo === "PF" ? "PF" : "PJ", d);
    const ok = !d || (tipo === "PF" ? cpfValido(d) : cnpjValido(d));
    el.setCustomValidity(ok ? "" : tipo === "PF" ? "CPF inválido. Confira os 11 números." : "CNPJ inválido. Confira os 14 números.");
  };
  // Trocar PF/PJ reconfere o documento.
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    form.addEventListener("change", conferir);
    return () => form.removeEventListener("change", conferir);
  });
  return <input ref={ref} name="documento" defaultValue={valor} className="campo num" inputMode="numeric" onInput={conferir} onBlur={conferir} onFocus={conferir} />;
}
