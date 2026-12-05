"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LS, Sponsor, Congress } from "../store";
import type { Nav } from "../App";
import { AREA_META } from "./Home";
import { SearchInput, Select, Kpi, normTxt, fmtRange, place, regionColor, REGIONS, WhenPill, Icon, safeHref } from "../ui";

export const TIER_ORDER = ["Diamante", "Platina", "Master", "Ouro", "Prata", "Bronze", "Apoio", "Expositor"];
const tierRank = (t?: string | null) => (t ? TIER_ORDER.indexOf(t) : 99) < 0 ? 98 : t ? TIER_ORDER.indexOf(t) : 99;
export const tierPill = (t?: string | null) => <span className={`pill ${t && tierRank(t) <= 3 ? "dark" : ""}`}>{t || "Patrocinador"}</span>;

export default function Sponsors({ ls, nav }: { ls: LS; nav: Nav }) {
  const [q, setQ] = useState("");
  const [year, setYear] = useState("Todos");
  const [region, setRegion] = useState("Todas");
  const [tier, setTier] = useState("Todas");
  const topRef = useRef<HTMLDivElement>(null);
  const years = useMemo(() => Array.from(new Set(ls.ships.map((s) => ls.byId.get(s.congress_id)?.start_date?.slice(0, 4)).filter(Boolean) as string[])).sort().reverse(), [ls.ships, ls.byId]);

  const shipsF = useMemo(() => ls.ships.filter((s) => {
    const c = ls.byId.get(s.congress_id);
    if (!c) return false;
    if (year !== "Todos" && !c.start_date?.startsWith(year)) return false;
    if (region !== "Todas" && c.region !== region) return false;
    if (tier !== "Todas" && s.tier !== tier) return false;
    return true;
  }), [ls.ships, ls.byId, year, region, tier]);
  const bySponsor = useMemo(() => {
    const m = new Map<string, typeof shipsF>();
    for (const s of shipsF) m.set(s.sponsor_id, [...(m.get(s.sponsor_id) || []), s]);
    return m;
  }, [shipsF]);
  const list = useMemo(() => ls.sponsors
    .filter((s) => bySponsor.has(s.id) && (!q || normTxt(s.name).includes(normTxt(q))))
    .sort((a, b) => (bySponsor.get(b.id)!.length - bySponsor.get(a.id)!.length) || a.name.localeCompare(b.name, "pt-BR")), [ls.sponsors, bySponsor, q]);
  const sel = (nav.sel && ls.sponsors.find((s) => s.id === nav.sel)) || list[0];
  useEffect(() => { const d = topRef.current?.querySelector(".detail-anchor") as HTMLElement | null; if (window.innerWidth > 1080) d?.scrollTo({ top: 0 }); else if (nav.sel) d?.scrollIntoView({ behavior: "smooth" }); }, [nav.sel]);
  const covered = new Set(ls.ships.map((s) => s.congress_id)).size;
  const top = list[0];

  return (
    <div className="page fade-in md" ref={topRef}>
      <div className="page-head">
        <div><h1>Patrocinadores</h1><p>Empresas que patrocinam congressos de {AREA_META[ls.area].label.toLowerCase()} no Brasil · extraídas dos sites oficiais</p></div>
      </div>
      <div data-g="4" style={{ marginBottom: 16 }}>
        <Kpi label="Empresas" value={list.length} hint="com patrocínio no filtro" />
        <Kpi label="Patrocínios" value={shipsF.length} hint="empresa × congresso" />
        <Kpi label="Congressos mapeados" value={covered} hint="com lista de patrocinadores" />
        <Kpi label="Maior presença" value={<span style={{ fontSize: 20 }}>{top ? top.name : "—"}</span>} hint={top ? `${bySponsor.get(top.id)!.length} congressos` : ""} />
      </div>
      <div className="row wrap" style={{ marginBottom: 16 }}>
        <SearchInput value={q} onChange={setQ} placeholder="Buscar empresa…" width={260} />
        <Select value={year} onChange={setYear} options={[{ v: "Todos", l: "Todos os anos" }, ...years.map((y) => ({ v: y, l: y }))]} />
        <Select value={region} onChange={setRegion} options={[{ v: "Todas", l: "Todas as regiões" }, ...REGIONS.filter((r) => r !== "Internacional").map((r) => ({ v: r, l: r }))]} />
        <Select value={tier} onChange={setTier} options={[{ v: "Todas", l: "Todas as cotas" }, ...TIER_ORDER.map((t) => ({ v: t, l: t }))]} />
      </div>
      {!ls.sponsors.length ? (
        <div className="card card-pad empty" style={{ padding: 48 }}>
          <div style={{ fontSize: 17, fontWeight: 600, color: "var(--ink)", marginBottom: 8 }}>Nenhum patrocinador mapeado ainda</div>
          O robô lê os logos dos sites oficiais a cada busca. Clique em “Buscar agora” na Visão geral para começar.
        </div>
      ) : (
        <div className="md-split">
          <div className="card pane" style={{ padding: 6 }}>
            {list.map((s, i) => {
              const n = bySponsor.get(s.id)!.length;
              return (
                <div key={s.id} className={`list-row ${sel?.id === s.id ? "sel" : ""}`} onClick={() => nav.go("patrocinadores", s.id)}>
                  <span className="faint" style={{ width: 20, textAlign: "right", fontVariantNumeric: "tabular-nums", fontSize: 12 }}>{i + 1}</span>
                  <div className="grow"><div style={{ fontWeight: 600 }}>{s.name}</div><div className="muted" style={{ fontSize: 11.5 }}>{n} {n === 1 ? "congresso" : "congressos"}</div></div>
                  <div className="bar-track" style={{ width: 70 }}><div className="bar-fill" style={{ width: `${(n / Math.max(1, bySponsor.get(list[0].id)!.length)) * 100}%` }} /></div>
                </div>
              );
            })}
          </div>
          <div className="pane detail-anchor">{sel ? <SponsorDetail s={sel} ls={ls} nav={nav} /> : <div className="card empty">Selecione uma empresa</div>}</div>
        </div>
      )}
    </div>
  );
}

