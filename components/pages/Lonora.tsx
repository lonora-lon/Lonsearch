"use client";
import { useContext, useEffect, useMemo, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { AREA_META } from "./Home";
import { useIntel } from "./Intel";
import { exportCsv } from "./Talks";
import { type LO, type Hospital, type Purchase, compLabel, brl, pct, isOpen, useFam, LoCtx, MIN_PREV, equipOf, itemsValue } from "../lonora";
import { SaveBtn, useMe } from "../me";
import { safeHref, today, fmtRange, normTxt } from "../ui";
import { supa, readAll } from "@/lib/supa";
import { UF_NAMES, THEMES } from "@/lib/intel/themes";
import { BR_PATHS, BR_CENTER, BR_VIEW, projectBR } from "@/lib/intel/brMap";
import { buildInsights, diversify, priceGroups, SRC_COLOR, SRC_LABEL, SRC_HINT, TONE, type Insight, type Src as SrcK, type Tone } from "../insights";
import { AREA_CBO, KEY_EQUIP, talkOf } from "../lonora";
import { congressIntel, type CI } from "../congressIntel";
import { Brain } from "../Brand";

/* ───────────── peças ───────────── */
const fmtN = (n: number) => n.toLocaleString("pt-BR");
const cap1 = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const decap1 = (t: string) => (t && !/^[A-Z]{2}/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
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
          <Heartbeat ls={ls} lo={lo} />
          {ref ? <span className="lo-fresh" title="O DATASUS publica a produção com cerca de 2 a 3 meses de atraso"><i />Dados do SUS até {compLabel(ref)}</span> : null}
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
  <button className="lx-xls" onClick={onClick} disabled={!n}><span className="lx-kind" style={{ background: "#16A34A" }}>CSV</span>Exportar planilha</button>
);
const Src = ({ children }: { children: React.ReactNode }) => <p className="lo-src">{children}<br /><span className="lo-legal">Fontes públicas oficiais, com data · projeções identificadas e com método · conteúdo informativo, não é recomendação comercial · <a href="/privacidade" target="_blank" rel="noreferrer">termos e correções</a></span></p>;
const Empty = ({ lo, what }: { lo: LO; what: string }) => (
  <div className="lo-empty"><b>{lo.ready ? `Ainda sem ${what}.` : "Carregando…"}</b>{lo.ready ? <span>As bases são atualizadas toda semana; editais públicos, todo dia.</span> : null}</div>
);
function Wait({ lo }: { lo: LO }) {
  if (lo.error) return <div className="lo-empty"><b>{lo.error}</b><span>Recarregue a página em alguns segundos.</span></div>;
  return (
    <div className="page lo-load">
      <div className="lo-load-core"><span className="lo-hero-pulse" /><Brain size={54} stroke={1} /></div>
      <b>Cruzando as bases</b>
      <div className="lo-load-src">{(["SUS", "CNES", "PNCP", "Congressos", "Ciência", "Estudos"] as SrcK[]).map((x, i) => <span key={x} style={{ animationDelay: `${i * 0.35}s` }}><i style={{ background: SRC_COLOR[x] }} />{SRC_LABEL[x]}</span>)}</div>
    </div>
  );
}
const ufName = (uf?: string | null) => (uf ? UF_NAMES[uf] || uf : "—");


/** Gráfico de linha minimalista (traço fino, área suave, ponto final, dica ao passar). */
/** Curva suave (Catmull-Rom → Bézier). */
function smooth(vals: number[], x: (i: number) => number, y: (v: number) => number) {
  let d = `M${x(0)},${y(vals[0])}`;
  for (let i = 0; i < vals.length - 1; i++) {
    const p0 = i ? vals[i - 1] : vals[i], p1 = vals[i], p2 = vals[i + 1], p3 = vals[i + 2] ?? p2;
    const x0 = x(i ? i - 1 : i), x1 = x(i), x2 = x(i + 1), x3 = x(vals[i + 2] != null ? i + 2 : i + 1);
    d += ` C${x1 + (x2 - x0) / 6},${y(p1) + (y(p2) - y(p0)) / 6} ${x2 - (x3 - x1) / 6},${y(p2) - (y(p3) - y(p1)) / 6} ${x2},${y(p2)}`;
  }
  return d;
}
/** Gráfico de linha fina: área suave, projeção pontilhada com faixa, série de comparação, balão e fio vertical. */
export function LineChart({ values: real, labels, height = 150, fmt = fmtN, onPick, picked, head, proj = [], band, compare, markers, dark, legend }: { values: number[]; labels: string[]; height?: number; fmt?: (n: number) => string; onPick?: (i: number) => void; picked?: number; head?: React.ReactNode; proj?: number[]; band?: [number, number][]; compare?: number[]; markers?: boolean; dark?: boolean; legend?: [string, string?] }) {
  const values = [...real, ...proj];
  const [hov, setHov] = useState<number | null>(null);
  const gid = `lg${useMemo(() => Math.random().toString(36).slice(2, 8), [])}`;
  if (!values.length) return null;
  const W = 600, H = height, pad = { l: 6, r: 6, t: 34, b: 22 };
  const all = [...values, ...(compare || []), ...(band || []).flat()];
  const max = Math.max(...all, 1), lo0 = Math.min(...all), min = lo0 > 0 ? Math.max(0, lo0 - (max - lo0) * 0.6) : 0;
  const x = (i: number) => pad.l + (values.length === 1 ? (W - pad.l - pad.r) / 2 : (i / (values.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min || 1)) * (H - pad.t - pad.b);
  const nR = real.length;
  const d = smooth(real, x, y);
  const area = `${d} L${x(nR - 1)},${H - pad.b} L${x(0)},${H - pad.b} Z`;
  const pd = proj.length ? smooth([real[nR - 1], ...proj], (i) => x(nR - 1 + i), y) : "";
  const bd = band && band.length === proj.length && proj.length ? `M${x(nR - 1)},${y(real[nR - 1])} ` + band.map((b, i) => `L${x(nR + i)},${y(b[1])}`).join(" ") + " " + [...band].reverse().map((b, i) => `L${x(nR + band.length - 1 - i)},${y(b[0])}`).join(" ") + " Z" : "";
  const cd = compare && compare.length > 1 ? smooth(compare, x, y) : "";
  const step = Math.max(1, Math.ceil(values.length / 6));
  const cur = hov ?? picked ?? null;
  const last = nR - 1;
  const pt = cur ?? last;
  const isProj = pt > last;
  return (
    <div className={`lo-line ${dark ? "dark" : ""}`}>
      {head}
      <div className="lo-line-plot">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height: H }} onMouseLeave={() => setHov(null)}>
        <defs><linearGradient id={gid} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={dark ? "#ffffff" : "#0e1116"} stopOpacity={dark ? ".16" : ".10"} /><stop offset="1" stopColor={dark ? "#ffffff" : "#0e1116"} stopOpacity="0" /></linearGradient></defs>
        {[0, 0.5, 1].map((f) => <line key={f} className="grid" x1={pad.l} x2={W - pad.r} y1={y(min + (max - min) * f)} y2={y(min + (max - min) * f)} />)}
        <path className="area" d={area} fill={`url(#${gid})`} />
        {cd ? <path className="cmp" d={cd} /> : null}
        <path className="path" d={d} />
        {bd ? <path className="band" d={bd} /> : null}
        {pd ? <path className="proj" d={pd} /> : null}
        <line className="cur" x1={x(pt)} x2={x(pt)} y1={y(values[pt])} y2={H - pad.b} />
        {values.map((v, i) => <rect key={i} className="hit" x={x(i) - (W / values.length) / 2} y={0} width={W / values.length} height={H} onMouseEnter={() => setHov(i)} onClick={() => onPick?.(i)} />)}
      </svg>
      {markers ? real.map((v, i) => <span key={i} className="lo-line-mk" style={{ left: `${(x(i) / W) * 100}%`, top: y(v) }} />) : null}
      {markers && compare ? compare.map((v, i) => <span key={`c${i}`} className="lo-line-mk cmp" style={{ left: `${(x(i) / W) * 100}%`, top: y(v) }} />) : null}
      <span className={`lo-line-dot ${isProj ? "proj" : ""}`} style={{ left: `${(x(pt) / W) * 100}%`, top: y(values[pt]) }} />
      <div className="lo-line-tip" style={{ left: `${(x(pt) / W) * 100}%`, top: y(values[pt]) }}><b>{fmt(values[pt])}</b>{labels[pt]}{isProj ? " · projeção" : ""}</div>
      </div>
      <div className="lo-line-x">{labels.map((l, i) => ((i % step === 0 && values.length - 1 - i >= step / 2) || i === values.length - 1 ? <span key={i} className={i === pt ? "on" : ""} style={{ left: `${(x(i) / W) * 100}%` }}>{l}</span> : null))}</div>
      {legend ? <div className="lo-line-lg"><span><i />{legend[0]}</span>{legend[1] ? <span className="cmp"><i />{legend[1]}</span> : null}{proj.length ? <span className="pj"><i />projeção</span> : null}</div> : null}
    </div>
  );
}

