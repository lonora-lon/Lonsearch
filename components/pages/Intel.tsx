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

/* ───────────── Motor de inteligência (cálculo no navegador, sem IA) ─────────────
   Regras de conformidade (LGPD + CFM 2.336/2023):
   - só fatos públicos das programações (nome, palestra, papel, congresso, data, local, fonte);
   - nenhuma nota, posição, "melhor", "líder" ou inferência sobre a pessoa (perfil automatizado);
   - quem pediu oposição/exclusão (ls_people.opt_out) já sai no store. */
export const RECURRENT = 3; // critério factual: palestrou em ≥3 congressos distintos da base
export type Doc = { id: string; name: string; talks: number; lead: number; congs: Set<string>; themes: Map<string, number>; ufs: Map<string, number>; last: string };
export function useIntel(ls: LS) {
  const talks = useTalks(ls);
  return useMemo(() => {
    const area = ls.area;
    const tagged = talks.map((t) => ({ t, th: themesOf(area, `${t.talk} ${t.session || ""}`) }));
    const docs = new Map<string, Doc>();
    for (const { t, th } of tagged) {
      const d = docs.get(t.person_id) || { id: t.person_id, name: t.medico, talks: 0, lead: 0, congs: new Set<string>(), themes: new Map(), ufs: new Map(), last: "" };
      if (isLead(t.role)) d.lead++; else d.talks++;
      d.congs.add(t.congress_id);
      const sd = t.c.start_date || "";
      if (sd > d.last) d.last = sd;
      for (const x of th) d.themes.set(x, (d.themes.get(x) || 0) + 1);
      if (t.c.state) d.ufs.set(t.c.state, (d.ufs.get(t.c.state) || 0) + 1);
      docs.set(t.person_id, d);
    }
    const list = [...docs.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    const byId = new Map(list.map((d) => [d.id, d]));
    return { talks, tagged, docs: list, byId, area };
  }, [talks, ls.area]);
}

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
export const LegalNote = () => (
  <p className="ix-legal">Dados de acesso público extraídos de programações científicas, com link para a fonte. Sem notas, posições ou avaliação de médicos. Pedido de correção ou exclusão: <a href="mailto:projetos@longecta.com">projetos@longecta.com</a> · <a href="/privacidade" target="_blank" rel="noreferrer">Aviso de privacidade</a></p>
);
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
/** variação da fatia de cada tema entre os dois últimos anos com programação lida (dado agregado, sem pessoas) */
function themeShift(I: ReturnType<typeof useIntel>) {
  const tot = new Map<string, number>(), m = new Map<string, Map<string, number>>();
  for (const { t, th } of I.tagged) {
    const y = (t.c.start_date || "").slice(0, 4); if (!y || isLead(t.role)) continue;
    tot.set(y, (tot.get(y) || 0) + 1);
    for (const x of th) { const r = m.get(x) || new Map(); r.set(y, (r.get(y) || 0) + 1); m.set(x, r); }
  }
  const years = [...tot.keys()].sort();
  const share = (id: string, y: string) => ((m.get(id)?.get(y) || 0) / (tot.get(y) || 1)) * 100;
  return { tot, m, years, share };
}

/* ───────────── 1. Novidades ───────────── */
export function IntelFeed({ ls, nav }: { ls: LS; nav: Nav }) {
  const I = useIntel(ls);
  const t = today(), d14 = addDays(t, -14), d60 = addDays(t, 60);
  const live = ls.congresses.filter((c) => c.status !== "descartado");
  const novos = live.filter((c) => (c.first_seen_at || "") >= d14 && (c.end_date || c.start_date || "") >= t).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  const progs = ls.files.filter((f) => (f.captured_at || "") >= d14).map((f) => ({ f, c: ls.byId.get(f.congress_id) })).filter((x) => x.c && ((x.c.end_date || x.c.start_date || "") >= addDays(t, -30)));
  const recNext = new Map<string, { d: Doc; cs: Set<string> }>();
  for (const x of I.talks) {
    if ((x.c.start_date || "") < t) continue;
    const d = I.byId.get(x.person_id); if (!d || d.congs.size < RECURRENT) continue;
    const v = recNext.get(d.id) || { d, cs: new Set() }; v.cs.add(x.congress_id); recNext.set(d.id, v);
  }
  const soon = live.filter((c) => (c.end_date || c.start_date || "") >= t && (c.start_date || "") <= d60).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  const S = themeShift(I);
  const lastY = S.years[S.years.length - 1], prevY = S.years[S.years.length - 2];
  const hot = lastY && prevY ? (THEMES[ls.area] || []).map((th) => ({ th, d: S.share(th.id, lastY) - S.share(th.id, prevY), now: S.share(th.id, lastY) })).sort((a, b) => b.d - a.d).slice(0, 6) : [];
  const Card = ({ k, title, n, children }: { k: string; title: string; n: number | string; children: React.ReactNode }) => (
    <section className="ix-card"><div className="ix-card-h"><span className="ix-k">{k}</span><b>{title}</b><span className="ix-n">{n}</span></div>{children}</section>
  );
  return (
    <div className="page fade-in">
      <Head ls={ls} title="O que mudou" sub="Resumo da semana: o que o robô descobriu, o que foi publicado e o que vem por aí." />
      <div className="ix-feed">
        <Card k="Próximos 60 dias" title="Congressos chegando" n={soon.length}>
          {soon.slice(0, 7).map((c) => <a key={c.id} className="ix-li" onClick={() => nav.go("ficha", c.id)}><b>{c.name}</b><small>{dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}</small></a>)}
          {!soon.length ? <p className="ix-empty">Nenhum congresso nos próximos 60 dias.</p> : null}
        </Card>
        <Card k={`Palestrantes em ${RECURRENT}+ congressos`} title="Já confirmados em próximos congressos" n={recNext.size}>
          {[...recNext.values()].sort((a, b) => a.d.name.localeCompare(b.d.name, "pt-BR")).slice(0, 7).map(({ d, cs }) => (
            <a key={d.id} className="ix-li" onClick={() => nav.go("perfis", d.id)}><b>{d.name}</b><small>{[...cs].map((id) => ls.byId.get(id)?.name).filter(Boolean).slice(0, 2).join(" · ")}</small></a>
          ))}
          {!recNext.size ? <p className="ix-empty">Ainda não há programação publicada dos próximos congressos.</p> : null}
        </Card>
        <Card k="Descobertas · 14 dias" title="Congressos novos no radar" n={novos.length}>
          {novos.slice(0, 7).map((c) => <a key={c.id} className="ix-li" onClick={() => nav.go("ficha", c.id)}><b>{c.name}</b><small>{dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}</small></a>)}
          {!novos.length ? <p className="ix-empty">Nenhum congresso novo nas últimas 2 semanas.</p> : null}
        </Card>
        <Card k="Programações · 14 dias" title="Programações de congressos recentes e futuros" n={progs.length}>
          {progs.slice(0, 7).map(({ f, c }) => <a key={f.id} className="ix-li" onClick={() => nav.go("programacoes", c!.id)}><b>{c!.name}</b><small>{dateLabel(c!.start_date, c!.end_date)}</small></a>)}
          {!progs.length ? <p className="ix-empty">Nenhuma programação nova nas últimas 2 semanas.</p> : null}
        </Card>
        <Card k={prevY ? `${prevY} → ${lastY}` : "Temas"} title="Temas que mais cresceram na grade" n={hot.filter((x) => x.d > 0).length}>
          {hot.map(({ th, d, now }) => <a key={th.id} className="ix-li" onClick={() => nav.go("temas")}><b>{th.label}</b><small>{now.toFixed(0)}% das palestras de {lastY} · {d >= 0 ? "+" : ""}{d.toFixed(1)} ponto{Math.abs(d) >= 2 ? "s" : ""}</small></a>)}
          {!hot.length ? <p className="ix-empty">Ainda sem dois anos de programação para comparar.</p> : null}
        </Card>
      </div>
      <LegalNote />
    </div>
  );
}

/* ───────────── 2. Perfis de palestrantes (factual, sem nota/posição) ───────────── */
export function IntelKols({ ls, nav }: { ls: LS; nav: Nav }) {
  const I = useIntel(ls);
  const [q, setQ] = useState(""), [uf, setUf] = useState(""), [th, setTh] = useState(""), [ord, setOrd] = useState<"az" | "congs" | "talks">("az");
  const color = AREA_META[ls.area].color;
  const list = useMemo(() => {
    const s = strip(q);
    const key = (d: Doc) => (th ? d.themes.get(th) || 0 : 0) * 1e6 + (ord === "congs" ? d.congs.size * 1e3 + d.talks : ord === "talks" ? d.talks * 1e3 + d.congs.size : 0);
    return I.docs.filter((d) => (!s || strip(d.name).includes(s)) && (!uf || d.ufs.has(uf)) && (!th || d.themes.has(th)))
      .sort((a, b) => key(b) - key(a) || a.name.localeCompare(b.name, "pt-BR"));
  }, [I.docs, q, uf, th, ord]);
  const sel = nav.sel && I.byId.has(nav.sel) ? nav.sel : list[0]?.id;
  const d = sel ? I.byId.get(sel) : undefined;
  const mine = d ? I.tagged.filter((x) => x.t.person_id === d.id) : [];
  const years = d ? [...new Set(mine.map(({ t }) => (t.c.start_date || "").slice(0, 4)))].sort() : [];
  const perYear = (y: string) => mine.filter(({ t }) => (t.c.start_date || "").startsWith(y)).length;
  const themesList = THEMES[ls.area] || [];
  const byCong = [...new Map(mine.map(({ t }) => [t.congress_id, t.c])).values()].sort((a, b) => (b.start_date || "").localeCompare(a.start_date || ""));
  return (
    <div className="page fade-in lx-page-fill">
      <Head ls={ls} title="Perfis de palestrantes" sub={<>{fmtN(I.docs.length)} médicos com participação registrada em {new Set(I.talks.map((t) => t.congress_id)).size} programações públicas. Só fatos: onde, quando e sobre o quê.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Palestrantes · ${AREA_META[ls.area].label}`, ["Médico", "Congressos", "Palestras", "Mesas/moderações", "Temas em que palestrou", "Último congresso"], list.map((x) => [x.name, x.congs.size, x.talks, x.lead, [...x.themes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => themeById(ls.area).get(id)?.label).join(", "), x.last]))} />} />
      <div className="lx-bar">
        <label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar médico" /></label>
        <div className="lx-filters">
          <div className="seg"><button className={ord === "az" ? "on" : ""} onClick={() => setOrd("az")}>A–Z</button><button className={ord === "congs" ? "on" : ""} onClick={() => setOrd("congs")}>Nº de congressos</button><button className={ord === "talks" ? "on" : ""} onClick={() => setOrd("talks")}>Nº de palestras</button></div>
          <select className="lx-select" value={th} onChange={(e) => setTh(e.target.value)}><option value="">Todos os temas</option>{themesList.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
          <select className="lx-select" value={uf} onChange={(e) => setUf(e.target.value)}><option value="">Congressos em todo o Brasil</option>{Object.keys(UF_NAMES).sort().map((u) => <option key={u} value={u}>Congressos em {UF_NAMES[u]}</option>)}</select>
        </div>
      </div>
      <div className="lx-md ix-md">
        <div className="lx-md-list">
          <div className="lx-md-scroll">
            {list.slice(0, 400).map((x) => (
              <button key={x.id} className={`lx-doc ${x.id === sel ? "on" : ""}`} onClick={() => nav.go("perfis", x.id)}>
                <span className="lx-doc-n">{x.name}<small>{x.congs.size} congresso{x.congs.size === 1 ? "" : "s"} · {x.talks} palestra{x.talks === 1 ? "" : "s"}{x.lead ? ` · ${x.lead} mesa${x.lead === 1 ? "" : "s"}` : ""}{th ? ` · ${x.themes.get(th) || 0} em ${themeById(ls.area).get(th)?.label}` : ""}</small></span>
              </button>
            ))}
            {!list.length ? <div className="lx-empty">{ls.peopleReady ? "Nenhum médico com esses filtros." : "Carregando…"}</div> : null}
          </div>
        </div>
        <div className="lx-md-detail">
          {!d ? <div className="lx-empty">{ls.peopleReady ? "Escolha um médico." : "Carregando…"}</div> : (
            <div className="lx-md-scroll">
              <div className="ix-prof"><div><h2>{d.name}</h2><p>Participações registradas em programações públicas de {AREA_META[ls.area].label.toLowerCase()}</p></div></div>
              <div className="lx-kpis ix-kpis">
                <span><b>{d.congs.size}</b>congressos</span><span><b>{d.talks}</b>palestras</span><span><b>{d.lead}</b>mesas</span><span><b>{d.last ? d.last.slice(0, 4) : "–"}</b>último registro</span>
              </div>
              <div className="ix-grid2">
                <div className="ix-box">
                  <div className="ix-box-h">Temas em que palestrou</div>
                  {[...d.themes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, n]) => {
                    const t = themeById(ls.area).get(id)!;
                    return <div key={id} className="ix-row"><span>{t.label}</span><Bar v={n} max={Math.max(...d.themes.values())} color={t.color} /><b>{n}</b></div>;
                  })}
                  {!d.themes.size ? <p className="ix-empty">Nenhum tema do dicionário nos títulos.</p> : null}
                </div>
                <div className="ix-box">
                  <div className="ix-box-h">Participações por ano</div>
                  {years.map((y) => <div key={y} className="ix-row"><span>{y}</span><Bar v={perYear(y)} max={Math.max(...years.map(perYear))} color={color} /><b>{perYear(y)}</b></div>)}
                </div>
              </div>
              <div className="ix-box">
                <div className="ix-box-h">Participações e fontes</div>
                {byCong.map((c) => {
                  const rows = mine.filter(({ t }) => t.congress_id === c.id).map(({ t }) => t);
                  const src = rows.find((t) => t.source_url)?.source_url || c.program_url || c.official_url;
                  return (
                    <div key={c.id} className="ix-li ix-li-row">
                      <a onClick={() => nav.go("ficha", c.id)}><b>{c.name}</b><small>{dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}{src ? <> · <a className="ix-src" href={src} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>fonte</a></> : null}</small></a>
                      <span className="ix-mini">{rows.map((t) => t.talk).slice(0, 3).join(" · ")}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
      <LegalNote />
    </div>
  );
}

/* ───────────── 3. Temas ───────────── */
export function IntelThemes({ ls, nav }: { ls: LS; nav: Nav }) {
  const I = useIntel(ls);
  const themes = THEMES[ls.area] || [];
  const [sel, setSel] = useState<string>("");
  const [yf, setYf] = useState<string>(""); // filtro de ano ("" = todos)
  const years = [...new Set(I.tagged.map(({ t }) => (t.c.start_date || "").slice(0, 4)).filter(Boolean))].sort();
  const YEARS = ["2022", "2023", "2024", "2025", "2026", "2027", "2028"];
  const inY = (d?: string) => !yf || (d || "").startsWith(yf);
  const pool = useMemo(() => I.tagged.filter(({ t }) => inY(t.c.start_date)), [I.tagged, yf]);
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
  const lastY = yf || years[years.length - 1];
  const prevY = yf ? (byYear.tot.get(String(+yf - 1)) ? String(+yf - 1) : "") : years[years.length - 2];
  const ranked = themes.map((t) => ({ t, n: yf ? byYear.m.get(t.id)?.get(yf) || 0 : total(t.id), now: lastY ? share(t.id, lastY) : 0, delta: lastY && prevY ? share(t.id, lastY) - share(t.id, prevY) : 0 })).sort((a, b) => b.n - a.n || b.now - a.now);
  const yTalks = yf ? byYear.tot.get(yf) || 0 : [...byYear.tot.values()].reduce((a, b) => a + b, 0);
  const yCongs = new Set(pool.map(({ t }) => t.congress_id)).size;
  const cur = sel || ranked[0]?.t.id;
  const curT = themes.find((t) => t.id === cur);
  const owners = useMemo(() => {
    const m = new Map<string, { id: string; name: string; n: number }>();
    for (const { t, th } of pool) if (th.includes(cur)) { const v = m.get(t.person_id) || { id: t.person_id, name: t.medico, n: 0 }; v.n++; m.set(t.person_id, v); }
    return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "pt-BR")).slice(0, 10);
  }, [pool, cur]);
  const congs = useMemo(() => {
    const m = new Map<string, { c: Congress; n: number; all: number }>();
    for (const { t, th } of pool) { const v = m.get(t.congress_id) || { c: t.c, n: 0, all: 0 }; v.all++; if (th.includes(cur)) v.n++; m.set(t.congress_id, v); }
    return [...m.values()].filter((x) => x.n).sort((a, b) => b.n / b.all - a.n / a.all).slice(0, 8);
  }, [pool, cur]);
  const W = 560, H = 180, pad = 28;
  const pts = (id: string) => years.map((y, i) => [pad + (years.length > 1 ? (i * (W - 2 * pad)) / (years.length - 1) : (W - 2 * pad) / 2), H - pad - (share(id, y) / Math.max(1, ...years.map((yy) => share(id, yy)))) * (H - 2 * pad)] as [number, number]);
  return (
    <div className="page fade-in">
      <Head ls={ls} title="Radar de temas" sub={<>Do que a especialidade está falando: {fmtN(I.tagged.filter((x) => x.th.length).length)} palestras classificadas em {themes.length} temas. Percentual = fatia das palestras do ano.</>}
        right={<Xls n={ranked.length} onClick={() => exportCsv(`Temas · ${AREA_META[ls.area].label}`, ["Tema", "Palestras", ...years.map((y) => `% ${y}`)], ranked.map(({ t, n }) => [t.label, n, ...years.map((y) => share(t.id, y).toFixed(1))]))} />} />
      <div className="lx-bar"><div className="lx-filters"><div className="seg lx-years">
        <button className={!yf ? "on" : ""} onClick={() => setYf("")}>Todos os anos</button>
        {YEARS.map((y) => <button key={y} className={`${yf === y ? "on" : ""} ${byYear.tot.get(y) ? "" : "ix-dim"}`} onClick={() => setYf(y)} title={byYear.tot.get(y) ? `${byYear.tot.get(y)} palestras lidas` : "Ainda sem programação lida"}>{y}</button>)}
      </div></div></div>
      <p className="ix-note ix-yinfo">{yf ? (yTalks ? <>{yf}: {fmtN(yTalks)} palestras em {yCongs} congresso{yCongs === 1 ? "" : "s"} com programação lida. {prevY ? `Variação comparada a ${prevY}.` : "Sem ano anterior para comparar."}</> : <>Ainda não há programação lida de {yf}. Os temas aparecem assim que as grades forem publicadas.</>) : <>Todos os anos · % e variação de {lastY}{prevY ? ` comparado a ${prevY}` : ""}.</>}</p>
      <div className="ix-themes">
        {ranked.map(({ t, n, now, delta }) => (
          <button key={t.id} className={`ix-th ${cur === t.id ? "on" : ""}`} style={{ ["--c" as any]: t.color }} onClick={() => setSel(t.id)}>
            <span className="ix-th-dot" /><span className="ix-th-l">{t.label}</span>
            <span className="ix-th-v"><b>{now.toFixed(0)}%</b>{prevY ? <em className={delta > 0.5 ? "up" : delta < -0.5 ? "down" : ""}>{delta > 0.5 ? "▲" : delta < -0.5 ? "▼" : "•"} {Math.abs(delta).toFixed(1)}</em> : null}</span>
            <small>{n} palestra{n === 1 ? "" : "s"}{yf ? ` em ${yf}` : ""}</small>
          </button>
        ))}
      </div>
      {curT ? (
        <div className="ix-grid2">
          <div className="ix-box">
            <div className="ix-box-h">{curT.label} · fatia por ano</div>
            <svg viewBox={`0 0 ${W} ${H}`} className="ix-line">
              <polyline points={pts(cur).map((p) => p.join(",")).join(" ")} fill="none" stroke={curT.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              {pts(cur).map(([x, y], i) => <g key={i} style={{ cursor: "pointer" }} onClick={() => setYf(years[i] === yf ? "" : years[i])}><circle cx={x} cy={y} r={years[i] === yf ? 7 : 5} fill={years[i] === yf ? curT.color : "#fff"} stroke={curT.color} strokeWidth="2.5" /><text x={x} y={y - 12} textAnchor="middle" className="v">{share(cur, years[i]).toFixed(0)}%</text><text x={x} y={H - 6} textAnchor="middle" className="y">{years[i]}</text></g>)}
            </svg>
            <p className="ix-note">Os anos com poucas programações lidas pesam menos; o percentual corrige o volume.</p>
          </div>
          <div className="ix-box">
            <div className="ix-box-h">Palestrantes com mais falas registradas no tema{yf ? ` · ${yf}` : ""}</div>
            {owners.map((d) => <a key={d.id} className="ix-row ix-click" onClick={() => nav.go("perfis", d.id)}><span>{d.name}</span><Bar v={d.n} max={owners[0]?.n || 1} color={curT.color} /><b>{d.n}</b></a>)}
            {!owners.length ? <p className="ix-empty">Nenhuma fala registrada{yf ? ` em ${yf}` : ""}.</p> : null}
          </div>
          <div className="ix-box">
            <div className="ix-box-h">Congressos que mais abordam{yf ? ` · ${yf}` : ""}</div>
            {congs.map(({ c, n, all }) => <a key={c.id} className="ix-row ix-click" onClick={() => nav.go("ficha", c.id)}><span>{c.name}</span><Bar v={n / all} max={congs[0] ? congs[0].n / congs[0].all : 1} color={curT.color} /><b>{Math.round((n / all) * 100)}%</b></a>)}
            {!congs.length ? <p className="ix-empty">Nenhum congresso com o tema{yf ? ` em ${yf}` : ""}.</p> : null}
          </div>
          <div className="ix-box">
            <div className="ix-box-h">Palestras sobre o tema{yf ? ` · ${yf}` : " · mais recentes"}</div>
            {pool.filter((x) => x.th.includes(cur) && !isLead(x.t.role)).sort((a, b) => (b.t.c.start_date || "").localeCompare(a.t.c.start_date || "")).slice(0, 8).map(({ t }) => <div key={t.id} className="ix-li"><b>{t.talk}</b><small>{t.medico} · {t.c.name} · {(t.c.start_date || "").slice(0, 4)}</small></div>)}
          </div>
        </div>
      ) : null}
      <LegalNote />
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
  if (!c) return <div className="page"><div className="lx-empty">Escolha um congresso no calendário, nos perfis ou nos temas.</div></div>;
  const live = ls.congresses.filter((x) => x.status !== "descartado" && x.start_date);
  const editions = live.filter((x) => x.id === c.id || sameSeries(x, c)).sort((a, b) => a.start_date!.localeCompare(b.start_date!));
  const mine = I.tagged.filter((x) => x.t.congress_id === c.id);
  const docs = new Set(mine.map((x) => x.t.person_id));
  const recur = I.docs.filter((d) => docs.has(d.id) && d.congs.size >= RECURRENT);
  const days = c.start_date && c.end_date ? Math.round((Date.parse(c.end_date) - Date.parse(c.start_date)) / 864e5) + 1 : 1;
  const thCount = new Map<string, number>();
  for (const x of mine) for (const t of x.th) thCount.set(t, (thCount.get(t) || 0) + 1);
  const thList = [...thCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const perEd = editions.map((e) => ({ e, n: I.talks.filter((t) => t.congress_id === e.id).length }));
  const ord = (c.name.match(/\b(\d{1,3})\s*[ºª°]/) || [])[1];
  // porte do EVENTO (0–100) — avalia o congresso, nunca pessoas: grade, nº de palestrantes, recorrentes, duração, tradição
  const rel = Math.min(100, Math.round(Math.min(30, mine.length / 4) + Math.min(25, docs.size / 2) + Math.min(25, recur.length * 1.5) + Math.min(10, days * 2.5) + Math.min(10, (Number(ord) || editions.length) / 2)));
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
        <div className="ix-box ix-rel"><ScoreRing v={rel} color={color} /><div><b>Porte do evento {rel}/100</b><small>tamanho da grade, palestrantes, duração e tradição</small></div></div>
        <div className="lx-kpis ix-kpis ix-box"><span><b>{mine.length || "–"}</b>atividades</span><span><b>{docs.size || "–"}</b>médicos</span><span><b>{recur.length || "–"}</b>em {RECURRENT}+ congressos</span><span><b>{days}</b>dia{days > 1 ? "s" : ""}</span><span><b>{editions.length}</b>edições na base</span></div>
      </div>
      {!mine.length ? <p className="ix-note">A programação desta edição ainda não foi lida{files.length ? " (o arquivo original está em Programações)" : ""}. Os números da grade aparecem quando ela entrar.</p> : null}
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
          <div className="ix-box-h">Palestrantes presentes em {RECURRENT}+ congressos da base</div>
          {recur.slice(0, 14).map((d) => <a key={d.id} className="ix-row ix-click ix-row2" onClick={() => nav.go("perfis", d.id)}><span>{d.name}</span><b>{d.congs.size} congressos</b></a>)}
          {!recur.length ? <p className="ix-empty">Sem grade lida ou sem palestrantes recorrentes.</p> : null}
        </div>
        <div className="ix-box">
          <div className="ix-box-h">Dados da edição</div>
          <div className="ix-li"><b>Local</b><small>{placeLabel(c)}{c.venue ? ` · ${c.venue}` : ""}</small></div>
          <div className="ix-li"><b>Site oficial</b><small>{c.official_url ? <a href={c.official_url} target="_blank" rel="noreferrer">{c.official_url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)}</a> : "—"}</small></div>
          <div className="ix-li"><b>Programação</b><small>{files.length ? `${files.length} arquivo(s) original(is)` : c.program_url ? <a href={c.program_url} target="_blank" rel="noreferrer">link original</a> : "não publicada"}</small></div>
          <div className="ix-li"><b>Status</b><small>{c.status === "confirmado" ? "Verificado" : "A verificar"}</small></div>
        </div>
      </div>
      <LegalNote />
    </div>
  );
}

/* ───────────── 6. Pergunte (busca por regras, sem IA) ───────────── */
const UF_WORDS: [RegExp, string][] = Object.entries(UF_NAMES).map(([uf, n]) => [new RegExp(`\\b(${strip(n)}|${uf.toLowerCase()})\\b`), uf]);
const EXAMPLES = ["Quem mais fala de aorta?", "Quem palestrou sobre lipedema em São Paulo?", "Congressos em 2027 no Nordeste", "Palestras sobre doença venosa em 2025", "Quem modera sessões de pé diabético?", "Palestras sobre inteligência artificial em 2026"];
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
    const intent = /congress|evento|quando|onde|calend/.test(s) && !/quem|medic|kol|palestrante/.test(s) ? "congressos" : /palestra|tema|aula/.test(s) && !/quem|kol|medic/.test(s) ? "palestras" : "medicos";
    return { th, ufs: [...new Set(ufs)], years, role, intent };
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
    rows.sort((a, b) => b.n - a.n || a.d.name.localeCompare(b.d.name, "pt-BR"));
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
          <em>{parsed.intent === "congressos" ? "congressos" : parsed.intent === "palestras" ? "palestras" : "médicos"}</em>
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
              <div className="lx-row ix-r3 lx-headrow"><span>Médico</span><span>Participações no recorte</span><span>Congressos na base</span></div>
              {res.rows.slice(0, 50).map(({ d, n }) => <div key={d.id} className="lx-row ix-r3"><a className="lx-person" onClick={() => nav.go("perfis", d.id)}>{d.name}</a><span>{n}</span><span>{d.congs.size}</span></div>)}
            </>
          ) : res.kind === "palestras" ? (
            <>
              <div className="lx-row ix-r3 lx-headrow"><span>Palestra</span><span>Médico</span><span>Congresso</span></div>
              {res.rows.slice(0, 80).map(({ t }) => <div key={t.id} className="lx-row ix-r3"><span className="lx-talk">{t.talk}</span><a className="lx-person" onClick={() => nav.go("perfis", t.person_id)}>{t.medico}</a><a className="lx-person" onClick={() => nav.go("ficha", t.congress_id)}>{t.c.name}<small> · {(t.c.start_date || "").slice(0, 4)}</small></a></div>)}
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
      <LegalNote />
    </div>
  );
}
