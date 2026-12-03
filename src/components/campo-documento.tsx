"use client";

import { useEffect, useRef } from "react";

import { cnpjValido, cpfValido, limparDocumento, mascarar } from "@/lib/documento";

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
    const t = tipo === "PF" ? "PF" : "PJ";
    const d = limparDocumento(t, el.value);
    // Máscara progressiva do painel-crm-sites (o CNPJ aceita letras: alfanumérico de 2026).
    if (d) el.value = mascarar(t, d);
    const ok = !d || (t === "PF" ? cpfValido(d) : cnpjValido(d));
    el.setCustomValidity(ok ? "" : t === "PF" ? "CPF inválido. Confira os 11 números." : "CNPJ inválido. Confira os 14 caracteres.");
  };
  // Trocar PF/PJ reconfere o documento.
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    form.addEventListener("change", conferir);
    return () => form.removeEventListener("change", conferir);
  });
  return <input ref={ref} name="documento" defaultValue={valor} className="campo num" autoCapitalize="characters" onInput={conferir} onBlur={conferir} onFocus={conferir} />;
}
