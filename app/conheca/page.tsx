import type { Metadata } from "next";
import Landing from "@/components/pages/Landing";

export const metadata: Metadata = {
  title: "Lonora · Inteligência de mercado para dispositivos médicos",
  description: "SUS, planos de saúde, hospitais, compras públicas e congressos brasileiros cruzados por linha de produto e território.",
};

export default function Page() { return <Landing />; }
