import { novoCliente } from "@/acoes/clientes";
import { CamposCliente } from "@/components/campos-cliente";
import { Enviar, Form } from "@/components/cliente";
import { Cabecalho } from "@/components/ui";

export const metadata = { title: "Cadastrar cliente" };

export default function NovoCliente() {
  return (
    <>
      <Cabecalho titulo="Cadastrar cliente" voltar={{ href: "/clientes", texto: "Clientes" }} sub="Para quem comprou fora da esteira. Negócio fechado na esteira vira cliente pela ficha dele." />
      <Form acao={novoCliente} className="caixa max-w-[720px] p-5">
        <CamposCliente />
        <div className="mt-5">
          <Enviar>Cadastrar</Enviar>
        </div>
      </Form>
    </>
  );
}
