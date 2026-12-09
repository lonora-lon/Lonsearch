"use client";
import { useEffect, useMemo, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { AREA_META } from "./Home";
import { useIntel } from "./Intel";
import { exportCsv } from "./Talks";
import { type LO, type Hospital, type Purchase, compLabel, brl, pct, isOpen, useFam } from "../lonora";
import { SaveBtn, useMe } from "../me";
import { safeHref, today, fmtRange, normTxt } from "../ui";
import { supa } from "@/lib/supa";
import { UF_NAMES, THEMES, UF_TILES } from "@/lib/intel/themes";
import { buildInsights, diversify, priceGroups, SRC_COLOR, TONE, type Insight, type Src as SrcK, type Tone } from "../insights";
import { AREA_CBO, KEY_EQUIP } from "../lonora";

/* ───────────── peças ───────────── */
const fmtN = (n: number) => n.toLocaleString("pt-BR");
const capF = (t: string) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase().replace(/\s+o$/, "");
/** Seletor de família no topo de toda tela Lonora: pílulas grandes, a ativa em preto. */
function FamilyPills() {
  const { fams, fam, pick } = useFam();
  if (fams.length < 2) return null;
  return (
    <div className="lo-fams" role="tablist" aria-label="Família de produto">
      <span className="lo-fams-l">Família de produto</span>
      {fams.map((f) => (
        <button key={f.id} role="tab" aria-selected={f.id === fam?.id} className={f.id === fam?.id ? "on" : ""} onClick={() => pick(f.id)} title={f.label}>{f.short}</button>
      ))}
    </div>
  );
}
function Head({ ls, lo, title, sub, right }: { ls: LS; lo: LO; title: string; sub?: React.ReactNode; right?: React.ReactNode }) {
  const ref = lo.hospitals[0]?.ref_comp;
  return (
    <div className="lo-head">
      <div className="page-head">
        <div>
          <div className="lx-eyebrow lo-eyebrow">Lonora · {AREA_META[ls.area].label}{lo.fam ? ` · ${lo.fam.label}` : ""}</div>
          <h1>{title}</h1>
          {sub ? <p>{sub}</p> : null}
        </div>
        <div className="lo-head-r">
          {ref ? <span className="lo-fresh"><i />SUS até {compLabel(ref)}</span> : null}
          {right}
        </div>
      </div>
      <FamilyPills />
    </div>
  );
}
const Bar = ({ v, max, color }: { v: number; max: number; color?: string }) => (
  <span className="ix-bar"><i style={{ width: `${Math.max(3, (v / (max || 1)) * 100)}%`, background: color || "#1d2430" }} /></span>
);
const Xls = ({ n, onClick }: { n: number; onClick: () => void }) => (
  <button className="lx-xls" onClick={onClick} disabled={!n}><span className="lx-kind" style={{ background: "#16A34A" }}>XLS</span>Exportar</button>
);
const Src = ({ children }: { children: React.ReactNode }) => <p className="lo-src">{children}</p>;
const Empty = ({ lo, what }: { lo: LO; what: string }) => (
  <div className="lo-empty"><b>{lo.ready ? `Ainda sem ${what}.` : "Carregando…"}</b>{lo.ready ? <span>Os motores de dados rodam toda semana (e as compras públicas, todo dia). Acompanhe em Motores.</span> : null}</div>
);
function Wait({ lo }: { lo: LO }) {
  if (lo.error) return <div className="lo-empty"><b>{lo.error}</b><span>Recarregue a página em alguns segundos.</span></div>;
  return <div className="page" style={{ display: "grid", placeItems: "center" }}><span className="live"><span className="dot on" />Carregando inteligência…</span></div>;
}
const ufName = (uf?: string | null) => (uf ? UF_NAMES[uf] || uf : "—");


/** Gráfico de linha minimalista (traço fino, área suave, ponto final, dica ao passar). */
export function LineChart({ values, labels, height = 150, fmt = fmtN, onPick, picked, head }: { values: number[]; labels: string[]; height?: number; fmt?: (n: number) => string; onPick?: (i: number) => void; picked?: number; head?: React.ReactNode }) {
  const [hov, setHov] = useState<number | null>(null);
  const gid = `lg${useMemo(() => Math.random().toString(36).slice(2, 8), [])}`;
  if (!values.length) return null;
  const W = 600, H = height, pad = { l: 6, r: 6, t: 14, b: 22 };
  const max = Math.max(...values, 1), lo0 = Math.min(...values), min = lo0 > 0 ? Math.max(0, lo0 - (max - lo0) * 0.6) : 0;
  const x = (i: number) => pad.l + (values.length === 1 ? (W - pad.l - pad.r) / 2 : (i / (values.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min || 1)) * (H - pad.t - pad.b);
  // curva suave (Catmull-Rom → Bézier), sem ultrapassar muito os pontos
  let d = `M${x(0)},${y(values[0])}`;
  for (let i = 0; i < values.length - 1; i++) {
    const p0 = i ? values[i - 1] : values[i], p1 = values[i], p2 = values[i + 1], p3 = values[i + 2] ?? p2;
    const x0 = x(i ? i - 1 : i), x1 = x(i), x2 = x(i + 1), x3 = x(values[i + 2] != null ? i + 2 : i + 1);
    d += ` C${x1 + (x2 - x0) / 6},${y(p1) + (y(p2) - y(p0)) / 6} ${x2 - (x3 - x1) / 6},${y(p2) - (y(p3) - y(p1)) / 6} ${x2},${y(p2)}`;
  }
  const area = `${d} L${x(values.length - 1)},${H - pad.b} L${x(0)},${H - pad.b} Z`;
  const step = Math.max(1, Math.ceil(values.length / 6));
  const cur = hov ?? picked ?? null;
  const last = values.length - 1;
  return (
    <div className="lo-line">
      {head}
      <div className="lo-line-plot">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height: H }} onMouseLeave={() => setHov(null)}>
        <defs><linearGradient id={gid} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#0e1116" stopOpacity=".10" /><stop offset="1" stopColor="#0e1116" stopOpacity="0" /></linearGradient></defs>
        {[0, 0.5, 1].map((f) => <line key={f} className="grid" x1={pad.l} x2={W - pad.r} y1={y(min + (max - min) * f)} y2={y(min + (max - min) * f)} />)}
        <path className="area" d={area} fill={`url(#${gid})`} />
        <path className="path" d={d} />
        {cur != null ? <line className="cur" x1={x(cur)} x2={x(cur)} y1={pad.t - 6} y2={H - pad.b} /> : null}
        {values.map((v, i) => <rect key={i} className="hit" x={x(i) - (W / values.length) / 2} y={0} width={W / values.length} height={H} onMouseEnter={() => setHov(i)} onClick={() => onPick?.(i)} />)}
      </svg>
      <span className="lo-line-dot" style={{ left: `${(x(cur ?? last) / W) * 100}%`, top: y(values[cur ?? last]) }} />
      {cur != null ? <div className="lo-line-tip" style={{ left: `${(x(cur) / W) * 100}%` }}><b>{fmt(values[cur])}</b>{labels[cur]}</div> : null}
      </div>
      <div className="lo-line-x">{labels.map((l, i) => ((i % step === 0 && last - i >= step / 2) || i === last ? <span key={i} style={{ left: `${(x(i) / W) * 100}%` }}>{l}</span> : null))}</div>
    </div>
  );
}

/* ───────────── sinais por hospital (nota só para instituição; nunca para pessoas) ───────────── */
export type Signal = { k: string; pts: number; max: number; fact: string };
function useSignals(ls: LS, lo: LO) {
  const I = useIntel(ls);
  return useMemo(() => {
    const t = today();
    const in12 = new Date(Date.parse(t) + 365 * 864e5).toISOString().slice(0, 10);
    const ago24 = new Date(Date.parse(t) - 730 * 864e5).toISOString().slice(0, 10);
    const re = lo.fam?.talk;
    const famTalks = re ? I.talks.filter((t) => re.test(`${t.talk} ${t.session || ""}`)) : [];
    const aortaCongs = new Map<string, number>();
    for (const t of famTalks) aortaCongs.set(t.congress_id, (aortaCongs.get(t.congress_id) || 0) + 1);
    const live = ls.congresses.filter((c) => c.status !== "descartado");
    const nextByUf = new Map<string, typeof live>(), pastAortaByUf = new Map<string, number>();
    for (const c of live) {
      if (!c.state) continue;
      if ((c.start_date || "") >= t && (c.start_date || "") <= in12) nextByUf.set(c.state, [...(nextByUf.get(c.state) || []), c]);
      if (aortaCongs.has(c.id) && (c.start_date || "") >= ago24 && (c.start_date || "") < t) pastAortaByUf.set(c.state, (pastAortaByUf.get(c.state) || 0) + (aortaCongs.get(c.id) || 0));
    }
    const maxQ = Math.max(1, ...lo.hospitals.map((h) => h.q12));
    const ref = lo.hospitals[0]?.ref_comp;
    const score = (h: Hospital) => {
      const s: Signal[] = [];
      s.push({ k: "Volume SUS", max: 40, pts: Math.round((h.q12 / maxQ) * 40), fact: `${fmtN(h.q12)} ${lo.fam?.proc} pagos pelo SUS nos 12 meses até ${compLabel(ref)}` });
      const g = h.growth;
      s.push({ k: "Crescimento", max: 20, pts: g == null ? 0 : Math.round(Math.max(0, Math.min(1, (g + 0.25) / 1.25)) * 20), fact: g == null ? (lo.full ? "Base anterior pequena demais para comparar" : "Série de 24 meses ainda sendo carregada") : `${pct(g)} contra os 12 meses anteriores (${fmtN(h.qprev)})` });
      const buys = lo.buysOf(h);
      const open = buys.filter(isOpen);
      s.push({ k: "Compra pública", max: 25, pts: open.length ? 25 : buys.length ? 15 : 0, fact: open.length ? `${open.length} edital aberto com item de ${lo.fam?.device}` : buys.length ? `${buys.length} compra pública de ${lo.fam?.device} nos últimos 2 anos` : `Nenhuma compra pública de ${lo.fam?.device} ligada ao CNPJ` });
      const nx = h.uf ? nextByUf.get(h.uf) || [] : [], pa = h.uf ? pastAortaByUf.get(h.uf) || 0 : 0;
      s.push({ k: "Agenda científica no estado", max: 15, pts: (nx.length ? 8 : 0) + (pa ? 7 : 0), fact: [nx.length ? `${nx.length} congresso${nx.length > 1 ? "s" : ""} vascular${nx.length > 1 ? "es" : ""} em ${ufName(h.uf)} nos próximos 12 meses` : "", pa ? `${pa} palestra${pa > 1 ? "s" : ""} sobre ${lo.fam?.short.toLowerCase()} em congressos de ${ufName(h.uf)} nos últimos 2 anos` : ""].filter(Boolean).join(" · ") || `Sem congresso vascular previsto em ${ufName(h.uf)}` });
      return { total: s.reduce((a, x) => a + x.pts, 0), s, buys, open, next: nx };
    };
    const ranked = lo.hospitals.filter((h) => h.q12 > 0 || lo.buysOf(h).length).map((h) => ({ h, ...score(h) })).sort((a, b) => b.total - a.total || b.h.q12 - a.h.q12);
    return { I, aortaCongs, famTalks, score, ranked, nextByUf };
  }, [I, ls.congresses, lo]);
}


