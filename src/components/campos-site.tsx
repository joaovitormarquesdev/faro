import { Campo } from "@/components/ui";

type SiteEditavel = { id?: string; nome: string | null; url: string; dominio: string | null; plataforma: string | null; entregueEm: Date | null; valorImplantacao: number | null; monitorar: boolean; observacoes: string | null };

const PLATAFORMAS = ["Vercel", "Netlify", "Cloudflare", "Hostinger", "HostGator", "Locaweb", "WordPress", "Wix", "Shopify"];

/** Campos do site (os do FormularioSite do painel-crm-sites). Mesmos no cadastro e na edição. */
export function CamposSite({ s }: { s?: SiteEditavel }) {
  const lista = `plataformas-${s?.id ?? "novo"}`;
  return (
    <>
      <div className="sm:col-span-2">
        <Campo rotulo="Endereço (URL)">
          <input name="url" required maxLength={500} defaultValue={s?.url} className="campo" inputMode="url" placeholder="https://www.sitedocliente.com.br" />
        </Campo>
      </div>
      <Campo rotulo="Nome do site">
        <input name="nome" maxLength={120} defaultValue={s?.nome ?? ""} className="campo" placeholder="Ex.: Site institucional" />
      </Campo>
      <Campo rotulo="Domínio" dica="Em branco: o do endereço.">
        <input name="dominio" maxLength={253} defaultValue={s?.dominio ?? ""} className="campo" placeholder="sitedocliente.com.br" />
      </Campo>
      <Campo rotulo="Hospedagem ou plataforma">
        <input name="plataforma" maxLength={80} defaultValue={s?.plataforma ?? ""} className="campo" list={lista} placeholder="Ex.: Vercel" />
      </Campo>
      <datalist id={lista}>
        {PLATAFORMAS.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <Campo rotulo="Data de entrega">
        <input name="entregueEm" type="date" defaultValue={s?.entregueEm ? s.entregueEm.toISOString().slice(0, 10) : ""} className="campo" />
      </Campo>
      <Campo rotulo="Valor da implantação (R$)">
        <input name="valorImplantacao" defaultValue={s?.valorImplantacao != null ? (s.valorImplantacao / 100).toFixed(2).replace(".", ",") : ""} className="campo num" inputMode="decimal" placeholder="497,00" />
      </Campo>
      <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 self-end text-[14px]">
        <input type="checkbox" name="monitorar" defaultChecked={s?.monitorar ?? true} className="accent-[var(--acao)]" />
        Monitorar se está no ar
      </label>
      <div className="sm:col-span-2">
        <Campo rotulo="Observações">
          <textarea name="observacoes" maxLength={4000} rows={2} defaultValue={s?.observacoes ?? ""} className="campo" placeholder="Acessos, onde está o código, combinados..." />
        </Campo>
      </div>
    </>
  );
}
