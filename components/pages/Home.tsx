"use client";
import { logout } from "../logout";
import { todayBR } from "@/lib/crawler/dates";
import { useEffect, useState } from "react";
import { supa, readAll } from "@/lib/supa";
import type { Area } from "../store";
import { Brain } from "../Brand";
import { useMe } from "../me";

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
  const { me } = useMe();
  const [st, setSt] = useState<Partial<Record<Area, Stat>>>({});
  const [kpi, setKpi] = useState<Kpi | null>(null);
  const [slide, setSlide] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const today = todayBR();
      const [cs, { data: rs }, ap, pp] = await Promise.all([
        readAll<any>("ls_congresses", "id,area,name,start_date,end_date,status", (q: any) => q.neq("status", "descartado")).catch(() => [] as any[]), // em páginas: o servidor corta em 1.000 linhas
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
    const t = setInterval(load, 30000);
    const r = setInterval(() => setSlide((x) => (x + 1) % SLIDES.length), 7000);
    return () => { alive = false; clearInterval(t); clearInterval(r); };
  }, []);
  const h = Number(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }));
  const hello = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const first = (me?.user?.name || "").split(" ")[0];
  const fmt = (n?: number) => (n == null ? "–" : n.toLocaleString("pt-BR"));
  const areas = ORDER.filter((a) => !allowed || allowed.includes(a));
  return (
    <div className="hz">
      <section className="hz-left">
        <div className="hz-tile"><Brain size={26} stroke={1.5} /></div>
        <div className="hz-eyebrow">Lonora{me?.org?.name ? ` · ${me.org.name}` : ""}</div>
        <h1 className="hz-title">{hello}{first ? `, ${first}` : ""}.</h1>
        <p className="hz-lead">Seu ambiente de inteligência de mercado e congressos. Escolha a especialidade para abrir o patrimônio de dados.</p>
        <div className="hz-card">
          <div className="hz-card-h"><b>Especialidades</b><small>{fmt(kpi?.next)} congressos à frente</small></div>
          {areas.map((a) => {
            const m = AREA_META[a]; const s = st[a];
            return (
              <a key={a} href={`#/${a}/briefing`} className="hz-area">
                <i style={{ background: m.color }} />
                <span><b>{m.label}</b><small>{s?.nextName ? `Próximo: ${s.nextName}${s.nextDate ? ` · ${new Date(s.nextDate + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}` : ""}` : m.sub}</small></span>
                <em>{s ? s.next : "–"}<small>próximos</small></em>
                {s?.running ? <span className="hz-live" title="Robô buscando agora" /> : null}
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </a>
            );
          })}
        </div>
        <div className="hz-foot">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6Z" /><path d="m9 12 2 2 4-4" /></svg>
          Dados públicos e oficiais, cruzados por regras auditáveis, sem IA. Acesso exclusivo por conta. <a href="/privacidade" target="_blank" rel="noreferrer">Privacidade</a> · <a href="#" onClick={(e) => { e.preventDefault(); logout(); }}>Sair da conta</a>
        </div>
      </section>
      <Showcase slide={slide} setSlide={setSlide} stats={kpi ? [[kpi.total, "congressos"], [kpi.talks, "palestras"], [kpi.doctors, "palestrantes"]] : null} />
    </div>
  );
}

/** Painel grafite da marca (tela inicial e login): manchete rotativa, pilares e vitrine viva. */
export function Showcase({ slide, setSlide, stats }: { slide: number; setSlide: (i: number) => void; stats: [number, string][] | null }) {
  const S = SLIDES[slide];
  const fmt = (n?: number) => (n == null ? "–" : n.toLocaleString("pt-BR"));
  return (
      <section className="hz-right">
        <div className="hz-glow" />
        <div className="hz-copy">
          <span className="hz-pill"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="9" r="5" /><path d="m9 13.5-1.5 7.5L12 18.5l4.5 2.5-1.5-7.5" /></svg>{S.pill}</span>
          <h2 key={slide} className="hz-h">{S.h}</h2>
          <p className="hz-p">{S.p}</p>
          <div className="hz-dots">{SLIDES.map((_, i) => <button key={i} aria-label={`Destaque ${i + 1}`} className={i === slide ? "on" : ""} onClick={() => setSlide(i)} />)}</div>
          <div className="hz-feats">
            {FEATS.map((f) => (
              <div key={f.t} className="hz-feat">
                <span className="hz-ic">{f.ic}</span>
                <span><b>{f.t}</b><small>{f.d}</small></span>
              </div>
            ))}
          </div>
        </div>
        <div className="hz-visual">
          <div className="hz-orbit"><i /><i /><i /></div>
          <div className="hz-brain"><Brain size={210} stroke={0.7} /></div>
          <div className="hz-glass">
            <div className="hz-glass-h"><span>Lonora em ação</span><em><i className="hz-live" />ao vivo</em></div>
            <b className="hz-glass-t">Seis bases oficiais.<br />Um só ativo de inteligência.</b>
            <div className="hz-stats">
              {stats ? stats.map(([n, l]) => <span key={l}><b>{fmt(n)}</b>{l}</span>) : ["SUS", "CNES", "PNCP"].map((l) => <span key={l}><b>{l}</b>base oficial</span>)}
            </div>
          </div>
        </div>
      </section>
  );
}

export const SLIDES = [
  { pill: "Patrimônio de inteligência", h: "O mercado de dispositivos médicos, cruzado e pronto para decisão.", p: "Produção do SUS, capacidade dos hospitais, compras públicas, congressos, ciência e estudos clínicos em um único ativo — com a evidência de cada número." },
  { pill: "Inteligência de congressos", h: "Os congressos do Brasil, com os fatos de cada programação.", p: "Tema, rede de hospitais dos palestrantes e território. Sem nota e sem indicação: a fonte de cada número, para a sua equipe decidir." },
  { pill: "Sinais de mercado", h: "Sinais de mercado com a evidência de cada fonte.", p: "Hospitais em aceleração, capacidade instalada, editais públicos e territórios sem palco científico — cruzados e atualizados toda semana. Inteligência para apoiar a sua decisão." },

];
const ic = (children: React.ReactNode) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
const FEATS = [
  { t: "Congressos", d: "Agenda e fatos das programações: tema, rede de hospitais e território, sem nota.", ic: ic(<><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>) },
  { t: "Sinais cruzados", d: "Congressos, SUS, hospitais e ciência viram sinais com evidência.", ic: ic(<><path d="M3 17l5-5 4 4 8-8" /><path d="M15 8h5v5" /></>) },
  { t: "Contas estratégicas", d: "Volume, capacidade instalada, especialistas e compras por hospital.", ic: ic(<><path d="M4 21V8l8-5 8 5v13" /><path d="M9 21v-6h6v6" /><path d="M12 8v4M10 10h4" /></>) },

];