/* ───────────── cruzamento: descobertas, mapa das fontes ───────────── */
export function useInsights(ls: LS, lo: LO) {
  const I = useIntel(ls);
  return useMemo(() => (lo.ready ? buildInsights(ls, lo, I.talks as any, today()) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lo.ready, lo.fam?.id, lo.hospitals, lo.buys, lo.cap, lo.links, lo.trials, lo.staff, I, ls.congresses]);
}
function InsightCard({ x, nav, compact, detail }: { x: Insight; nav: Nav; compact?: boolean; detail?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`lo-ins ${compact ? "sm" : ""}`} role="link" tabIndex={0} onClick={() => nav.go(x.go[0], x.go[1])} onKeyDown={(e) => e.key === "Enter" && nav.go(x.go[0], x.go[1])}>
      <span className="lo-ins-tone"><i style={{ background: TONE[x.tone].c }} />{TONE[x.tone].l}</span>
      <div className="lo-ins-k"><b>{x.k}</b><small>{x.kl}</small></div>
      <b className="lo-ins-t">{x.title}</b>
      <span className="lo-ins-chips">
        {[...new Set(x.chips.map((c) => c.s))].map((src) => <span key={src} className="lo-chip" title={x.chips.filter((c) => c.s === src).map((c) => c.t).join(" · ")}><i style={{ background: SRC_COLOR[src] }} />{src}</span>)}
        {detail ? <button className="lo-ins-why" onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>{open ? "Fechar" : "Evidência"}</button> : null}
      </span>
      {open ? <div className="lo-ins-ev" onClick={(e) => e.stopPropagation()}><p>{x.body}</p>{x.chips.map((c, i) => <div key={i}><i style={{ background: SRC_COLOR[c.s] }} /><u>{c.s}</u>{c.t}</div>)}</div> : null}
    </div>
  );
}
/** Mapa das fontes cruzadas: cada base com o que trouxe, todas ligadas ao núcleo de cruzamento. */
function CrossHero({ ls, lo, ins, nav }: { ls: LS; lo: LO; ins: Insight[]; nav: Nav }) {
  const q12 = lo.hospitals.reduce((a, h) => a + h.q12, 0);
  const spec = lo.staff.reduce((a, x) => a + x.n, 0);
  const prices = lo.buys.reduce((a, b) => a + (b.prices?.length || 0), 0);
  const famTalks = useSignals(ls, lo).famTalks.length;
  const nodes: { s: SrcK; big: string; l: string; go: string; side: 0 | 1; y: number }[] = [
    { s: "SUS", big: fmtN(q12), l: `${lo.fam?.proc} em 12 meses · ${fmtN(lo.hospitals.filter((h) => h.q12).length)} hospitais`, go: "hospitais", side: 0, y: 16 },
    { s: "CNES", big: fmtN(spec), l: `especialistas em ${fmtN(lo.cap.length)} hospitais com capacidade mapeada`, go: "hospitais", side: 0, y: 50 },
    { s: "PNCP", big: fmtN(lo.buys.length), l: `editais de ${lo.fam?.device} · ${fmtN(prices)} preços homologados`, go: "compras", side: 0, y: 84 },
    { s: "Congressos", big: fmtN(famTalks), l: `palestras sobre ${lo.fam?.short.toLowerCase()} em ${fmtN(ls.congresses.length)} edições`, go: THEMES[ls.area] ? "temas" : "congressos", side: 1, y: 16 },
    { s: "Ciência", big: fmtN(lo.works.length), l: "publicações com autor no Brasil", go: "ciencia", side: 1, y: 50 },
    { s: "Estudos", big: fmtN(lo.trials.length), l: "estudos clínicos com centro no Brasil", go: "ciencia", side: 1, y: 84 },
  ];
  const tones = (Object.keys(TONE) as Tone[]).map((t) => [t, ins.filter((x) => x.tone === t).length] as const).filter(([, n]) => n);
  return (
    <section className="lo-hero">
      <svg className="lo-hero-svg" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden>
        <defs>{nodes.map((n) => <linearGradient key={n.s} id={`lg-${n.s}`} x1={n.side ? "1" : "0"} x2={n.side ? "0" : "1"}><stop offset="0" stopColor={SRC_COLOR[n.s]} stopOpacity=".9" /><stop offset="1" stopColor="#0e1116" stopOpacity=".18" /></linearGradient>)}</defs>
        {nodes.map((n) => {
          const x0 = n.side ? 735 : 265, y0 = (n.y / 100) * 300;
          return <path key={n.s} className="lo-hero-line" d={`M${x0},${y0} C${n.side ? 640 : 360},${y0} ${n.side ? 590 : 410},150 ${n.side ? 560 : 440},150`} stroke={`url(#lg-${n.s})`} />;
        })}
      </svg>
      {nodes.map((n) => (
        <button key={n.s} className={`lo-hero-node ${n.side ? "r" : "l"}`} style={{ top: `${n.y}%` }} onClick={() => nav.go(n.go)}>
          <span className="lo-hero-src"><i style={{ background: SRC_COLOR[n.s] }} />{n.s}</span><b>{n.big}</b><small>{n.l}</small>
        </button>
      ))}
      <button className="lo-hero-core" onClick={() => nav.go("descobertas")}>
        <span className="lo-hero-pulse" />
        <small>Inteligência gerada</small><b>{fmtN(ins.length)}</b><span>sinais de mercado</span>
        <em>{tones.map(([t, n]) => <i key={t} style={{ background: TONE[t].c }} title={`${n} ${TONE[t].l}`} />)}</em>
      </button>
    </section>
  );
}


/** Pulso do mercado: série mensal nacional (ou de um estado) em linha fina. */
function Pulse({ lo, uf, compact }: { lo: LO; uf?: string; compact?: boolean }) {
  const byM = new Map<string, number>();
  for (const m of lo.month) if (!uf || m.uf === uf) byM.set(m.comp, (byM.get(m.comp) || 0) + m.qty);
  const comps = [...byM.keys()].sort().slice(-24);
  if (comps.length < 3) return null;
  const v = comps.map((c) => byM.get(c) || 0);
  const l12 = v.slice(-12).reduce((a, b) => a + b, 0), p12 = v.length >= 24 ? v.slice(0, 12).reduce((a, b) => a + b, 0) : 0;
  const d = p12 ? (l12 - p12) / p12 : null;
  return (
    <section className={`lo-pulse ${compact ? "sm" : ""}`}>
      <div className="lo-pulse-h">
        <span className="lo-pulse-l">Pulso do mercado{uf ? ` · ${ufName(uf)}` : " · Brasil"}</span>
        <span className="lo-pulse-v"><b>{fmtN(l12)}</b>{lo.fam?.proc} em 12 meses{d != null ? <em className={d >= 0 ? "lo-up" : "lo-down"}>{pct(d)}</em> : null}</span>
      </div>
      <LineChart values={v} labels={comps.map(compLabel)} height={compact ? 90 : 120} />
    </section>
  );
}

