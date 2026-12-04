"use client";

import Link from "next/link";

import { Vazio } from "@/components/ui";

export default function Erro({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <Vazio
      icone="recarregar"
      titulo="Algo deu errado nesta tela"
      texto={<>Tente de novo. Se continuar, olhe o terminal do Faro{error.digest ? <> (código {error.digest})</> : null}.</>}
      acao={
        <div className="flex gap-2">
          <button type="button" onClick={retry} className="btn btn-acao">Tentar de novo</button>
          <Link href="/" className="btn btn-linha">Voltar ao início</Link>
        </div>
      }
    />
  );
}
