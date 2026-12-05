"use client";
import { useMemo, useState } from "react";
import type { useLS, Congress } from "../store";
import type { Nav } from "../App";
import { AREA_META } from "./Home";
import { dateLabel, placeLabel } from "./lists";
import { useTalks, exportCsv, type Talk } from "./Talks";
import { THEMES, themesOf, themeById, UF_TILES, UF_NAMES } from "@/lib/intel/themes";
import { buildSeries, sameSeries } from "../ui";

type LS = ReturnType<typeof useLS>;
const strip = (s: string) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const isLead = (r: string) => /moderador|coordenador|presidente|debatedor|secret/.test(r);
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const fmtN = (n: number) => n.toLocaleString("pt-BR");
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/* ───────────── Motor de inteligência (cálculo no navegador, sem IA) ───────────── */
export type Doc = {
  id: string; name: string; talks: number; lead: number; congs: Set<string>; recent: number; old: number;
  themes: Map<string, number>; ufs: Map<string, number>; last: string; score: number; rank: number; rising: boolean; mainUf?: string; mainTheme?: string;
};
export function useIntel(ls: LS) {
  const talks = useTalks(ls);
  return useMemo(() => {
    const area = ls.area;
    const cut = addDays(today(), -540); // últimos 18 meses
    const tagged = talks.map((t) => ({ t, th: themesOf(area, `${t.talk} ${t.session || ""}`) }));
    const docs = new Map<string, Doc>();
    for (const { t, th } of tagged) {
      const d = docs.get(t.person_id) || { id: t.person_id, name: t.medico, talks: 0, lead: 0, congs: new Set<string>(), recent: 0, old: 0, themes: new Map(), ufs: new Map(), last: "", score: 0, rank: 0, rising: false };
      if (isLead(t.role)) d.lead++; else d.talks++;
      d.congs.add(t.congress_id);
      const sd = t.c.start_date || "";
      if (sd >= cut) d.recent++; else d.old++;
      if (sd > d.last) d.last = sd;
      for (const x of th) d.themes.set(x, (d.themes.get(x) || 0) + 1);
      if (t.c.state) d.ufs.set(t.c.state, (d.ufs.get(t.c.state) || 0) + 1);
      docs.set(t.person_id, d);
    }
    const list = [...docs.values()];
    for (const d of list) {
      // relevância: congressos distintos pesam mais que volume; mesa/moderação conta como prestígio; recência dá bônus
      d.score = d.congs.size * 6 + d.talks * 1.2 + d.lead * 2 + d.recent * 0.6;
      d.mainUf = [...d.ufs.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      d.mainTheme = [...d.themes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    }
    list.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    list.forEach((d, i) => (d.rank = i + 1));
    const max = list[0]?.score || 1;
    for (const d of list) {
      d.rising = d.recent >= 3 && d.congs.size >= 2 && d.recent >= d.old * 2.5;
      d.score = Math.round((d.score / max) * 100);
    }
    const byId = new Map(list.map((d) => [d.id, d]));
    return { talks, tagged, docs: list, byId, area };
  }, [talks, ls.area]);
}
type Intel = ReturnType<typeof useIntel>;

/* ───────────── Pedaços visuais ───────────── */
function Head({ ls, title, sub, right }: { ls: LS; title: string; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <div className="lx-eyebrow" style={{ color: AREA_META[ls.area].c2 }}>Inteligência · {AREA_META[ls.area].label}</div>
        <h1>{title}</h1>
        {sub ? <p>{sub}</p> : null}
      </div>
      {right}
    </div>
  );
}
const Xls = ({ n, onClick }: { n: number; onClick: () => void }) => (
  <button className="lx-xls" onClick={onClick} disabled={!n}><span className="lx-kind" style={{ background: "#16A34A" }}>XLS</span>Exportar</button>
);
const Bar = ({ v, max, color }: { v: number; max: number; color?: string }) => (
  <span className="ix-bar"><i style={{ width: `${Math.max(3, (v / (max || 1)) * 100)}%`, background: color || "#0b0b14" }} /></span>
);
function ScoreRing({ v, color }: { v: number; color: string }) {
  const r = 15, c = 2 * Math.PI * r;
  return (
    <svg width="38" height="38" viewBox="0 0 38 38" className="ix-ring">
      <circle cx="19" cy="19" r={r} fill="none" stroke="rgba(15,23,42,.08)" strokeWidth="3.5" />
      <circle cx="19" cy="19" r={r} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 19 19)" />
      <text x="19" y="23" textAnchor="middle">{v}</text>
    </svg>
  );
}
function BrazilTiles({ values, color, onPick, sel, fmt }: { values: Map<string, number>; color: string; onPick?: (uf: string) => void; sel?: string; fmt?: (n: number) => string }) {
  const max = Math.max(1, ...values.values());
  return (
    <div className="ix-br">
      {Object.entries(UF_TILES).map(([uf, [x, y]]) => {
        const v = values.get(uf) || 0;
        const a = v ? 0.16 + 0.84 * (v / max) : 0;
        return (
          <button key={uf} className={`ix-uf ${sel === uf ? "on" : ""} ${v ? "" : "zero"}`} style={{ gridColumn: x + 1, gridRow: y + 1, background: v ? `color-mix(in srgb, ${color} ${Math.round(a * 100)}%, white)` : undefined, color: a > 0.55 ? "#fff" : undefined }} onClick={() => onPick?.(uf)} title={`${UF_NAMES[uf]}: ${v ? (fmt ? fmt(v) : v) : "sem registro"}`}>
            <b>{uf}</b><small>{v ? (fmt ? fmt(v) : v) : "–"}</small>
          </button>
        );
      })}
    </div>
  );
}
const ThemeChip = ({ area, id }: { area: string; id?: string }) => {
  const t = id ? themeById(area).get(id) : undefined;
  return t ? <span className="ix-chip" style={{ ["--c" as any]: t.color }}>{t.label}</span> : null;
};

/* ───────────── 1. Novidades ───────────── */
export function IntelFeed({ ls, nav }: { ls: LS; nav: Nav }) {
  const I = useIntel(ls);
  const t = today(), d14 = addDays(t, -14), d60 = addDays(t, 60);
  const live = ls.congresses.filter((c) => c.status !== "descartado");
  const top = new Set(I.docs.slice(0, 50).map((d) => d.id));
  const novos = live.filter((c) => (c.first_seen_at || "") >= d14 && (c.end_date || c.start_date || "") >= t).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  const progs = ls.files.filter((f) => (f.captured_at || "") >= d14).map((f) => ({ f, c: ls.byId.get(f.congress_id) })).filter((x) => x.c && ((x.c.end_date || x.c.start_date || "") >= addDays(t, -30)));
  const kolNext = I.talks.filter((x) => (x.c.start_date || "") >= t && top.has(x.person_id));
  const kolBy = new Map<string, { d: Doc; cs: Set<string> }>();
  for (const x of kolNext) { const d = I.byId.get(x.person_id)!; const v = kolBy.get(d.id) || { d, cs: new Set() }; v.cs.add(x.congress_id); kolBy.set(d.id, v); }
  const soon = live.filter((c) => (c.end_date || c.start_date || "") >= t && (c.start_date || "") <= d60).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  const rising = I.docs.filter((d) => d.rising).slice(0, 6);
  const Card = ({ k, title, n, children }: { k: string; title: string; n: number; children: React.ReactNode }) => (
    <section className="ix-card"><div className="ix-card-h"><span className="ix-k">{k}</span><b>{title}</b><span className="ix-n">{n}</span></div>{children}</section>
  );
  return (
    <div className="page fade-in">
      <Head ls={ls} title="O que mudou" sub="Resumo da semana: o que o robô descobriu, quem vai palestrar e o que vem por aí." />
      <div className="ix-feed">
        <Card k="Próximos 60 dias" title="Congressos chegando" n={soon.length}>
          {soon.slice(0, 7).map((c) => <a key={c.id} className="ix-li" onClick={() => nav.go("ficha", c.id)}><b>{c.name}</b><small>{dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}</small></a>)}
          {!soon.length ? <p className="ix-empty">Nenhum congresso nos próximos 60 dias.</p> : null}
        </Card>
        <Card k="Líderes de opinião" title="KOLs escalados em próximos congressos" n={kolBy.size}>
          {[...kolBy.values()].sort((a, b) => a.d.rank - b.d.rank).slice(0, 7).map(({ d, cs }) => (
            <a key={d.id} className="ix-li" onClick={() => nav.go("kols", d.id)}><b>#{d.rank} {d.name}</b><small>{[...cs].map((id) => ls.byId.get(id)?.name).filter(Boolean).slice(0, 2).join(" · ")}</small></a>
          ))}
          {!kolBy.size ? <p className="ix-empty">Ainda não há programação publicada dos próximos congressos.</p> : null}
        </Card>
        <Card k="Descobertas · 14 dias" title="Congressos novos no radar" n={novos.length}>
          {novos.slice(0, 7).map((c) => <a key={c.id} className="ix-li" onClick={() => nav.go("ficha", c.id)}><b>{c.name}</b><small>{dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}</small></a>)}
          {!novos.length ? <p className="ix-empty">Nenhum congresso novo nas últimas 2 semanas.</p> : null}
        </Card>
        <Card k="Programações · 14 dias" title="Programações de congressos recentes e futuros" n={progs.length}>
          {progs.slice(0, 7).map(({ f, c }) => <a key={f.id} className="ix-li" onClick={() => nav.go("programacoes", c!.id)}><b>{c!.name}</b><small>{dateLabel(c!.start_date, c!.end_date)}</small></a>)}
          {!progs.length ? <p className="ix-empty">Nenhuma programação nova nas últimas 2 semanas.</p> : null}
        </Card>
        <Card k="Em ascensão" title="Médicos ganhando espaço" n={rising.length}>
          {rising.map((d) => <a key={d.id} className="ix-li" onClick={() => nav.go("kols", d.id)}><b>{d.name}</b><small>{d.recent} participações nos últimos 18 meses · {d.congs.size} congressos</small></a>)}
          {!rising.length ? <p className="ix-empty">Ainda sem histórico suficiente para apontar tendência.</p> : null}
        </Card>
      </div>
    </div>
  );
}

/* ───────────── 2. KOLs ───────────── */
export function IntelKols({ ls, nav }: { ls: LS; nav: Nav }) {
  const I = useIntel(ls);
  const [q, setQ] = useState(""), [uf, setUf] = useState(""), [th, setTh] = useState(""), [mode, setMode] = useState<"todos" | "ascensao">("todos");
  const color = AREA_META[ls.area].color;
  const list = useMemo(() => {
    const s = strip(q);
    return I.docs.filter((d) => (!s || strip(d.name).includes(s)) && (!uf || d.ufs.has(uf)) && (!th || d.themes.has(th)) && (mode === "todos" || d.rising))
      .sort((a, b) => (th ? (b.themes.get(th) || 0) - (a.themes.get(th) || 0) : 0) || a.rank - b.rank);
  }, [I.docs, q, uf, th, mode]);
  const sel = nav.sel && I.byId.has(nav.sel) ? nav.sel : list[0]?.id;
  const d = sel ? I.byId.get(sel) : undefined;
  const ufVals = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of I.docs.slice(0, 100)) if (x.mainUf) m.set(x.mainUf, (m.get(x.mainUf) || 0) + 1);
    return m;
  }, [I.docs]);
  const mine = d ? I.talks.filter((t) => t.person_id === d.id) : [];
  const partners = useMemo(() => {
    if (!d) return [];
    const m = new Map<string, number>();
    const mySessions = new Set(mine.map((t) => `${t.congress_id}|${t.session || t.talk}`));
    for (const t of I.talks) if (t.person_id !== d.id && mySessions.has(`${t.congress_id}|${t.session || t.talk}`)) m.set(t.person_id, (m.get(t.person_id) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => ({ d: I.byId.get(id)!, n })).filter((x) => x.d);
  }, [d, I.talks]);
  const years = d ? [...new Set(mine.map((t) => (t.c.start_date || "").slice(0, 4)))].sort() : [];
  const themesList = THEMES[ls.area] || [];
  return (
    <div className="page fade-in lx-page-fill">
      <Head ls={ls} title="Líderes de opinião" sub={<>{fmtN(I.docs.length)} médicos ranqueados por presença, mesas presididas e recência em {new Set(I.talks.map((t) => t.congress_id)).size} programações lidas.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`KOLs · ${AREA_META[ls.area].label}`, ["Posição", "Médico", "Índice", "Congressos", "Palestras", "Mesas/moderações", "Últimos 18 meses", "Em ascensão", "Tema principal", "UF onde mais atua"], list.map((x) => [x.rank, x.name, x.score, x.congs.size, x.talks, x.lead, x.recent, x.rising ? "sim" : "", themeById(ls.area).get(x.mainTheme || "")?.label, x.mainUf]))} />} />
      <div className="lx-bar">
        <label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar médico" /></label>
        <div className="lx-filters">
          <div className="seg"><button className={mode === "todos" ? "on" : ""} onClick={() => setMode("todos")}>Ranking geral</button><button className={mode === "ascensao" ? "on" : ""} onClick={() => setMode("ascensao")}>Em ascensão</button></div>
          <select className="lx-select" value={th} onChange={(e) => setTh(e.target.value)}><option value="">Todos os temas</option>{themesList.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
          <select className="lx-select" value={uf} onChange={(e) => setUf(e.target.value)}><option value="">Todo o Brasil</option>{Object.keys(UF_NAMES).sort().map((u) => <option key={u} value={u}>{UF_NAMES[u]}</option>)}</select>
        </div>
      </div>
      <div className="lx-md ix-md">
        <div className="lx-md-list">
          <div className="lx-md-scroll">
            {list.slice(0, 300).map((x) => (
              <button key={x.id} className={`lx-doc ${x.id === sel ? "on" : ""}`} onClick={() => nav.go("kols", x.id)}>
                <span className="lx-rank">{x.rank}</span>
                <span className="lx-doc-n">{x.name}{x.rising ? <em className="ix-up">↑ em ascensão</em> : null}<small>{x.congs.size} congressos · {x.talks} palestras{x.lead ? ` · ${x.lead} mesas` : ""}{th ? ` · ${x.themes.get(th) || 0} em ${themeById(ls.area).get(th)?.label}` : ""}</small></span>
                <span className="ix-score">{x.score}</span>
              </button>
            ))}
            {!list.length ? <div className="lx-empty">{ls.peopleReady ? "Nenhum médico com esses filtros." : "Carregando…"}</div> : null}
          </div>
        </div>
        <div className="lx-md-detail">
          {!d ? <div className="lx-empty">{ls.peopleReady ? "Escolha um médico." : "Carregando…"}</div> : (
            <div className="lx-md-scroll">
              <div className="ix-prof">
                <ScoreRing v={d.score} color={color} />
                <div>
                  <h2>{d.name}</h2>
                  <p>#{d.rank} na {AREA_META[ls.area].label.toLowerCase()} · atua mais em {d.mainUf ? UF_NAMES[d.mainUf] : "—"}{d.rising ? " · em ascensão" : ""}</p>
                </div>
              </div>
              <div className="lx-kpis ix-kpis">
                <span><b>{d.congs.size}</b>congressos</span><span><b>{d.talks}</b>palestras</span><span><b>{d.lead}</b>mesas</span><span><b>{d.recent}</b>últimos 18 meses</span>
              </div>
              <div className="ix-grid2">
                <div className="ix-box">
                  <div className="ix-box-h">Temas que domina</div>
                  {[...d.themes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, n]) => {
                    const t = themeById(ls.area).get(id)!;
                    return <div key={id} className="ix-row"><span>{t.label}</span><Bar v={n} max={Math.max(...d.themes.values())} color={t.color} /><b>{n}</b></div>;
                  })}
                  {!d.themes.size ? <p className="ix-empty">Sem tema identificado nos títulos.</p> : null}
                </div>
                <div className="ix-box">
                  <div className="ix-box-h">Participações por ano</div>
                  {years.map((y) => { const n = mine.filter((t) => (t.c.start_date || "").startsWith(y)).length; return <div key={y} className="ix-row"><span>{y}</span><Bar v={n} max={Math.max(...years.map((yy) => mine.filter((t) => (t.c.start_date || "").startsWith(yy)).length))} color={color} /><b>{n}</b></div>; })}
                </div>
              </div>
              <div className="ix-box">
                <div className="ix-box-h">Divide mesa com</div>
                <div className="ix-tags">{partners.map(({ d: p, n }) => <button key={p.id} className="ix-tag" onClick={() => nav.go("kols", p.id)}>{p.name} <small>{n}×</small></button>)}{!partners.length ? <p className="ix-empty">Sem sessões em comum registradas.</p> : null}</div>
              </div>
              <div className="ix-box">
                <div className="ix-box-h">Onde esteve</div>
                {[...new Map(mine.map((t) => [t.congress_id, t.c])).values()].sort((a, b) => (b.start_date || "").localeCompare(a.start_date || "")).map((c) => (
                  <div key={c.id} className="ix-li ix-li-row">
                    <a onClick={() => nav.go("ficha", c.id)}><b>{c.name}</b><small>{dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}</small></a>
                    <span className="ix-mini">{mine.filter((t) => t.congress_id === c.id).map((t) => t.talk).slice(0, 2).join(" · ")}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="ix-box ix-wide">
        <div className="ix-box-h">Onde estão os 100 principais KOLs (estado onde mais atuam)</div>
        <BrazilTiles values={ufVals} color={color} sel={uf} onPick={(u) => setUf(u === uf ? "" : u)} />
      </div>
    </div>
  );
}

/* ───────────── 3. Temas ───────────── */
export function IntelThemes({ ls, nav }: { ls: LS; nav: Nav }) {
  const I = useIntel(ls);
  const themes = THEMES[ls.area] || [];
  const [sel, setSel] = useState<string>("");
  const years = [...new Set(I.tagged.map(({ t }) => (t.c.start_date || "").slice(0, 4)).filter(Boolean))].sort();
  const byYear = useMemo(() => {
    const tot = new Map<string, number>(), m = new Map<string, Map<string, number>>();
    for (const { t, th } of I.tagged) {
      const y = (t.c.start_date || "").slice(0, 4); if (!y || isLead(t.role)) continue;
      tot.set(y, (tot.get(y) || 0) + 1);
      for (const x of th) { const r = m.get(x) || new Map(); r.set(y, (r.get(y) || 0) + 1); m.set(x, r); }
    }
    return { tot, m };
  }, [I.tagged]);
  const share = (id: string, y: string) => ((byYear.m.get(id)?.get(y) || 0) / (byYear.tot.get(y) || 1)) * 100;
  const total = (id: string) => [...(byYear.m.get(id)?.values() || [])].reduce((a, b) => a + b, 0);
  const lastY = years[years.length - 1], prevY = years[years.length - 2];
  const ranked = themes.map((t) => ({ t, n: total(t.id), now: lastY ? share(t.id, lastY) : 0, delta: lastY && prevY ? share(t.id, lastY) - share(t.id, prevY) : 0 })).sort((a, b) => b.n - a.n);
  const cur = sel || ranked[0]?.t.id;
  const curT = themes.find((t) => t.id === cur);
  const owners = I.docs.filter((d) => d.themes.has(cur)).sort((a, b) => (b.themes.get(cur) || 0) - (a.themes.get(cur) || 0)).slice(0, 10);
  const congs = useMemo(() => {
    const m = new Map<string, { c: Congress; n: number; all: number }>();
    for (const { t, th } of I.tagged) { const v = m.get(t.congress_id) || { c: t.c, n: 0, all: 0 }; v.all++; if (th.includes(cur)) v.n++; m.set(t.congress_id, v); }
    return [...m.values()].filter((x) => x.n).sort((a, b) => b.n / b.all - a.n / a.all).slice(0, 8);
  }, [I.tagged, cur]);
  const W = 560, H = 180, pad = 28;
  const pts = (id: string) => years.map((y, i) => [pad + (years.length > 1 ? (i * (W - 2 * pad)) / (years.length - 1) : (W - 2 * pad) / 2), H - pad - (share(id, y) / Math.max(1, ...years.map((yy) => share(id, yy)))) * (H - 2 * pad)] as [number, number]);
  return (
    <div className="page fade-in">
      <Head ls={ls} title="Radar de temas" sub={<>Do que a especialidade está falando: {fmtN(I.tagged.filter((x) => x.th.length).length)} palestras classificadas em {themes.length} temas. Percentual = fatia das palestras do ano.</>}
        right={<Xls n={ranked.length} onClick={() => exportCsv(`Temas · ${AREA_META[ls.area].label}`, ["Tema", "Palestras", ...years.map((y) => `% ${y}`)], ranked.map(({ t, n }) => [t.label, n, ...years.map((y) => share(t.id, y).toFixed(1))]))} />} />
      <div className="ix-themes">
        {ranked.map(({ t, n, now, delta }) => (
          <button key={t.id} className={`ix-th ${cur === t.id ? "on" : ""}`} style={{ ["--c" as any]: t.color }} onClick={() => setSel(t.id)}>
            <span className="ix-th-dot" /><span className="ix-th-l">{t.label}</span>
            <span className="ix-th-v"><b>{now.toFixed(0)}%</b>{prevY ? <em className={delta > 0.5 ? "up" : delta < -0.5 ? "down" : ""}>{delta > 0.5 ? "▲" : delta < -0.5 ? "▼" : "•"} {Math.abs(delta).toFixed(1)}</em> : null}</span>
            <small>{n} palestras</small>
          </button>
        ))}
      </div>
      {curT ? (
        <div className="ix-grid2">
          <div className="ix-box">
            <div className="ix-box-h">{curT.label} · fatia por ano</div>
            <svg viewBox={`0 0 ${W} ${H}`} className="ix-line">
              <polyline points={pts(cur).map((p) => p.join(",")).join(" ")} fill="none" stroke={curT.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              {pts(cur).map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="5" fill="#fff" stroke={curT.color} strokeWidth="2.5" /><text x={x} y={y - 12} textAnchor="middle" className="v">{share(cur, years[i]).toFixed(0)}%</text><text x={x} y={H - 6} textAnchor="middle" className="y">{years[i]}</text></g>)}
            </svg>
            <p className="ix-note">Os anos com poucas programações lidas pesam menos; o percentual corrige o volume.</p>
          </div>
          <div className="ix-box">
            <div className="ix-box-h">Donos do tema</div>
            {owners.map((d) => <a key={d.id} className="ix-row ix-click" onClick={() => nav.go("kols", d.id)}><span>{d.name}</span><Bar v={d.themes.get(cur) || 0} max={owners[0] ? owners[0].themes.get(cur) || 1 : 1} color={curT.color} /><b>{d.themes.get(cur)}</b></a>)}
          </div>
          <div className="ix-box">
            <div className="ix-box-h">Congressos que mais abordam</div>
            {congs.map(({ c, n, all }) => <a key={c.id} className="ix-row ix-click" onClick={() => nav.go("ficha", c.id)}><span>{c.name}</span><Bar v={n / all} max={congs[0] ? congs[0].n / congs[0].all : 1} color={curT.color} /><b>{Math.round((n / all) * 100)}%</b></a>)}
          </div>
          <div className="ix-box">
            <div className="ix-box-h">Palestras recentes sobre o tema</div>
            {I.tagged.filter((x) => x.th.includes(cur) && !isLead(x.t.role)).slice(0, 8).map(({ t }) => <div key={t.id} className="ix-li"><b>{t.talk}</b><small>{t.medico} · {t.c.name}</small></div>)}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ───────────── 4. Calendário estratégico (Gantt + mapa) ───────────── */
export function IntelCalendar({ ls, nav }: { ls: LS; nav: Nav }) {
  const live = ls.congresses.filter((c) => c.status !== "descartado" && c.start_date);
  const yearsAll = [...new Set(live.map((c) => c.start_date!.slice(0, 4)))].sort();
  const [year, setYear] = useState(String(new Date().getFullYear() + (new Date().getMonth() >= 10 ? 1 : 0)));
  const [uf, setUf] = useState("");
  const color = AREA_META[ls.area].color;
  const list = live.filter((c) => c.start_date!.startsWith(year) && (!uf || c.state === uf)).sort((a, b) => a.start_date!.localeCompare(b.start_date!));
  const doy = (d: string) => (Date.parse(d) - Date.parse(`${year}-01-01`)) / 864e5;
  const days = 365;
  const series = buildSeries(live);
  const predicted = series.filter((s) => s.predicted?.startsWith(year) && (!uf || s.last.state === uf));
  const conflicts = list.filter((a, i) => list.some((b, j) => j !== i && a.start_date! <= (b.end_date || b.start_date!) && b.start_date! <= (a.end_date || a.start_date!)));
  const ufVals = new Map<string, number>();
  for (const c of live.filter((c) => c.start_date!.startsWith(year))) if (c.state) ufVals.set(c.state, (ufVals.get(c.state) || 0) + 1);
  const today0 = today();
  return (
    <div className="page fade-in">
      <Head ls={ls} title="Calendário estratégico" sub={<>{list.length} congressos em {year}{uf ? ` · ${UF_NAMES[uf]}` : ""} · {conflicts.length} com datas sobrepostas · {predicted.length} edições previstas ainda não anunciadas</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Calendário ${year} · ${AREA_META[ls.area].label}`, ["Congresso", "Início", "Fim", "Cidade", "UF", "Data sobreposta"], list.map((c) => [c.name, c.start_date, c.end_date, c.city, c.state, conflicts.includes(c) ? "sim" : ""]))} />} />
      <div className="lx-bar"><div className="lx-filters"><div className="seg lx-years">{yearsAll.map((y) => <button key={y} className={year === y ? "on" : ""} onClick={() => setYear(y)}>{y}</button>)}</div>{uf ? <button className="ix-tag" onClick={() => setUf("")}>{UF_NAMES[uf]} ✕</button> : null}</div></div>
      <div className="ix-cal-wrap">
        <div className="ix-box ix-gantt">
          <div className="ix-g-head"><span />{MONTHS.map((m) => <span key={m}>{m}</span>)}</div>
          <div className="ix-g-body">
            {today0.startsWith(year) ? <i className="ix-g-today" style={{ left: `calc(220px + (100% - 220px) * ${doy(today0) / days})` }} /> : null}
            {list.map((c) => {
              const s = doy(c.start_date!), e = doy(c.end_date || c.start_date!) + 1;
              const past = (c.end_date || c.start_date!) < today0;
              return (
                <div key={c.id} className="ix-g-row">
                  <a className="ix-g-name" onClick={() => nav.go("ficha", c.id)} title={c.name}>{c.name}<small>{dateLabel(c.start_date, c.end_date)} · {c.state || "—"}</small></a>
                  <div className="ix-g-track"><span className={`ix-g-bar ${past ? "past" : ""} ${conflicts.includes(c) ? "clash" : ""}`} style={{ left: `${(s / days) * 100}%`, width: `max(6px, ${((e - s) / days) * 100}%)`, background: color }} /></div>
                </div>
              );
            })}
            {predicted.map((s) => (
              <div key={s.id} className="ix-g-row pred">
                <span className="ix-g-name">{s.label}<small>previsto · {s.basis}</small></span>
                <div className="ix-g-track"><span className="ix-g-bar pred" style={{ left: `${(doy(s.predicted!) / days) * 100}%`, borderColor: color }} /></div>
              </div>
            ))}
            {!list.length && !predicted.length ? <div className="lx-empty">Nenhum congresso em {year}.</div> : null}
          </div>
        </div>
        <div className="ix-box">
          <div className="ix-box-h">Congressos por estado em {year}</div>
          <BrazilTiles values={ufVals} color={color} sel={uf} onPick={(u) => setUf(u === uf ? "" : u)} />
          <p className="ix-note">Clique num estado para filtrar. Barras com contorno vermelho caem na mesma data de outro congresso.</p>
        </div>
      </div>
    </div>
  );
}

/* ───────────── 5. Ficha do congresso (1 página para decisão) ───────────── */
export function IntelSheet({ ls, nav, id }: { ls: LS; nav: Nav; id?: string }) {
  const I = useIntel(ls);
  const c = id ? ls.byId.get(id) : undefined;
  const color = AREA_META[ls.area].color;
  if (!c) return <div className="page"><div className="lx-empty">Escolha um congresso no calendário, nos KOLs ou nos temas.</div></div>;
  const live = ls.congresses.filter((x) => x.status !== "descartado" && x.start_date);
  const editions = live.filter((x) => x.id === c.id || sameSeries(x, c)).sort((a, b) => a.start_date!.localeCompare(b.start_date!));
  const mine = I.tagged.filter((x) => x.t.congress_id === c.id);
  const docs = new Set(mine.map((x) => x.t.person_id));
  const top50 = I.docs.slice(0, 50).filter((d) => docs.has(d.id));
  const days = c.start_date && c.end_date ? Math.round((Date.parse(c.end_date) - Date.parse(c.start_date)) / 864e5) + 1 : 1;
  const thCount = new Map<string, number>();
  for (const x of mine) for (const t of x.th) thCount.set(t, (thCount.get(t) || 0) + 1);
  const thList = [...thCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const perEd = editions.map((e) => ({ e, n: I.talks.filter((t) => t.congress_id === e.id).length }));
  const ord = (c.name.match(/\b(\d{1,3})\s*[ºª°]/) || [])[1];
  // nota de relevância (0–100): tamanho da grade, médicos distintos, KOLs do top 50, duração, tradição
  const rel = Math.min(100, Math.round(Math.min(30, mine.length / 4) + Math.min(25, docs.size / 2) + Math.min(25, top50.length * 2.5) + Math.min(10, days * 2.5) + Math.min(10, (Number(ord) || editions.length) / 2)));
  const files = ls.filesBy.get(c.id) || [];
  return (
    <div className="page fade-in ix-sheet">
      <div className="page-head">
        <div>
          <button className="lx-back" onClick={() => history.back()}>‹ Voltar</button>
          <div className="lx-eyebrow" style={{ color: AREA_META[ls.area].c2 }}>Ficha do congresso · {dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}</div>
          <h1>{c.name}</h1>
        </div>
        <div className="lx-actions no-print">
          <button className="lx-xls" onClick={() => window.print()}><span className="lx-kind" style={{ background: "#0b0b14" }}>PDF</span>Imprimir ficha</button>
          {mine.length ? <button className="lx-xls" onClick={() => nav.go("programacoes", c.id)}>Ver programação</button> : null}
        </div>
      </div>
      <div className="ix-sheet-top">
        <div className="ix-box ix-rel"><ScoreRing v={rel} color={color} /><div><b>Relevância {rel}/100</b><small>grade, médicos, KOLs presentes, duração e tradição</small></div></div>
        <div className="lx-kpis ix-kpis ix-box"><span><b>{mine.length || "–"}</b>atividades</span><span><b>{docs.size || "–"}</b>médicos</span><span><b>{top50.length || "–"}</b>do top 50 KOLs</span><span><b>{days}</b>dia{days > 1 ? "s" : ""}</span><span><b>{editions.length}</b>edições na base</span></div>
      </div>
      {!mine.length ? <p className="ix-note">A programação desta edição ainda não foi lida{files.length ? " (o arquivo original está em Programações)" : ""}. Os números de grade e KOLs aparecem quando ela entrar.</p> : null}
      <div className="ix-grid2">
        <div className="ix-box">
          <div className="ix-box-h">Evolução por edição</div>
          {perEd.map(({ e, n }) => <a key={e.id} className={`ix-row ix-click ${e.id === c.id ? "cur" : ""}`} onClick={() => nav.go("ficha", e.id)}><span>{(e.start_date || "").slice(0, 4)} · {e.city || e.state || "—"}</span><Bar v={n} max={Math.max(1, ...perEd.map((x) => x.n))} color={color} /><b>{n || "–"}</b></a>)}
          <p className="ix-note">Número de atividades lidas por edição.</p>
        </div>
        <div className="ix-box">
          <div className="ix-box-h">Temas da grade</div>
          {thList.map(([id, n]) => { const t = themeById(ls.area).get(id)!; return <div key={id} className="ix-row"><span>{t.label}</span><Bar v={n} max={thList[0][1]} color={t.color} /><b>{n}</b></div>; })}
          {!thList.length ? <p className="ix-empty">Sem grade lida.</p> : null}
        </div>
        <div className="ix-box">
          <div className="ix-box-h">KOLs presentes</div>
          {top50.slice(0, 12).map((d) => <a key={d.id} className="ix-row ix-click" onClick={() => nav.go("kols", d.id)}><span>#{d.rank} {d.name}</span><ThemeChip area={ls.area} id={d.mainTheme} /></a>)}
          {!top50.length ? <p className="ix-empty">Nenhum dos 50 principais KOLs na grade lida.</p> : null}
        </div>
        <div className="ix-box">
          <div className="ix-box-h">Dados da edição</div>
          <div className="ix-li"><b>Local</b><small>{placeLabel(c)}{c.venue ? ` · ${c.venue}` : ""}</small></div>
          <div className="ix-li"><b>Site oficial</b><small>{c.official_url ? <a href={c.official_url} target="_blank" rel="noreferrer">{c.official_url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)}</a> : "—"}</small></div>
          <div className="ix-li"><b>Programação</b><small>{files.length ? `${files.length} arquivo(s) original(is)` : c.program_url ? <a href={c.program_url} target="_blank" rel="noreferrer">link original</a> : "não publicada"}</small></div>
          <div className="ix-li"><b>Status</b><small>{c.status === "confirmado" ? "Verificado" : "A verificar"}</small></div>
        </div>
      </div>
    </div>
  );
}

/* ───────────── 6. Pergunte (busca por regras, sem IA) ───────────── */
const UF_WORDS: [RegExp, string][] = Object.entries(UF_NAMES).map(([uf, n]) => [new RegExp(`\\b(${strip(n)}|${uf.toLowerCase()})\\b`), uf]);
const EXAMPLES = ["Quem mais fala de aorta?", "KOLs de lipedema em São Paulo", "Congressos em 2027 no Nordeste", "Médicos em ascensão em doença venosa", "Quem modera sessões de pé diabético?", "Palestras sobre inteligência artificial em 2026"];
const NE = ["BA", "SE", "AL", "PE", "PB", "RN", "CE", "PI", "MA"], SUL = ["PR", "SC", "RS"], SE_ = ["SP", "RJ", "MG", "ES"], CO = ["GO", "DF", "MT", "MS"], N = ["AM", "PA", "AC", "RO", "RR", "AP", "TO"];
export function IntelAsk({ ls, nav }: { ls: LS; nav: Nav }) {
  const I = useIntel(ls);
  const [q, setQ] = useState("");
  const [ask, setAsk] = useState("");
  const themes = THEMES[ls.area] || [];
  const parsed = useMemo(() => {
    const s = strip(ask);
    if (!s) return null;
    const th = themes.filter((t) => t.re.test(s) || strip(t.label).split(/\s+e\s+|\s+/).some((w) => w.length > 4 && s.includes(w)));
    let ufs = UF_WORDS.filter(([re]) => re.test(s)).map(([, u]) => u);
    if (/nordeste/.test(s)) ufs = [...ufs, ...NE]; if (/\bsul\b/.test(s)) ufs = [...ufs, ...SUL]; if (/sudeste/.test(s)) ufs = [...ufs, ...SE_]; if (/centro.?oeste/.test(s)) ufs = [...ufs, ...CO]; if (/\bnorte\b/.test(s)) ufs = [...ufs, ...N];
    ufs = ufs.filter((u) => !(u === "SE" && /\bse\b/.test(s) && !/sergipe/.test(s)) && !(u === "PA" && /\bpa\b/.test(s) && !/para\b|pará/.test(ask.toLowerCase())));
    const years = [...new Set(s.match(/\b20[2-3]\d\b/g) || [])];
    const role = /moder|presid|coorden|mesa/.test(s) ? "lead" : /palestr|fala|aula/.test(s) ? "talk" : "";
    const rising = /ascens|crescendo|subindo|novos? nomes/.test(s);
    const intent = /congress|evento|quando|onde|calend/.test(s) && !/quem|medic|kol|palestrante/.test(s) ? "congressos" : /palestra|tema|aula/.test(s) && !/quem|kol|medic/.test(s) ? "palestras" : "medicos";
    return { th, ufs: [...new Set(ufs)], years, role, rising, intent };
  }, [ask, themes]);
  const res = useMemo(() => {
    if (!parsed) return null;
    const okT = (x: { t: Talk; th: string[] }) => (!parsed.th.length || parsed.th.some((t) => x.th.includes(t.id))) && (!parsed.ufs.length || parsed.ufs.includes(x.t.c.state || "")) && (!parsed.years.length || parsed.years.includes((x.t.c.start_date || "").slice(0, 4))) && (!parsed.role || (parsed.role === "lead" ? isLead(x.t.role) : !isLead(x.t.role)));
    if (parsed.intent === "congressos") {
      const live = ls.congresses.filter((c) => c.status !== "descartado" && c.start_date && (!parsed.ufs.length || parsed.ufs.includes(c.state || "")) && (!parsed.years.length || parsed.years.includes(c.start_date.slice(0, 4))));
      const withTh = parsed.th.length ? live.filter((c) => I.tagged.some((x) => x.t.congress_id === c.id && parsed.th.some((t) => x.th.includes(t.id)))) : live;
      return { kind: "congressos" as const, rows: withTh.sort((a, b) => a.start_date!.localeCompare(b.start_date!)) };
    }
    const hits = I.tagged.filter(okT);
    if (parsed.intent === "palestras") return { kind: "palestras" as const, rows: hits };
    const m = new Map<string, number>();
    for (const x of hits) m.set(x.t.person_id, (m.get(x.t.person_id) || 0) + 1);
    let rows = [...m.entries()].map(([id, n]) => ({ d: I.byId.get(id)!, n })).filter((x) => x.d);
    if (parsed.rising) rows = rows.filter((x) => x.d.rising);
    rows.sort((a, b) => b.n - a.n || a.d.rank - b.d.rank);
    return { kind: "medicos" as const, rows };
  }, [parsed, I, ls.congresses]);
  const go = (v: string) => { setQ(v); setAsk(v); };
  return (
    <div className="page fade-in">
      <Head ls={ls} title="Pergunte à base" sub="Escreva como falaria com alguém. A resposta sai em tabela, com o caminho para cada dado." />
      <form className="ix-ask" onSubmit={(e) => { e.preventDefault(); setAsk(q); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ex.: quem mais fala de aorta em São Paulo em 2026?" autoFocus />
        <button type="submit">Perguntar</button>
      </form>
      <div className="ix-tags ix-ex">{EXAMPLES.map((x) => <button key={x} className="ix-tag" onClick={() => go(x)}>{x}</button>)}</div>
      {parsed ? (
        <div className="ix-understood">
          <span>Entendi:</span>
          <em>{parsed.intent === "congressos" ? "congressos" : parsed.intent === "palestras" ? "palestras" : parsed.rising ? "médicos em ascensão" : "médicos"}</em>
          {parsed.th.map((t) => <ThemeChip key={t.id} area={ls.area} id={t.id} />)}
          {parsed.ufs.length ? <em>{parsed.ufs.length > 3 ? `${parsed.ufs.length} estados` : parsed.ufs.map((u) => UF_NAMES[u]).join(", ")}</em> : null}
          {parsed.years.map((y) => <em key={y}>{y}</em>)}
          {parsed.role ? <em>{parsed.role === "lead" ? "mesas e moderações" : "palestras"}</em> : null}
        </div>
      ) : null}
      {res ? (
        <div className="lx-table">
          {res.kind === "medicos" ? (
            <>
              <div className="lx-row ix-r3 lx-headrow"><span>Médico</span><span>Participações no recorte</span><span>Posição geral</span></div>
              {res.rows.slice(0, 50).map(({ d, n }) => <div key={d.id} className="lx-row ix-r3"><a className="lx-person" onClick={() => nav.go("kols", d.id)}>{d.name}</a><span>{n}</span><span>#{d.rank}{d.rising ? " · ↑" : ""}</span></div>)}
            </>
          ) : res.kind === "palestras" ? (
            <>
              <div className="lx-row ix-r3 lx-headrow"><span>Palestra</span><span>Médico</span><span>Congresso</span></div>
              {res.rows.slice(0, 80).map(({ t }) => <div key={t.id} className="lx-row ix-r3"><span className="lx-talk">{t.talk}</span><a className="lx-person" onClick={() => nav.go("kols", t.person_id)}>{t.medico}</a><a className="lx-person" onClick={() => nav.go("ficha", t.congress_id)}>{t.c.name}<small> · {(t.c.start_date || "").slice(0, 4)}</small></a></div>)}
            </>
          ) : (
            <>
              <div className="lx-row ix-r3 lx-headrow"><span>Congresso</span><span>Data</span><span>Local</span></div>
              {res.rows.slice(0, 80).map((c) => <div key={c.id} className="lx-row ix-r3"><a className="lx-person" onClick={() => nav.go("ficha", c.id)}>{c.name}</a><span>{dateLabel(c.start_date, c.end_date)}</span><span>{placeLabel(c)}</span></div>)}
            </>
          )}
          {!res.rows.length ? <div className="lx-empty">Nada encontrado nesse recorte. Tente tirar um filtro (estado ou ano).</div> : null}
        </div>
      ) : null}
    </div>
  );
}