/* ───────────── 1. Visão (as 5 perguntas) ───────────── */
export function LoOverview({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const S = useSignals(ls, lo);
  const ins = useInsights(ls, lo);
  if (!lo.ready) return <Wait lo={lo} />;
  const H = lo.hospitals.filter((h) => h.q12 > 0);
  const q12 = H.reduce((a, h) => a + h.q12, 0);
  const ref = lo.hospitals[0]?.ref_comp;
  const byUf = new Map<string, { q: number; p: number }>();
  for (const h of lo.hospitals) { if (!h.uf) continue; const v = byUf.get(h.uf) || { q: 0, p: 0 }; v.q += h.q12; v.p += h.qprev; byUf.set(h.uf, v); }
  const ufMoves = !lo.full ? [] : [...byUf.entries()].filter(([, v]) => v.p >= 10).map(([uf, v]) => ({ uf, ...v, d: (v.q - v.p) / v.p })).sort((a, b) => b.d - a.d);
  const aortaC = [...S.aortaCongs.entries()].map(([id, n]) => ({ c: ls.byId.get(id), n })).filter((x) => x.c).sort((a, b) => (b.c!.start_date || "").localeCompare(a.c!.start_date || ""));
  const speakers = new Map<string, { name: string; congs: Set<string> }>();
  for (const t of S.famTalks) { const v = speakers.get(t.person_id) || { name: t.medico, congs: new Set() }; v.congs.add(t.congress_id); speakers.set(t.person_id, v); }
  const spk = [...speakers.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name, "pt-BR"));
  const brAuthors = new Set<string>(); for (const w of lo.works) for (const a of w.authors || []) if (a.br && a.name) brAuthors.add(a.name);
  const Q = ({ n, q, a, children, go, goL }: { n: number; q: string; a: React.ReactNode; children?: React.ReactNode; go?: () => void; goL?: string }) => (
    <section className="lo-q">
      <div className="lo-q-n">{n}</div>
      <div className="lo-q-b">
        <h3>{q}</h3>
        <p className="lo-a">{a}</p>
        {children}
        {go ? <button className="lo-more" onClick={go}>{goL || "Ver tudo"} →</button> : null}
      </div>
    </section>
  );
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title={`Radar ${lo.fam?.short || ""}`} sub="Seis bases oficiais — SUS, CNES, compras públicas, congressos, ciência e estudos clínicos — cruzadas num único ativo de inteligência de mercado. Cada número abre a sua evidência." />
      <CrossHero ls={ls} lo={lo} ins={ins} nav={nav} />
      <Pulse lo={lo} />
      {ins.length ? (
        <section className="lo-detect">
          <div className="lo-detect-h"><h2><span className="lo-spark" />Inteligência Lonora</h2><p>O que só aparece quando as bases se cruzam.</p><button className="lo-more" onClick={() => nav.go("descobertas")}>Ver os {ins.length} sinais →</button></div>
          <div className="lo-ins-grid">{diversify(ins, 6).map((x) => <InsightCard key={x.id} x={x} nav={nav} detail />)}</div>
        </section>
      ) : null}
      <h2 className="lo-h2">As cinco perguntas estratégicas</h2>
      <div className="lo-qs">
        <Q n={1} q={`Quais hospitais concentram ${lo.fam?.proc}?`} go={() => nav.go("hospitais")} goL="Todos os hospitais"
          a={H.length ? <>Os 10 primeiros concentram <b>{Math.round((H.slice(0, 10).reduce((a, h) => a + h.q12, 0) / (q12 || 1)) * 100)}%</b> dos {fmtN(q12)} {lo.fam?.proc} pagos pelo SUS nos 12 meses até {compLabel(ref)}.</> : "A produção do SUS ainda está sendo carregada pelo motor M02."}>
          {H.slice(0, 6).map((h) => <a key={h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("hospitais", h.cnes)}><span><b>{h.name}</b><small>{h.city || "Cidade não informada"} · {h.uf} · CNES {h.cnes}</small></span><Bar v={h.q12} max={H[0].q12} /><b>{fmtN(h.q12)}</b></a>)}
        </Q>
        <Q n={2} q="Quais regiões mudaram de volume?" go={() => nav.go("hospitais")} goL="Ver por estado"
          a={ufMoves.length ? <>Maior alta: <b>{ufName(ufMoves[0].uf)}</b> ({pct(ufMoves[0].d)}).{ufMoves[ufMoves.length - 1].d < 0 ? <> Maior queda: <b>{ufName(ufMoves[ufMoves.length - 1].uf)}</b> ({pct(ufMoves[ufMoves.length - 1].d)}).</> : " Nenhum estado com queda."} Comparação dos últimos 12 meses com os 12 anteriores.</> : <>A comparação precisa de 24 meses de produção. Já carregados: <b>{lo.comps.length} de 24</b> — o motor completa a série nas próximas execuções.{byUf.size ? " Por enquanto, os estados com mais procedimentos:" : ""}</>}>
          {!ufMoves.length ? [...byUf.entries()].sort((a, b) => b[1].q - a[1].q).slice(0, 6).map(([uf, v]) => <div key={uf} className="ix-row"><span>{ufName(uf)}</span><Bar v={v.q} max={Math.max(...[...byUf.values()].map((x) => x.q))} /><b>{fmtN(v.q)}</b></div>) : null}
          {[...ufMoves.slice(0, 3), ...ufMoves.slice(-3).reverse()].filter((x, i, l) => l.indexOf(x) === i).map((x) => <div key={x.uf} className="ix-row"><span>{ufName(x.uf)}</span><Bar v={x.q} max={Math.max(...ufMoves.map((u) => u.q))} color={x.d >= 0 ? "#16A34A" : "#E5484D"} /><b>{pct(x.d)}</b></div>)}
        </Q>
        <Q n={3} q="Quais congressos têm sessões pertinentes ao portfólio?" go={() => nav.go(THEMES[ls.area] ? "temas" : "congressos")} goL={THEMES[ls.area] ? "Radar de temas" : "Congressos"}
          a={aortaC.length ? <>{aortaC.length} congressos tiveram palestras sobre {lo.fam?.short.toLowerCase()} nas programações lidas, somando {fmtN(aortaC.reduce((a, x) => a + x.n, 0))} palestras.</> : `Nenhuma programação com sessões sobre ${lo.fam?.short.toLowerCase()} lida ainda.`}>
          {aortaC.slice(0, 6).map(({ c, n }) => <a key={c!.id} className="ix-li" onClick={() => nav.go("ficha", c!.id)}><b>{c!.name}</b><small>{fmtRange(c!.start_date, c!.end_date)} · {c!.city || "—"}{c!.state ? `/${c!.state}` : ""} · {n} palestra{n > 1 ? "s" : ""} sobre o tema</small></a>)}
        </Q>
        <Q n={4} q="Quais profissionais aparecem nessas sessões ou em publicações?" go={() => nav.go(THEMES[ls.area] ? "perfis" : "medicos")} goL={THEMES[ls.area] ? "Perfis de palestrantes" : "Médicos"}
          a={<>{fmtN(spk.length)} médicos palestraram sobre {lo.fam?.short.toLowerCase()} nas programações públicas{(() => { const n = spk.filter(([id]) => lo.linksBy.byPerson.has(id)).length; return n ? <> — <b>{fmtN(n)}</b> deles estão no CNES de hospitais da base</> : null; })()} — e {fmtN(brAuthors.size)} autores com vínculo no Brasil publicaram sobre o tema desde 2021. Lista em ordem alfabética, só com fatos.</>}>
          <div className="lo-names">{spk.slice(0, 18).map(([id, v]) => <a key={id} onClick={() => nav.go(THEMES[ls.area] ? "perfis" : "medicos", id)}>{v.name}<small>{v.congs.size}</small></a>)}</div>
        </Q>
        <Q n={5} q="Quais contas têm vários sinais e merecem investigação comercial?" go={() => nav.go("oportunidades")} goL="Todas as oportunidades"
          a={S.ranked.length ? <>Cruzando volume, crescimento, compra pública e agenda científica do estado, <b>{S.ranked[0].h.name}</b> lidera com {S.ranked[0].total}/100. A nota é da instituição, com o motivo de cada ponto.</> : "Os sinais aparecem quando a produção do SUS estiver carregada."}>
          {S.ranked.slice(0, 6).map((x) => <a key={x.h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("oportunidades", x.h.cnes)}><span><b>{x.h.name}</b><small>{x.h.city || "Cidade não informada"} · {x.h.uf}</small></span><Bar v={x.total} max={100} color="#1d2430" /><b>{x.total}</b></a>)}
        </Q>
      </div>
      <Src>Fontes: SIH/SUS (DATASUS), CNES, PNCP, OpenAlex e programações públicas de congressos. Produção = AIH aprovadas por mês de processamento; não inclui saúde suplementar nem particular. Inteligência informativa a partir de dados públicos; não é recomendação comercial.</Src>
    </div>
  );
}

