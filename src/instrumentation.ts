import { z } from "zod";

// Roda uma vez ao subir o servidor: mensagens de validação do zod em português (API e ações do painel).
export function register() {
  z.config(z.locales.ptBR());
}
