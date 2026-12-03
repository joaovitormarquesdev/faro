import { Cabecalho } from "@/components/ui";

/** Tela Sites sem o monitoramento instalado (opcional, ligado no npm run setup). */
export function MonitoramentoDesligado() {
  return (
    <>
      <Cabecalho sobre="Dinheiro" titulo="Sites" sub="Monitoramento dos sites dos clientes." />
      <section className="caixa flex flex-col items-start gap-3 p-6">
        <h2 className="text-[17px]">O monitoramento não está ligado</h2>
        <p className="max-w-[60ch] text-[14px] text-tinta-2">
          É opcional, como o Rastro e o WhatsApp. Ligado, o Garimpo testa os sites dos clientes e mostra se estão no ar, quanto demoram para abrir e quando caíram. Para ligar, pare o sistema e rode:
        </p>
        <code className="rounded-lg bg-rebaixo px-3 py-2 text-[13px]">npm run setup</code>
        <p className="text-[13px] text-tinta-3">e responda “s” na pergunta do monitoramento.</p>
      </section>
    </>
  );
}
