"use client";
import { useEffect, useState } from "react";
import { supa } from "@/lib/supa";
import type { Area } from "../store";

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
type Stat = { next: number; soon: number; total: number; running: boolean; nextName?: string; nextDate?: string; nextCity?: string };
type Kpi = { total: number; next: number; talks: number; doctors: number };

const fmt = (n?: number) => (n == null ? "–" : n.toLocaleString("pt-BR"));
const day = (d?: string) => (d ? new Date(d + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "") : "");

export default function Home() {
  const [st, setSt] = useState<Partial<Record<Area, Stat>>>({});
  const [kpi, setKpi] = useState<Kpi | null>(null);
  const [at, setAt] = useState<string>("");
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const now = new Date();
      const today = now.toISOString().slice(0, 10);
      const in90 = new Date(now.getTime() + 90 * 864e5).toISOString().slice(0, 10);
      const [{ data: cs }, { data: rs }, ap, pp] = await Promise.all([
        supa().from("ls_congresses").select("area,name,start_date,end_date,status,city").neq("status", "descartado").range(0, 9999),
        supa().from("ls_runs").select("area,status").eq("status", "running").gte("started_at", new Date(Date.now() - 20 * 60000).toISOString()),
        supa().from("ls_appearances").select("id", { count: "exact", head: true }),
        supa().from("ls_people").select("id", { count: "exact", head: true }),
      ]);
      const out: Partial<Record<Area, Stat>> = {};
      let total = 0, next = 0;
      for (const a of ORDER) {
        const list = (cs || []).filter((c: any) => (c.area || "vascular") === a);
        const fut = list.filter((c: any) => (c.end_date || c.start_date || "") >= today).sort((x: any, y: any) => (x.start_date || "").localeCompare(y.start_date || ""));
        out[a] = { next: fut.length, soon: fut.filter((c: any) => (c.start_date || "") <= in90).length, total: list.length, running: (rs || []).some((r: any) => (r.area || "vascular") === a), nextName: fut[0]?.name, nextDate: fut[0]?.start_date, nextCity: fut[0]?.city };
        total += list.length; next += fut.length;
      }
      if (!alive) return;
      setSt(out);
      setKpi({ total, next, talks: ap.count || 0, doctors: pp.count || 0 });
      setAt(now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
    };
    load();
    const t = setInterval(load, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  const anyRunning = ORDER.some((a) => st[a]?.running);

  return (
    <div className="hx">
      <header className="hx-top">
        <div className="brand"><div className="brand-mark">LS</div><div className="brand-name">LONSEARCH</div></div>
        <div className="hx-live"><span className={`hx-dot ${anyRunning ? "run" : ""}`} />{anyRunning ? "Robôs buscando agora" : "Ao vivo"}{at ? <span className="hx-at"> · {at}</span> : null}</div>
      </header>

      <section className="hx-hero">
        <div className="hx-eyebrow">Radar de congressos médicos</div>
        <h1>Todos os congressos do Brasil.<br /><span>Em um só lugar.</span></h1>
        <p>Sete especialidades monitoradas todos os dias em fontes abertas: sociedades, agendas oficiais, plataformas e notícias. Programações originais, palestras e médicos organizados por edição.</p>
      </section>

      <section className="hx-kpis">
        {[
          ["Congressos mapeados", kpi?.total],
          ["Próximos", kpi?.next],
          ["Palestras na base", kpi?.talks],
          ["Médicos", kpi?.doctors],
        ].map(([l, v]) => (
          <div key={l as string} className="hx-kpi"><b>{fmt(v as number | undefined)}</b><span>{l}</span></div>
        ))}
      </section>

      <section className="hx-grid">
        {ORDER.map((a) => {
          const m = AREA_META[a]; const s = st[a];
          return (
            <a key={a} href={`#/${a}/congressos`} className="hx-card" style={{ ["--c1" as any]: m.c1, ["--c2" as any]: m.c2 }}>
              <div className="hx-card-glow" />
              <div className="hx-card-top">
                <span className="hx-mark" />
                <span className="hx-label">{m.label}</span>
                {s?.running ? <span className="hx-run"><span className="hx-dot run" />buscando</span> : null}
              </div>
              <div className="hx-num">{s ? s.next : "–"}<small>próximos</small></div>
              <div className="hx-meta">{s ? <>{fmt(s.total)} no total{s.soon ? <> · <b>{s.soon}</b> nos próximos 90 dias</> : null}</> : "carregando"}</div>
              <div className="hx-sub">{m.sub}</div>
              <div className="hx-next">
                {s?.nextName ? (
                  <>
                    <span className="hx-next-l">Próximo</span>
                    <span className="hx-next-n">{s.nextName}</span>
                    <span className="hx-next-d">{day(s.nextDate)}{s.nextCity ? ` · ${s.nextCity}` : ""}</span>
                  </>
                ) : <span className="hx-next-l">Sem próximos cadastrados</span>}
              </div>
              <span className="hx-go" aria-hidden>→</span>
            </a>
          );
        })}
        <div className="hx-card hx-card-info">
          <div className="hx-card-top"><span className="hx-label" style={{ color: "var(--ink)" }}>Como funciona</span></div>
          <ul>
            <li><b>Robô diário</b>A partir das 06:00, uma área por vez</li>
            <li><b>Só regras</b>Sem IA na coleta</li>
            <li><b>Fontes abertas</b>Cada edição verificada</li>
            <li><b>Programações originais</b>Guardadas no formato em que foram publicadas</li>
          </ul>
        </div>
      </section>

      <footer className="hx-foot">LonSearch · Lonora</footer>
    </div>
  );
}