function SponsorDetail({ s, ls, nav }: { s: Sponsor; ls: LS; nav: Nav }) {
  const rows = ls.ships.filter((x) => x.sponsor_id === s.id).map((x) => ({ x, c: ls.byId.get(x.congress_id) as Congress })).filter((r) => r.c).sort((a, b) => (b.c.start_date || "").localeCompare(a.c.start_date || ""));
  const tiers = rows.reduce<Record<string, number>>((acc, r) => ((acc[r.x.tier || "Patrocinador"] = (acc[r.x.tier || "Patrocinador"] || 0) + 1), acc), {});
  const byYear = rows.reduce<Record<string, number>>((acc, r) => { const y = r.c.start_date?.slice(0, 4) || "s/d"; acc[y] = (acc[y] || 0) + 1; return acc; }, {});
  return (
    <div className="card fade-in">
      <div className="head-card" style={{ paddingBottom: 18 }}>
        <div className="head-title">{s.name}</div>
        <div className="meta-row">
          <span>{rows.length} {rows.length === 1 ? "congresso" : "congressos"}</span>
          {s.website && <a href={safeHref(s.website)} target="_blank" rel="noreferrer" className="row" style={{ gap: 4 }}>Site {Icon.ext}</a>}
        </div>
        <div className="row wrap" style={{ gap: 6, marginTop: 12 }}>
          {Object.entries(tiers).sort((a, b) => tierRank(a[0]) - tierRank(b[0])).map(([t, n]) => <span key={t} className={`pill ${tierRank(t) <= 3 ? "dark" : ""}`}>{t} · {n}</span>)}
        </div>
        <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
          {Object.entries(byYear).sort().map(([y, n]) => <span key={y} className="pill">{y} · {n}</span>)}
        </div>
      </div>
      <div style={{ padding: "4px 18px 20px" }}>
        {rows.map(({ x, c }) => (
          <div key={x.id} className="list-row" onClick={() => nav.go("congressos", c.id)} style={{ alignItems: "flex-start" }}>
            <div className="grow">
              <div style={{ fontWeight: 600 }}>{c.name}</div>
              <div className="row muted" style={{ fontSize: 12, marginTop: 3, gap: 6 }}><span className="region-dot" style={{ background: regionColor(c.region) }} />{fmtRange(c.start_date, c.end_date)} · {place(c)}</div>
            </div>
            <div className="row" style={{ gap: 6 }}>{tierPill(x.tier)}<WhenPill c={c} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}
