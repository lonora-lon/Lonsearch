"use client";
import { todayBR } from "@/lib/crawler/dates";
import { useEffect, useState } from "react";
import { supa } from "@/lib/supa";
import type { Area } from "../store";
import { Prism } from "../Brand";

export const AREA_META: Record<Area, { label: string; color: string; sub: string; c1: string; c2: string }> = {
  vascular: { label: "Vascular", color: "#E5484D", sub: "Cirurgia vascular, angiologia e endovascular", c1: "#ff8a8f", c2: "#c2272d" },
  urologia: { label: "Urologia", color: "#2F7CF6", sub: "Urologia, uro-oncologia, endourologia e andrologia", c1: "#7fb2ff", c2: "#1b5fd1" },
  cardiologia: { label: "Cardiologia", color: "#8B5CF6", sub: "Clínica, hemodinâmica, arritmia e imagem", c1: "#bba0ff", c2: "#6a3fe0" },
  oncologia: { label: "Oncologia", color: "#12A594", sub: "Clínica, radioterapia, cirurgia oncológica e mastologia", c1: "#6fe0cf", c2: "#0b7f71" },
  endocrinologia: { label: "Endocrinologia", color: "#F59E0B", sub: "Diabetes, obesidade, tireoide e osteometabolismo", c1: "#ffd27a", c2: "#c46f00" },
  ortopedia: { label: "Ortopedia", color: "#EC4899", sub: "Trauma, joelho, quadril, coluna, mão e ombro", c1: "#ff9fcd", c2: "#c0256e" },
  hematologia: { label: "Hematologia", color: "#4D9F0C", sub: "Hemoterapia, TMO, terapia celular e hemostasia", c1: "#a6e36b", c2: "#3b7d07" },
};
const ORDER: Area[] = ["vascular", "urologia", "cardiologia", "oncologia", "endocrinologia", "ortopedia", "hematologia"];
type Kpi = { total: number; next: number; talks: number; doctors: number };
type Stat = { next: number; total: number; running: boolean; nextName?: string; nextDate?: string };

export default function Home({ allowed }: { allowed?: Area[] | null } = {}) {
  const [st, setSt] = useState<Partial<Record<Area, Stat>>>({});
  const [kpi, setKpi] = useState<Kpi | null>(null);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const today = todayBR();
      const [{ data: cs }, { data: rs }, ap, pp] = await Promise.all([
        supa().from("ls_congresses").select("area,name,start_date,end_date,status").neq("status", "descartado").range(0, 9999),
        supa().from("ls_runs").select("area,status").eq("status", "running").gte("started_at", new Date(Date.now() - 20 * 60000).toISOString()),
        supa().from("ls_appearances").select("id", { count: "exact", head: true }),
        supa().from("ls_people").select("id", { count: "exact", head: true }).is("merged_into", null).eq("opt_out", false).gt("appearance_count", 0), // sem fichas unificadas, sem quem pediu exclusão
      ]);
      const out: Partial<Record<Area, Stat>> = {};
      for (const a of ORDER) {
        const list = (cs || []).filter((c: any) => (c.area || "vascular") === a);
        const fut = list.filter((c: any) => (c.end_date || c.start_date || "") >= today).sort((x: any, y: any) => (x.start_date || "").localeCompare(y.start_date || ""));
        out[a] = { next: fut.length, total: list.length, running: (rs || []).some((r: any) => (r.area || "vascular") === a), nextName: fut[0]?.name, nextDate: fut[0]?.start_date };
      }
      if (!alive) return;
      setSt(out);
      const all = Object.values(out) as Stat[];
      setKpi({ total: all.reduce((n, x) => n + x.total, 0), next: all.reduce((n, x) => n + x.next, 0), talks: ap.count || 0, doctors: pp.count || 0 });
    };
    load();
    const t = setInterval(load, 20000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  return (
    <div className="home">
      <div className="home-head">
        <div className="brand lo-brand" style={{ justifyContent: "center" }}><Prism size={44} /><div className="lo-word lo-word-xl">Lonora<sup>™</sup></div></div>
        <h1><b>Inteligência que conecta</b> ciência, mercado e decisões.</h1>
        <p>Congressos, hospitais, compras públicas e ciência em uma única plataforma para a indústria da saúde. Escolha a área.</p>
      </div>
      <div className="hx-kpis">
        {([["Congressos mapeados", kpi?.total], ["Próximos", kpi?.next], ["Palestras na base", kpi?.talks], ["Médicos", kpi?.doctors]] as const).map(([l, v]) => (
          <div key={l} className="hx-kpi"><b>{v == null ? "–" : v.toLocaleString("pt-BR")}</b><span>{l}</span></div>
        ))}
      </div>
      <div className="home-orbs">
        {ORDER.filter((a) => !allowed || allowed.includes(a)).map((a, i) => {
          const m = AREA_META[a]; const s = st[a];
          return (
            <a key={a} href={`#/${a}/visao`} className="home-orb" style={{ ["--c1" as any]: m.c1, ["--c2" as any]: m.c2, ["--d" as any]: `${18 + i * 4}s` }}>
              <div className="ho-ring" />
              <div className="ho-ring ho-ring-2" />
              <div className="ho-disc">
                <span className="ho-label">{m.label}</span>
                <span className="ho-num">{s ? s.next : "–"}</span>
                <span className="ho-cap">{s ? `próximos · ${s.total} no total` : "carregando"}</span>
                {s?.running ? <span className="ho-run"><span className="dot run" />buscando agora</span> : null}
              </div>
              <div className="ho-sub">{m.sub}</div>
              {s?.nextName ? <div className="ho-next">Próximo: {s.nextName}{s.nextDate ? ` · ${new Date(s.nextDate + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}` : ""}</div> : <div className="ho-next">&nbsp;</div>}
            </a>
          );
        })}
      </div>
      <div className="home-foot">Dados públicos, atualizados por robôs sem IA · Lonora · <a href="/privacidade" target="_blank" rel="noreferrer">Privacidade</a></div>
    </div>
  );
}
