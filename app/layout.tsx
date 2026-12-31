import "./globals.css";
import "./fino.css";
import "./padrao.css";
import "./folha.css";
// a faixa da escolha (FamPicker) vem junto com o estilo da casa: carregada só com a tela, aparecia 1 ou 2 segundos sem estilo (31/12/2026)
import "@/components/fampicker.css";
import "@/components/pages/topo.css";
// design da sutileza: a última camada, só acabamento (apagar esta linha retira tudo)
import "./sutil.css";
import type { Metadata } from "next";
// fontes embutidas no próprio sistema (o build não depende mais do Google Fonts)
import "@fontsource-variable/inter/opsz.css";
import "@fontsource-variable/outfit";

export const metadata: Metadata = {
  title: "Lonora",
  description: "Lonora · inteligência que conecta ciência, mercado e decisões",
  icons: { icon: "/icon.svg", apple: "/apple-icon.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
