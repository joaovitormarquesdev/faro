"use client";

// Só aparece se o próprio layout raiz quebrar: sem CSS global, por isso o estilo inline.
export default function ErroGeral({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", fontFamily: "system-ui, sans-serif", background: "#f5f6f8", color: "#1b1f26" }}>
        <title>Erro · Faro</title>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>O Faro não conseguiu abrir</h1>
          <p style={{ margin: "0 0 16px", color: "#5b6270" }}>Tente de novo. Se continuar, olhe o terminal do Faro{error.digest ? ` (código ${error.digest})` : ""}.</p>
          <button type="button" onClick={retry} style={{ padding: "10px 18px", borderRadius: 10, border: 0, background: "#1b1f26", color: "#fff", cursor: "pointer" }}>Tentar de novo</button>
        </div>
      </body>
    </html>
  );
}