/* ───────────── 2. Hospitais ───────────── */
export function LoHospitals({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const [q, setQ] = useState(""), [uf, setUf] = useState(""), [only, setOnly] = useState<"todos" | "compra">("todos");
  const S = useSignals(ls, lo);
  const ins = useInsights(ls, lo);
  const list = useMemo(() => {
    const s = normTxt(q);
    return lo.hospitals.filter((h) => (!uf || h.uf === uf) && (!s || normTxt(`${h.name} ${h.city} ${h.cnes} ${h.est?.legal_name || ""}`).includes(s)) && (only === "todos" || lo.buysOf(h).length));
  }, [lo, q, uf, only]);
  const sel = nav.sel && lo.hospitals.some((h) => h.cnes === nav.sel) ? nav.sel : list[0]?.cnes;
  const h = lo.hospitals.find((x) => x.cnes === sel);
  const [series, setSeries] = useState<{ comp: string; proc: string; qty: number; value: number }[]>([]);
  useEffect(() => {
    if (!h) return; let alive = true;
    supa().from("lo_sus_production").select("comp,proc,qty,value").eq("cnes", h.cnes).order("comp").limit(2000).then(({ data }) => { if (alive) setSeries((data as any) || []); });
    return () => { alive = false; };
  }, [h?.cnes]);
  if (!lo.ready) return <Wait lo={lo} />;
  const procName = new Map(lo.procs.map((p) => [p.code, p]));
  const inc = series.filter((r) => procName.get(r.proc)?.include);
  const months = [...new Set(inc.map((r) => r.comp))].sort().slice(-24);
  const perM = months.map((m) => inc.filter((r) => r.comp === m).reduce((a, r) => a + r.qty, 0));
  const byProc = [...inc.reduce((m, r) => m.set(r.proc, (m.get(r.proc) || 0) + (months.slice(-12).includes(r.comp) ? r.qty : 0)), new Map<string, number>())].filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  const sc = h ? S.score(h) : null;
  const ufs = [...new Set(lo.hospitals.map((x) => x.uf).filter(Boolean) as string[])].sort();
  return (
    <div className="page fade-in lx-page-fill">
      <Head ls={ls} lo={lo} title="Contas-chave" sub={<>{fmtN(lo.hospitals.filter((x) => x.q12).length)} hospitais com {lo.fam?.proc} no SUS nos 12 meses até {compLabel(lo.hospitals[0]?.ref_comp)} — volume, capacidade instalada, especialistas, compras e pesquisa em uma só visão. Ordem: volume.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Hospitais · ${lo.fam?.short}`, ["Hospital", "CNES", "Cidade", "UF", "Procedimentos 12m", "12m anteriores", "Variação", "Endovascular 12m", "Cirurgia aberta 12m", "Valor SUS 12m (R$)", "Compras públicas ligadas"], list.map((x) => [x.name, x.cnes, x.city, x.uf, x.q12, x.qprev, x.growth == null ? "" : Math.round(x.growth * 100) + "%", x.endo12, x.open12, x.v12, lo.buysOf(x).length]))} />} />
      <div className="lx-bar">
        <label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar hospital, cidade ou CNES" /></label>
        <div className="lx-filters">
          <div className="seg"><button className={only === "todos" ? "on" : ""} onClick={() => setOnly("todos")}>Todos</button><button className={only === "compra" ? "on" : ""} onClick={() => setOnly("compra")}>Com compra pública</button></div>
          <select className="lx-select" value={uf} onChange={(e) => setUf(e.target.value)}><option value="">Todo o Brasil</option>{ufs.map((u) => <option key={u} value={u}>{ufName(u)}</option>)}</select>
        </div>
      </div>
      {!lo.hospitals.length ? <Empty lo={lo} what="produção do SUS carregada" /> : (
        <div className="lx-md ix-md">
          <div className="lx-md-list"><div className="lx-md-scroll">
            {list.slice(0, 500).map((x) => (
              <button key={x.cnes} className={`lx-doc ${x.cnes === sel ? "on" : ""}`} onClick={() => nav.go("hospitais", x.cnes)}>
                <span className="lx-doc-n">{x.name}<small>{x.city || "Cidade não informada"} · {x.uf} · CNES {x.cnes}</small></span>
                <span className="lo-doc-n"><b>{fmtN(x.q12)}</b>{x.growth != null ? <em className={x.growth >= 0 ? "lo-up" : "lo-down"}>{pct(x.growth)}</em> : <small>12m</small>}</span>
              </button>
            ))}
            {!list.length ? <div className="lx-empty">Nenhum hospital com esses filtros.</div> : null}
          </div></div>
          <div className="lx-md-detail">
            {!h ? <div className="lx-empty">Escolha um hospital.</div> : (
              <div className="lx-md-scroll">
                <div className="ix-prof lo-prof"><div><h2>{h.name}</h2><p className="lo-city">{h.city || "Cidade não informada"} · {h.uf ? ufName(h.uf) : "—"}</p><p>{[h.est?.kind, h.est?.legal_name && h.est.legal_name !== h.name ? h.est.legal_name : null, `CNES ${h.cnes}`, h.est?.cnpj ? `CNPJ ${h.est.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")}` : null].filter(Boolean).join(" · ")}</p>
                  <div className="lo-links">{(h.est as any)?.raw?.lat ? <a className="lo-link" href={safeHref(`https://www.google.com/maps?q=${(h.est as any).raw.lat},${(h.est as any).raw.lng}`)} target="_blank" rel="noreferrer">Ver no mapa ↗</a> : null}<a className="lo-link" href={safeHref(`https://cnes.datasus.gov.br/pages/estabelecimentos/consulta.jsp?search=${h.cnes}`)} target="_blank" rel="noreferrer">Ficha no CNES ↗</a></div></div><SaveBtn kind="hospital" refId={h.cnes} label={`${h.name} · ${h.city || ""}/${h.uf || ""}`} /></div>
                <div className="lx-kpis ix-kpis">
                  <span><b>{fmtN(h.q12)}</b>procedimentos 12m</span><span><b className={h.growth == null ? "" : h.growth >= 0 ? "lo-up" : "lo-down"}>{pct(h.growth)}</b>vs 12m anteriores</span><span><b>{fmtN(h.endo12)}</b>endovasculares</span><span><b>{fmtN(h.open12)}</b>cirurgias abertas</span><span><b>{brl(h.v12)}</b>pago pelo SUS</span>
                </div>
                {(() => { const mine = ins.filter((x) => x.cnes === h.cnes); return mine.length ? (
                  <div className="lo-here"><div className="ix-box-h"><span className="lo-spark" />Inteligência desta conta</div>{mine.map((x) => <InsightCard key={x.id} x={x} nav={nav} compact detail />)}</div>
                ) : null; })()}
                <HospitalCapacity lo={lo} h={h} nav={nav} />
                <div className="ix-box">
                  <div className="ix-box-h">{lo.fam?.proc} por mês · SUS</div>
                  {months.length ? <LineChart values={perM} labels={months.map(compLabel)} head={<div className="lo-line-head"><b>{fmtN(perM.slice(-12).reduce((a, b) => a + b, 0))}</b><small>nos últimos 12 meses · média de {fmtN(Math.round(perM.slice(-12).reduce((a, b) => a + b, 0) / Math.min(12, perM.length)))} por mês</small></div>} /> : <p className="ix-empty">Carregando série…</p>}
                </div>
                <div className="ix-grid2">
                  <div className="ix-box">
                    <div className="ix-box-h">Que procedimentos (12 meses)</div>
                    {byProc.map(([code, n]) => <div key={code} className="ix-row"><span title={code}>{procName.get(code)?.name}</span><Bar v={n} max={byProc[0][1]} color={procName.get(code)?.rule === "endovascular" ? "#1d2430" : "#a3abb7"} /><b>{n}</b></div>)}
                    {!byProc.length ? <p className="ix-empty">Sem procedimento nos últimos 12 meses.</p> : null}
                  </div>
                  <div className="ix-box">
                    <div className="ix-box-h">Tese da conta</div>
                    {sc?.s.map((x) => <div key={x.k} className="lo-sig"><b>{x.pts}<small>/{x.max}</small></b><span><em>{x.k}</em>{x.fact}</span></div>)}
                    <p className="ix-note">Nota da instituição ({sc?.total}/100), calculada só com fatos públicos. Não avalia médicos.</p>
                  </div>
                </div>
                <div className="ix-box">
                  <div className="ix-box-h">Compras públicas ligadas ao CNPJ</div>
                  {sc?.buys.length ? sc.buys.map((b) => <BuyLine key={b.id} b={b} />) : <p className="ix-empty">Nenhuma compra pública de {lo.fam?.device} encontrada para este CNPJ nos últimos 2 anos.</p>}
                </div>
                <div className="ix-box">
                  <div className="ix-box-h">Congressos vasculares em {ufName(h.uf)} · próximos 12 meses</div>
                  {sc?.next.length ? sc.next.map((c) => <a key={c.id} className="ix-li" onClick={() => nav.go("ficha", c.id)}><b>{c.name}</b><small>{fmtRange(c.start_date, c.end_date)} · {c.city || "—"}</small></a>) : <p className="ix-empty">Nenhum congresso vascular previsto no estado.</p>}
                </div>
                <Src>SIH/SUS (AIH aprovadas, mês de processamento) e CNES. A produção do SUS não mostra quem operou nem a marca do material. Saúde suplementar e particular não entram.</Src>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function BuyLine({ b }: { b: Purchase }) {
  const open = isOpen(b);
  return (
    <div className="lo-buy">
      <div className="lo-buy-h"><span className={`lo-pill ${open ? "ok" : ""}`}>{open ? "Aberta" : (b.status || "Encerrada")}</span><b>{b.orgao_name || b.unit_name}</b><SaveBtn kind="compra" refId={b.id} label={b.orgao_name || b.title || b.id} /></div>
      <p>{b.title}</p>
      <small>{[b.city && `${b.city}/${b.uf}`, b.modality, b.published_at && `publicada em ${new Date(b.published_at).toLocaleDateString("pt-BR")}`, b.closes_at && `${open ? "encerra" : "encerrou"} em ${new Date(b.closes_at).toLocaleDateString("pt-BR")}`, b.value_est ? `valor estimado ${brl(b.value_est)}` : null].filter(Boolean).join(" · ")}</small>
      {b.items?.length ? <ul>{b.items.slice(0, 6).map((it, i) => { const hp = (b.prices || []).find((p) => p.n === it.n); return <li key={i}>{it.qtd ? <b>{fmtN(Number(it.qtd))} {it.unidade || "un"}</b> : null} {it.descricao}{hp ? <em className="lo-hp"> · homologado {brl(hp.unit)} cada</em> : it.valor_unit_est ? <em> · {brl(it.valor_unit_est)} cada (estimado)</em> : null}</li>; })}</ul> : null}
      {b.valid_until ? <small className="lo-ata">Ata de registro de preços · vigência estimada até {new Date(b.valid_until).toLocaleDateString("pt-BR")}</small> : null}
      {safeHref(b.url) ? <a className="lo-link" href={safeHref(b.url)} target="_blank" rel="noreferrer">Abrir no PNCP ↗</a> : null}
    </div>
  );
}


/** Capacidade instalada (CNES) + especialistas cadastrados + estudos clínicos do hospital. */
function HospitalCapacity({ lo, h, nav }: { lo: LO; h: Hospital; nav: Nav }) {
  const cap = lo.capOf.get(h.cnes);
  const counts = lo.staffOf.get(h.cnes) || [];
  const cbos = AREA_CBO[lo.area] || {};
  const [names, setNames] = useState<{ name: string; cbo_name: string; person_id: string | null; sus: boolean }[] | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { setNames(null); setOpen(false); }, [h.cnes]);
  useEffect(() => {
    if (!open || names) return; let alive = true;
    supa().from("lo_staff").select("name,cbo_name,person_id,sus").eq("cnes", h.cnes).eq("opt_out", false).in("cbo", Object.keys(cbos)).order("name").limit(500) /* AUDIT-OK */
      .then(({ data }) => { if (alive) setNames(((data as any[]) || []).filter((x, i, l) => l.findIndex((y) => y.name === x.name) === i)); });
    return () => { alive = false; };
  }, [open, h.cnes]);
  const famHabs = (cap?.habs || []).filter((x) => (lo.fam?.habs || []).includes(x.c));
  const otherHabs = (cap?.habs || []).filter((x) => !(lo.fam?.habs || []).includes(x.c) && /CARDIO|VASCUL|ENDOVASC|ONCOL|ORTOP|TRAUMATO|COLUNA|NEFRO|UROL|HEMOD|ELETROFIS|NEUROCIR/i.test(x.d));
  const equip = Object.entries(cap?.equip || {}).filter(([, e]) => KEY_EQUIP.test(e.d)).sort((a, b) => b[1].n - a[1].n);
  const trials = lo.trialsOf.get(h.cnes) || [];
  const spk = lo.linksBy.byCnes.get(h.cnes) || [];
  if (!cap && !counts.length && !trials.length) return null;
  return (
    <>
      <div className="ix-grid2">
        <div className="ix-box">
          <div className="ix-box-h">Ativos instalados · CNES {cap ? compLabel(cap.comp) : ""}</div>
          {cap?.beds?.total ? <div className="lx-kpis ix-kpis lo-mini-kpis"><span><b>{fmtN(cap.beds.total)}</b>leitos</span><span><b>{fmtN(cap.beds.sus || 0)}</b>leitos SUS</span><span><b>{fmtN(cap.beds.uti || 0)}</b>UTI</span></div> : null}
          {famHabs.length ? famHabs.map((x) => <div key={x.c} className="lo-hab on"><i />{capF(x.d)}</div>) : <p className="ix-empty">Sem habilitação específica da família {lo.fam?.short.toLowerCase()} no CNES.</p>}
          {otherHabs.slice(0, 4).map((x) => <div key={x.c} className="lo-hab"><i />{capF(x.d)}</div>)}
          {equip.length ? <div className="lo-equip">{equip.slice(0, 8).map(([c, e]) => <span key={c}><b>{e.n}</b>{capF(e.d)}{e.sus ? <small> · {e.sus} SUS</small> : null}</span>)}</div> : null}
        </div>
        <div className="ix-box">
          <div className="ix-box-h">Capital humano · especialistas no CNES</div>
          {counts.length ? Object.entries(cbos).map(([cbo, l]) => { const c = counts.find((x) => x.cbo === cbo); return c ? <div key={cbo} className="ix-row"><span>{l}</span><span className="lo-dim">{c.n_sus} atendem SUS</span><b>{c.n}</b></div> : null; }) : <p className="ix-empty">Nenhum especialista da área no CNES deste hospital.</p>}
          {spk.length ? <p className="lo-a" style={{ marginTop: 8 }}><b>{spk.length}</b> {spk.length === 1 ? "deles palestra" : "deles palestram"} em congressos da base:</p> : null}
          {spk.length ? <div className="lo-names">{[...spk].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map((x) => <a key={x.person_id} onClick={() => nav.go(THEMES[lo.area] ? "perfis" : "medicos", x.person_id)}>{x.name}<small>{x.cbo_name}</small></a>)}</div> : null}
          {counts.length ? <button className="lo-more" onClick={() => setOpen(!open)}>{open ? "Ocultar nomes" : "Ver nomes (A–Z)"}</button> : null}
          {open ? <div className="lo-staff">{names ? names.map((x) => <span key={x.name}>{x.name}<small>{x.cbo_name}{x.person_id ? " · palestrante" : ""}</small></span>) : <span>Carregando…</span>}</div> : null}
          <p className="ix-note">Cadastro público do CNES (nome, especialidade e estabelecimento). Sem nota, posição ou avaliação de profissionais.</p>
        </div>
      </div>
      {trials.length ? (
        <div className="ix-box">
          <div className="ix-box-h">Estudos clínicos com centro neste hospital</div>
          {trials.map((t) => <TrialLine key={t.id} t={t} />)}
        </div>
      ) : null}
    </>
  );
}

const STATUS_PT: Record<string, string> = { RECRUITING: "Recrutando", NOT_YET_RECRUITING: "Ainda não recruta", ACTIVE_NOT_RECRUITING: "Ativo, sem recrutar", ENROLLING_BY_INVITATION: "Por convite", COMPLETED: "Concluído", TERMINATED: "Encerrado", WITHDRAWN: "Retirado", SUSPENDED: "Suspenso", UNKNOWN: "Situação desconhecida" };
function TrialLine({ t }: { t: { id: string; nct: string; title: string; phase: string | null; status: string | null; start_date: string | null; completion_date: string | null; sites: { facility?: string; city?: string; state?: string }[] | null; url: string | null } }) {
  const live = /RECRUITING|NOT_YET|ENROLLING|ACTIVE/i.test(t.status || "") && !/COMPLETED/.test(t.status || "");
  return (
    <div className="lo-buy">
      <div className="lo-buy-h"><span className={`lo-pill ${live ? "ok" : ""}`}>{STATUS_PT[t.status || ""] || t.status}</span><b>{t.title}</b></div>
      <small>{[t.phase && t.phase.replace(/PHASE/g, "Fase ").replace(/EARLY_/g, "inicial ").replace(/NA/, "sem fase"), t.start_date && `início ${t.start_date}`, t.completion_date && `previsão ${t.completion_date}`, `${(t.sites || []).length} centro${(t.sites || []).length === 1 ? "" : "s"} no Brasil`].filter(Boolean).join(" · ")}</small>
      <p className="lo-dim" style={{ fontSize: 12 }}>{(t.sites || []).slice(0, 4).map((x) => [x.facility, x.city].filter(Boolean).join(", ")).join(" · ")}{(t.sites || []).length > 4 ? ` e mais ${(t.sites || []).length - 4}` : ""}</p>
      {safeHref(t.url) ? <a className="lo-link" href={safeHref(t.url)} target="_blank" rel="noreferrer">{t.nct} no ClinicalTrials.gov ↗</a> : null}
    </div>
  );
}

/** Onde o palestrante atua (CNES) — usado nos perfis. Fato público, sem avaliação. */
export function PersonHospitals({ id }: { id: string }) {
  const [rows, setRows] = useState<{ cnes: string; cbo_name: string; name?: string | null; city?: string | null; uf?: string | null }[] | null>(null);
  useEffect(() => {
    let alive = true; setRows(null);
    (async () => {
      const { data } = await supa().from("lo_staff").select("cnes,cbo_name").eq("person_id", id).eq("opt_out", false).limit(50);
      const l = ((data as any[]) || []).filter((x, i, a) => a.findIndex((y) => y.cnes === x.cnes) === i);
      const est = l.length ? (await supa().from("lo_establishments").select("cnes,name,city,uf").in("cnes", l.slice(0, 50).map((x) => x.cnes))).data || [] : [];
      const em = new Map((est as any[]).map((e) => [e.cnes, e]));
      if (alive) setRows(l.map((x) => ({ ...x, ...(em.get(x.cnes) || {}) })));
    })().catch(() => alive && setRows([]));
    return () => { alive = false; };
  }, [id]);
  if (!rows?.length) return null;
  return (
    <div className="ix-box">
      <div className="ix-box-h">Onde atua · cadastro do CNES</div>
      {rows.map((r) => <div key={r.cnes} className="ix-li"><b>{r.name || `Estabelecimento CNES ${r.cnes}`}</b><small>{[r.city && `${r.city}/${r.uf}`, r.cbo_name, `CNES ${r.cnes}`].filter(Boolean).join(" · ")}</small></div>)}
      <p className="ix-note">Ligação por nome e especialidade com o cadastro público do CNES (regra estrita, sem IA). Se estiver errada, avise para corrigirmos.</p>
    </div>
  );
}

/* ───────────── 3. Compras públicas ───────────── */
export function LoPurchases({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  const [st, setSt] = useState<"abertas" | "todas">("abertas"), [uf, setUf] = useState(""), [q, setQ] = useState("");
  if (!lo.ready) return <Wait lo={lo} />;
  const s = normTxt(q);
  const list = lo.buys.filter((b) => (st === "todas" || isOpen(b)) && (!uf || b.uf === uf) && (!s || normTxt(`${b.orgao_name} ${b.unit_name} ${b.title} ${b.city} ${(b.items || []).map((i) => i.descricao).join(" ")}`).includes(s)))
    .sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || (b.published_at || "").localeCompare(a.published_at || ""));
  const ufs = [...new Set(lo.buys.map((b) => b.uf).filter(Boolean) as string[])].sort();
  const total = list.reduce((a, b) => a + Number(b.value_est || 0), 0);
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Compras públicas" sub={<>Editais com item de {lo.fam?.device} publicados no PNCP nos últimos 2 anos. {lo.buys.filter(isOpen).length} abertos agora. Mostramos o que foi pedido, o órgão, o valor estimado e o preço homologado agregado — nunca quem venceu.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Compras públicas · ${lo.fam?.short}`, ["Situação", "Órgão", "Cidade", "UF", "Objeto", "Modalidade", "Publicação", "Encerramento", "Valor estimado (R$)", "Itens", "Link"], list.map((b) => [isOpen(b) ? "Aberta" : b.status, b.orgao_name, b.city, b.uf, b.title, b.modality, b.published_at?.slice(0, 10), b.closes_at?.slice(0, 10), b.value_est, (b.items || []).map((i) => `${i.qtd || ""} ${i.descricao}`).join(" | "), b.url]))} />} />
      <div className="lx-bar">
        <label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar órgão, cidade ou item" /></label>
        <div className="lx-filters">
          <div className="seg"><button className={st === "abertas" ? "on" : ""} onClick={() => setSt("abertas")}>Abertas</button><button className={st === "todas" ? "on" : ""} onClick={() => setSt("todas")}>Todas</button></div>
          <select className="lx-select" value={uf} onChange={(e) => setUf(e.target.value)}><option value="">Todo o Brasil</option>{ufs.map((u) => <option key={u} value={u}>{ufName(u)}</option>)}</select>
        </div>
      </div>
      {!lo.buys.length ? <Empty lo={lo} what="compras públicas carregadas" /> : (
        <>
          <PricePanel lo={lo} />
          <p className="lo-a" style={{ margin: "0 0 14px" }}>{list.length} edita{list.length === 1 ? "l" : "is"}{total ? <> · valor estimado somado <b>{brl(total)}</b></> : null}</p>
          <div className="lo-buys">{list.map((b) => <BuyLine key={b.id} b={b} />)}</div>
          {!list.length ? <div className="lx-empty">{st === "abertas" ? "Nenhum edital aberto agora. Veja “Todas”." : "Nenhum edital com esses filtros."}</div> : null}
        </>
      )}
      <Src>Fonte: PNCP (Portal Nacional de Contratações Públicas). Edital não é compra realizada; valor estimado não é preço contratado. Preço homologado é mostrado só agregado (mediana e faixa), sem fornecedor.</Src>
    </div>
  );
}


/** Preço homologado agregado e anônimo + atas que vencem (recompra prevista). */
function PricePanel({ lo }: { lo: LO }) {
  const groups = priceGroups(lo).filter((g) => g.n >= 2);
  const t = today();
  const atas = lo.buys.filter((b) => b.valid_until && b.valid_until >= t).sort((a, b) => (a.valid_until || "").localeCompare(b.valid_until || "")).slice(0, 8);
  if (!groups.length && !atas.length) return null;
  return (
    <div className="ix-grid2" style={{ marginTop: 0, marginBottom: 16 }}>
      <div className="ix-box">
        <div className="ix-box-h">Preço homologado · dado público agregado</div>
        {groups.length ? groups.map((g) => (
          <div key={g.label} className="lo-price">
            <span><b>{g.label}</b><small>{g.n} resultado{g.n === 1 ? "" : "s"} · {g.ufs} estado{g.ufs === 1 ? "" : "s"}</small></span>
            <span className="lo-range"><i style={{ left: `${((g.med - g.min) / Math.max(1, g.max - g.min)) * 100}%` }} /></span>
            <span className="lo-price-v"><b>{brl(g.med)}</b><small>{brl(g.min)} – {brl(g.max)}</small></span>
          </div>
        )) : <p className="ix-empty">Os preços homologados aparecem quando os editais têm resultado publicado.</p>}
        <p className="ix-note">Agregado de resultados públicos do PNCP. Sem fornecedor, sem marca.</p>
      </div>
      <div className="ix-box">
        <div className="ix-box-h">Vigência de atas de registro de preços</div>
        {atas.length ? atas.map((b) => { const d = Math.round((Date.parse(b.valid_until!) - Date.parse(t)) / 864e5); return (
          <a key={b.id} className="ix-li" href={safeHref(b.url) || undefined} target="_blank" rel="noreferrer"><b>{b.orgao_name}</b><small>{b.city ? `${b.city}/${b.uf} · ` : ""}vigência até ~{new Date(b.valid_until!).toLocaleDateString("pt-BR")} ({d} dias)</small></a>
        ); }) : <p className="ix-empty">Nenhuma ata de registro de preços com vencimento à frente.</p>}
        <p className="ix-note">Ata de registro de preços vale até 1 ano (Lei 14.133, art. 84). Data estimada a partir da homologação.</p>
      </div>
    </div>
  );
}

/* ───────────── 4. Ciência ───────────── */
export function LoScience({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  const [q, setQ] = useState(""), [y, setY] = useState(""), [trialsN, setTrialsN] = useState(6);
  if (!lo.ready) return <Wait lo={lo} />;
  const years = [...new Set(lo.works.map((w) => w.year).filter(Boolean) as number[])].sort();
  const perY = years.map((yy) => lo.works.filter((w) => w.year === yy).length);
  const inst = new Map<string, number>(); for (const w of lo.works) for (const i of w.institutions || []) if (i.name) inst.set(i.name, (inst.get(i.name) || 0) + 1);
  const insts = [...inst.entries()].sort((a, b) => b[1] - a[1]);
  const s = normTxt(q);
  const list = lo.works.filter((w) => (!y || String(w.year) === y) && (!s || normTxt(`${w.title} ${w.venue} ${(w.authors || []).map((a) => a.name).join(" ")} ${(w.institutions || []).map((i) => i.name).join(" ")}`).includes(s))).sort((a, b) => (b.year || 0) - (a.year || 0) || (a.title || "").localeCompare(b.title || ""));
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Ciência e evidência" sub={<>{fmtN(lo.works.length)} publicações sobre {lo.fam?.sci} com pelo menos um autor de instituição brasileira, desde 2021, e {fmtN(lo.trials.length)} estudos clínicos com centro no Brasil.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Publicações · ${lo.fam?.short}`, ["Ano", "Título", "Periódico", "Instituições no Brasil", "Autores", "DOI", "PMID"], list.map((w) => [w.year, w.title, w.venue, (w.institutions || []).map((i) => i.name).join("; "), (w.authors || []).map((a) => a.name).join("; "), w.doi, w.pmid]))} />} />
      {!lo.works.length ? <Empty lo={lo} what="publicações carregadas" /> : (
        <>
          <div className="ix-grid2" style={{ marginTop: 0 }}>
            <div className="ix-box">
              <div className="ix-box-h">Publicações por ano {y ? <button className="lo-more" style={{ marginLeft: 8 }} onClick={() => setY("")}>limpar {y}</button> : null}</div>
              <LineChart values={perY} labels={years.map(String)} picked={y ? years.indexOf(Number(y)) : undefined} onPick={(i) => setY(String(years[i]) === y ? "" : String(years[i]))} height={170} />
            </div>
            <div className="ix-box">
              <div className="ix-box-h">Instituições brasileiras que mais publicam</div>
              {insts.slice(0, 8).map(([n, c]) => <a key={n} className="ix-row ix-click" onClick={() => setQ(n)}><span>{n}</span><Bar v={c} max={insts[0][1]} color="#1d2430" /><b>{c}</b></a>)}
            </div>
          </div>
          {lo.trials.length ? (
            <div className="ix-box" style={{ marginTop: 16 }}>
              <div className="ix-box-h">Estudos clínicos com centro no Brasil · {lo.trials.filter((t) => /RECRUITING|NOT_YET|ENROLLING|ACTIVE/i.test(t.status || "")).length} ativos de {lo.trials.length}</div>
              {[...lo.trials].sort((a, b) => Number(/RECRUITING|NOT_YET/i.test(b.status || "")) - Number(/RECRUITING|NOT_YET/i.test(a.status || "")) || (b.start_date || "").localeCompare(a.start_date || "")).slice(0, trialsN).map((t) => <TrialLine key={t.id} t={t} />)}
              {lo.trials.length > trialsN ? <button className="lo-more" onClick={() => setTrialsN(trialsN + 20)}>Mostrar mais</button> : null}
              <p className="ix-note">Fonte: ClinicalTrials.gov. Sem patrocinador por regra da Lonora: só estudo, fase, situação e centros.</p>
            </div>
          ) : null}
          <div className="lx-bar" style={{ marginTop: 16 }}>
            <label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar título, autor, instituição ou periódico" /></label>
          </div>
          <div className="lo-works">
            {list.slice(0, 300).map((w) => (
              <div key={w.id} className="lo-work">
                <div className="lo-buy-h"><span className="lo-pill">{w.year}</span><b>{w.title}</b><SaveBtn kind="publicacao" refId={w.id} label={w.title || w.id} /></div>
                <small>{[w.venue, (w.institutions || []).slice(0, 3).map((i) => i.name).join(" · "), w.cited_by ? `${w.cited_by} citações` : null].filter(Boolean).join(" · ")}</small>
                <p>{(w.authors || []).slice(0, 8).map((a) => a.name).join(", ")}{(w.authors || []).length > 8 ? ` e mais ${(w.authors || []).length - 8}` : ""}</p>
                {safeHref(w.url) ? <a className="lo-link" href={safeHref(w.url)} target="_blank" rel="noreferrer">{w.doi ? `DOI ${w.doi}` : "Abrir"} ↗</a> : null}
              </div>
            ))}
          </div>
        </>
      )}
      <Src>Fonte: OpenAlex (metadados em domínio público, CC0). Afiliação brasileira não comprova CRM nem especialidade. Publicação não indica uso de produto.</Src>
    </div>
  );
}

/* ───────────── 5. Oportunidades ───────────── */
export function LoOpportunities({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const S = useSignals(ls, lo);
  const [uf, setUf] = useState("");
  if (!lo.ready) return <Wait lo={lo} />;
  const list = S.ranked.filter((x) => !uf || x.h.uf === uf);
  const ufs = [...new Set(S.ranked.map((x) => x.h.uf).filter(Boolean) as string[])].sort();
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Oportunidades" sub="Hospitais com mais sinais públicos ao mesmo tempo. A nota (0–100) é da instituição e mostra de onde veio cada ponto. Serve para decidir onde investigar primeiro — não promete venda."
        right={<Xls n={list.length} onClick={() => exportCsv(`Oportunidades · ${lo.fam?.short}`, ["Hospital", "Cidade", "UF", "Nota", ...S.ranked[0]?.s.map((x) => x.k) || [], "Motivos"], list.map((x) => [x.h.name, x.h.city, x.h.uf, x.total, ...x.s.map((y) => y.pts), x.s.map((y) => y.fact).join(" | ")]))} />} />
      <div className="lo-weights">
        <span><b>40</b>Volume SUS em 12 meses</span><span><b>20</b>Crescimento</span><span><b>25</b>Compra pública de {lo.fam?.device}</span><span><b>15</b>Agenda científica no estado</span>
      </div>
      <div className="lx-bar"><div className="lx-filters"><select className="lx-select" value={uf} onChange={(e) => setUf(e.target.value)}><option value="">Todo o Brasil</option>{ufs.map((u) => <option key={u} value={u}>{ufName(u)}</option>)}</select></div></div>
      {!S.ranked.length ? <Empty lo={lo} what="sinais suficientes" /> : (
        <div className="lo-opps">
          {list.slice(0, 120).map((x, i) => (
            <div key={x.h.cnes} className={`lo-opp ${nav.sel === x.h.cnes ? "on" : ""}`}>
              <div className="lo-opp-score"><b>{x.total}</b><small>de 100</small></div>
              <div className="lo-opp-b">
                <div className="lo-buy-h"><span className="lo-dim">{i + 1}.</span><b className="ix-click" onClick={() => nav.go("hospitais", x.h.cnes)}>{x.h.name}</b><small className="lo-dim">{x.h.city || "Cidade não informada"} · {x.h.uf} · CNES {x.h.cnes}</small><SaveBtn kind="hospital" refId={x.h.cnes} label={x.h.name} /></div>
                <div className="lo-sigs">{x.s.map((s) => <span key={s.k} title={s.fact} className={s.pts ? "" : "off"}><em style={{ width: `${(s.pts / s.max) * 100}%` }} />{s.k} <b>{s.pts}/{s.max}</b></span>)}</div>
                <small className="lo-facts">{x.s.filter((s) => s.pts).map((s) => s.fact).join(" · ")}</small>
              </div>
            </div>
          ))}
        </div>
      )}
      <Src>Pesos fixos e públicos, revisáveis. Cruzamento: SIH/SUS + CNES + PNCP + congressos. Sem dados de pacientes, sem avaliação de profissionais.</Src>
    </div>
  );
}

/* ───────────── 6. Motores (mapa vivo, com dados reais) ───────────── */
const MOTORS = [
  { k: "M01 Taxonomia · SIGTAP", t: "M01", n: "Taxonomia", src: "SIGTAP / DATASUS", freq: "semanal" },
  { k: "M02 Produção SUS · SIH", t: "M02", n: "Produção SUS", src: "SIH / DATASUS", freq: "semanal" },
  { k: "M03 Hospitais · CNES", t: "M03", n: "Hospitais", src: "CNES + IBGE", freq: "semanal" },
  { k: "M04 Capacidade e especialistas · CNES", t: "M04", n: "Capacidade e especialistas", src: "CNES (HB, EQ, LT, PF)", freq: "semanal" },
  { k: "M05 Compras públicas · PNCP", t: "M05", n: "Compras e preços", src: "PNCP", freq: "diário" },
  { k: "M09 Ciência · OpenAlex", t: "M09", n: "Ciência", src: "OpenAlex", freq: "semanal" },
  { k: "M10 Estudos clínicos · ClinicalTrials.gov", t: "M10", n: "Estudos clínicos", src: "ClinicalTrials.gov", freq: "semanal" },
];
export function LoMotors({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  const { isOwner } = useMe();
  if (!lo.ready) return <Wait lo={lo} />;
  const last = (k: string) => lo.runs.find((r) => r.motor === k);
  const lastOk = (k: string) => lo.runs.find((r) => r.motor === k && r.status === "ok");
  const crawl = ls.runs.find((r) => r.status !== "running");
  const inc = lo.procs.filter((p) => p.include), exc = lo.procs.filter((p) => !p.include);
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Motores de inteligência" sub="A origem de cada ativo de dados: fonte oficial → motor → portão de qualidade → banco com origem e data → cruzamento. O que não passa no portão fica retido, com o motivo." />
      <div className="lo-flow">
        <div className="lo-flow-col"><span className="lo-flow-h">Fontes</span>{MOTORS.map((m) => <div key={m.t} className="lo-node src">{m.src}</div>)}<div className="lo-node src">Sites de congressos</div></div>
        <div className="lo-flow-arrow" />
        <div className="lo-flow-col"><span className="lo-flow-h">Motores</span>
          {MOTORS.map((m) => { const r = last(m.k); return <div key={m.t} className={`lo-node eng ${r?.status || "nunca"}`}><b>{m.t}</b>{m.n}<small>{r ? (r.status === "running" ? "rodando agora" : r.status === "erro" ? "erro na última execução" : `${fmtN(r.accepted)} aceitos`) : "aguardando 1ª execução"}</small></div>; })}
          <div className={`lo-node eng ${crawl?.status === "error" ? "erro" : "ok"}`}><b>M08</b>Congressos<small>{crawl ? `${fmtN(ls.congresses.length)} edições` : "—"}</small></div>
        </div>
        <div className="lo-flow-arrow" />
        <div className="lo-flow-col mid"><div className="lo-node gate"><b>Portão de qualidade</b><small>chaves, duplicidade, família, completude</small><em>{fmtN(lo.runs.slice(0, 20).reduce((a, r) => a + r.rejected, 0))} retidos nas últimas execuções</em></div><div className="lo-node db"><b>Banco Lonora</b><small>origem · data · competência · versão</small></div></div>
        <div className="lo-flow-arrow" />
        <div className="lo-flow-col mid"><div className="lo-node intel"><b>Cruzamento</b><small>hospital × capacidade × especialista × compra × congresso × ciência</small></div><div className="lo-node out"><b>Radar {lo.fam?.short}</b><small>{fmtN(lo.hospitals.length)} hospitais · {fmtN(lo.buys.length)} editais · {fmtN(lo.works.length)} publicações</small></div></div>
      </div>
      <div className="lo-motors">
        {MOTORS.map((m) => {
          const r = last(m.k), ok = lastOk(m.k);
          return (
            <div key={m.t} className="ix-box">
              <div className="lo-buy-h"><span className={`lo-pill ${r?.status === "ok" ? "ok" : r?.status === "erro" ? "err" : ""}`}>{r ? (r.status === "ok" ? "OK" : r.status === "running" ? "Rodando" : "Erro") : "Aguardando"}</span><b>{m.t} · {m.n}</b><small className="lo-dim">{m.freq}</small></div>
              <p className="ix-mini">{m.src}{ok ? ` · última carga ${new Date(ok.finished_at || ok.started_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : ""}</p>
              {r ? <div className="lx-kpis ix-kpis"><span><b>{fmtN(r.accepted)}</b>aceitos</span><span><b>{fmtN(r.rejected)}</b>retidos</span></div> : null}
              {r?.status === "erro" && r.notes?.erro ? <p className="ix-note">Motivo: {String(r.notes.erro)}</p> : null}
              {isOwner ? lo.quar.filter((q) => q.motor === m.k).slice(0, 4).map((q) => <p key={q.id} className="lo-q-item"><b>{q.ref}</b> {q.reason}</p>) : null}
            </div>
          );
        })}
      </div>
      <div className="ix-box" style={{ marginTop: 16 }}>
        <div className="ix-box-h">Taxonomia · procedimentos da família {lo.fam?.short} (SIGTAP {inc[0]?.competence || ""})</div>
        {inc.map((p) => <div key={p.code} className="ix-row"><span>{p.name}</span><span className="lo-dim">{p.rule}</span><b className="lo-code">{p.code}</b></div>)}
        {exc.length ? <details className="lo-details"><summary>{exc.length} procedimentos parecidos deixados de fora (cardíacos, congênitos, oclusivos)</summary>{exc.map((p) => <div key={p.code} className="ix-row"><span>{p.name}</span><span className="lo-dim">fora</span><b className="lo-code">{p.code}</b></div>)}</details> : null}
        <p className="ix-note">Primeira versão automática por regras. Precisa da revisão de um cirurgião vascular antes de ir para cliente.</p>
      </div>
    </div>
  );
}

/* ───────────── 7. Salvos (empresa cliente) ───────────── */
export function LoSaved({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const { saved, me } = useMe();
  const kinds: Record<string, string> = { hospital: "Hospitais", compra: "Compras públicas", congresso: "Congressos", publicacao: "Publicações" };
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Salvos" sub={`Lista da ${me?.org?.name || "sua empresa"}. Só a sua equipe vê.`} />
      {!saved.length ? <div className="lo-empty"><b>Nada salvo ainda.</b><span>Use “Salvar” em hospitais, compras e publicações para montar a sua lista de acompanhamento.</span></div> : Object.keys(kinds).map((k) => {
        const l = saved.filter((s) => s.kind === k);
        if (!l.length) return null;
        return (
          <div key={k} className="ix-box" style={{ marginBottom: 14 }}>
            <div className="ix-box-h">{kinds[k]} · {l.length}</div>
            {l.map((s) => (
              <div key={s.id} className="ix-li ix-li-row">
                <a onClick={() => k === "hospital" ? nav.go("hospitais", s.ref) : k === "compra" ? nav.go("compras") : k === "publicacao" ? nav.go("ciencia") : nav.go("ficha", s.ref)}><b>{s.label || s.ref}</b><small>salvo em {new Date(s.created_at).toLocaleDateString("pt-BR")}</small></a>
                <div style={{ justifySelf: "end" }}><SaveBtn kind={s.kind} refId={s.ref} label={s.label || s.ref} /></div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/* ───────────── 8. Descobertas (todas as do cruzamento) ───────────── */
export function LoDiscoveries({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ins = useInsights(ls, lo);
  const [tone, setTone] = useState<Tone | "">(""), [uf, setUf] = useState("");
  if (!lo.ready) return <Wait lo={lo} />;
  const list = ins.filter((x) => (!tone || x.tone === tone) && (!uf || x.uf === uf));
  const ufs = [...new Set(ins.map((x) => x.uf).filter(Boolean) as string[])].sort();
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Sinais de mercado" sub={<>{ins.length} sinais de inteligência sobre {lo.fam?.label.toLowerCase()}, gerados pelo cruzamento das bases. Primeiro o que pede ação. Peso só para instituições, territórios e eventos — nunca para pessoas.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Sinais de mercado · ${lo.fam?.short}`, ["Tipo", "Sinal", "Detalhe", "Fontes", "UF"], list.map((x) => [TONE[x.tone].l, x.title, x.body, x.chips.map((c) => `${c.s}: ${c.t}`).join(" | "), x.uf]))} />} />
      <div className="lx-bar">
        <div className="lx-filters">
          <div className="seg"><button className={!tone ? "on" : ""} onClick={() => setTone("")}>Todas · {ins.length}</button>{(Object.keys(TONE) as Tone[]).map((t) => { const n = ins.filter((x) => x.tone === t).length; return n ? <button key={t} className={tone === t ? "on" : ""} onClick={() => setTone(t)}>{TONE[t].l} · {n}</button> : null; })}</div>
          <select className="lx-select" value={uf} onChange={(e) => setUf(e.target.value)}><option value="">Todo o Brasil</option>{ufs.map((u) => <option key={u} value={u}>{ufName(u)}</option>)}</select>
        </div>
      </div>
      {!ins.length ? <Empty lo={lo} what="sinais (os motores de inteligência ainda estão cruzando as bases)" /> : <div className="lo-ins-grid">{list.map((x) => <InsightCard key={x.id} x={x} nav={nav} detail />)}</div>}
      <Src>Regras fixas e auditáveis, sem IA. Cada sinal cita a fonte de cada fato: SIH/SUS, CNES, PNCP, programações de congressos, OpenAlex e ClinicalTrials.gov. Conteúdo informativo de inteligência de mercado a partir de dados públicos — não é recomendação de compra, venda ou investimento; decisões comerciais são do usuário.</Src>
    </div>
  );
}

/* ───────────── 9. Mapa do Brasil (camadas cruzadas por estado) ───────────── */
const LAYERS = [
  { k: "vol", l: "Volume SUS" }, { k: "cresc", l: "Crescimento" }, { k: "pncp", l: "Editais" }, { k: "spec", l: "Especialistas" },
  { k: "cong", l: "Congressos" }, { k: "trial", l: "Estudos" }, { k: "ins", l: "Sinais" },
] as const;
type LayerK = (typeof LAYERS)[number]["k"];
export function LoMap({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ins = useInsights(ls, lo);
  const S = useSignals(ls, lo);
  const [layer, setLayer] = useState<LayerK>("vol");
  const data = useMemo(() => {
    const t = today(), in12 = new Date(Date.parse(t) + 365 * 864e5).toISOString().slice(0, 10);
    const NAME2UF = new Map(Object.entries(UF_NAMES).map(([k, v]) => [normTxt(v), k]));
    const m = new Map<string, { vol: number; prev: number; pncp: number; open: number; spec: number; cong: number; famC: number; trial: number; ins: number; hosp: number }>();
    const g = (u: string) => { let v = m.get(u); if (!v) { v = { vol: 0, prev: 0, pncp: 0, open: 0, spec: 0, cong: 0, famC: 0, trial: 0, ins: 0, hosp: 0 }; m.set(u, v); } return v; };
    for (const h of lo.hospitals) if (h.uf) { const v = g(h.uf); v.vol += h.q12; v.prev += h.qprev; if (h.q12) v.hosp++; v.spec += (lo.staffOf.get(h.cnes) || []).reduce((a, x) => a + x.n, 0); }
    for (const b of lo.buys) if (b.uf) { const v = g(b.uf); v.pncp++; if (isOpen(b)) v.open++; }
    for (const c of ls.congresses) if (c.state && c.status !== "descartado" && (c.start_date || "") >= t && (c.start_date || "") <= in12) g(c.state).cong++;
    for (const id of S.aortaCongs.keys()) { const c = ls.byId.get(id); if (c?.state) g(c.state).famC++; }
    for (const tr of lo.trials) for (const u of new Set((tr.sites || []).map((x) => NAME2UF.get(normTxt(x.state || "")) || "").filter(Boolean))) g(u).trial++;
    for (const x of ins) if (x.uf) g(x.uf).ins++;
    return m;
  }, [lo, ls.congresses, ins, S.aortaCongs]);
  const val = (u: string): number | null => {
    const v = data.get(u); if (!v) return null;
    return layer === "vol" ? v.vol : layer === "cresc" ? (lo.full && v.prev >= 10 ? (v.vol - v.prev) / v.prev : null) : layer === "pncp" ? v.pncp : layer === "spec" ? v.spec : layer === "cong" ? v.cong + v.famC : layer === "trial" ? v.trial : v.ins;
  };
  const vals = Object.keys(UF_TILES).map(val).filter((x): x is number => x != null);
  const max = Math.max(1, ...vals.map(Math.abs));
  const color = (x: number | null) => {
    if (x == null || x === 0) return "rgba(255,255,255,.55)";
    if (layer === "cresc") return x >= 0 ? `rgba(22,163,74,${0.18 + 0.72 * Math.min(1, x / max)})` : `rgba(229,72,77,${0.18 + 0.72 * Math.min(1, -x / max)})`;
    return `rgba(30,38,50,${0.05 + 0.5 * Math.sqrt(x / max)})`;
  };
  const show = (x: number | null) => (x == null ? "—" : layer === "cresc" ? pct(x) : fmtN(Math.round(x)));
  if (!lo.ready) return <Wait lo={lo} />;
  const sel = nav.sel && UF_TILES[nav.sel] ? nav.sel : [...data.entries()].sort((a, b) => b[1].vol - a[1].vol)[0]?.[0];
  const d = sel ? data.get(sel) : undefined;
  const top = lo.hospitals.filter((h) => h.uf === sel && h.q12).slice(0, 6);
  const mine = ins.filter((x) => x.uf === sel);
  const total = lo.hospitals.reduce((a, h) => a + h.q12, 0) || 1;
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Território" sub="Inteligência territorial em sete camadas: volume, crescimento, compras, especialistas, congressos, estudos e sinais. Clique num estado para ver o ativo completo." />
      <div className="lx-bar"><div className="lx-filters"><div className="seg">{LAYERS.map((x) => <button key={x.k} className={layer === x.k ? "on" : ""} onClick={() => setLayer(x.k)}>{x.l}</button>)}</div></div></div>
      <div className="lo-map">
        <div className="lo-map-tiles">
          {Object.entries(UF_TILES).map(([u, [x, y]]) => { const v = val(u); return (
            <button key={u} className={`lo-tile ${u === sel ? "on" : ""}`} style={{ gridColumn: x + 1, gridRow: y + 1, background: color(v) }} onClick={() => nav.go("mapa", u)} title={`${ufName(u)}: ${show(v)}`}>
              <b style={{ color: v != null && v !== 0 && layer !== "cresc" && Math.sqrt(Math.abs(v) / max) > 0.7 ? "#fff" : undefined }}>{u}</b><small style={{ color: v != null && v !== 0 && layer !== "cresc" && Math.sqrt(Math.abs(v) / max) > 0.7 ? "#fff" : undefined }}>{show(v)}</small>
            </button>
          ); })}
        </div>
        <div className="lo-map-side">
          {!sel || !d ? <div className="lx-empty">Escolha um estado.</div> : (
            <>
              <h2>{ufName(sel)}</h2>
              <div className="lo-map-kpis">
                <span><b>{fmtN(d.vol)}</b>{lo.fam?.proc} 12m<small>{Math.round((d.vol / total) * 1000) / 10}% do Brasil{lo.full && d.prev >= 10 ? ` · ${pct((d.vol - d.prev) / d.prev)}` : ""}</small></span>
                <span><b>{fmtN(d.hosp)}</b>hospitais com produção</span>
                <span><b>{fmtN(d.spec)}</b>especialistas no CNES</span>
                <span><b>{fmtN(d.pncp)}</b>editais<small>{d.open} abertos</small></span>
                <span><b>{fmtN(d.cong)}</b>congressos em 12 meses<small>{d.famC} com sessões do tema</small></span>
                <span><b>{fmtN(d.trial)}</b>estudos clínicos</span>
              </div>
              <Pulse lo={lo} uf={sel} compact />
              {mine.length ? <div className="lo-here"><div className="ix-box-h"><span className="lo-spark" />Sinais em {ufName(sel)}</div>{mine.slice(0, 5).map((x) => <InsightCard key={x.id} x={x} nav={nav} compact detail />)}</div> : null}
              {top.length ? <div className="ix-box" style={{ marginTop: 12 }}><div className="ix-box-h">Hospitais com mais {lo.fam?.proc}</div>{top.map((h) => <a key={h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("hospitais", h.cnes)}><span><b>{h.name}</b><small>{h.city}</small></span><Bar v={h.q12} max={top[0].q12} /><b>{fmtN(h.q12)}</b></a>)}</div> : null}
            </>
          )}
        </div>
      </div>
      <Src>Mosaico por estado (sem fronteiras). Volume: SIH/SUS · Especialistas: CNES · Editais: PNCP · Congressos: base Lonora · Estudos: ClinicalTrials.gov.</Src>
    </div>
  );
}
