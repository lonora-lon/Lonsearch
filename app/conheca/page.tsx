import type { Metadata } from "next";
import Landing from "@/components/pages/Landing";

export const metadata: Metadata = {
  title: "Lonora · Inteligência de congressos e mercado para a indústria da saúde",
  description: "Congressos médicos do Brasil ligados aos hospitais, ao SUS, aos planos de saúde, às licitações e aos estudos clínicos. Para dispositivos médicos, farmacêuticas e distribuidores.",
};

export default function Page() { return <Landing />; }
