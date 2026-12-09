import "./globals.css";
import type { Metadata } from "next";
// fontes embutidas no próprio sistema (o build não depende mais do Google Fonts)
import "@fontsource-variable/inter";
import "@fontsource-variable/outfit";

export const metadata: Metadata = {
  title: "LonSearch",
  description: "Radar de congressos médicos · Vascular, Urologia, Cardiologia",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
