import "./lonora.css"; // estilos da casa num arquivo só (consolidação, 31/12/2026)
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
