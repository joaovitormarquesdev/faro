import Link from "next/link";

import { Vazio } from "@/components/ui";

export const metadata = { title: "Página não encontrada" };

export default function NaoEncontrado() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl items-center px-4">
      <div className="w-full">
        <Vazio icone="bussola" titulo="Página não encontrada" texto="O link pode estar errado ou o item foi apagado." acao={<Link href="/" className="btn btn-acao">Voltar ao início</Link>} />
      </div>
    </main>
  );
}
