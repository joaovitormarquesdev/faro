import path from "node:path";
import fs from "node:fs/promises";
import { chromium, type BrowserContext, type Page } from "playwright";

export type EstadoJanela = { visivel: boolean; aberto: boolean; buscando: boolean; trocaPendente: boolean };

class BrowserManager {
  private context?: Promise<BrowserContext>;
  private active = 0;
  private waiters: Array<() => void> = [];
  private sessions = new Map<string, Page>();
  readonly profileDir = path.resolve(process.cwd(), ".local", "rastro-profile");
  /** Escolha feita no painel (Conexões → Rastro). Guardada em .local/janela.json; sem ela vale o GOOGLE_MAPS_HEADLESS. */
  private readonly arquivoJanela = path.resolve(process.cwd(), ".local", "janela.json");
  private visivelEscolhido?: boolean;
  /** Modo com que o Chromium aberto foi lançado. */
  private visivelAberto?: boolean;
  private carregou = false;

  private async carregarEscolha() {
    if (this.carregou) return;
    this.carregou = true;
    try { const j = JSON.parse(await fs.readFile(this.arquivoJanela, "utf8")); if (typeof j.visivel === "boolean") this.visivelEscolhido = j.visivel; } catch { /* sem escolha salva */ }
  }
  private async visivel() { await this.carregarEscolha(); return this.visivelEscolhido ?? process.env.GOOGLE_MAPS_HEADLESS !== "1"; }

  private async getContext() {
    return this.context ||= (async () => {
      await fs.mkdir(this.profileDir, { recursive: true });
      const visivel = await this.visivel();
      const context = await chromium.launchPersistentContext(this.profileDir, { headless: !visivel, locale: "pt-BR", viewport: { width: 1440, height: 900 }, args: ["--lang=pt-BR"] });
      this.visivelAberto = visivel;
      // Janela fechada (à mão ou por queda do Chromium): esquece o contexto para a próxima busca abrir outro,
      // em vez de responder erro_interno para sempre.
      context.on("close", () => { this.context = undefined; this.visivelAberto = undefined; this.sessions.clear(); this.active = 0; this.waiters.splice(0).forEach(w => w()); });
      return context;
    })().catch(error => { this.context = undefined; throw error; });
  }

  async estadoJanela(): Promise<EstadoJanela> {
    const visivel = await this.visivel();
    const aberto = this.visivelAberto !== undefined;
    return { visivel, aberto, buscando: this.active > 0, trocaPendente: aberto && this.visivelAberto !== visivel };
  }

  /** Mostra ou esconde o Chromium. Parado: fecha agora e a próxima busca já abre no modo novo. Buscando: troca quando a busca terminar. */
  async definirVisivel(visivel: boolean) {
    await this.carregarEscolha();
    this.visivelEscolhido = visivel;
    await fs.mkdir(path.dirname(this.arquivoJanela), { recursive: true });
    await fs.writeFile(this.arquivoJanela, JSON.stringify({ visivel }));
    await this.trocarSeParado();
    return this.estadoJanela();
  }

  private async trocarSeParado() {
    if (this.active > 0 || this.visivelAberto === undefined || this.visivelAberto === await this.visivel()) return;
    await this.close();
  }

  /** Traz a janela para a frente (abre o Maps se não houver busca), para resolver captcha ou aquecer o perfil. Só no modo visível. */
  async abrirJanela() {
    if (!(await this.visivel())) return false;
    await this.trocarSeParado();
    const context = await this.getContext();
    const emUso = [...this.sessions.values()].find(p => !p.isClosed());
    if (emUso) { await emUso.bringToFront(); return true; }
    const page = context.pages().find(p => !p.isClosed() && p.url() !== "about:blank" && !this.ehDeSessao(p)) || context.pages().find(p => p.url() === "about:blank") || await context.newPage();
    if (page.url() === "about:blank") await page.goto("https://www.google.com/maps?hl=pt-BR", { waitUntil: "domcontentloaded" }).catch(() => undefined);
    await page.bringToFront();
    return true;
  }
  private ehDeSessao(p: Page) { return [...this.sessions.values()].includes(p); }
  async page(sessionId: string): Promise<Page> {
    const retained = this.sessions.get(sessionId); if (retained && !retained.isClosed()) { await retained.bringToFront(); return retained; }
    if (this.active >= 2) await new Promise<void>(resolve => this.waiters.push(resolve));
    this.active++;
    const context = await this.getContext();
    const existing = context.pages().find(p => p.url() === "about:blank");
    const page = existing || await context.newPage(); this.sessions.set(sessionId, page); return page;
  }
  async release(sessionId: string, page: Page, retain = false) {
    if (retain) { await page.bringToFront().catch(() => undefined); return; }
    this.sessions.delete(sessionId); await page.close().catch(() => undefined); this.active--;
    // Troca de modo pedida no meio da busca: aplica agora que acabou (se ninguém estiver esperando a vez).
    if (this.active === 0 && this.waiters.length === 0) await this.trocarSeParado().catch(() => undefined);
    this.waiters.shift()?.();
  }
  async focus(sessionId: string) { const page = this.sessions.get(sessionId); if (page && !page.isClosed()) { await page.bringToFront(); return true; } return false; }
  async close() { if (this.context) await (await this.context).close().catch(() => undefined); this.context = undefined; }
  async executablePath() { return chromium.executablePath(); }
}

const globalState = globalThis as unknown as { rastroMapsBrowser?: BrowserManager };
export const mapsBrowser = globalState.rastroMapsBrowser ||= new BrowserManager();
