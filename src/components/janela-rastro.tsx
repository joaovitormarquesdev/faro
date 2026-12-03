"use client";

import { useState, useTransition } from "react";

import { janelaDoRastro } from "@/acoes/conexoes";
import type { EstadoJanela } from "@/lib/rastro";

type Estado = EstadoJanela | { erro: string };

/**
 * Janela do Chromium do Rastro: mostrar enquanto busca (ver o que ele faz,
 * resolver captcha) ou deixar escondida. "Abrir janela" traz o Maps para a frente.
 */
export function JanelaRastro({ inicial }: { inicial: Estado }) {
  const [estado, setEstado] = useState<Estado>(inicial);
  const [aviso, setAviso] = useState<{ texto: string; ok: boolean } | null>(null);
  const [rodando, iniciar] = useTransition();
  const rodar = (mudar?: { visivel?: boolean; abrir?: boolean }, ok?: string) =>
    iniciar(async () => {
      const r = await janelaDoRastro(mudar);
      if ("erro" in r) {
        setAviso({ texto: r.erro, ok: false });
        if (!mudar) setEstado(r);
        return;
      }
      setEstado(r);
      setAviso(ok ? { texto: ok, ok: true } : null);
    });

  const e = "erro" in estado ? null : estado;
  return (
    <section className="caixa p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[20px]">Janela do Chromium</h3>
          <p className="mt-1 max-w-[68ch] text-[14px] text-tinta-3">
            Visível, você vê o Rastro trabalhando no Google Maps e resolve um captcha se ele aparecer. Escondida, ele busca sem abrir janela (o padrão numa VPS sem tela).
          </p>
        </div>
        {e && <span className={`selo ${e.visivel ? "selo-ok" : ""}`}>{e.visivel ? "visível" : "escondida"}</span>}
      </div>

      {e ? (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3" role="group" aria-label="Janela do Chromium">
            <button type="button" className={`btn btn-sm ${e.visivel ? "btn-acao" : "btn-linha"}`} aria-pressed={e.visivel} disabled={rodando || e.visivel} onClick={() => rodar({ visivel: true }, "Pronto: a próxima busca abre a janela.")}>
              Mostrar
            </button>
            <button type="button" className={`btn btn-sm ${!e.visivel ? "btn-acao" : "btn-linha"}`} aria-pressed={!e.visivel} disabled={rodando || !e.visivel} onClick={() => rodar({ visivel: false }, "Pronto: o Rastro passa a buscar escondido.")}>
              Esconder
            </button>
            <button type="button" className="btn btn-linha btn-sm" disabled={rodando || !e.visivel} title={e.visivel ? undefined : "Mostre a janela antes"} onClick={() => rodar({ abrir: true }, "Janela aberta no seu computador.")}>
              Abrir janela
            </button>
            {rodando && <span className="text-[13px] text-tinta-3">Aguarde…</span>}
          </div>
          {e.trocaPendente && <p className="mt-3 text-[13px] text-tinta-3">Há uma busca rodando: a troca vale quando ela terminar.</p>}
        </>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-[14px] text-alerta">{"erro" in estado ? estado.erro : null}</p>
          <button type="button" className="btn btn-linha btn-sm" disabled={rodando} onClick={() => rodar()}>
            Tentar de novo
          </button>
        </div>
      )}
      {aviso && e && (
        <p role={aviso.ok ? "status" : "alert"} className={`entra mt-3 text-[14px] ${aviso.ok ? "text-ok" : "text-erro"}`}>
          {aviso.texto}
        </p>
      )}
    </section>
  );
}
