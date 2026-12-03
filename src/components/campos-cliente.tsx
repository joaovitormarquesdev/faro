import { CampoCidade } from "@/components/campo-cidade";
import { CampoDocumento } from "@/components/campo-documento";
import { Campo } from "@/components/ui";
import { STATUS_CLIENTE } from "@/lib/clientes";
import { documentoLegivel } from "@/lib/documento";

type Dados = {
  nome?: string;
  tipoPessoa?: string;
  documento?: string | null;
  representante?: string | null;
  email?: string | null;
  whatsapp?: string | null;
  cidade?: string | null;
  endereco?: string | null;
  valorMensal?: number | null;
  diaVencimento?: number | null;
  inicioEm?: Date | null;
  status?: string;
  observacoes?: string | null;
};

const reais = (c?: number | null) => (c === null || c === undefined ? "" : (c / 100).toFixed(2).replace(".", ","));
const dia = (d?: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

/** Campos do cliente: os mesmos no cadastro e na edição. */
export function CamposCliente({ c = {}, comStatus = false }: { c?: Dados; comStatus?: boolean }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Campo rotulo="Nome do cliente">
          <input name="nome" defaultValue={c.nome ?? ""} className="campo" required minLength={2} />
        </Campo>
      </div>
      <Campo rotulo="Pessoa">
        <select name="tipoPessoa" defaultValue={c.tipoPessoa ?? "PJ"} className="campo">
          <option value="PJ">Jurídica (CNPJ)</option>
          <option value="PF">Física (CPF)</option>
        </select>
      </Campo>
      <Campo rotulo="CPF ou CNPJ" dica="Opcional agora; o contrato vai pedir.">
        <CampoDocumento valor={c.documento ? documentoLegivel(c.documento) : ""} />
      </Campo>
      <Campo rotulo="Representante" dica="Quem assina pela empresa.">
        <input name="representante" defaultValue={c.representante ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="E-mail">
        <input name="email" type="email" defaultValue={c.email ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="WhatsApp" dica="DDD + número.">
        <input name="whatsapp" defaultValue={c.whatsapp ?? ""} className="campo num" inputMode="tel" />
      </Campo>
      <Campo rotulo="Cidade">
        <CampoCidade valor={c.cidade ?? ""} />
      </Campo>
      <div className="sm:col-span-2">
        <Campo rotulo="Endereço">
          <input name="endereco" defaultValue={c.endereco ?? ""} className="campo" />
        </Campo>
      </div>
      <Campo rotulo="Mensalidade (R$)">
        <input name="valorMensal" defaultValue={reais(c.valorMensal)} className="campo num" inputMode="decimal" placeholder="89,90" />
      </Campo>
      <Campo rotulo="Vence todo dia" dica="De 1 a 28.">
        <input name="diaVencimento" type="number" min={1} max={28} defaultValue={c.diaVencimento ?? ""} className="campo num" />
      </Campo>
      <Campo rotulo="Cliente desde">
        <input name="inicioEm" type="date" defaultValue={dia(c.inicioEm)} className="campo num" />
      </Campo>
      {comStatus && (
        <Campo rotulo="Situação">
          <select name="status" defaultValue={c.status ?? "ATIVO"} className="campo">
            {STATUS_CLIENTE.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        </Campo>
      )}
      <div className="sm:col-span-2">
        <Campo rotulo="Observações">
          <textarea name="observacoes" defaultValue={c.observacoes ?? ""} rows={3} className="campo" />
        </Campo>
      </div>
    </div>
  );
}