/** Anel fino: participação de um todo (0–1), com rótulo no centro. */
export function ShareRing({ v, label, sub, size = 78 }: { v: number; label: string; sub?: string; size?: number }) {
  const r = size / 2 - 2, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, v));
  return (
    <div className="lo-sr">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} className="bg" />
        <circle cx={size / 2} cy={size / 2} r={r} className="fg" strokeDasharray={`${f * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle">{Math.round(f * 100)}%</text>
      </svg>
      <span><b>{label}</b>{sub ? <small>{sub}</small> : null}</span>
    </div>
  );
}

/** crescimento nacional da família em 12 meses (referência para dizer "acima do mercado") */
const natG = (lo: LO) => { const a = lo.hospitals.reduce((x, h) => x + h.q12, 0), b = lo.hospitals.reduce((x, h) => x + h.qprev, 0); return lo.full && b ? (a - b) / b : 0; };
/* ───────────── sinais por hospital (nota só para instituição; nunca para pessoas) ───────────── */
export type Signal = { k: string; pts: number; max: number; fact: string };
export function useSignals(ls: LS, lo: LO) {
  const I = useIntel(ls);
  const { prefs } = usePrefs();
  const canal: Canal = prefs?.canal || "licitacao";
  // pesos da nota pelo canal de venda do cliente (volume, crescimento, edital, agenda): edital pesa para quem vende por licitação
  const [wV, wC, wE, wA] = CANAIS[canal].w;
  return useMemo(() => {
    const t = today();
    const in12 = new Date(Date.parse(t) + 365 * 864e5).toISOString().slice(0, 10);
    const ago24 = new Date(Date.parse(t) - 730 * 864e5).toISOString().slice(0, 10);
    const re = lo.fam?.talk;
    const famTalks = re ? I.talks.filter((t) => talkOf(lo.fam, t.talk, t.session)) : [];
    const aortaCongs = new Map<string, number>();
    for (const t of famTalks) aortaCongs.set(t.congress_id, (aortaCongs.get(t.congress_id) || 0) + 1);
    const live = ls.congresses.filter((c) => c.status !== "descartado");
    const nextByUf = new Map<string, typeof live>(), pastAortaByUf = new Map<string, number>();
    for (const c of live) {
      if (!c.state) continue;
      if ((c.start_date || "") >= t && (c.start_date || "") <= in12) nextByUf.set(c.state, [...(nextByUf.get(c.state) || []), c]);
      if (aortaCongs.has(c.id) && (c.start_date || "") >= ago24 && (c.start_date || "") < t) pastAortaByUf.set(c.state, (pastAortaByUf.get(c.state) || 0) + (aortaCongs.get(c.id) || 0));
    }
    const ref = lo.hospitals[0]?.ref_comp;
    // volume por percentil (robusto: um hospital gigante não achata os demais)
    const qs = lo.hospitals.map((h) => h.q12).filter((x) => x > 0).sort((a, b) => a - b);
    const pctl = (q: number) => { if (!qs.length || q <= 0) return 0; let lo_ = 0, hi = qs.length; while (lo_ < hi) { const m = (lo_ + hi) >> 1; if (qs[m] < q) lo_ = m + 1; else hi = m; } return lo_ / qs.length; };
    const pncpOn = lo.buys.length > 0;
    const score = (h: Hospital) => {
      const s: Signal[] = [];
      const pc = pctl(h.q12);
      s.push({ k: "Volume SUS", max: wV, pts: h.q12 > 0 ? Math.round((10 + pc * 30) * wV / 40) : 0, fact: `${fmtN(h.q12)} ${lo.fam?.proc} pagos pelo SUS nos 12 meses até ${compLabel(ref)}${h.q12 > 0 ? ` · acima de ${Math.round(pc * 100)}% dos hospitais que fazem` : ""}` });
      const g = h.growth;
      s.push({ k: "Crescimento", max: wC, pts: g == null ? 0 : Math.round(Math.max(0, Math.min(1, (g + 0.25) / 1.25)) * wC), fact: g == null ? (lo.full ? "Base anterior pequena demais para comparar" : "Série de 24 meses ainda sendo carregada") : `${pct(g)} contra os 12 meses anteriores (${fmtN(h.qprev)})` });
      const buys = lo.buysOf(h);
      const open = buys.filter(isOpen);
      if (pncpOn && wE) s.push({ k: "Edital público", max: wE, pts: open.length ? wE : buys.length ? Math.round(wE * 0.6) : 0, fact: open.length ? `${open.length} edita${open.length === 1 ? "l aberto" : "is abertos"} com item de ${lo.fam?.device}` : buys.length ? `${buys.length} edita${buys.length === 1 ? "l público" : "is públicos"} de ${lo.fam?.device} nos últimos 2 anos` : `Nenhum edital público de ${lo.fam?.device} ligado ao CNPJ do hospital` });
      const nx = h.uf ? nextByUf.get(h.uf) || [] : [], pa = h.uf ? pastAortaByUf.get(h.uf) || 0 : 0;
      s.push({ k: "Agenda científica no estado", max: wA, pts: Math.round(((nx.length ? 8 : 0) + (pa ? 7 : 0)) * wA / 15), fact: [nx.length ? `${nx.length} congresso${nx.length > 1 ? "s" : ""} da especialidade em ${ufName(h.uf)} nos próximos 12 meses` : "", pa ? `${pa} palestra${pa > 1 ? "s" : ""} sobre ${lo.fam?.short.toLowerCase()} em congressos de ${ufName(h.uf)} nos últimos 2 anos` : ""].filter(Boolean).join(" · ") || `Sem congresso da especialidade previsto em ${ufName(h.uf)}` });
      // sem base de compras públicas para a família, o peso é redistribuído (nota sobre 75 → escala 0–100), e isso fica escrito
      const raw = s.reduce((a, x) => a + x.pts, 0), mx = s.reduce((a, x) => a + x.max, 0);
      return { total: Math.round((raw / mx) * 100), s, buys, open, next: nx, rescaled: !pncpOn };
    };
    const ranked = lo.hospitals.filter((h) => h.q12 > 0).map((h) => ({ h, ...score(h) })).sort((a, b) => b.total - a.total || b.h.q12 - a.h.q12);
    return { I, aortaCongs, famTalks, score, ranked, nextByUf, canal };
  }, [I, ls.congresses, lo, canal]);
}


/* ───────────── cruzamento: descobertas, mapa das fontes ───────────── */
/** Inteligência de congressos (nota do evento por família). */
export function useCI(ls: LS, lo: LO) {
  const I = useIntel(ls);
  return useMemo(() => (lo.ready && lo.fam ? congressIntel(ls.congresses, I.talks as any, lo, today()) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lo.ready, lo.fam?.id, lo.hospitals, lo.links, I, ls.congresses]);
}
export function useInsights(ls: LS, lo: LO) {
  const I = useIntel(ls);
  const ci = useCI(ls, lo);
  return useMemo(() => {
    if (!lo.ready) return [];
    // memória do motor de sinais (nascem, continuam, encerram); sem memória ainda, calcula na hora
    // sinais que nasceram na 1ª carga da memória não são "novos": existiam antes de a Lonora começar a observar
    if (lo.signals.length) { const boot = lo.signals.map((r) => r.first_seen).sort()[0]; const bootEnd = Date.parse(boot) + 864e5;
      return lo.signals.map((r) => ({ id: r.sig, tone: r.tone as Tone, k: r.k || "", kl: r.kl || "", k_prev: r.k_prev, title: r.title, body: r.body || "", chips: r.chips || [], go: r.go || ["visao"], uf: r.uf, cnes: r.cnes || undefined, w: Number(r.w), first_seen: Date.parse(r.first_seen) > bootEnd ? r.first_seen : undefined } as Insight)).sort((a, b) => b.w - a.w); }
    return buildInsights(ls, lo, I.talks as any, today(), ci);
  },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lo.ready, lo.fam?.id, lo.hospitals, lo.buys, lo.cap, lo.links, lo.trials, lo.staff, lo.staffH, I, ls.congresses, ci, ls.files]);
}
function InsightCard({ x, nav, compact, detail }: { x: Insight; nav: Nav; compact?: boolean; detail?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`lo-ins ${compact ? "sm" : ""}`} role="link" tabIndex={0} onClick={() => nav.go(x.go[0], x.go[1])} onKeyDown={(e) => e.key === "Enter" && nav.go(x.go[0], x.go[1])}>
      <span className="lo-ins-tone"><i style={{ background: TONE[x.tone]?.c }} />{TONE[x.tone]?.l}{x.first_seen ? (Date.now() - Date.parse(x.first_seen) < 7 * 864e5 ? <em className="lo-new">Novo</em> : <em className="lo-since">desde {new Date(x.first_seen).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</em>) : null}</span>
      <div className="lo-ins-k"><b>{x.k}</b><small>{x.kl}{x.k_prev && x.k_prev !== x.k ? ` · antes ${x.k_prev}` : ""}</small></div>
      <b className="lo-ins-t">{x.title}</b>
      <span className="lo-ins-chips">
        {[...new Set(x.chips.map((c) => c.s))].map((src) => <span key={src} className="lo-chip" title={`${SRC_HINT[src]}: ${x.chips.filter((c) => c.s === src).map((c) => c.t).join(" · ")}`}><i style={{ background: SRC_COLOR[src] }} />{SRC_LABEL[src]}</span>)}
        {detail ? <button className="lo-ins-why" onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>{open ? "Fechar" : "Evidência"}</button> : null}
      </span>
      {open ? <div className="lo-ins-ev" onClick={(e) => e.stopPropagation()}><p>{x.body}</p>{x.chips.map((c, i) => <div key={i}><i style={{ background: SRC_COLOR[c.s] }} /><u title={SRC_HINT[c.s]}>{SRC_LABEL[c.s]}</u>{c.t}</div>)}</div> : null}
    </div>
  );
}
/** Mapa das fontes cruzadas: cada base com o que trouxe, todas ligadas ao núcleo de cruzamento. */
function CrossHero({ ls, lo, ins, nav }: { ls: LS; lo: LO; ins: Insight[]; nav: Nav }) {
  const q12 = lo.hospitals.reduce((a, h) => a + h.q12, 0);
  const spec = lo.peopleBR.n;
  const prices = lo.buys.reduce((a, b) => a + (b.prices?.length || 0), 0);
  const famTalks = useSignals(ls, lo).famTalks.length;
  const pz = lo.pulse, pNow = pz[pz.length - 1]?.stats, pOld = [...pz].reverse().find((p) => Date.parse(p.day) <= Date.parse(pz[pz.length - 1]?.day || "") - 6 * 864e5)?.stats;
  const dw = (k: string) => (pNow && pOld && Number(pNow[k]) - Number(pOld[k])) || 0;
  const wk: Record<string, number> = { SUS: dw("q12"), CNES: dw("especialistas"), PNCP: dw("editais"), Congressos: dw("palestras_tema"), "Ciência": dw("publicacoes"), Estudos: dw("estudos") };
  const nodes: { s: SrcK; big: string; l: string; go: string; side: 0 | 1; y: number }[] = [
    { s: "SUS", big: fmtN(q12), l: `${lo.fam?.proc} em 12 meses · ${fmtN(lo.hospitals.filter((h) => h.q12).length)} hospitais`, go: "hospitais", side: 0, y: 16 },
    { s: "CNES", big: fmtN(spec), l: `especialistas (pessoas) em ${fmtN(lo.peopleBR.hosp)} estabelecimentos`, go: "hospitais", side: 0, y: 50 },
    { s: "PNCP", big: fmtN(lo.buys.length), l: `editais de ${lo.fam?.device} · ${fmtN(prices)} preços homologados`, go: "compras", side: 0, y: 84 },
    { s: "Congressos", big: fmtN(famTalks), l: `palestras sobre ${lo.fam?.short.toLowerCase()} em ${fmtN(ls.congresses.length)} edições`, go: "eventos", side: 1, y: 16 },
    { s: "Ciência", big: fmtN(lo.works.length), l: "publicações com autor no Brasil", go: "ciencia", side: 1, y: 50 },
    { s: "Estudos", big: fmtN(lo.trials.length), l: "estudos clínicos com centro no Brasil", go: "ciencia", side: 1, y: 84 },
  ];
  const tones = (Object.keys(TONE) as Tone[]).map((t) => [t, ins.filter((x) => x.tone === t).length] as const).filter(([, n]) => n);
  return (
    <section className="lo-hero">
      <svg className="lo-hero-svg" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden>
        <defs>{nodes.map((n, i) => <linearGradient key={i} id={`lg-${i}`} x1={n.side ? "1" : "0"} x2={n.side ? "0" : "1"}><stop offset="0" stopColor={SRC_COLOR[n.s]} stopOpacity=".9" /><stop offset="1" stopColor="#0e1116" stopOpacity=".18" /></linearGradient>)}</defs>
        {nodes.map((n, i) => {
          const x0 = n.side ? 735 : 265, y0 = (n.y / 100) * 300;
          return <path key={i} className="lo-hero-line" d={`M${x0},${y0} C${n.side ? 640 : 360},${y0} ${n.side ? 590 : 410},150 ${n.side ? 560 : 440},150`} stroke={`url(#lg-${i})`} />;
        })}
      </svg>
      {nodes.map((n, i) => (
        <button key={i} className={`lo-hero-node ${n.side ? "r" : "l"}`} style={{ top: `${n.y}%` }} onClick={() => nav.go(n.go)}>
          <span className="lo-hero-src" title={SRC_HINT[n.s]}><i style={{ background: SRC_COLOR[n.s] }} />{SRC_LABEL[n.s]}{wk[n.s] ? <em className="lo-wk">{wk[n.s] > 0 ? "+" : ""}{fmtN(wk[n.s])} na semana</em> : null}</span><b>{n.big}</b><small>{n.l}</small>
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


/**
 * Projeção por tendência linear (mínimos quadrados) com faixa de 95% (±1,96 × erro padrão dos resíduos).
 * Com 36+ meses, corrige a sazonalidade: índice de cada mês do ano = média de (valor ÷ tendência) naquele mês;
 * a tendência é ajustada na série dessazonalizada e a projeção volta a receber o índice do mês projetado.
 */
export function projectOLS(v: number[], h: number) {
  const n = v.length; if (n < 6) return null;
  const fit = (y: number[]) => {
    const mx = (n - 1) / 2, my = y.reduce((a, b) => a + b, 0) / n;
    let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (i - mx) * (y[i] - my); sxx += (i - mx) ** 2; }
    const b = sxy / sxx; return { a: my - b * mx, b };
  };
  let seas: number[] | null = null;
  // sazonalidade só com 3 anos de série: com 2, cada índice mensal sai de dois pontos e exagera o mês
  if (n >= 36) {
    const t0 = fit(v), acc = Array.from({ length: 12 }, () => [] as number[]);
    for (let i = 0; i < n; i++) { const tr = t0.a + t0.b * i; if (tr > 0) acc[i % 12].push(v[i] / tr); }
    const raw = acc.map((x) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : 1));
    const m = raw.reduce((a, b) => a + b, 0) / 12; seas = raw.map((x) => x / m); // média 1: não muda o total do ano
  }
  const S = (i: number) => (seas ? seas[i % 12] || 1 : 1);
  const y = v.map((x, i) => x / S(i));
  const { a, b } = fit(y);
  // graus de liberdade descontam os 11 índices sazonais estimados; faixa de PREVISÃO (inclui a incerteza da reta)
  const df = Math.max(1, n - 2 - (seas ? 11 : 0));
  const se = Math.sqrt(y.reduce((s2, yv, i) => s2 + (yv - (a + b * i)) ** 2, 0) / df);
  const mx = (n - 1) / 2; let sxx = 0; for (let i = 0; i < n; i++) sxx += (i - mx) ** 2;
  const p = Array.from({ length: h }, (_, k) => Math.max(0, (a + b * (n + k)) * S(n + k)));
  const band = p.map((yv, k) => { const w = 1.96 * se * Math.sqrt(1 + 1 / n + (n + k - mx) ** 2 / sxx) * S(n + k); return [Math.max(0, yv - w), yv + w] as [number, number]; });
  const sum = p.reduce((s2, x) => s2 + x, 0);
  const sMean = Array.from({ length: h }, (_, k) => S(n + k)).reduce((x, z) => x + z, 0) / h;
  const dx = Array.from({ length: h }, (_, k) => n + k - mx).reduce((x, z) => x + z, 0);
  const wSum = 1.96 * se * sMean * Math.sqrt(h + (h * h) / n + (dx * dx) / sxx);
  return { p, band, sum, lo: Math.max(0, sum - wSum), hi: sum + wSum, slope: b, n, se, seasonal: !!seas };
}
/** Pulso do mercado: série mensal nacional (ou de um estado) em linha fina, com projeção justificada. */
function Pulse({ lo, uf, compact }: { lo: LO; uf?: string; compact?: boolean }) {
  const [how, setHow] = useState(false);
  const byM = new Map<string, number>();
  for (const m of lo.month) if (!uf || m.uf === uf) byM.set(m.comp, (byM.get(m.comp) || 0) + m.qty);
  // calendário nacional: mês sem produção no estado conta como zero (não some da série)
  const comps = [...new Set(lo.month.map((m) => m.comp))].sort().slice(-24);
  if (comps.length < 3 || !byM.size) return null;
  const v = comps.map((c) => byM.get(c) || 0);
  const l12 = v.slice(-12).reduce((a, b) => a + b, 0), p12 = v.length >= 24 ? v.slice(0, 12).reduce((a, b) => a + b, 0) : 0;
  const d = p12 ? (l12 - p12) / p12 : null;
  const pr = v.length >= 12 ? projectOLS(v, 6) : null;
  const pLabels = pr ? Array.from({ length: 6 }, (_, k) => { const c = comps[comps.length - 1]; const y0 = Number(c.slice(0, 4)), m0 = Number(c.slice(4)); const m = m0 + k + 1; return compLabel(`${y0 + Math.floor((m - 1) / 12)}${String(((m - 1) % 12) + 1).padStart(2, "0")}`); }) : [];
  const procU = (lo.fam?.proc || "procedimentos");
  const where = uf ? ufName(uf) : "Brasil";
  return (
    <section className={`lo-pulse ${compact ? "sm" : ""}`}>
      <div className="lo-pulse-h">
        <span className="lo-pulse-l">Mercado no SUS · {where}</span>
        <span className="lo-pulse-q">
          <b>{fmtN(l12)}</b> {procU} pagos pelo SUS nos últimos 12 meses
          {d != null ? <>, <em className={d >= 0 ? "lo-up" : "lo-down"}>{pct(d)}</em> em relação aos 12 meses anteriores</> : null}.
        </span>
        {pr ? <span className="lo-pulse-p">Se a tendência continuar: cerca de <b>{fmtN(Math.round(pr.sum))}</b> nos próximos 6 meses <small>(entre {fmtN(Math.round(pr.lo))} e {fmtN(Math.round(pr.hi))})</small> · <button className="lo-proj-q" onClick={() => setHow(!how)}>{how ? "fechar" : "como calculamos"}</button></span> : null}
      </div>
      <LineChart values={v} labels={[...comps.map(compLabel), ...pLabels]} proj={pr?.p} band={pr?.band} height={compact ? 110 : 190} dark={!compact} />
      {!compact ? <div className="lo-pulse-leg"><span><i className="a" />{capF(procU)} por mês (fonte: SIH/SUS, mês de processamento)</span>{pr ? <span><i className="b" />Projeção dos próximos 6 meses, com margem</span> : null}</div> : null}
      {how && pr ? <p className="lo-proj-how">Tendência linear por mínimos quadrados sobre os últimos {pr.n} meses (inclinação {pr.slope >= 0 ? "+" : ""}{pr.slope.toFixed(1).replace(".", ",")} por mês). Faixa de 95% = projeção ± 1,96 × erro padrão dos resíduos ({fmtN(Math.round(pr.se))}/mês), alargada pela incerteza da própria tendência.{pr.seasonal ? " Sazonalidade corrigida: cada mês recebe o seu índice histórico." : " Sazonalidade só é corrigida com 36 meses de série."} Supõe que a tendência recente continue; não prevê mudanças de política do SUS.</p> : null}
    </section>
  );
}


/* ───────────── Sistema vivo: batimento e "hoje" ───────────── */
const ago = (iso?: string | null) => {
  if (!iso) return "—";
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  return m < 60 ? `há ${m || 1} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`;
};
/** Último ciclo real dos robôs/motores e o próximo ciclo agendado (08:30 de Brasília, todo dia). */
function Heartbeat({ ls, lo }: { ls: LS; lo: LO }) {
  const last = [...lo.runs.filter((r) => r.status === "ok" && r.finished_at).map((r) => r.finished_at!), ...ls.runs.filter((r) => r.finished_at).map((r) => r.finished_at!)].sort().pop();
  const live = lo.runs.some((r) => r.status === "running") || ls.runs.some((r) => r.status === "running");
  if (!last && !live) return null;
  return <span className={`lo-beat ${live ? "live" : ""}`} title="Última conferência das fontes pela Lonora (diária às 08:30 de Brasília; completa às segundas). O mês dos dados de cada fonte aparece ao lado."><i />{live ? "Atualizando agora" : `Fontes conferidas ${ago(last)}`}</span>;
}
/** "Hoje": o que mudou desde a última visita + o que merece atenção agora. Tudo com data e fonte. */
function TodayBrief({ ls, lo, ins, nav }: { ls: LS; lo: LO; ins: Insight[]; nav: Nav }) {
  const ci = useCI(ls, lo);
  const key = `lonora.visto.${ls.area}.${lo.fam?.id || "-"}`;
  const [since] = useState<string | null>(() => { try { return localStorage.getItem(key); } catch { return null; } });
  useEffect(() => { const t = setTimeout(() => { try { localStorage.setItem(key, new Date().toISOString()); } catch {} }, 8000); return () => clearTimeout(t); }, [key]);
  const from = since || new Date(Date.now() - 7 * 864e5).toISOString();
  const tday = today();
  const firstAll = ls.congresses.map((c) => c.first_seen_at || "").filter(Boolean).sort()[0] || "";
  const bootEnd = firstAll ? new Date(Date.parse(firstAll) + 7 * 864e5).toISOString() : "";
  const newC = ls.congresses.filter((c) => c.status !== "descartado" && (c.first_seen_at || "") > from && (c.first_seen_at || "") > bootEnd && (c.start_date || "") >= tday);
  // programação nova = de congresso que ainda vai acontecer (ler hoje a grade de 2021 não é novidade de mercado)
  const futIds = new Set(ls.congresses.filter((c) => (c.end_date || c.start_date || "") >= tday).map((c) => c.id));
  const newP = new Set(((ls as any).files || []).filter((f: any) => futIds.has(f.congress_id) && (f.captured_at || "") > from && (f.captured_at || "") > bootEnd).map((f: any) => f.congress_id)).size;
  const newB = lo.buys.filter((b) => (b.published_at || "") > from).length;
  const runs = lo.runs.filter((r) => r.status === "ok" && (r.finished_at || "") > from).length;
  const next = ci.filter((x) => x.future && !x.partial).sort((a, b) => b.score - a.score)[0];
  const soon = ci.filter((x) => x.future && !x.predicted && (x.daysTo ?? 999) <= 30).sort((a, b) => (a.daysTo || 0) - (b.daysTo || 0))[0];
  const closing = lo.buys.filter((b) => isOpen(b) && b.closes_at).sort((a, b) => (a.closes_at || "").localeCompare(b.closes_at || ""))[0];
  const top = ins.find((x) => x.tone !== "agenda") || ins[0];
  const d = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
  const newS = ins.filter((x) => (x.first_seen || "") > from).length;
  const tiles: { k: string; l: string; go?: () => void }[] = [
    ...(lo.signals.length ? [{ k: fmtN(newS), l: `sina${newS === 1 ? "l novo" : "is novos"}`, go: () => nav.go("descobertas") }] : []),
    { k: fmtN(newC.length), l: `congresso${newC.length === 1 ? "" : "s"} anunciado${newC.length === 1 ? "" : "s"}`, go: () => nav.go("eventos") },
    { k: fmtN(newP), l: `programaç${newP === 1 ? "ão publicada" : "ões publicadas"}`, go: () => nav.go("eventos") },
    { k: fmtN(newB), l: `edita${newB === 1 ? "l" : "is"} de ${lo.fam?.device}`, go: () => nav.go("compras") },
    ...(lo.signals.length ? [] : [{ k: fmtN(runs), l: `ciclo${runs === 1 ? "" : "s"} dos motores`, go: () => nav.go("motores") }]),
  ];
  const focus: { tag: string; t: string; s: string; go: () => void }[] = [];
  if (soon) focus.push({ tag: `Em ${soon.daysTo} dias`, t: soon.c.name, s: `${[soon.c.city, soon.c.state].filter(Boolean).join("/")} · índice ${soon.prevBase ? `estimado (programação de ${(soon.base?.start_date || "").slice(0, 4)})` : "medido"} ${soon.score} para ${lo.fam?.short.toLowerCase()}`, go: () => nav.go("eventos", soon.c.id) });
  else if (next) focus.push({ tag: "Congresso de maior índice", t: next.c.name, s: `${next.predicted ? "edição prevista" : `em ${next.daysTo} dias`} · índice ${next.prevBase ? "estimado" : "medido"} ${next.score} · ${[...next.pillars].sort((a, b) => b.pts / b.max - a.pts / a.max)[0].fact}`, go: () => nav.go("eventos", next.c.id) });
  if (top) focus.push({ tag: TONE[top.tone].l, t: top.title, s: `${top.k} ${top.kl}`, go: () => nav.go(top.go[0], top.go[1]) });
  if (closing) focus.push({ tag: "Edital encerrando", t: closing.orgao_name || "Órgão público", s: `encerra em ${new Date(closing.closes_at!).toLocaleDateString("pt-BR")}${closing.uf ? ` · ${closing.uf}` : ""}`, go: () => nav.go("compras") });
  else if (next && soon && next.c.id !== soon.c.id) focus.push({ tag: "Congresso de maior índice", t: next.c.name, s: `${next.predicted ? "edição prevista" : `em ${next.daysTo} dias`} · índice ${next.prevBase ? "estimado" : "medido"} ${next.score}`, go: () => nav.go("eventos", next.c.id) });
  return (
    <section className="lo-today">
      <div className="lo-today-h">
        <span className="lo-today-d">{d}</span>
        <h2>{since ? <>Desde a sua última visita <small>{new Date(since).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} às {new Date(since).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</small></> : <>Nos últimos 7 dias</>}</h2>
      </div>
      <div className="lo-today-n">{tiles.map((x) => <button key={x.l} onClick={x.go} className={x.k === "0" ? "zero" : ""}><b>{x.k}</b>{x.l}</button>)}</div>
      {focus.length ? <div className="lo-today-f">{focus.slice(0, 3).map((f, i) => <button key={i} onClick={f.go}><em>{f.tag}</em><b>{f.t}</b><small>{f.s}</small></button>)}</div> : null}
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
  const ufMoves = !lo.full ? [] : [...byUf.entries()].filter(([, v]) => v.p >= MIN_PREV).map(([uf, v]) => ({ uf, ...v, d: (v.q - v.p) / v.p })).sort((a, b) => b.d - a.d);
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
      <TodayBrief ls={ls} lo={lo} ins={ins} nav={nav} />
      <CrossHero ls={ls} lo={lo} ins={ins} nav={nav} />
      <Pulse lo={lo} />
      {ins.length ? (
        <section className="lo-detect">
          <div className="lo-detect-h"><h2><span className="lo-spark" />Inteligência Lonora</h2><p>O que só aparece quando as bases se cruzam.</p><button className="lo-more" onClick={() => nav.go("descobertas")}>Ver os {ins.length} sinais →</button></div>
          <div className="lo-ins-grid">{diversify(ins, 6).map((x) => <InsightCard key={x.id} x={x} nav={nav} detail />)}</div>
        </section>
      ) : null}
      <StrategicStrip ls={ls} lo={lo} nav={nav} />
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
          a={S.ranked.length ? <>Cruzando volume, crescimento, editais públicos e agenda científica do estado, <b>{S.ranked[0].h.name}</b> lidera com {S.ranked[0].total}/100. A nota é da instituição, com o motivo de cada ponto.</> : "Os sinais aparecem quando a produção do SUS estiver carregada."}>
          {S.ranked.slice(0, 6).map((x) => <a key={x.h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("oportunidades", x.h.cnes)}><span><b>{x.h.name}</b><small>{x.h.city || "Cidade não informada"} · {x.h.uf}</small></span><Bar v={x.total} max={100} color="#1d2430" /><b>{x.total}</b></a>)}
        </Q>
      </div>
      <Src>Fontes: produção do SUS (SIH/DATASUS: internações aprovadas, por mês de processamento), cadastro de hospitais e especialistas (CNES), compras públicas (PNCP), ciência (OpenAlex), estudos clínicos (ClinicalTrials.gov) e programações públicas de congressos. Não inclui saúde suplementar nem particular. Inteligência informativa a partir de dados públicos; não é recomendação comercial.</Src>
    </div>
  );
}

/* ───────────── 2. Hospitais ───────────── */
export function LoHospitals({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const [q, setQ] = useState(""), [uf, setUf] = useState(""), [only, setOnly] = useState<"todos" | "compra">("todos"), [ord, setOrd] = useState<"rel" | "vol" | "acr">("rel");
  const S = useSignals(ls, lo);
  const ins = useInsights(ls, lo);
  const { prefs } = usePrefs();
  const mine = prefs?.ufs || [];
  const [terr, setTerr] = useState(true);
  const rank = useMemo(() => new Map(S.ranked.map((r, i) => [r.h.cnes, { i, total: r.total }])), [S]);
  const qs = useMemo(() => lo.hospitals.map((h) => h.q12).filter((x) => x > 0).sort((a, b) => a - b), [lo]);
  const pctl = (n: number) => { let i = 0; while (i < qs.length && qs[i] < n) i++; return qs.length ? i / qs.length : 0; };
  const list = useMemo(() => {
    const s = normTxt(q);
    const l = lo.hospitals.filter((h) => (uf ? h.uf === uf : !terr || !mine.length || (!!h.uf && mine.includes(h.uf))) && (!s || normTxt(`${h.name} ${h.city} ${h.cnes} ${h.est?.legal_name || ""}`).includes(s)) && (only === "todos" || lo.buysOf(h).length));
    // acréscimo = procedimentos a mais em 12 meses (escala real do crescimento, não só o %)
    return ord === "rel" ? [...l].sort((a, b) => (rank.get(a.cnes)?.i ?? 1e9) - (rank.get(b.cnes)?.i ?? 1e9)) : ord === "acr" && lo.full ? [...l].sort((a, b) => (b.q12 - b.qprev) - (a.q12 - a.qprev)) : l;
  }, [lo, q, uf, only, ord, rank, terr, mine.join()]);
  const sel = nav.sel && lo.hospitals.some((h) => h.cnes === nav.sel) ? nav.sel : list[0]?.cnes;
  const h = lo.hospitals.find((x) => x.cnes === sel);
  const [series, setSeries] = useState<{ comp: string; proc: string; qty: number; value: number }[]>([]);
  useEffect(() => {
    if (!h) return; let alive = true;
    // só os códigos da família, em páginas e com ordem fixa (antes o corte de 2.000 linhas parava a série no meio do ano)
    const codes = lo.procs.filter((p) => p.include).map((p) => p.code);
    if (!codes.length) { setSeries([]); return; }
    readAll<{ comp: string; proc: string; qty: number; value: number }>("lo_sus_production", "comp,proc,qty,value", (q: any) => q.eq("cnes", h.cnes).in("proc", codes)).then((d) => { if (alive) setSeries(d); }).catch(() => { if (alive) setSeries([]); }); /* AUDIT-OK: códigos de uma família */
    return () => { alive = false; };
  }, [h?.cnes, lo.procs.length]);
  if (!lo.ready) return <Wait lo={lo} />;
  const procName = new Map(lo.procs.map((p) => [p.code, p]));
  const inc = series.filter((r) => procName.get(r.proc)?.include);
  // mesma janela do resumo: 24 meses terminando no mês de referência da base (mês sem produção = 0)
  const months = h?.ref_comp ? Array.from({ length: 24 }, (_, i) => { const y = Number(h.ref_comp.slice(0, 4)), m = Number(h.ref_comp.slice(4)) - 23 + i; const d = new Date(Date.UTC(y, m - 1, 1)); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`; }) : [...new Set(inc.map((r) => r.comp))].sort().slice(-24);
  const perM = months.map((m) => inc.filter((r) => r.comp === m).reduce((a, r) => a + r.qty, 0));
  const byProc = [...inc.reduce((m, r) => m.set(r.proc, (m.get(r.proc) || 0) + (months.slice(-12).includes(r.comp) ? r.qty : 0)), new Map<string, number>())].filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  const sc = h ? S.score(h) : null;
  const ufs = [...new Set(lo.hospitals.map((x) => x.uf).filter(Boolean) as string[])].sort();
  return (
    <div className="page fade-in lx-page-fill">
      <Head ls={ls} lo={lo} title="Contas-chave" sub={<>{fmtN(lo.hospitals.filter((x) => x.q12).length)} hospitais com {lo.fam?.proc} no SUS nos 12 meses até {compLabel(lo.hospitals[0]?.ref_comp)} — cada conta com a sua tese em uma linha. Índice ponderado para venda por {CANAIS[S.canal].l.toLowerCase()} (ajuste em “Ajustar recorte”).</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Hospitais · ${lo.fam?.short}`, ["Hospital", "CNES", "Cidade", "UF", "Procedimentos em 12 meses", "12 meses anteriores", "Variação", "Endovascular 12m", "Cirurgia aberta 12m", "Valor SUS 12m (R$)", "Compras públicas ligadas"], list.map((x) => [x.name, x.cnes, x.city, x.uf, x.q12, x.qprev, x.growth == null ? "" : Math.round(x.growth * 100) + "%", x.endo12, x.open12, x.v12, lo.buysOf(x).length]))} />} />
      <div className="lx-bar">
        <label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar hospital, cidade ou CNES" /></label>
        <div className="lx-filters">
          <div className="seg"><button className={ord === "rel" ? "on" : ""} onClick={() => setOrd("rel")}>Mais relevantes</button><button className={ord === "vol" ? "on" : ""} onClick={() => setOrd("vol")}>Maior volume</button>{lo.full ? <button className={ord === "acr" ? "on" : ""} onClick={() => setOrd("acr")}>Maior acréscimo</button> : null}</div>
          <div className="seg"><button className={only === "todos" ? "on" : ""} onClick={() => setOnly("todos")}>Todas</button><button className={only === "compra" ? "on" : ""} onClick={() => setOnly("compra")}>Com edital público</button></div>
          <select className="lx-select" value={uf || (terr && mine.length ? "__meu" : "")} onChange={(e) => { const v = e.target.value; if (v === "__meu") { setUf(""); setTerr(true); } else { setUf(v); setTerr(false); } }}>{mine.length ? <option value="__meu">Meu território ({mine.length <= 3 ? mine.join(", ") : `${mine.length} estados`})</option> : null}<option value="">Todo o Brasil</option>{ufs.map((u) => <option key={u} value={u}>{ufName(u)}</option>)}</select>
        </div>
      </div>
      {!lo.hospitals.length ? <Empty lo={lo} what="produção do SUS carregada" /> : (
        <div className="lx-md ix-md">
          <div className="lx-md-list"><div className="lx-md-scroll">
            {list.slice(0, 500).map((x) => (
              <button key={x.cnes} className={`lx-doc ${x.cnes === sel ? "on" : ""}`} onClick={() => nav.go("hospitais", x.cnes)}>
                <span className="lx-doc-n">{x.name}<small>{x.city || "Cidade não informada"} · {x.uf}{ord === "rel" && rank.get(x.cnes) ? ` · índice ${rank.get(x.cnes)!.total}` : ""}</small><span className="lo-thesis">{thesisOf(lo, x, pctl(x.q12)).t}</span></span>
                <span className="lo-doc-n">{ord === "acr" && lo.full ? <><b>{x.q12 - x.qprev >= 0 ? "+" : ""}{fmtN(x.q12 - x.qprev)}</b><small>procedimentos</small></> : <><b>{fmtN(x.q12)}</b>{x.growth != null ? <em className={x.growth >= 0 ? "lo-up" : "lo-down"}>{pct(x.growth)}</em> : <small>12 meses</small>}</>}</span>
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
                  <span><b>{fmtN(h.q12)}</b>{lo.fam?.proc} nos últimos 12 meses</span><span><b className={h.growth == null ? "" : h.growth >= 0 ? "lo-up" : "lo-down"}>{pct(h.growth)}</b>em relação aos 12 meses anteriores</span>{h.endo12 + h.open12 ? <><span><b>{fmtN(h.endo12)}</b>endovasculares</span><span><b>{fmtN(h.open12)}</b>cirurgias abertas</span></> : null}<span><b>{brl(h.v12)}</b>pago pelo SUS em 12 meses</span>
                </div>
                {sc ? (() => { const th = thesisOf(lo, h, pctl(h.q12)); const f = hospFacts(lo, h.cnes); const spk = (lo.linksBy.byCnes.get(h.cnes) || []).length; return (
                  <Verdict src={th.s.length ? th.s : ["SUS"]}
                    fact={<>{th.t}. Índice da conta: <b>{sc.total}</b> de 100.</>}
                    means={sc.total >= 70 ? <>Conta de alta relevância para {lo.fam?.short.toLowerCase()}: volume e sinais públicos ao mesmo tempo.</> : h.growth != null && h.growth >= Math.max(0.2, natG(lo) + 0.1) ? <>Conta em expansão: {pct(h.growth)} em 12 meses{(() => { const a = lo.hospitals.reduce((x, y) => x + y.q12, 0), b = lo.hospitals.reduce((x, y) => x + y.qprev, 0); return lo.full && b ? `, contra ${pct((a - b) / b)} no Brasil` : ""; })()}.</> : sc.total >= 45 ? <>Conta relevante, com sinais pontuais.</> : <>Conta de acompanhamento: poucos sinais públicos no momento.</>}
                    next={f.open.length ? <>Há edital aberto: prazos e itens em Compras públicas, abaixo.</> : spk ? <>{spk} especialista{spk === 1 ? "" : "s"} da casa {spk === 1 ? "está" : "estão"} nos congressos listados abaixo: é a ponte entre ciência e conta.</> : <>Salve em Minha lista: as mudanças desta conta aparecem lá.</>} />
                ); })() : null}
                <div className="lo-rings">
                  <ShareRing v={h.q12 / (lo.hospitals.reduce((a, x) => a + x.q12, 0) || 1)} label="Participação nacional" sub={`${fmtN(h.q12)} de ${fmtN(lo.hospitals.reduce((a, x) => a + x.q12, 0))}`} />
                  <ShareRing v={h.q12 / ((h.uf && lo.hospitals.filter((x) => x.uf === h.uf).reduce((a, x) => a + x.q12, 0)) || 1)} label={`Participação em ${h.uf || "—"}`} sub="do volume do estado" />
                  {h.endo12 ? <ShareRing v={h.q12 ? h.endo12 / h.q12 : 0} label="Via endovascular" sub={`${fmtN(h.endo12)} de ${fmtN(h.q12)}`} /> : null}
                  <ShareRing v={(() => { const c = lo.peopleOf.get(h.cnes); return c?.n ? c.n_sus / c.n : 0; })()} label="Especialistas que atendem SUS" sub="da equipe da área neste hospital" />
                </div>
                {(() => { const mine = ins.filter((x) => x.cnes === h.cnes); return mine.length ? (
                  <div className="lo-here"><div className="ix-box-h"><span className="lo-spark" />Inteligência desta conta</div>{mine.map((x) => <InsightCard key={x.id} x={x} nav={nav} compact detail />)}</div>
                ) : null; })()}
                <HospitalCapacity lo={lo} h={h} nav={nav} />
                <HospitalStages ls={ls} lo={lo} h={h} nav={nav} />
                <div className="ix-box">
                  <div className="ix-box-h">{lo.fam?.proc} por mês · SUS</div>
                  {months.length ? <LineChart values={perM} labels={months.map(compLabel)} head={<div className="lo-line-head"><b>{fmtN(perM.slice(-12).reduce((a, b) => a + b, 0))}</b><small>nos últimos 12 meses · média de {fmtN(Math.round(perM.slice(-12).reduce((a, b) => a + b, 0) / Math.min(12, perM.length)))} por mês</small></div>} /> : <p className="ix-empty">Carregando série…</p>}
                </div>
                <div className="ix-grid2">
                  <div className="ix-box">
                    <div className="ix-box-h">Que procedimentos (12 meses)</div>
                    {(() => {
                      // por tipo (ex.: angioplastia × cirurgia; transcateter × cirurgia valvar): cada produto conversa com uma parte do volume
                      const byRule = new Map<string, number>(); for (const [code, n] of byProc) { const r = procName.get(code)?.rule || "outros"; if (/^material/.test(r)) continue; byRule.set(r, (byRule.get(r) || 0) + n); }
                      const tot = [...byRule.values()].reduce((a, b) => a + b, 0);
                      return byRule.size > 1 ? <div className="lo-split">{[...byRule].sort((a, b) => b[1] - a[1]).map(([r, n]) => <span key={r}><b>{Math.round((n / tot) * 100)}%</b>{r}<small>{fmtN(n)}</small></span>)}</div> : null;
                    })()}
                    {byProc.map(([code, n]) => <div key={code} className="ix-row"><span title={code}>{procName.get(code)?.name}</span><Bar v={n} max={byProc[0][1]} color={/endovascular|angioplastia|transcateter|endourologia|ressec|abla/.test(procName.get(code)?.rule || "") ? "#1d2430" : "#a3abb7"} /><b>{n}</b></div>)}
                    {!byProc.length ? <p className="ix-empty">Sem procedimento nos últimos 12 meses.</p> : null}
                  </div>
                  <div className="ix-box">
                    <div className="ix-box-h">Tese da conta</div>
                    {sc?.s.map((x) => <div key={x.k} className="lo-sig"><b>{x.pts}<small>/{x.max}</small></b><span><em>{x.k}</em>{x.fact}</span></div>)}
                    <p className="ix-note">Índice da conta ({sc?.total}/100), calculado só com fatos públicos sobre a instituição. Não avalia pessoas.</p>
                  </div>
                </div>
                <div className="ix-box">
                  <div className="ix-box-h">Compras públicas ligadas ao CNPJ</div>
                  {sc?.buys.length ? sc.buys.map((b) => <BuyLine key={b.id} b={b} />) : <p className="ix-empty">Nenhum edital público de {lo.fam?.device} ligado a este hospital nos últimos 2 anos.</p>}
                </div>
                <div className="ix-box">
                  <div className="ix-box-h">Congressos da especialidade em {ufName(h.uf)} · próximos 12 meses</div>
                  {sc?.next.length ? sc.next.map((c) => <a key={c.id} className="ix-li" onClick={() => nav.go("eventos", c.id)}><b>{c.name}</b><small>{fmtRange(c.start_date, c.end_date)} · {c.city || "—"}</small></a>) : <p className="ix-empty">Nenhum congresso da especialidade previsto no estado.</p>}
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
      <small>{[b.city && `${b.city}/${b.uf}`, b.modality, b.published_at && `publicada em ${new Date(b.published_at).toLocaleDateString("pt-BR")}`, b.closes_at && `${open ? "encerra" : "encerrou"} em ${new Date(b.closes_at).toLocaleDateString("pt-BR")}`, itemsValue(b) ? `itens da família: ${brl(itemsValue(b))} estimados` : null, b.value_est && Math.abs(Number(b.value_est) - itemsValue(b)) > 1 ? `edital completo: ${brl(b.value_est)}` : null].filter(Boolean).join(" · ")}</small>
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
    readAll<any>("lo_staff", "name,cbo_name,person_id,sus", (q: any) => q.eq("cnes", h.cnes).eq("opt_out", false).in("cbo", Object.keys(cbos)).order("name")) /* AUDIT-OK: até 4 CBOs */
      .then((data) => { if (alive) { const seen = new Set<string>(); setNames(data.filter((x) => (seen.has(x.name) ? false : (seen.add(x.name), true)))); } }).catch(() => { if (alive) setNames([]); });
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
          {counts.length > 1 && lo.peopleOf.get(h.cnes) ? <div className="ix-row"><span><b>Total de pessoas</b></span><span className="lo-dim">{lo.peopleOf.get(h.cnes)!.n_sus} atendem SUS</span><b>{lo.peopleOf.get(h.cnes)!.n}</b></div> : null}
          {spk.length ? <p className="lo-a" style={{ marginTop: 8 }}><b>{spk.length}</b> {spk.length === 1 ? "deles palestra" : "deles palestram"} em congressos da base:</p> : null}
          {spk.length ? <div className="lo-names">{[...spk].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map((x) => <a key={x.person_id} onClick={() => nav.go(THEMES[lo.area] ? "perfis" : "medicos", x.person_id)}>{x.name}<small>{x.cbo_name}</small></a>)}</div> : null}
          {counts.length ? <button className="lo-more" onClick={() => setOpen(!open)}>{open ? "Ocultar nomes" : "Ver nomes (A–Z)"}</button> : null}
          {open ? <div className="lo-staff">{names ? Object.values(names.reduce((m: Record<string, { name: string; cbo: string[]; spk: boolean }>, x) => { const k = x.name; m[k] = m[k] || { name: x.name, cbo: [], spk: false }; if (!m[k].cbo.includes(x.cbo_name)) m[k].cbo.push(x.cbo_name); m[k].spk ||= !!x.person_id; return m; }, {})).map((x) => <span key={x.name}>{x.name}<small>{x.cbo.join(" · ")}{x.spk ? " · palestrante" : ""}</small></span>) : <span>Carregando…</span>}</div> : null}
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
  const lo = useContext(LoCtx);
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
      {rows.map((r) => { const f = lo ? hospFacts(lo, r.cnes) : null; return <div key={r.cnes} className="ix-li"><b>{r.name || `Estabelecimento CNES ${r.cnes}`}</b><small>{[r.city && `${r.city}/${r.uf}`, r.cbo_name, `CNES ${r.cnes}`].filter(Boolean).join(" · ")}</small>{f && (f.h?.q12 || f.habs.length || f.buys.length) ? <FactChips f={f} /> : null}</div>; })}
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
  const total = list.reduce((a, b) => a + itemsValue(b), 0); // só os itens da família, não o edital inteiro
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Compras públicas" sub={<>Editais com item de {lo.fam?.device} publicados no PNCP nos últimos 2 anos. {lo.buys.filter(isOpen).length} abertos agora. Só editais de compra de material (credenciamento de serviço fica fora). Mostramos o que foi pedido, o órgão, o valor dos itens da família e o preço homologado agregado — nunca quem venceu.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Compras públicas · ${lo.fam?.short}`, ["Situação", "Órgão", "Cidade", "UF", "Objeto", "Modalidade", "Publicação", "Encerramento", "Valor estimado (R$)", "Itens", "Link"], list.map((b) => [isOpen(b) ? "Aberta" : b.status, b.orgao_name, b.city, b.uf, b.title, b.modality, b.published_at?.slice(0, 10), b.closes_at?.slice(0, 10), b.value_est, (b.items || []).map((i) => `${i.qtd || ""} ${i.descricao}`).join(" | "), b.url]))} />} />
      {lo.buys.length ? (() => { const open = lo.buys.filter(isOpen); const pg = priceGroups(lo)[0]; const byUf = [...open.reduce((m, b) => m.set(b.uf || "?", (m.get(b.uf || "?") || 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]); const exp = lo.buys.filter((b) => b.valid_until && b.valid_until >= today() && b.valid_until <= new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10)).length; return (
        <Verdict src={["PNCP"]}
          fact={<><b>{open.length}</b> edita{open.length === 1 ? "l aberto" : "is abertos"} com item de {lo.fam?.device}{byUf[0] && byUf[0][0] !== "?" ? <>, mais em <b>{ufName(byUf[0][0])}</b></> : null}{pg ? <>; preço homologado mediano de {pg.label.toLowerCase()}: <b>{brl(pg.med)}</b></> : null}.</>}
          means={open.length ? <>Editais em andamento agora; o preço homologado é a referência pública do mercado.</> : <>Nenhum edital aberto agora: o histórico mostra o ritmo e o preço de referência.</>}
          next={exp ? <>{exp} ata{exp === 1 ? "" : "s"} de registro de preços vence{exp === 1 ? "" : "m"} nos próximos 120 dias (veja a vigência no painel de preços).</> : <>Filtre por estado e acompanhe os editais abertos em Minha lista.</>} />
      ); })() : null}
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
          <p className="lo-a" style={{ margin: "0 0 14px" }}>{list.length} edita{list.length === 1 ? "l" : "is"}{total ? <> · itens da família somam <b>{brl(total)}</b> estimados</> : null}</p>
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
            <span><b>{g.label}</b><small>{g.n} edita{g.n === 1 ? "l" : "is"} · {g.ufs} estado{g.ufs === 1 ? "" : "s"}</small></span>
            <span className="lo-range"><i style={{ left: `${((g.med - g.min) / Math.max(1, g.max - g.min)) * 100}%` }} /></span>
            <span className="lo-price-v"><b>{brl(g.med)}</b><small>metade entre {brl(g.p25)} e {brl(g.p75)}</small></span>
          </div>
        )) : <p className="ix-empty">Os preços homologados aparecem quando os editais têm resultado publicado.</p>}
        <p className="ix-note">Mediana dos preços homologados no Portal Nacional de Contratações Públicas (PNCP), um voto por edital. Fora da conta: serviço, lote, kit, pacote, item externo ou temporário e valores fora da faixa central. Sem fornecedor, sem marca.</p>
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
        <span><b>40</b>Volume SUS em 12 meses (percentil)</span><span><b>20</b>Crescimento</span>{lo.buys.length ? <span><b>25</b>Edital público de {lo.fam?.device}</span> : null}<span><b>15</b>Agenda científica no estado</span>
      </div>
      {!lo.buys.length ? <p className="ix-note" style={{ margin: "-4px 0 12px" }}>Compras públicas de {lo.fam?.device} ainda em carga: a nota usa os outros três critérios, levada à escala 0–100.</p> : null}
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
        <p className="ix-note">Classificação por regras públicas (código e nome da tabela SIGTAP), revisada em 09/12/2026: códigos fora da família — como dissecção do pescoço, pseudoaneurisma periférico e artrodeses de membros — ficam de fora.</p>
      </div>
    </div>
  );
}

/* ───────────── 7. Salvos (empresa cliente) ───────────── */
export function LoSaved({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const { saved, me } = useMe();
  const ins = useInsights(ls, lo);
  const kinds: Record<string, string> = { hospital: "Contas-chave", congresso: "Congressos", compra: "Compras públicas", publicacao: "Publicações" };
  /** o que mudou desde que salvou: sinais ativos daquele item que nasceram depois da data do salvamento */
  const changes = (s: { kind: string; ref: string; created_at: string }) => ins.filter((x) => (s.kind === "hospital" ? x.cnes === s.ref : s.kind === "congresso" ? x.go[0] === "eventos" && x.go[1] === s.ref : false) && x.first_seen && x.first_seen > s.created_at);
  const nNew = saved.reduce((a, s) => a + changes(s).length, 0);
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Minha lista" sub={<>Contas e congressos que a {me?.org?.name || "sua empresa"} acompanha. Só a sua equipe vê.{saved.length ? <> {nNew ? <b>{nNew} novidade{nNew === 1 ? "" : "s"} desde que vocês salvaram.</b> : "Sem novidades desde o último salvamento."}</> : null}</>} />
      {!saved.length ? <div className="lo-empty"><b>Sua lista está vazia.</b><span>Use “Salvar” numa conta-chave ou num congresso. A Lonora passa a mostrar aqui o que mudou em cada um.</span></div> : Object.keys(kinds).map((k) => {
        const l = saved.filter((s) => s.kind === k);
        if (!l.length) return null;
        return (
          <div key={k} className="ix-box" style={{ marginBottom: 14 }}>
            <div className="ix-box-h">{kinds[k]} · {l.length}</div>
            {l.map((s) => { const ch = changes(s); const h = k === "hospital" ? lo.hospitals.find((x) => x.cnes === s.ref) : null; return (
              <div key={s.id} className="ix-li ix-li-row">
                <a onClick={() => k === "hospital" ? nav.go("hospitais", s.ref) : k === "compra" ? nav.go("compras") : k === "publicacao" ? nav.go("ciencia") : nav.go("eventos", s.ref)}>
                  <b>{s.label || s.ref}</b>
                  <small>salvo em {new Date(s.created_at).toLocaleDateString("pt-BR")}{h ? ` · ${fmtN(h.q12)} ${lo.fam?.proc} em 12 meses${h.growth != null ? ` (${pct(h.growth)})` : ""}` : ""}</small>
                  {ch.length ? ch.slice(0, 3).map((x) => <span key={x.id} className="lo-change"><i />{x.title}{x.k ? ` · ${x.k} ${x.kl}` : ""}</span>) : <span className="lo-change lo-dim">Sem mudança desde que foi salvo.</span>}
                </a>
                <div style={{ justifySelf: "end" }}><SaveBtn kind={s.kind} refId={s.ref} label={s.label || s.ref} /></div>
              </div>
            ); })}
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


/** Mapa do Brasil (contornos do IBGE) com camada por estado e hospitais como pontos proporcionais ao volume. */
function BrazilMap({ lo, val, color, show, sel, layer, max, diverging, onPick, onHosp }: { lo: LO; val: (u: string) => number | null; color: (x: number | null) => string; show: (x: number | null) => string; sel?: string; layer: string; max: number; diverging: boolean; onPick: (u: string) => void; onHosp: (cnes: string) => void }) {
  const [hov, setHov] = useState<{ x: number; y: number; t: string; s: string } | null>(null);
  const [dots, setDots] = useState(true);
  const ref = useState<{ el: HTMLDivElement | null }>({ el: null })[0];
  const pts = useMemo(() => {
    const H = lo.hospitals.filter((h) => h.q12 > 0 && h.est?.raw?.lat && h.est?.raw?.lng);
    const m = Math.max(1, ...H.map((h) => h.q12));
    return H.map((h) => { const [x, y] = projectBR(Number(h.est!.raw!.lng), Number(h.est!.raw!.lat)); return { h, x, y, r: 2 + Math.sqrt(h.q12 / m) * 13 }; }).sort((a, b) => b.r - a.r);
  }, [lo.hospitals]);
  const tip = (e: React.MouseEvent, t: string, s2: string) => { const r = ref.el?.getBoundingClientRect(); if (r) setHov({ x: e.clientX - r.left, y: e.clientY - r.top, t, s: s2 }); };
  const dark = (u: string) => { const v = val(u); return !diverging && v != null && v > 0 && Math.sqrt(v / max) > 0.62; };
  return (
    <div className="lo-br" ref={(el) => { ref.el = el; }} onMouseLeave={() => setHov(null)}>
      <svg viewBox={`0 0 ${BR_VIEW.w} ${BR_VIEW.h}`} className="lo-br-svg" role="img" aria-label={`Mapa do Brasil · ${layer}`}>
        <defs>
          <filter id="lo-br-sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#1e293b" floodOpacity=".18" /></filter>
        </defs>
        <g filter="url(#lo-br-sh)">
          {Object.entries(BR_PATHS).map(([u, d]) => (
            <path key={u} d={d} className={`lo-br-uf ${u === sel ? "on" : ""}`} style={{ fill: color(val(u)) }}
              onClick={() => onPick(u)} onMouseMove={(e) => tip(e, UF_NAMES[u] || u, `${layer}: ${show(val(u))}`)} />
          ))}
        </g>
        {sel && BR_PATHS[sel] ? <path d={BR_PATHS[sel]} className="lo-br-sel" /> : null}
        {dots ? pts.map(({ h, x, y, r }) => (
          <circle key={h.cnes} cx={x} cy={y} r={r} className="lo-br-dot" onClick={(e) => { e.stopPropagation(); onHosp(h.cnes); }}
            onMouseMove={(e) => { e.stopPropagation(); tip(e, h.name, `${h.city || ""}${h.uf ? `/${h.uf}` : ""} · ${fmtN(h.q12)} ${lo.fam?.proc} em 12m`); }} />
        )) : null}
        {Object.entries(BR_CENTER).map(([u, [x, y]]) => (["DF", "SE", "AL", "RN", "PB", "ES", "RJ", "SC"].includes(u) && u !== sel ? null :
          <text key={u} x={x} y={y} className={`lo-br-lbl ${dark(u) ? "inv" : ""}`}>{u}</text>
        ))}
      </svg>
      {hov ? <div className="lo-br-tip" style={{ left: hov.x, top: hov.y }}><b>{hov.t}</b><span>{hov.s}</span></div> : null}
      <div className="lo-br-legend">
        <span className="lo-br-l">{layer}</span>
        <span className={`lo-br-ramp ${diverging ? "div" : ""}`} />
        <span className="lo-br-mm"><small>{diverging ? "queda" : "menor"}</small><small>{diverging ? "alta" : "maior"}</small></span>
        <button className={`lo-br-toggle ${dots ? "on" : ""}`} onClick={() => setDots(!dots)}><i />Hospitais · {pts.length}</button>
      </div>
    </div>
  );
}

/* ───────────── 9. Mapa do Brasil (camadas cruzadas por estado) ───────────── */
/** Lentes do território: cada uma é uma pergunta de negócio com resposta direta. */
const LENSES = [
  { k: "vol", ask: "Onde está o volume?" },
  { k: "cresc", ask: "Onde está crescendo?" },
  { k: "spec", ask: "Onde estão os especialistas?" },
  { k: "pncp", ask: "Onde há editais públicos?" },
  { k: "cong", ask: "Onde se fala do tema nos congressos?" },
  { k: "trial", ask: "Onde há pesquisa clínica?" },
  { k: "ins", ask: "Onde se concentram os sinais de mercado?" },
] as const;
type LayerK = (typeof LENSES)[number]["k"];
export function LoMap({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ins = useInsights(ls, lo);
  const S = useSignals(ls, lo);
  const [layer, setLayer] = useState<LayerK>("vol");
  const data = useMemo(() => {
    const t = today(), in12 = new Date(Date.parse(t) + 365 * 864e5).toISOString().slice(0, 10);
    const NAME2UF = new Map(Object.entries(UF_NAMES).map(([k, v]) => [normTxt(v), k]));
    const m = new Map<string, { vol: number; prev: number; pncp: number; open: number; spec: number; cong: number; famC: number; famT: number; trial: number; ins: number; hosp: number }>();
    const g = (u: string) => { let v = m.get(u); if (!v) { v = { vol: 0, prev: 0, pncp: 0, open: 0, spec: 0, cong: 0, famC: 0, famT: 0, trial: 0, ins: 0, hosp: 0 }; m.set(u, v); } return v; };
    for (const h of lo.hospitals) if (h.uf) { const v = g(h.uf); v.vol += h.q12; v.prev += h.qprev; if (h.q12) v.hosp++; }
    for (const [u, p] of lo.peopleUF) if (u !== "BR" && u !== "?") g(u).spec = p.n;
    for (const b of lo.buys) if (b.uf) { const v = g(b.uf); v.pncp++; if (isOpen(b)) v.open++; }
    for (const c of ls.congresses) if (c.state && c.status !== "descartado" && (c.start_date || "") >= t && (c.start_date || "") <= in12) g(c.state).cong++;
    for (const [id, n] of S.aortaCongs) { const c = ls.byId.get(id); if (c?.state) { const v = g(c.state); v.famC++; v.famT += n; } }
    for (const tr of lo.trials) for (const u of new Set((tr.sites || []).map((x) => NAME2UF.get(normTxt(x.state || "")) || "").filter(Boolean))) g(u).trial++;
    for (const x of ins) if (x.uf) g(x.uf).ins++;
    return m;
  }, [lo, ls.congresses, ins, S.aortaCongs]);
  const val = (u: string): number | null => {
    const v = data.get(u); if (!v) return null;
    return layer === "vol" ? v.vol : layer === "cresc" ? (lo.full && v.prev >= MIN_PREV ? (v.vol - v.prev) / v.prev : null) : layer === "pncp" ? v.pncp : layer === "spec" ? v.spec : layer === "cong" ? v.famT : layer === "trial" ? v.trial : v.ins;
  };
  const ufsAll = Object.keys(BR_PATHS);
  const vals = ufsAll.map(val).filter((x): x is number => x != null);
  const max = Math.max(1e-9, ...vals.map(Math.abs));
  const color = (x: number | null) => {
    if (x == null || x === 0) return "rgba(255,255,255,.72)";
    if (layer === "cresc") return x >= 0 ? `rgba(22,163,74,${0.16 + 0.6 * Math.min(1, x / max)})` : `rgba(229,72,77,${0.16 + 0.6 * Math.min(1, -x / max)})`;
    return `rgba(30,38,50,${0.07 + 0.6 * Math.sqrt(x / max)})`;
  };
  const show = (x: number | null) => (x == null ? "—" : layer === "cresc" ? pct(x) : fmtN(Math.round(x)));
  if (!lo.ready) return <Wait lo={lo} />;
  const unit: Record<LayerK, string> = { vol: `${lo.fam?.proc} pagos pelo SUS em 12 meses`, cresc: "variação de 12 meses contra os 12 anteriores", spec: "especialistas da área (pessoas distintas) no cadastro de estabelecimentos", pncp: `editais de ${lo.fam?.device} nos últimos 2 anos`, cong: `palestras sobre ${lo.fam?.short.toLowerCase()} nos congressos do estado (programações lidas)`, trial: "estudos clínicos com centro no estado", ins: "sinais de mercado ativos" };
  const ranked = ufsAll.map((u) => ({ u, v: val(u) })).filter((x): x is { u: string; v: number } => x.v != null && x.v !== 0).sort((a, b) => b.v - a.v);
  // especialistas: a base é o total de PESSOAS no Brasil (quem atua em dois estados não conta duas vezes)
  const total = layer === "cresc" ? 0 : layer === "spec" ? lo.peopleBR.n || ranked.reduce((a, x) => a + x.v, 0) : ranked.reduce((a, x) => a + x.v, 0);
  const share = (v: number) => (total ? ` (${Math.round((v / total) * 100)}%)` : "");
  const answer = !ranked.length ? (layer === "cresc" && !lo.full ? "A comparação de crescimento precisa de 24 meses de série, ainda em carga." : "Ainda sem dados nesta lente: as bases estão sendo carregadas.")
    : layer === "cresc" ? <>Maior alta: <b>{ufName(ranked[0].u)}</b> ({pct(ranked[0].v)}).{ranked[ranked.length - 1].v < 0 ? <> Maior queda: <b>{ufName(ranked[ranked.length - 1].u)}</b> ({pct(ranked[ranked.length - 1].v)}).</> : " Nenhum estado em queda."}</>
    : <><b>{ufName(ranked[0].u)}</b> lidera com {show(ranked[0].v)}{share(ranked[0].v)}{ranked[1] ? <>, seguido de <b>{ufName(ranked[1].u)}</b>{ranked[2] ? <> e <b>{ufName(ranked[2].u)}</b></> : null}</> : null}. {ranked.length} estado{ranked.length === 1 ? "" : "s"} com presença.</>;
  const sel = nav.sel && BR_PATHS[nav.sel] ? nav.sel : undefined;
  const d = sel ? data.get(sel) : undefined;
  const top = sel ? lo.hospitals.filter((h) => h.uf === sel && h.q12).slice(0, 5) : [];
  const mine = sel ? ins.filter((x) => x.uf === sel) : [];
  const all = lo.hospitals.reduce((a, h) => a + h.q12, 0) || 1;
  const pick = (u: string) => nav.go("mapa", u === sel ? undefined : u);
  const K = ({ k, b, l, sub }: { k: LayerK; b: string; l: string; sub?: string }) => (
    <button className={`lo-sk ${layer === k ? "on" : ""}`} onClick={() => setLayer(k)}><b>{b}</b>{l}{sub ? <small>{sub}</small> : null}</button>
  );
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Território" sub="Escolha uma pergunta. O mapa, a resposta e o ranking mudam juntos." />
      <div className="lo-lens" role="tablist">{LENSES.map((x) => <button key={x.k} role="tab" aria-selected={layer === x.k} className={layer === x.k ? "on" : ""} onClick={() => setLayer(x.k)}>{x.ask}</button>)}</div>
      <section className="lo-answer"><p>{answer}</p><small>Quanto mais {layer === "cresc" ? "intenso o verde (alta) ou o vermelho (queda)" : "escuro o estado"}, maior o número de {unit[layer]}.</small></section>
      <div className="lo-map">
        <BrazilMap lo={lo} val={val} color={color} show={show} sel={sel} layer={LENSES.find((x) => x.k === layer)!.ask.replace("?", "")} max={max} diverging={layer === "cresc"} onPick={pick} onHosp={(c) => nav.go("hospitais", c)} />
        <div className="lo-map-side">
          {!sel || !d ? (
            <>
              <div className="lo-side-h"><span>Ranking dos estados</span><small>{LENSES.find((x) => x.k === layer)!.ask}</small></div>
              {ranked.slice(0, 12).map((x, i) => (
                <a key={x.u} className="lo-rank" onClick={() => pick(x.u)}>
                  <span className="lo-rank-n">{i + 1}</span><span className="lo-rank-u">{ufName(x.u)}</span>
                  <span className="lo-rank-bar"><i style={{ width: `${Math.max(3, (Math.abs(x.v) / max) * 100)}%`, background: layer === "cresc" ? (x.v >= 0 ? "#16A34A" : "#E5484D") : "#1d2430" }} /></span>
                  <b>{show(x.v)}</b>
                </a>
              ))}
              {!ranked.length ? <p className="ix-empty">Sem dados nesta pergunta ainda.</p> : null}
              <p className="ix-note">Clique num estado (no mapa ou na lista) para ver o território completo.</p>
            </>
          ) : (
            <>
              <button className="lo-back" onClick={() => nav.go("mapa")}>← Brasil</button>
              <h2>{ufName(sel)}</h2>
              {(() => { const g = lo.full && d.prev >= MIN_PREV ? (d.vol - d.prev) / d.prev : null; const share = d.vol / all; return (
                <Verdict src={["SUS", "Congressos", "PNCP"]}
                  fact={<><b>{(share * 100).toFixed(1).replace(".", ",")}%</b> do volume nacional{g != null ? <>, <b>{pct(g)}</b> em 12 meses</> : null}; {d.cong ? <>{d.cong} congresso{d.cong === 1 ? "" : "s"} da especialidade nos próximos 12 meses</> : <>nenhum congresso da especialidade previsto</>}; {d.open} edita{d.open === 1 ? "l aberto" : "is abertos"}.</>}
                  means={g != null && g >= Math.max(0.15, natG(lo) + 0.05) && !d.cong ? <>Território crescendo acima do Brasil ({pct(natG(lo))}), sem congresso próprio da área.</> : g != null && g >= Math.max(0.15, natG(lo) + 0.05) ? <>Território crescendo acima do Brasil ({pct(natG(lo))}), com agenda científica ativa.</> : share >= 0.08 ? <>Território central: peso grande no volume nacional.</> : g != null && g < 0 ? <>Território em retração no SUS.</> : g == null ? <>Crescimento ainda sem base de comparação.</> : <>Território estável.</>}
                  next={<>Veja as contas-chave do estado abaixo{d.cong ? " e os congressos que acontecem aqui" : ""}.</>} />
              ); })()}
              <ShareRing v={d.vol / all} label="do volume nacional" sub={`${fmtN(d.vol)} ${lo.fam?.proc} em 12 meses`} size={70} />
              <div className="lo-map-kpis" style={{ marginTop: 10 }}>
                <K k="vol" b={fmtN(d.vol)} l={`${lo.fam?.proc} em 12 meses`} sub={`${((d.vol / all) * 100).toFixed(1).replace(".", ",")}% do Brasil${lo.full && d.prev >= MIN_PREV ? ` · ${pct((d.vol - d.prev) / d.prev)}` : ""}`} />
                <K k="spec" b={fmtN(d.spec)} l="especialistas no CNES" sub={`${d.hosp} hospitais com produção`} />
                <K k="pncp" b={fmtN(d.pncp)} l="editais públicos" sub={`${d.open} abertos`} />
                <K k="cong" b={fmtN(d.famT)} l={`palestras sobre ${lo.fam?.short.toLowerCase()}`} sub={`em ${d.famC} congresso${d.famC === 1 ? "" : "s"} · ${d.cong} congresso${d.cong === 1 ? "" : "s"} nos próximos 12 meses`} />
                <K k="trial" b={fmtN(d.trial)} l="estudos clínicos" />
                <K k="ins" b={fmtN(d.ins)} l="sinais ativos" />
              </div>
              <Pulse lo={lo} uf={sel} compact />
              {mine.length ? <div className="lo-here"><div className="ix-box-h"><span className="lo-spark" />Sinais em {ufName(sel)}</div>{mine.slice(0, 4).map((x) => <InsightCard key={x.id} x={x} nav={nav} compact detail />)}</div> : null}
              {lo.full && d.prev >= MIN_PREV ? (() => {
                // contribuição de cada hospital para a variação do estado (escala real, não só o %)
                const delta = d.vol - d.prev; if (!delta) return null;
                const hs = lo.hospitals.filter((h) => h.uf === sel).map((h) => ({ h, dd: h.q12 - h.qprev })).filter((x) => (delta > 0 ? x.dd > 0 : x.dd < 0)).sort((a, b) => (delta > 0 ? b.dd - a.dd : a.dd - b.dd)).slice(0, 4);
                if (!hs.length) return null;
                return <div className="ix-box" style={{ marginTop: 12 }}><div className="ix-box-h">{delta > 0 ? `Quem puxou o crescimento (+${fmtN(delta)} no estado)` : `Onde está a queda (${fmtN(delta)} no estado)`}</div>
                  {hs.map(({ h, dd }) => <a key={h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("hospitais", h.cnes)}><span><b>{h.name}</b><small>{h.city || "—"} · {dd > 0 ? "+" : ""}{fmtN(dd)} procedimentos</small></span><b>{Math.round((dd / delta) * 100)}%</b></a>)}
                  <p className="ix-note">Parte de cada hospital na variação do estado em 12 meses. Somas acima de 100% acontecem quando outros hospitais andaram no sentido contrário.</p>
                </div>;
              })() : null}
              {top.length ? <div className="ix-box" style={{ marginTop: 12 }}><div className="ix-box-h">Contas-chave do estado</div>{top.map((h) => <a key={h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("hospitais", h.cnes)}><span><b>{h.name}</b><small>{h.city}</small></span><Bar v={h.q12} max={top[0].q12} /><b>{fmtN(h.q12)}</b></a>)}</div> : null}
            </>
          )}
        </div>
      </div>
      <Src>Contornos: IBGE. Volume: SIH/SUS · Especialistas: CNES · Editais: PNCP · Congressos: base Lonora · Estudos: ClinicalTrials.gov. Pontos = hospitais, do tamanho do volume no SUS.</Src>
    </div>
  );
}


/* ───────────── Cruzamentos estratégicos (congresso × palestrante × hospital × mercado) ───────────── */
type TalkX = { person_id: string; congress_id: string; talk: string; session?: string | null; role?: string; c: any; medico: string };
/** O que cada hospital traz para a mesa: volume, habilitação, equipamento, compras, estudos. */
function hospFacts(lo: LO, cnes: string) {
  const h = lo.hospitals.find((x) => x.cnes === cnes);
  const cap = lo.capOf.get(cnes);
  const habs = (cap?.habs || []).filter((x) => (lo.fam?.habs || []).includes(x.c));
  const eq = Object.values(cap?.equip || {}).filter((e) => equipOf(lo.fam).re.test(e.d)).reduce((a, e) => a + e.n, 0);
  const buys = h ? lo.buysOf(h) : [];
  const trials = (lo.trialsOf.get(cnes) || []).filter((t) => /RECRUITING|NOT_YET|ENROLLING|ACTIVE/i.test(t.status || ""));
  return { h, habs, eq, buys, open: buys.filter(isOpen), trials };
}
function FactChips({ f }: { f: ReturnType<typeof hospFacts> }) {
  return (
    <span className="lo-fx">
      {f.h?.q12 ? <span><i style={{ background: SRC_COLOR.SUS }} />{fmtN(f.h.q12)}{f.h.growth != null ? ` (${pct(f.h.growth)})` : ""}</span> : null}
      {f.habs.length ? <span><i style={{ background: SRC_COLOR.CNES }} />habilitado</span> : null}
      {f.eq ? <span><i style={{ background: SRC_COLOR.CNES }} />{f.eq} equip.</span> : null}
      {f.buys.length ? <span><i style={{ background: SRC_COLOR.PNCP }} />{f.buys.length} edita{f.buys.length === 1 ? "l" : "is"}{f.open.length ? " · aberto" : ""}</span> : null}
      {f.trials.length ? <span><i style={{ background: SRC_COLOR.Estudos }} />{f.trials.length} estudo{f.trials.length === 1 ? "" : "s"}</span> : null}
    </span>
  );
}
/** Selo de edição: o que é fato (grade desta edição) e o que é estimativa (grade de outra edição). */
function EdBadge({ x, big }: { x: CI; big?: boolean }) {
  const st = x.status === "prevista" ? "Edição prevista" : x.status === "acontecendo" ? "Acontecendo agora" : x.status === "futura" ? "Próxima edição" : "Edição realizada";
  const measured = !!x.base && !x.prevBase;
  return (
    <span className={`lo-edb ${big ? "big" : ""}`}>
      <i className={x.status} />{st}
      <em className={measured ? "m" : x.base ? "e" : "n"}>{measured ? "índice medido · programação desta edição" : x.base ? `índice estimado · programação de ${(x.base.start_date || "").slice(0, 4)}` : x.future ? "programação ainda não publicada" : "programação desta edição não lida"}</em>
    </span>
  );
}
/** Congresso: por que estar, simulação de investimento e a rede da grade (palestrante → hospital → mercado → outros palcos). */
function CongressCross({ ls, lo, x, nav }: { ls: LS; lo: LO; x: CI; nav: Nav }) {
  const I = useIntel(ls);
  const [inv, setInv] = useState<string>("");
  const [all, setAll] = useState(false);
  const t = today();
  const talks = I.talks as unknown as TalkX[];
  const base = x.base;
  const grade = base ? talks.filter((a) => a.congress_id === base.id) : [];
  const people = [...new Map(grade.map((a) => [a.person_id, a.medico])).entries()];
  const famRe = lo.fam?.talk;
  const rows = people.map(([pid, name]) => {
    const cn = [...(lo.linksBy.byPerson.get(pid) || [])];
    const other = talks.filter((a) => a.person_id === pid && a.congress_id !== base?.id);
    const nextOther = other.filter((a) => (a.c.start_date || "") >= t).sort((a, b) => a.c.start_date.localeCompare(b.c.start_date))[0];
    const famHere = grade.filter((a) => a.person_id === pid && famRe && talkOf(lo.fam, a.talk, a.session)).length;
    return { pid, name, cn, others: new Set(other.map((a) => a.congress_id)).size, nextOther, famHere };
  }).filter((r) => r.cn.length).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const reach = x.reachHosp.map((c) => hospFacts(lo, c));
  const nHab = reach.filter((f) => f.habs.length).length, nEq = reach.filter((f) => f.eq).length, nBuy = reach.filter((f) => f.buys.length).length, nOpen = reach.filter((f) => f.open.length).length, nTr = reach.filter((f) => f.trials.length).length;
  const multi = rows.filter((r) => r.nextOther).length;
  const ufH = x.c.state ? lo.hospitals.filter((h) => h.uf === x.c.state) : [];
  const ufG = lo.full && ufH.reduce((a, h) => a + h.qprev, 0) >= MIN_PREV ? (ufH.reduce((a, h) => a + h.q12, 0) - ufH.reduce((a, h) => a + h.qprev, 0)) / ufH.reduce((a, h) => a + h.qprev, 0) : null;
  const why: { s: SrcK; t: React.ReactNode }[] = [];
  const L = x.basisLead;
  if (x.reachVol) why.push({ s: "SUS", t: <>{L}{L ? "os" : "Os"} palestrantes atuam em <b>{x.reachHosp.length} hospitais</b> que fazem <b>{Math.round(x.reachShare * 100)}%</b> dos {lo.fam?.proc} do SUS ({fmtN(x.reachVol)} por ano).</> });
  if (nHab || nEq) why.push({ s: "CNES", t: <><b>{nHab}</b> desses hospitais têm habilitação da família e <b>{nEq}</b> têm {equipOf(lo.fam).label}.</> });
  if (nBuy) why.push({ s: "PNCP", t: <><b>{nBuy}</b> fizeram edital público de {lo.fam?.device} nos últimos 2 anos{nOpen ? <> — <b>{nOpen}</b> com edital aberto agora</> : null}.</> });
  if (nTr) why.push({ s: "Estudos", t: <><b>{nTr}</b> são centros de estudos clínicos ativos da família.</> });
  if (x.famTalks) why.push({ s: "Congressos", t: <>{L}<b>{x.famTalks} palestras</b> sobre {lo.fam?.short.toLowerCase()} ({Math.round(x.famShare * 100)}% da programação{x.themeIdx ? `, ${x.themeIdx.toFixed(1).replace(".", ",")}× a média nacional` : ""}).</> });
  if (multi) why.push({ s: "Congressos", t: <><b>{multi}</b> palestrantes {L ? `da programação de ${(x.base?.start_date || "").slice(0, 4)}` : "desta programação"} voltam a falar em outros congressos nos próximos 12 meses — relação que continua depois do evento.</> });
  if (x.c.state) why.push({ s: "SUS", t: <>{ufName(x.c.state)} concentra <b>{Math.round(x.ufShare * 100)}%</b> do volume nacional{ufG != null ? <> e variou <b>{pct(ufG)}</b> em 12 meses</> : null}.</> });
  if (x.overlap.length) why.push({ s: "Congressos", t: <>Atenção: divide a janela com <b>{x.overlap[0].name}</b>{x.overlap.length > 1 ? ` e mais ${x.overlap.length - 1}` : ""}.</> });
  const v = Number(String(inv).replace(/\D/g, "")) || 0;
  const per = (n: number) => (n ? brl(v / n) : "—");
  return (
    <>
      <div className="lo-why">
        <div className="ix-box-h"><span className="lo-spark" />{x.future ? "Por que estar neste congresso" : "O que esta edição mostrou"}</div>
        {why.length ? why.map((w, i) => <div key={i} className="lo-why-r"><i style={{ background: SRC_COLOR[w.s] }} /><span>{w.t}</span><u title={SRC_HINT[w.s]}>{SRC_LABEL[w.s]}</u></div>) : <p className="ix-empty">Os cruzamentos aparecem quando a programação (desta ou da última edição) for lida.</p>}
      </div>
      {x.future && x.base ? <div className="ix-box lo-sim">
        <div className="ix-box-h">Simulação de investimento</div>
        <p className="lo-sim-ask">Quanto custaria estar neste congresso (cota, estande ou ação)? Escolha um valor ou digite.</p>
        <div className="lo-sim-chips">{[30000, 60000, 120000, 250000, 500000].map((n) => <button key={n} className={Number(String(inv).replace(/\D/g, "")) === n ? "on" : ""} onClick={() => setInv(String(n))}>{brl(n)}</button>)}</div>
        <div className="lo-sim-in"><span>R$</span><input type="text" inputMode="numeric" autoComplete="off" aria-label="Valor do investimento em reais" placeholder="ou digite o valor" value={inv ? Number(String(inv).replace(/\D/g, "") || 0).toLocaleString("pt-BR") : ""} onChange={(e) => setInv(e.target.value.replace(/\D/g, "").slice(0, 10))} /></div>
        {v ? (
          <div className="lo-sim-out">
            {x.reachHosp.length ? <span><b>{per(x.reachHosp.length)}</b>por hospital alcançado<small>{brl(v)} ÷ {x.reachHosp.length} hospita{x.reachHosp.length === 1 ? "l" : "is"}</small></span> : null}
            {x.reachShare ? <span><b>{per(x.reachShare * 100)}</b>por 1 ponto do volume SUS<small>{brl(v)} ÷ {(x.reachShare * 100).toFixed(1).replace(".", ",")} pontos</small></span> : null}
            {x.inCnes ? <span><b>{per(x.inCnes)}</b>por especialista com vínculo hospitalar<small>{brl(v)} ÷ {x.inCnes} especialista{x.inCnes === 1 ? "" : "s"}</small></span> : null}
            {x.famTalks ? <span><b>{per(x.famTalks)}</b>por palestra do tema<small>{brl(v)} ÷ {x.famTalks} palestra{x.famTalks === 1 ? "" : "s"}</small></span> : null}
          </div>
        ) : <p className="ix-note">{x.prevBase ? `Alcance estimado pela programação de ${(x.base?.start_date || "").slice(0, 4)}. ` : ""}Digite o valor e compare o custo por alcance entre congressos. Simulação informativa, calculada aqui e não gravada.</p>}
      </div> : null}
      <div className="ix-box">
        <div className="ix-box-h">Quem palestra e onde atua{x.prevBase ? ` · programação de ${(x.base?.start_date || "").slice(0, 4)} (realizada)` : ""}</div>
        {rows.length ? (
          <div className="lo-net">
            <div className="lo-net-h"><span>Palestrante</span><span>Onde atua</span><span>O hospital no mercado</span><span>Outros congressos</span></div>
            {(all ? rows : rows.slice(0, 12)).map((r) => {
              const f = hospFacts(lo, r.cn.sort((a, b) => (lo.hospitals.find((h) => h.cnes === b)?.q12 || 0) - (lo.hospitals.find((h) => h.cnes === a)?.q12 || 0))[0]);
              return (
                <div key={r.pid} className="lo-net-r">
                  <a onClick={() => nav.go(THEMES[ls.area] ? "perfis" : "medicos", r.pid)}><b>{r.name}</b>{r.famHere ? <small>{r.famHere} palestra{r.famHere === 1 ? "" : "s"} do tema</small> : null}</a>
                  <a onClick={() => f.h && nav.go("hospitais", f.h.cnes)}>{f.h?.name || "Estabelecimento CNES"}<small>{f.h?.city ? `${f.h.city}/${f.h.uf}` : ""}{r.cn.length > 1 ? ` · +${r.cn.length - 1}` : ""}</small></a>
                  <FactChips f={f} />
                  <span>{r.nextOther ? <a onClick={() => nav.go("eventos", r.nextOther!.congress_id)}>{r.nextOther.c.name}<small>{fmtD(r.nextOther.c.start_date)}</small></a> : <small className="lo-dim">{r.others ? `${r.others} outro${r.others === 1 ? "" : "s"} (realizados)` : "—"}</small>}</span>
                </div>
              );
            })}
            {rows.length > 12 ? <button className="lo-more" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver os ${rows.length} (A–Z)`}</button> : null}
          </div>
        ) : <p className="ix-empty">Nenhum palestrante desta programação ligado ao cadastro de hospitais ainda.</p>}
        <p className="ix-note">Fatos públicos em ordem A–Z: programação do congresso, cadastro do CNES, SIH/SUS, PNCP e ClinicalTrials.gov. Ligação palestrante ↔ hospital feita automaticamente por nome e especialidade (pode conter erro). Sem nota ou ranking de médicos.</p>
      </div>
    </>
  );
}

/** Hospital: onde encontrar os especialistas desta conta (palcos passados e futuros). */
function HospitalStages({ ls, lo, h, nav }: { ls: LS; lo: LO; h: Hospital; nav: Nav }) {
  const I = useIntel(ls);
  const spk = new Set((lo.linksBy.byCnes.get(h.cnes) || []).map((l) => l.person_id));
  if (!spk.size) return null;
  const t = today(), ago24 = new Date(Date.parse(t) - 730 * 864e5).toISOString().slice(0, 10);
  const famRe = lo.fam?.talk;
  const by = new Map<string, { c: any; p: Set<string>; fam: number }>();
  for (const a of I.talks as unknown as TalkX[]) {
    if (!spk.has(a.person_id) || (a.c.start_date || "") < ago24) continue;
    const v = by.get(a.congress_id) || { c: a.c, p: new Set(), fam: 0 };
    v.p.add(a.person_id); if (famRe && talkOf(lo.fam, a.talk, a.session)) v.fam++;
    by.set(a.congress_id, v);
  }
  const list = [...by.values()].sort((a, b) => Number((b.c.start_date || "") >= t) - Number((a.c.start_date || "") >= t) || (b.c.start_date || "").localeCompare(a.c.start_date || ""));
  if (!list.length) return null;
  return (
    <div className="ix-box">
      <div className="ix-box-h">Congressos onde a equipe desta conta palestra</div>
      {list.slice(0, 8).map((x) => (
        <a key={x.c.id} className="ix-li lo-stage" onClick={() => nav.go("eventos", x.c.id)}>
          <b>{x.c.name}</b>
          <small>{(x.c.start_date || "") > t ? "Próxima edição · " : (x.c.end_date || x.c.start_date || "") >= t ? "Acontecendo agora · " : "Realizado · "}{fmtRange(x.c.start_date, x.c.end_date)} · {x.p.size} especialista{x.p.size === 1 ? "" : "s"} deste hospital{x.fam ? ` · ${x.fam} palestra${x.fam === 1 ? "" : "s"} sobre ${lo.fam?.short.toLowerCase()}` : ""}</small>
        </a>
      ))}
      <p className="ix-note">Onde a indústria encontra o corpo clínico desta conta. Fonte: programações públicas × cadastro do CNES.</p>
    </div>
  );
}

/* ───────────── 10. Congressos estratégicos (o coração da Lonora) ───────────── */
const fmtD = (d?: string | null) => (d ? new Date(d + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "") : "—");
function ScoreRing({ v, size = 64 }: { v: number; size?: number }) {
  const r = size / 2 - 3, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="lo-ring" aria-label={`${v} de 100`}>
      <circle cx={size / 2} cy={size / 2} r={r} className="bg" />
      <circle cx={size / 2} cy={size / 2} r={r} className="fg" strokeDasharray={`${(v / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle">{v}</text>
    </svg>
  );
}
function PillarBars({ x }: { x: CI }) {
  return <span className="lo-pb">{x.pillars.map((p) => <i key={p.k} title={`${p.k}: ${p.pts}/${p.max} · ${p.fact}`}><em style={{ width: `${(p.pts / p.max) * 100}%` }} /></i>)}</span>;
}
/** Vitrine do Radar: os congressos estratégicos à frente. */
function StrategicStrip({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ci = useCI(ls, lo);
  const list = ci.filter((x) => x.future && (x.daysTo ?? 999) <= 365).sort((a, b) => Number(a.partial) - Number(b.partial) || b.score - a.score).slice(0, 4);
  if (!list.length) return null;
  return (
    <section className="lo-detect">
      <div className="lo-detect-h"><h2><span className="lo-spark" />Congressos estratégicos</h2><p>Os próximos 12 meses medidos pelo que importa para {lo.fam?.short.toLowerCase()}.</p><button className="lo-more" onClick={() => nav.go("eventos")}>Ver todos →</button></div>
      <div className="lo-cg-grid">
        {list.map((x) => (
          <button key={x.c.id} className="lo-cg" onClick={() => nav.go("eventos", x.c.id)}>
            <div className="lo-cg-top"><span className="lo-cg-date"><b>{x.predicted ? new Date(x.c.start_date! + "T12:00:00").toLocaleDateString("pt-BR", { month: "short", year: "numeric" }) : fmtD(x.c.start_date)}</b><small>{x.predicted ? "data prevista" : `em ${x.daysTo} dias`}</small></span><ScoreRing v={x.score} size={52} /></div>
            <b className="lo-cg-n">{x.c.name}</b>
            <small className="lo-cg-l">{[x.c.city, x.c.state].filter(Boolean).join("/") || "Local a confirmar"}</small>
            <EdBadge x={x} />
            <PillarBars x={x} />
            <small className="lo-cg-f">{[...x.pillars].sort((a, b) => b.pts / b.max - a.pts / a.max)[0].fact}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

export function LoEvents({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ci = useCI(ls, lo);
  const [when, setWhen] = useState<"prox" | "real">("prox"), [uf, setUf] = useState(""), [cmp, setCmp] = useState<string[]>([]);
  const t = today();
  const list = useMemo(() => ci.filter((x) => (when === "prox" ? x.future && (x.daysTo ?? 999) <= 400 : !x.future && x.c.start_date! >= new Date(Date.parse(t) - 730 * 864e5).toISOString().slice(0, 10)) && (!uf || x.c.state === uf))
    .sort((a, b) => Number(a.partial) - Number(b.partial) || b.score - a.score), [ci, when, uf, t]);
  const tcount = useMemo(() => { const m = new Map<string, number>(); for (const a of ls.apps) m.set(a.congress_id, (m.get(a.congress_id) || 0) + 1); return m; }, [ls.apps]);
  if (!lo.ready) return <Wait lo={lo} />;
  const sel = ci.find((x) => x.c.id === nav.sel) || list[0];
  const ufs = [...new Set(ci.map((x) => x.c.state).filter(Boolean) as string[])].sort();
  const toggle = (id: string) => setCmp((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id].slice(-3)));
  const comp = cmp.map((id) => ci.find((x) => x.c.id === id)).filter(Boolean) as CI[];
  const hBy = new Map(lo.hospitals.map((h) => [h.cnes, h]));
  return (
    <div className="page fade-in lx-page-fill">
      <Head ls={ls} lo={lo} title="Congressos estratégicos" sub={<>Índice do evento de 0 a 100 para {lo.fam?.short.toLowerCase()}: porte, aderência ao tema, alcance no mercado e território. <b>Medido</b> quando a programação da edição já saiu; <b>estimado</b> pela edição anterior enquanto ela não sai. Edições <b>previstas</b> têm data estimada pelo padrão da marca.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Congressos estratégicos · ${lo.fam?.short}`, ["Congresso", "Início", "Cidade", "UF", "Índice", ...ci[0]?.pillars.map((p) => p.k) || [], "Base do índice", "Fatos"], list.map((x) => [x.c.name, x.c.start_date, x.c.city, x.c.state, x.score, ...x.pillars.map((p) => p.pts), x.base ? (x.prevBase ? `edição ${(x.base.start_date || "").slice(0, 4)}` : "esta edição") : "sem programação (só território)", x.pillars.map((p) => p.fact).join(" | ")]))} />} />
      <div className="lx-bar">
        <div className="lx-filters">
          <div className="seg"><button className={when === "prox" ? "on" : ""} onClick={() => setWhen("prox")}>Próximos e previstos</button><button className={when === "real" ? "on" : ""} onClick={() => setWhen("real")}>Realizados (2 anos)</button></div>
          <select className="lx-select" value={uf} onChange={(e) => setUf(e.target.value)}><option value="">Todo o Brasil</option>{ufs.map((u) => <option key={u} value={u}>{ufName(u)}</option>)}</select>
          {cmp.length ? <button className="lo-cmp-btn" onClick={() => setCmp([])}>Comparando {cmp.length} · limpar</button> : <span className="lo-dim" style={{ fontSize: 12 }}>Marque até 3 para comparar · o alcance adicional segue a ordem em que você marca</span>}
        </div>
      </div>
      {comp.length >= 2 ? (
        <div className="ix-box lo-cmp">
          <div className="ix-box-h">Comparação lado a lado</div>
          <div className="lo-cmp-grid" style={{ gridTemplateColumns: `150px repeat(${comp.length}, minmax(0, 1fr))` }}>
            <span />{comp.map((x) => <b key={x.c.id} className="lo-cmp-h">{x.c.name}<small>{x.predicted ? "data prevista" : fmtD(x.c.start_date)} · {x.c.city || "—"}/{x.c.state || "—"}</small><EdBadge x={x} /></b>)}
            <span className="lo-cmp-k">Índice</span>{comp.map((x) => <span key={x.c.id}>{x.partial ? <b className="na">—</b> : <ScoreRing v={x.score} size={44} />}</span>)}
            <span className="lo-cmp-k">Alcance adicional</span>{(() => {
              // quanto de rede NOVA cada congresso traz sobre os anteriores da comparação (hospitais já alcançados não contam de novo)
              const tot = lo.hospitals.reduce((a, h) => a + h.q12, 0) || 1, seen = new Set<string>();
              return comp.map((x, i) => {
                const extra = x.reachHosp.filter((c) => !seen.has(c)); const vol = extra.reduce((a, c) => a + (hBy.get(c)?.q12 || 0), 0);
                x.reachHosp.forEach((c) => seen.add(c));
                return <span key={x.c.id + "ad"} className="lo-cmp-v"><b>{i ? "+" : ""}{Math.round((vol / tot) * 1000) / 10}%<small> do volume</small></b>{i ? `${extra.length} hospita${extra.length === 1 ? "l novo" : "is novos"} além dos congressos à esquerda` : `${x.reachHosp.length} hospitais (base da comparação)`}</span>;
              });
            })()}
            {comp[0].pillars.map((p, i) => [<span key={p.k} className="lo-cmp-k">{p.k}</span>, ...comp.map((x) => <span key={x.c.id + p.k} className="lo-cmp-v"><b>{x.pillars[i].pts}<small>/{p.max}</small></b>{x.pillars[i].fact}</span>)])}
          </div>
        </div>
      ) : null}
      <div className="lx-md ix-md">
        <div className="lx-md-list"><div className="lx-md-scroll">
          {list.map((x) => (
            <div key={x.c.id} className={`lx-doc lo-ev ${x.c.id === sel?.c.id ? "on" : ""}`} role="button" tabIndex={0} onClick={() => nav.go("eventos", x.c.id)}>
              <span className={`lo-ev-d ${x.predicted ? "pred" : ""}`}><b>{x.predicted ? "~" : (x.c.start_date || "").slice(8, 10)}</b><small>{["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number((x.c.start_date || "").slice(5, 7)) - 1]}{x.c.start_date!.slice(0, 4) !== today().slice(0, 4) ? ` ${x.c.start_date!.slice(2, 4)}` : ""}</small></span>
              <span className="lx-doc-n">{x.c.name}<small>{x.predicted ? "Edição prevista · " : ""}{[x.c.city, x.c.state].filter(Boolean).join("/") || "Local a confirmar"}</small><small className={`lo-ev-basis ${x.prevBase ? "e" : x.base ? "m" : ""}`}>{x.partial ? "programação ainda não publicada" : x.prevBase ? `estimado pela programação de ${(x.base!.start_date || "").slice(0, 4)}` : "medido pela programação desta edição"}</small></span>
              <span className="lo-ev-s">{x.partial ? <b className="na" title="Sem programação ainda: não dá para medir porte, tema e alcance. Não significa baixa relevância.">—</b> : <b>{x.score}</b>}<label onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={cmp.includes(x.c.id)} onChange={() => toggle(x.c.id)} />comparar</label></span>
            </div>
          ))}
          {!list.length ? <div className="lx-empty">Nenhum congresso com esses filtros.</div> : null}
        </div></div>
        <div className="lx-md-detail">
          {!sel ? <div className="lx-empty">Escolha um congresso.</div> : (
            <div className="lx-md-scroll">
              <div className="lo-ev-head">
                <div>
                  <span className="lx-eyebrow">{sel.predicted ? `Edição prevista · por volta de ${new Date(sel.c.start_date! + "T12:00:00").toLocaleDateString("pt-BR", { month: "long", year: "numeric" })} · ${sel.predicted.basis}` : <>{sel.status === "acontecendo" ? "Acontecendo agora" : sel.future ? (sel.daysTo === 1 ? "Amanhã" : `Em ${sel.daysTo} dias`) : "Realizado"} · {fmtRange(sel.c.start_date, sel.c.end_date)}</>}</span>
                  <h2>{sel.c.name}</h2>
                  <EdBadge x={sel} big />
                  <p className="lo-city">{[sel.c.venue, sel.c.city, sel.c.state && ufName(sel.c.state) !== sel.c.city ? ufName(sel.c.state) : null].filter(Boolean).join(" · ") || "Local a confirmar"}{sel.predicted ? " · local da última edição" : ""}</p>
                  <div className="lo-links"><a className="lo-link" onClick={() => { document.body.classList.add("print-ev"); setTimeout(() => { window.print(); document.body.classList.remove("print-ev"); }, 60); }}>Exportar PDF</a>{safeHref(sel.c.official_url) ? <a className="lo-link" href={safeHref(sel.c.official_url)} target="_blank" rel="noreferrer">Site oficial ↗</a> : null}{!sel.predicted ? <SaveBtn kind="congresso" refId={sel.c.id} label={sel.c.name} /> : null}</div>
                </div>
                <div className="lo-ev-score"><ScoreRing v={sel.score} size={92} /><small>{sel.prevBase ? "Índice estimado" : sel.base ? "Índice medido" : "Índice parcial (só território)"} para {lo.fam?.short.toLowerCase()}</small></div>
              </div>
              <Verdict src={["SUS", "CNES", "Congressos"]}
                fact={!sel.base ? <>Índice <b>{sel.score}</b> de 100, só pelo território: {sel.c.state ? <>{sel.c.state} concentra <b>{Math.round(sel.ufShare * 100)}%</b> dos {lo.fam?.proc} do SUS</> : "estado não informado"}. {sel.future ? "A programação ainda não foi publicada." : "A programação desta edição não foi lida."}</> : <>{sel.prevBase ? <>Índice estimado <b>{sel.score}</b>, calculado com a programação da edição de <b>{(sel.base!.start_date || "").slice(0, 4)}</b> (realizada){sel.baseGap ? ` — ${sel.baseGap} sem programação na base` : ""}: </> : <>Índice <b>{sel.score}</b> de 100, calculado com a programação desta edição: </>}palestrantes em <b>{sel.reachHosp.length} hospitais</b> que somam <b>{Math.round(sel.reachShare * 100)}%</b> dos {lo.fam?.proc} do SUS; <b>{sel.famTalks}</b> palestra{sel.famTalks === 1 ? "" : "s"} sobre {lo.fam?.short.toLowerCase()}.</>}
                means={!sel.base ? <>Sem programação, porte, tema e alcance ainda não podem ser medidos — isso não indica baixa relevância. O índice completo sai quando a programação for lida.</> : sel.score >= 70 ? <>Congresso de alto alcance para {lo.fam?.short.toLowerCase()}: especialistas dos hospitais de maior volume estão nesta programação.</> : sel.score >= 50 ? <>Alcance relevante, porém parcial: vale pelo território ou pelo tema, não pelo mercado inteiro.</> : <>Alcance limitado para {lo.fam?.short.toLowerCase()}: o tema ou os hospitais desta programação pesam pouco no mercado.</>}
                next={<>{sel.future && !(sel.base && !sel.prevBase) ? "Quando a programação desta edição sair, a Lonora recalcula o índice com ela. " : ""}{sel.future ? "Compare" : "Use como referência e compare"} o custo por alcance na simulação abaixo e com outros congressos (até três).{sel.overlap.length ? <> Atenção à data: coincide com {sel.overlap[0].name}.</> : null}</>} />
              <div className="lo-ev-pillars">
                {sel.pillars.map((p) => <div key={p.k}><span><em>{p.k}</em><b>{p.pts}<small>/{p.max}</small></b></span><i><u style={{ width: `${(p.pts / p.max) * 100}%` }} /></i><p>{p.fact}</p></div>)}
              </div>
              {sel.base ? <div className="lo-rings">
                <ShareRing v={sel.reachShare} label="Volume SUS onde os palestrantes atuam" sub={`${sel.reachHosp.length} hospitais${sel.prevBase ? ` · programação ${(sel.base!.start_date || "").slice(0, 4)}` : ""}`} />
                <ShareRing v={sel.famShare} label={`Programação sobre ${lo.fam?.short.toLowerCase()}`} sub={`${sel.famTalks} de ${sel.talks} palestras${sel.prevBase ? ` · ${(sel.base!.start_date || "").slice(0, 4)}` : ""}`} />
                <ShareRing v={sel.speakers ? sel.inCnes / sel.speakers : 0} label="Palestrantes com vínculo hospitalar" sub={`${sel.inCnes} de ${sel.speakers}${sel.prevBase ? ` · ${(sel.base!.start_date || "").slice(0, 4)}` : ""}`} />
                <ShareRing v={sel.ufShare} label={`Peso de ${sel.c.state ? ufName(sel.c.state) : "—"}`} sub={`no volume SUS de ${lo.fam?.short.toLowerCase()}`} />
              </div> : <div className="lo-rings one"><ShareRing v={sel.ufShare} label={`Peso de ${sel.c.state ? ufName(sel.c.state) : "—"}`} sub={`no volume SUS de ${lo.fam?.short.toLowerCase()}`} /></div>}
              <CongressCross ls={ls} lo={lo} x={sel} nav={nav} />
              {sel.prevBase ? <p className="ix-note">Esta edição ainda não publicou a programação: porte, tema e alcance medidos pela edição de {(sel.base!.start_date || "").slice(0, 4)} da mesma marca{sel.baseGap ? ` (edições de ${sel.baseGap} sem programação na base)` : ""}.</p> : null}
              <div className="ix-grid2">
                <div className="ix-box">
                  <div className="ix-box-h">Onde atuam os palestrantes{sel.prevBase ? ` da edição de ${(sel.base!.start_date || "").slice(0, 4)}` : ""} · instituições</div>
                  {sel.reachHosp.slice(0, 8).map((c) => { const h = hBy.get(c)!; return <a key={c} className="ix-row ix-click lo-hrow" onClick={() => nav.go("hospitais", c)}><span><b>{h.name}</b><small>{h.city}/{h.uf}</small></span><Bar v={h.q12} max={hBy.get(sel.reachHosp[0])!.q12} /><b>{fmtN(h.q12)}</b></a>; })}
                  {!sel.reachHosp.length ? <p className="ix-empty">{sel.inCnes ? `${sel.inCnes} palestrantes no CNES, em hospitais sem volume de ${lo.fam?.short.toLowerCase()}.` : "Palestrantes ainda não ligados ao cadastro dos hospitais."}</p> : null}
                  <p className="ix-note">Instituições (CNES) e volume SUS de {lo.fam?.proc} em 12 meses. Sem nomes de médicos nem avaliação de pessoas.</p>
                </div>
                <div className="ix-box">
                  <div className="ix-box-h">Evolução da marca</div>
                  {(() => { const eds = sel.editions.filter((e) => (tcount.get(e.id) || 0) > 0); return eds.length >= 2 ? <LineChart values={eds.map((e) => tcount.get(e.id) || 0)} labels={eds.map((e) => (e.start_date || "").slice(0, 4))} height={120} head={<div className="lo-line-head"><b>{sel.editions.length}</b><small>edições na base · palestras por edição</small></div>} /> : <p className="ix-empty">{sel.editions.length} edição{sel.editions.length === 1 ? "" : "ões"} na base; a evolução aparece com 2 programações lidas.</p>; })()}
                  {sel.overlap.length ? <><div className="ix-box-h" style={{ marginTop: 14 }}>Na mesma janela</div>{sel.overlap.slice(0, 4).map((o) => <a key={o.id} className="ix-li" onClick={() => nav.go("eventos", o.id)}><b>{o.name}</b><small>{fmtRange(o.start_date, o.end_date)} · {o.city || "—"}/{o.state || "—"}</small></a>)}</> : null}
                </div>
              </div>
              {sel.c.state ? <Pulse lo={lo} uf={sel.c.state} compact /> : null}
            </div>
          )}
        </div>
      </div>
      <Src>Índice do evento (0–100): porte 25 · aderência ao tema 30 · alcance no mercado 30 · território 15. Regras fixas, sem IA, com o fato de cada ponto. Base: programações públicas, CNES e SIH/SUS. Não avalia pessoas.</Src>
    </div>
  );
}


/* ───────────── 11. Boletim de Inteligência (edição semanal numerada) ───────────── */
export function LoBulletin({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const [i, setI] = useState(0);
  if (!lo.ready) return <Wait lo={lo} />;
  const ed = lo.digests[i];
  const st = ed?.stats || {};
  const top: Insight[] = (ed?.items?.top || []).map((x: any) => ({ ...x, w: 0 }));
  const cg: { id: string; name: string; start: string; uf: string; score: number; status?: string; base?: string | null }[] = ed?.items?.congressos || [];
  const wk = ed ? new Date(ed.week_start + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }) : "";
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Boletim de Inteligência" sub="Toda segunda a edição da semana é congelada: o que nasceu, o que mudou e os congressos que importam. As edições anteriores ficam no arquivo." right={ed ? <button className="lx-xls no-print" onClick={() => window.print()}><span className="lx-kind" style={{ background: "#0e1116" }}>PDF</span>Baixar edição</button> : null} />
      {!ed ? <div className="lo-empty"><b>A primeira edição sai no próximo ciclo do motor de sinais.</b><span>Os sinais são recalculados todo dia; a edição da semana congela na primeira execução de cada semana.</span></div> : (
        <>
          {lo.digests.length > 1 ? <div className="lo-lens no-print">{lo.digests.map((d, k) => <button key={d.id} className={k === i ? "on" : ""} onClick={() => setI(k)}>Nº {d.edition} · {new Date(d.week_start + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</button>)}</div> : null}
          <section className="lo-bull">
            <div className="lo-bull-cover">
              <span className="lo-pulse-l">Lonora · Boletim de Inteligência</span>
              <h2>Edição nº {ed.edition}</h2>
              <p>{lo.fam?.label} · semana de {wk}</p>
            </div>
            <div className="lo-bull-n">
              <span><b>{fmtN(st.ativos || 0)}</b>sinais ativos</span>
              <span><b>{fmtN(st.novos || 0)}</b>novos na semana</span>
              <span><b>{fmtN(st.encerrados || 0)}</b>encerrados</span>
              <span><b>{fmtN(st.q12 || 0)}</b>{lo.fam?.proc} em 12 meses</span>
              <span><b>{fmtN(st.palestras_tema || 0)}</b>palestras do tema nas programações</span>
              <span><b>{fmtN(st.editais || 0)}</b>editais públicos</span>
            </div>
          </section>
          <h2 className="lo-h2">Os sinais da semana</h2>
          <div className="lo-ins-grid">{top.map((x) => <InsightCard key={x.id} x={x} nav={nav} detail />)}</div>
          {cg.length ? (
            <>
              <h2 className="lo-h2">Congressos estratégicos da edição</h2>
              <div className="lo-cg-grid">{cg.map((c) => <button key={c.id} className="lo-cg" onClick={() => nav.go("eventos", c.id)}><div className="lo-cg-top"><span className="lo-cg-date"><b>{c.status === "prevista" ? `~${new Date(c.start + "T12:00:00").toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }).replace(". de ", "/").replace(".", "")}` : fmtD(c.start)}</b><small>{c.uf || "—"}</small></span><ScoreRing v={c.score} size={52} /></div><b className="lo-cg-n">{c.name}</b><small className="lo-cg-l">{c.status === "prevista" ? "edição prevista · " : ""}{c.base === undefined ? "" : c.base ? `índice estimado pela programação de ${c.base}` : "índice medido pela programação desta edição"}</small></button>)}</div>
            </>
          ) : null}
          <Src>Edição gerada automaticamente pelo motor de sinais (regras fixas, sem IA) em {new Date(ed.created_at).toLocaleString("pt-BR")}. Os números são a foto daquele dia.</Src>
        </>
      )}
    </div>
  );
}

/* ═════════════ Briefing executivo · recorte por perfil · conclusões ═════════════ */
export type Perfil = "vendas" | "marketing" | "inteligencia" | "direcao";
export const PERFIS: Record<Perfil, { l: string; d: string; order: ("congressos" | "contas" | "territorio")[] }> = {
  vendas: { l: "Vendas e relacionamento", d: "Contas-chave da minha região", order: ["contas", "territorio", "congressos"] },
  marketing: { l: "Marketing e produto", d: "Onde estar e quanto investir em congressos", order: ["congressos", "contas", "territorio"] },
  inteligencia: { l: "Inteligência de mercado", d: "Como o mercado se move, e onde", order: ["territorio", "congressos", "contas"] },
  direcao: { l: "Direção comercial", d: "Crescimento e cobertura do território", order: ["territorio", "contas", "congressos"] },
};
export type Canal = "licitacao" | "distribuidor" | "privado" | "misto";
export const CANAIS: Record<Canal, { l: string; d: string; w: [number, number, number, number] }> = {
  licitacao: { l: "Licitação pública", d: "Pregões e atas de registro de preço", w: [40, 20, 25, 15] },
  misto: { l: "Público e privado", d: "Parte por licitação, parte por contrato", w: [40, 25, 15, 20] },
  distribuidor: { l: "Distribuidores", d: "Venda por parceiros regionais", w: [45, 30, 5, 20] },
  privado: { l: "Hospitais privados", d: "Contratos diretos, pouco edital", w: [50, 30, 0, 20] },
};
export type Prefs = { perfil: Perfil; ufs: string[]; tour?: boolean; canal?: Canal };
const prefsKey = (email?: string | null) => `lonora.prefs.${email || "dono"}`;
export function usePrefs() {
  const { me } = useMe();
  const key = prefsKey(me?.user.email);
  const [p, setP] = useState<Prefs | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { try { const r = localStorage.getItem(key); setP(r ? JSON.parse(r) : null); } catch { setP(null); } setLoaded(true); }, [key]);
  const save = (x: Prefs) => { setP(x); try { localStorage.setItem(key, JSON.stringify(x)); } catch {} };
  return { prefs: p, loaded, save };
}

/** Tese de uma conta em uma linha (fatos com fonte; sem recomendação comercial). */
function thesisOf(lo: LO, h: Hospital, pctl?: number): { t: string; s: SrcK[] } {
  const f = hospFacts(lo, h.cnes);
  const parts: { t: string; s: SrcK }[] = [];
  if (f.open.length) parts.push({ t: `edital público aberto com ${lo.fam?.device}`, s: "PNCP" });
  if (h.growth != null && h.growth >= 0.2) parts.push({ t: `volume ${pct(h.growth)} em 12 meses`, s: "SUS" });
  const spk = (lo.linksBy.byCnes.get(h.cnes) || []).length;
  if (spk) parts.push({ t: `${spk} especialista${spk === 1 ? "" : "s"} da casa ${spk === 1 ? "palestra" : "palestram"} em congressos da área`, s: "Congressos" });
  if (f.trials.length) parts.push({ t: `centro de ${f.trials.length} estudo${f.trials.length === 1 ? "" : "s"} clínico${f.trials.length === 1 ? "" : "s"} ativo${f.trials.length === 1 ? "" : "s"}`, s: "Estudos" });
  if (f.habs.length && f.eq) parts.push({ t: "habilitado e equipado para a família", s: "CNES" });
  if (parts.length < 2 && pctl != null && h.q12) parts.push(1 - pctl <= 0.25 ? { t: `entre os ${Math.max(1, Math.round((1 - pctl) * 100))}% maiores volumes de ${lo.fam?.proc} do SUS`, s: "SUS" } : { t: `${fmtN(h.q12)} ${lo.fam?.proc} pelo SUS em 12 meses`, s: "SUS" });
  const top = parts.slice(0, 2);
  return { t: top.length ? cap1(top.map((x) => x.t).join(" · ")) : `${fmtN(h.q12)} ${lo.fam?.proc} no SUS em 12 meses`, s: [...new Set(top.map((x) => x.s))] };
}

/** Conclusão no topo de cada tela: o fato, o que significa, o próximo passo (decisão sempre do cliente). */
function Verdict({ fact, means, next, src }: { fact: React.ReactNode; means: React.ReactNode; next: React.ReactNode; src?: SrcK[] }) {
  return (
    <div className="lo-verdict">
      <div className="lo-verdict-h"><span className="lo-spark" />Conclusão{src?.length ? <span className="lo-verdict-src">{src.map((s) => <i key={s} title={SRC_HINT[s]} style={{ background: SRC_COLOR[s] }} />)}</span> : null}</div>
      <div className="lo-verdict-r"><em>O fato</em><p>{fact}</p></div>
      <div className="lo-verdict-r"><em>O que significa</em><p>{means}</p></div>
      <div className="lo-verdict-r"><em>Próximo passo</em><p>{next}</p></div>
    </div>
  );
}

function useTerritory(lo: LO, S: ReturnType<typeof useSignals>) {
  return useMemo(() => {
    const by = new Map<string, { uf: string; q12: number; qprev: number }>();
    for (const h of lo.hospitals) { if (!h.uf) continue; const v = by.get(h.uf) || { uf: h.uf, q12: 0, qprev: 0 }; v.q12 += h.q12; v.qprev += h.qprev; by.set(h.uf, v); }
    const tot = [...by.values()].reduce((a, x) => a + x.q12, 0) || 1, totPrev = [...by.values()].reduce((a, x) => a + x.qprev, 0);
    const rows = [...by.values()].map((x) => ({ ...x, g: lo.full && x.qprev >= MIN_PREV ? (x.q12 - x.qprev) / x.qprev : null, share: x.q12 / tot, next: (S.nextByUf.get(x.uf) || []).length }));
    return { rows, tot, totPrev, g: lo.full && totPrev ? (tot - totPrev) / totPrev : null };
  }, [lo, S]);
}

/** Página de entrada: briefing executivo numerado, com três conclusões na ordem do perfil. */
export function LoBriefing({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const S = useSignals(ls, lo);
  const ci = useCI(ls, lo);
  const T = useTerritory(lo, S);
  const { me } = useMe();
  const { prefs, loaded, save } = usePrefs();
  const [edit, setEdit] = useState(false);
  if (!lo.ready) return <Wait lo={lo} />;
  const p: Prefs = prefs || { perfil: "marketing", ufs: [] };
  const inT = (uf?: string | null) => !p.ufs.length || (!!uf && p.ufs.includes(uf));
  const qs = lo.hospitals.map((h) => h.q12).filter((x) => x > 0).sort((a, b) => a - b);
  const pctl = (q: number) => { let i = 0; while (i < qs.length && qs[i] < q) i++; return qs.length ? i / qs.length : 0; };
  const fut = ci.filter((x) => x.future && x.score > 0 && (x.daysTo ?? 999) <= 365).sort((a, b) => b.score - a.score).slice(0, 3);
  // "maior alcance" = maior fatia do volume SUS onde atuam os palestrantes (não o maior índice)
  // e com aderência mínima ao tema: alcance sem o tema na programação não serve (ex.: 1 palestra de coronária em 311)
  const byReach = ci.filter((x) => x.future && x.base && (x.daysTo ?? 999) <= 365 && x.famTalks >= 5 && x.famShare >= 0.03).sort((a, b) => b.reachShare - a.reachShare)[0];
  const contas = S.ranked.filter((r) => inT(r.h.uf)).slice(0, 5);
  // estados que mais crescem em %, só entre os que pesam no mercado (≥ 3% do volume nacional): sem exagero de base pequena
  const terr = T.rows.filter((r) => inT(r.uf) && r.g != null && (r.share >= 0.03 || p.ufs.length)).sort((a, b) => b.g! - a.g!).slice(0, 3);
  // recorte com menos de 3 estados: completa com a referência nacional (maiores altas entre os estados de peso), rotulada
  const ref = p.ufs.length && terr.length < 3 ? T.rows.filter((r) => !inT(r.uf) && r.g != null && r.share >= 0.03).sort((a, b) => b.g! - a.g!).slice(0, 4 - terr.length) : [];
  const recV = T.rows.filter((r) => inT(r.uf)).reduce((a, r) => a + r.q12, 0);
  const recSpec = p.ufs.length ? p.ufs.reduce((a, u) => a + (lo.peopleUF.get(u)?.n || 0), 0) : 0;
  const short = (n: string) => n.split(/\s[–—-]\s/)[0].trim();
  const ed = lo.digests[0]?.edition;
  const date = new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
  const proc = lo.fam?.proc || "procedimentos";
  const topUF = terr[0], topC = byReach;
  const scope = p.ufs.length ? (p.ufs.length <= 3 ? p.ufs.map(ufName).join(", ") : `${p.ufs.length} estados`) : "Brasil";
  const sec = {
    congressos: (
      <section key="c" className="lo-bf-sec">
        <div className="lo-bf-k">Congressos · onde estar nos próximos 12 meses</div>
        {topC ? <h3>{topC.c.name}{topC.predicted ? " (edição prevista)" : ""} é o congresso de maior alcance em {lo.fam?.short.toLowerCase()}: {topC.prevBase ? `na edição de ${(topC.base!.start_date || "").slice(0, 4)}, os palestrantes atuavam` : "os palestrantes atuam"} em hospitais com {Math.round(topC.reachShare * 100)}% dos {proc} do SUS.</h3> : <h3>Ainda sem programação suficiente para medir os próximos congressos desta família.</h3>}
        {topC ? <div className="lo-bf-rings">
          <ShareRing size={62} v={topC.reachShare} label="Volume SUS onde os palestrantes atuam" sub={`${topC.reachHosp.length} hospitais${topC.prevBase ? ` · programação ${(topC.base!.start_date || "").slice(0, 4)}` : ""}`} />
          <ShareRing size={62} v={topC.famShare} label={`Programação sobre ${lo.fam?.short.toLowerCase()}`} sub={`${topC.famTalks} de ${topC.talks} palestras`} />
        </div> : null}
        {fut.map((x) => (
          <a key={x.c.id} className="lo-bf-row" onClick={() => nav.go("eventos", x.c.id)}>
            <span className="lo-bf-n">{x.score}<small>{x.partial ? "parcial" : x.prevBase ? "estimado" : "medido"}</small></span>
            <span><b>{x.c.name}</b><small>{x.predicted ? "edição prevista · data estimada" : x.status === "acontecendo" ? "acontecendo agora" : `em ${x.daysTo} dias`}{x.c.state ? ` · ${ufName(x.c.state)}` : ""} · {x.prevBase ? `estimado pela programação de ${(x.base!.start_date || "").slice(0, 4)}: ` : x.base ? "programação publicada: " : ""}{x.reachHosp.length} hospitais alcançados · {x.famTalks} palestras do tema</small></span>
          </a>
        ))}
        <div className="lo-bf-src">Bases: produção SUS · hospitais e especialistas · programações · <a onClick={() => nav.go("eventos")}>Ver todos os congressos →</a></div>
      </section>
    ),
    contas: (
      <section key="a" className="lo-bf-sec">
        <div className="lo-bf-k">Contas-chave · {scope}</div>
        {contas[0] ? <h3>{contas[0].h.name} lidera: {decap1(thesisOf(lo, contas[0].h, pctl(contas[0].h.q12)).t)}.</h3> : <h3>Nenhuma conta com sinais no recorte escolhido.</h3>}
        {contas.length ? <div className="lo-bf-rings">
          <ShareRing size={62} v={contas.reduce((x, r) => x + r.h.q12, 0) / Math.max(1, recV)} label={`${contas.length} contas no volume ${p.ufs.length ? "do recorte" : "do Brasil"}`} sub={`${fmtN(contas.reduce((x, r) => x + r.h.q12, 0))} ${proc}`} />
          <ShareRing size={62} v={contas.filter((r) => (lo.linksBy.byCnes.get(r.h.cnes) || []).length).length / contas.length} label="Com especialistas que palestram" sub={`${contas.filter((r) => (lo.linksBy.byCnes.get(r.h.cnes) || []).length).length} de ${contas.length} contas`} />
        </div> : null}
        {contas.map((r) => { const th = thesisOf(lo, r.h, pctl(r.h.q12)); return (
          <a key={r.h.cnes} className="lo-bf-row" onClick={() => nav.go("hospitais", r.h.cnes)}>
            <span className="lo-bf-n">{r.total}<small>índice</small></span>
            <span><b>{r.h.name}</b><small>{r.h.city}/{r.h.uf} · {th.t}</small></span>
          </a>
        ); })}
        <div className="lo-bf-src">Bases: produção SUS · cadastro CNES · compras públicas · congressos · <a onClick={() => nav.go("hospitais")}>Ver todas as contas →</a></div>
      </section>
    ),
    territorio: (
      <section key="t" className="lo-bf-sec">
        <div className="lo-bf-k">Território · onde o mercado se move</div>
        {topUF ? <h3>{p.ufs.length ? (terr.length > 1 ? <>No seu recorte, {ufName(topUF.uf)} {topUF.g! >= 0 ? "é o que mais cresce" : "é o que menos cai"}: {pct(topUF.g!)} em 12 meses</> : <>{ufName(topUF.uf)}: {pct(topUF.g!)} em 12 meses{topUF.g! < 0 ? `, enquanto o Brasil faz ${pct(T.g)}` : ""}</>) : topUF.g! > 0 ? <>{ufName(topUF.uf)} é onde {proc} mais crescem entre os estados de peso: {pct(topUF.g!)} em 12 meses</> : <>Nenhum estado de peso em alta: {ufName(topUF.uf)} tem a menor queda ({pct(topUF.g!)})</>}{topUF.next ? `, com ${topUF.next} congresso${topUF.next === 1 ? "" : "s"} da especialidade previsto${topUF.next === 1 ? "" : "s"}` : ", sem congresso da especialidade previsto"}.</h3> : <h3>Série de 24 meses ainda incompleta para comparar estados.</h3>}
        <div className="lo-bf-rings">
          <ShareRing size={62} v={p.ufs.length ? recV / (T.tot || 1) : terr.reduce((a, r) => a + r.share, 0)} label={p.ufs.length ? `Recorte no volume do Brasil` : "Os 3 estados no volume do Brasil"} sub={`${fmtN(p.ufs.length ? recV : terr.reduce((a, r) => a + r.q12, 0))} ${proc}`} />
          {p.ufs.length && lo.peopleBR.n ? <ShareRing size={62} v={recSpec / lo.peopleBR.n} label={`Especialistas · ${scope}`} sub={`${fmtN(recSpec)} de ${fmtN(lo.peopleBR.n)} no Brasil`} /> : <ShareRing size={62} v={T.rows.filter((r) => r.g != null && r.g > 0).length / Math.max(1, T.rows.filter((r) => r.g != null).length)} label="Estados em alta" sub={`${T.rows.filter((r) => r.g != null && r.g > 0).length} de ${T.rows.filter((r) => r.g != null).length} com base de comparação`} />}
        </div>
        {terr.map((r) => (
          <a key={r.uf} className="lo-bf-row" onClick={() => nav.go("mapa", r.uf)}>
            <span className="lo-bf-n">{pct(r.g!)}<small>12 meses</small></span>
            <span><b>{ufName(r.uf)}</b><small>{fmtN(r.q12)} {proc} · {(r.share * 100).toFixed(1).replace(".", ",")}% do volume nacional · {r.next ? `${r.next} congresso${r.next === 1 ? "" : "s"} em 12 meses` : "sem congresso previsto"}</small></span>
          </a>
        ))}
        {ref.length ? <div className="lo-bf-sub-k">Referência nacional · maiores altas</div> : null}
        {ref.map((r) => (
          <a key={r.uf} className="lo-bf-row ref" onClick={() => nav.go("mapa", r.uf)}>
            <span className="lo-bf-n">{pct(r.g!)}<small>12 meses</small></span>
            <span><b>{ufName(r.uf)}</b><small>{fmtN(r.q12)} {proc} · {(r.share * 100).toFixed(1).replace(".", ",")}% do volume nacional</small></span>
          </a>
        ))}
        <div className="lo-bf-src">Bases: produção SUS · agenda de congressos · <a onClick={() => nav.go("mapa")}>Ver o território →</a></div>
      </section>
    ),
  };
  return (
    <div className="page fade-in lo-brief">
      {loaded && (!prefs || edit) ? <Onboarding initial={prefs} hospUFs={[...new Set(lo.hospitals.map((h) => h.uf).filter(Boolean) as string[])].sort()} onDone={(x) => { save(x); setEdit(false); }} onClose={prefs ? () => setEdit(false) : undefined} /> : null}
      <div className="lo-bf-cover">
        <Brain size={30} stroke={1.1} />
        <div className="lo-bf-cover-k">Briefing executivo{ed ? ` nº ${ed}` : ""}</div>
        <div className="lo-bf-cover-t">{lo.fam?.label}</div>
        <div className="lo-bf-cover-s">{date} · {scope}{me?.org?.name ? ` · preparado para ${me.org.name}` : ""}</div>
      </div>
      <div className="lo-bf-top">
        <div>
          <div className="lx-eyebrow lo-eyebrow">Briefing executivo{ed ? ` nº ${ed}` : ""} · {lo.fam?.label} · {date}</div>
          <h1 className="lo-bf-h1">{cap1(proc)} no SUS, Brasil: {T.g != null ? <><b>{pct(T.g)}</b> em 12 meses</> : <><b>{fmtN(T.tot)}</b> em 12 meses</>}.{topUF ? (p.ufs.length ? <> No seu recorte, <b>{ufName(topUF.uf)}</b>: {pct(topUF.g!)}.</> : topUF.g! > 0 ? <> Maior alta: <b>{ufName(topUF.uf)}</b> ({pct(topUF.g!)}).</> : null) : null}{topC ? <> Congresso de maior alcance: <b>{short(topC.c.name)}</b>{topC.predicted ? " (edição prevista)" : ""}.</> : null}</h1>
          <p className="lo-bf-sub">Recorte: {PERFIS[p.perfil].l} · {scope}. Três conclusões, cada uma com a sua base.</p>
        </div>
        <div className="lo-bf-actions">
          <button className="lo-btn-ghost" onClick={() => setEdit(true)}>Ajustar recorte</button>
          <button className="lo-btn" onClick={() => { document.body.classList.add("print-brief"); setTimeout(() => { window.print(); document.body.classList.remove("print-brief"); }, 60); }}>Exportar PDF</button>
        </div>
      </div>
      <FamilyPills />
      <div className="lo-bf-grid">{PERFIS[p.perfil].order.map((k) => sec[k])}</div>
      <p className="lo-bf-foot">Como a Lonora chega a essas conclusões: <a onClick={() => nav.go("metodo")}>método, bases e limites →</a></p>
      <Src>Fatos de bases públicas oficiais (SIH/SUS, CNES, PNCP, programações científicas, OpenAlex, ClinicalTrials.gov), cruzados por regras fixas e auditáveis. Notas só para instituições e eventos, nunca para pessoas.</Src>
    </div>
  );
}

/** Primeiro acesso: perfil, território e um tour de 4 passos. */
function Onboarding({ initial, hospUFs, onDone, onClose }: { initial: Prefs | null; hospUFs: string[]; onDone: (p: Prefs) => void; onClose?: () => void }) {
  const [step, setStep] = useState(0);
  const [perfil, setPerfil] = useState<Perfil>(initial?.perfil || "marketing");
  const [ufs, setUfs] = useState<string[]>(initial?.ufs || []);
  const [canal, setCanal] = useState<Canal>(initial?.canal || "licitacao");
  const TOUR = [
    { k: "Briefing executivo", t: "Toda semana, três conclusões no seu recorte: congressos, contas-chave e território. É por aqui que você começa." },
    { k: "Congressos estratégicos", t: "Cada congresso recebe um índice do evento: porte, aderência ao tema, alcance no mercado e território. Compare até três e simule o custo por alcance." },
    { k: "Contas-chave", t: "Cada hospital com a sua tese em uma linha: volume SUS, especialistas que palestram, capacidade instalada, editais e estudos clínicos." },
    { k: "Minha lista", t: "Salve contas e congressos. A Lonora mostra o que mudou em cada um desde que você salvou." },
  ];
  const toggle = (u: string) => setUfs((l) => (l.includes(u) ? l.filter((x) => x !== u) : [...l, u]));
  return (
    <div className="lo-ob" role="dialog" aria-modal="true">
      <div className="lo-ob-card">
        {onClose ? <button className="lo-ob-x" onClick={onClose} aria-label="Fechar">×</button> : null}
        <div className="lo-ob-dots">{[0, 1, 2].map((i) => <i key={i} className={i === step ? "on" : ""} />)}</div>
        {step === 0 ? (<>
          <div className="lx-eyebrow">Seu recorte</div>
          <h2>O que você decide no dia a dia?</h2>
          <div className="lo-ob-opts">{(Object.keys(PERFIS) as Perfil[]).map((k) => <button key={k} className={perfil === k ? "on" : ""} onClick={() => setPerfil(k)}><b>{PERFIS[k].l}</b><small>{PERFIS[k].d}</small></button>)}</div>
          <h3 className="lo-ob-h3">Como sua empresa vende?</h3>
          <div className="lo-ob-opts four">{(Object.keys(CANAIS) as Canal[]).map((k) => <button key={k} className={canal === k ? "on" : ""} onClick={() => setCanal(k)}><b>{CANAIS[k].l}</b><small>{CANAIS[k].d}</small></button>)}</div>
          <div className="lo-ob-nav"><span /><button className="lo-btn" onClick={() => setStep(1)}>Continuar</button></div>
        </>) : step === 1 ? (<>
          <div className="lx-eyebrow">Seu território</div>
          <h2>Quais estados você acompanha?</h2>
          <p className="lo-ob-p">Deixe em branco para ver o Brasil todo. Dá para mudar quando quiser.</p>
          <div className="lo-ob-ufs">{hospUFs.map((u) => <button key={u} className={ufs.includes(u) ? "on" : ""} onClick={() => toggle(u)} title={ufName(u)}>{u}</button>)}</div>
          <div className="lo-ob-nav"><button className="lo-btn-ghost" onClick={() => setStep(0)}>Voltar</button><button className="lo-btn" onClick={() => setStep(2)}>Continuar</button></div>
        </>) : (<>
          <div className="lx-eyebrow">Como usar</div>
          <h2>Quatro lugares, uma rotina.</h2>
          <div className="lo-ob-tour">{TOUR.map((x, i) => <div key={x.k}><span>{i + 1}</span><p><b>{x.k}</b>{x.t}</p></div>)}</div>
          <div className="lo-ob-nav"><button className="lo-btn-ghost" onClick={() => setStep(1)}>Voltar</button><button className="lo-btn" onClick={() => onDone({ perfil, ufs, canal, tour: true })}>Abrir meu briefing</button></div>
        </>)}
      </div>
    </div>
  );
}

/** Método: como a Lonora chega às conclusões (rigor e limites, por escrito). */
export function LoMethod({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  return (
    <div className="page fade-in lo-method">
      <Head ls={ls} lo={lo} title="Como a Lonora chega às conclusões" sub="Bases públicas oficiais, regras fixas e auditáveis, método exposto. Sem inteligência artificial nas conclusões." />
      <div className="lo-method-grid">
        <section><h3>1 · Bases</h3><p><b>Produção SUS</b> (SIH/DATASUS): procedimentos aprovados por hospital e mês. <b>CNES</b>: habilitações, equipamentos, leitos e especialistas de cada estabelecimento. <b>PNCP</b>: editais e preços homologados de órgãos públicos, sem fornecedor. <b>Programações científicas</b> publicadas pelos congressos. <b>OpenAlex</b> e <b>ClinicalTrials.gov</b>: ciência e estudos clínicos com centro no Brasil.</p></section>
        <section><h3>2 · Cruzamentos</h3><p>Palestrante → hospital: nome e especialidade iguais aos do cadastro público, candidato único no país (na dúvida, não liga). Hospital → mercado: volume SUS da família de produto. Congresso → mercado: soma do volume dos hospitais onde atuam os palestrantes.</p></section>
        <section><h3>3 · Índices</h3><p><b>Índice do evento</b> (0–100): porte 25, aderência ao tema 30, alcance no mercado 30, território 15. <b>Índice da conta</b> (0–100): volume SUS por percentil, crescimento (só com base anterior de 30 ou mais), edital público do próprio hospital e agenda científica no estado. Os pesos seguem o canal de venda escolhido no seu recorte: licitação 40/20/25/15 · público e privado 40/25/15/20 · distribuidores 45/30/5/20 · hospitais privados 50/30/0/20. Cada ponto mostra o fato que o gerou. Nunca há nota, posição ou avaliação de pessoas.</p></section>
        <section><h3>4 · Projeções</h3><p>Sempre rotuladas como projeção. Tendência por mínimos quadrados com correção de sazonalidade (36 meses ou mais) e faixa de previsão de 95% (inclui a incerteza da própria tendência). Supõem que a tendência continue; não preveem mudanças de política.</p></section>
        <section><h3>5 · Atualização</h3><p>Compras públicas todo dia; produção SUS, cadastro e ciência toda semana; agenda e programações de congressos todo dia. Cada número mostra a data de referência.</p></section>
        <section><h3>6 · Limites</h3><p>O SUS não mostra o mercado privado. Programações dependem do que cada congresso publica. Conteúdo informativo de inteligência a partir de dados públicos: não é recomendação comercial; as decisões são do usuário.</p></section>
      </div>
    </div>
  );
}
