"use client";
import { Arc, Facts, Instead, facts, dayLabel } from "../Live";
import { Fragment, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Menu } from "../Pop";
import { useQuem, Gente, Edital, nomes, type Pessoa } from "../Quem";
import type { LS } from "../store";
import type { Nav } from "../App";
import { AREA_META } from "./Home";
import { useIntel } from "./Intel";
import { exportCsv } from "./Talks";
import { type LO, type Hospital, type Purchase, compLabel, brl, pct, isOpen, isCred, useFam, LoCtx, MIN_PREV, equipOf, itemsValue, p1, FamCtx, famIds, pagos, moveu } from "../lonora";
import { SaveBtn, useMe } from "../me";
import { safeHref, today, fmtRange, normTxt, sameBrand, buildSeries } from "../ui";
import { supa, readAll } from "@/lib/supa";
import { Gem } from "../Gem";
import { UF_NAMES, THEMES } from "@/lib/intel/themes";
import { BR_PATHS, BR_CENTER, BR_VIEW, projectBR } from "@/lib/intel/brMap";
import { emDias, buildInsights, diversify, priceGroups, SRC_COLOR, SRC_LABEL, SRC_HINT, TONE, type Insight, type Src as SrcK, type Tone } from "../insights";
import { AREA_CBO, KEY_EQUIP, talkOf } from "../lonora";
import { usePayerFlags, useBenef, useCiha } from "../payers";
import { useMore, MoreBtn } from "../More";
import { congressIntel, lessons, edYear, edWait, edWhere, talkId, type CI } from "../congressIntel";
import { Brain } from "../Brand";
import { Nature, NatureLegend } from "../Nature";
import { HospitalPayers, AccountTag } from "./Lonora2";
import { LinesStrip } from "./Lines";
import { FamPicker, LineChecklist, openRecorte } from "../FamPicker";

/* ───────────── peças ───────────── */
const fmtN = (n: number) => Math.round(n).toLocaleString("pt-BR");
/** R$ curto para manchete: R$ 12,4 milhões · R$ 980 mil */
const brlShort = (v: number) => { const f = (x: number) => x.toFixed(1).replace(".", ",").replace(",0", ""); return v >= 1e9 ? `R$ ${f(v / 1e9)} ${v < 2e9 ? "bilhão" : "bilhões"}` : v >= 1e6 ? `R$ ${f(v / 1e6)} ${v < 2e6 ? "milhão" : "milhões"}` : v >= 1e3 ? `R$ ${Math.round(v / 1e3)} mil` : `R$ ${Math.round(v)}`; };
const cap1 = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const decap1 = (t: string) => (t && !/^[A-Z]{2}/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
const capF = (t: string) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase().replace(/\s+o$/, "");
/** Seletor de linhas no topo de toda tela Lonora (várias de uma vez, Todas, recortes salvos). */
const FamilyPills = FamPicker;
export function Head({ ls, lo, title, sub, right }: { ls: LS; lo: LO; title: string; sub?: React.ReactNode; right?: React.ReactNode }) {
  const ref = lo.hospitals[0]?.ref_comp;
  return (
    <div className="lo-head">
      <div className="page-head">
        <div>
          <div className="lx-eyebrow lo-eyebrow">{AREA_META[ls.area].label}{lo.fam ? ` · ${lo.fam.label}` : ""}{lo.fam?.trade ? <span className="lo-trade"> · {lo.fam.trade}</span> : null}</div>
          <h1>{title}</h1>
          {sub ? <p>{sub}</p> : null}
        </div>
        <div className="lo-head-r">
          <FamilyPills />
          <div className="lo-head-meta">
            {ref ? <Coverage ls={ls} lo={lo} refC={ref} /> : <Heartbeat ls={ls} lo={lo} />}
            {right}
          </div>
        </div>
      </div>
    </div>
  );
}
/** Selo de cobertura e confiança (sempre visível): até quando vai cada base, quanto da agenda tem programação lida e o que ficou de fora. */
function Coverage({ ls, lo, refC }: { ls: LS; lo: LO; refC: string }) {
  const [open, setOpen] = useState(false), btn = useRef<HTMLButtonElement>(null);
  const td = today(), lim = new Date(Date.parse(td) + 365 * 864e5).toISOString().slice(0, 10);
  const n = new Map<string, number>(); for (const a of ls.apps) n.set(a.congress_id, (n.get(a.congress_id) || 0) + 1);
  const fut = ls.congresses.filter((c) => c.status !== "descartado" && (c.end_date || c.start_date || "") >= td && (c.start_date || "") <= lim);
  const withG = fut.filter((c) => (n.get(c.id) || 0) >= 20).length;
  const ans = lo.ans?.ready ? lo.ans : null;
  const multi = !!lo.fam?.members;
  const quar = lo.quar.length;
  return (
    <span className="lo-cov">
      <button type="button" ref={btn} className="lo-fresh" onClick={() => setOpen((v) => !v)} aria-expanded={open}><i style={lo.miss?.length ? { background: "var(--p-lar)" } : undefined} />{lo.miss?.length ? `${lo.miss.length} base${lo.miss.length === 1 ? "" : "s"} sem resposta` : `SUS até ${compLabel(refC)}`}</button>
      {open ? (
        <Menu anchor={btn} onClose={() => setOpen(false)} width={360} className="lo-cov-pop" role="dialog">
          <b>Cobertura deste recorte</b>
          <span><em>Produção SUS</em>até {compLabel(refC)} · o DATASUS publica com 2 a 3 meses de atraso</span>
          <span><em>Planos de saúde</em>{ans ? `${compLabel(ans.from)} a ${compLabel(ans.to)} · 12 meses fechados` : multi ? "fora da soma com mais de uma linha" : "ainda sem 12 meses completos"}</span>
          <span><em>Programações</em>{fut.length ? `${withG} de ${fut.length} congressos dos próximos 12 meses com a programação nova lida; nos demais, os números são da edição passada, sempre indicada` : "o robô procura novas datas todo dia"}</span>
          <span><em>Fora da soma</em>{quar ? `${quar >= 300 ? "300 ou mais" : quar} registro${quar === 1 ? "" : "s"} retido${quar === 1 ? "" : "s"} em conferência pelos motores` : "todos os registros passaram na conferência"} · palestrante só é ligado a hospital com candidato único no país</span>
          {lo.miss?.length ? <span><em>Sem resposta agora</em>{lo.miss.join(", ")} · recarregue em instantes; nenhuma conclusão usa essas bases</span> : null}
          {lo.gapUF.size ? <span><em>Fora da comparação</em>{[...lo.gapUF].slice(0, 6).map(([u, c]) => `${u} (${c.map(compLabel).join(", ")})`).join(" · ")} · mês ausente ou quase vazio no DATASUS</span> : null}
          <span className="lo-cov-f">Falta de dado aparece como lacuna, nunca como zero.</span>
        </Menu>
      ) : null}
    </span>
  );
}
const Bar = ({ v, max, color }: { v: number; max: number; color?: string }) => (
  <span className="ix-bar"><i style={{ width: `${Math.max(3, (v / (max || 1)) * 100)}%`, background: color || "#1d2430" }} /></span>
);
const Xls = ({ n, onClick }: { n: number; onClick: () => void }) => (
  <button className="lx-xls" onClick={onClick} disabled={!n}><span className="lx-kind" style={{ background: "#16A34A" }}>CSV</span>Exportar planilha</button>
);
/** Resumo de uma conta para o CRM: só fatos públicos, sem nota e sem nome de pessoa. */
const crmDesc = (lo: LO, h: Hospital) => [`Lonora · ${lo.fam?.label}`, `${fmtN(h.q12)} ${lo.fam?.proc} no SUS em 12 meses até ${compLabel(h.ref_comp)}`, h.growth != null ? `variação ${pct(h.growth)}` : null, `CNES ${h.cnes}`, h.est?.cnpj ? `CNPJ ${h.est.cnpj}` : null, lo.buysOf(h).filter(isOpen).length ? "edital público aberto" : null].filter(Boolean).join(" · ");
function ExportMenu({ n, items }: { n: number; items: { k: string; d: string; run: () => void }[] }) {
  const [open, setOpen] = useState(false), btn = useRef<HTMLButtonElement>(null);
  return (
    <div className="lo-xm">
      <button ref={btn} className="lx-xls" disabled={!n} aria-expanded={open} onClick={() => setOpen(!open)}><span className="lx-kind" style={{ background: "#16A34A" }}>CSV</span>Exportar ▾</button>
      {open ? <Menu anchor={btn} onClose={() => setOpen(false)} className="lo-xm-pop">{items.map((x) => <button key={x.k} role="menuitem" onClick={() => { x.run(); setOpen(false); }}><b>{x.k}</b><small>{x.d}</small></button>)}<p>Só fatos públicos sobre as instituições. Nenhum dado de pessoa vai para o CRM.</p></Menu> : null}
    </div>
  );
}
export const Src = ({ children }: { children: React.ReactNode }) => <p className="lo-src">{children}<br /><NatureLegend /><span className="lo-legal">Conteúdo informativo, não é recomendação comercial · <a href="/privacidade" target="_blank" rel="noreferrer">termos e correções</a></span></p>;
const Empty = ({ lo, what }: { lo: LO; what: string }) => (
  <div className="lo-empty"><b>{lo.ready && (lo as any).done !== false ? `Ainda sem ${what}.` : "Carregando…"}</b>{lo.ready && (lo as any).done !== false ? <span>As bases são atualizadas toda semana; editais públicos, todo dia.</span> : null}</div>
);
export function Wait({ lo }: { lo: LO }) {
  if (lo.error) return <div className="lo-empty"><b>{lo.error}</b><span>Recarregue a página em alguns segundos.</span></div>;
  return (
    <div className="page lo-load">
      <div className="lo-load-core"><span className="lo-hero-pulse" /><Brain size={54} stroke={1} /></div>
      <b>Cruzando as bases</b>
      <div className="lo-load-src">{(["SUS", "CNES", "PNCP", "Congressos", "Ciência", "Estudos"] as SrcK[]).map((x, i) => <span key={x} style={{ animationDelay: `${i * 0.35}s` }}><i style={{ background: SRC_COLOR[x] }} />{SRC_LABEL[x]}</span>)}</div>
    </div>
  );
}
const ufName = (uf?: string | null) => (uf ? UF_NAMES[uf] || uf : "estado não informado");
/** "Curitiba/PR", só o que existe (nunca "—/—"). */
const place = (c?: string | null, u?: string | null) => [c, u].filter(Boolean).join("/") || "local a confirmar";
/** Estados da tela = os do recorte, salvo se o usuário escolher outro aqui ("__br" = Brasil inteiro). */
function useUfScope(defaultBR = false) {
  const { prefs } = usePrefs();
  const mine = prefs?.ufs || [];
  const [uf, setUf] = useState(defaultBR && mine.length ? "__br" : "");
  const inScope = (u?: string | null) => (uf === "__br" ? true : uf ? u === uf : !mine.length || (!!u && mine.includes(u)));
  return { uf, setUf, mine, inScope };
}
function UfSelect({ s, ufs }: { s: ReturnType<typeof useUfScope>; ufs: string[] }) {
  return (
    <select className="lx-select" value={s.uf} onChange={(e) => s.setUf(e.target.value)} aria-label="Estado">
      {s.mine.length ? <><option value="">Meu recorte ({s.mine.length <= 3 ? s.mine.join(", ") : `${s.mine.length} estados`})</option><option value="__br">Brasil inteiro</option></> : <option value="">Brasil inteiro</option>}
      {ufs.map((u) => <option key={u} value={u}>{ufName(u)}</option>)}
    </select>
  );
}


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
        <defs><linearGradient id={gid} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={dark ? "#ffffff" : "#1EA8E0"} stopOpacity={dark ? ".16" : ".16"} /><stop offset="1" stopColor={dark ? "#ffffff" : "#1EA8E0"} stopOpacity="0" /></linearGradient></defs>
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
      <div className={`lo-line-tip ${x(pt) / W > 0.86 ? "r" : x(pt) / W < 0.12 ? "l" : ""}`} style={{ left: `${(x(pt) / W) * 100}%`, top: y(values[pt]) }}><b>{fmt(values[pt])}</b>{labels[pt]}{isProj ? " · projeção" : ""}</div>
      </div>
      <div className="lo-line-x">{labels.map((l, i) => ((i % step === 0 && values.length - 1 - i >= step * 0.9) || i === values.length - 1 ? <span key={i} className={i === pt ? "on" : ""} style={{ left: `${(x(i) / W) * 100}%` }}>{l}</span> : null))}</div>
      {legend ? <div className="lo-line-lg"><span><i />{legend[0]}</span>{legend[1] ? <span className="cmp"><i />{legend[1]}</span> : null}{proj.length ? <span className="pj"><i />projeção{band?.length ? " · faixa provável de 95%" : ""}</span> : null}</div> : null}
    </div>
  );
}

/** Anel fino: participação de um todo (0–1), com rótulo no centro. */
export function ShareRing({ v, label, sub, size = 78 }: { v: number; label: string; sub?: string; size?: number }) {
  const r = size / 2 - 2, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, v || 0));
  const gid = "lo-g" + useId().replace(/[^a-zA-Z0-9]/g, "");
  if (f <= 0) return null; // resultado zero não vira anel: quem chama mostra outro fato
  const len = f * c;
  return (
    <div className="lo-sr">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          {/* degradê nas cores das pastas, girando devagar: o anel nunca fica parado */}
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8B6CF0" /><stop offset=".55" stopColor="#1EA8E0" /><stop offset="1" stopColor="#1FC8B0" />
            <animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="9s" repeatCount="indefinite" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} className="bg" />
        <circle cx={size / 2} cy={size / 2} r={r} className="fg" style={{ stroke: `url(#${gid})` }} strokeDasharray={`${len} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        {/* brilho fino que percorre só o trecho preenchido */}
        {len > 8 ? <circle cx={size / 2} cy={size / 2} r={r} className="gl" strokeDasharray={`4 ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <animate attributeName="stroke-dashoffset" values={`0;${-(len - 4)}`} dur={`${2.6 + f * 2}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" values="0;.9;.9;0" keyTimes="0;.15;.85;1" dur={`${2.6 + f * 2}s`} repeatCount="indefinite" />
        </circle> : null}
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle">{f < 0.0005 ? "<0,1" : f < 0.095 ? (f * 100).toFixed(1).replace(".", ",") : Math.round(f * 100)}%</text>
      </svg>
      <span><b>{label}</b>{sub ? <small>{sub}</small> : null}</span>
    </div>
  );
}

/** Selo de tempo único da Lonora: o usuário sabe na hora se dá para agir (futuro) ou se é evidência (passado). */
export function When({ status, days, date }: { status: "realizada" | "acontecendo" | "futura" | "prevista"; days?: number | null; date?: string | null }) {
  const mon = date ? ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(date.slice(5, 7)) - 1] + " " + date.slice(2, 4) : "";
  const l = status === "acontecendo" ? "Acontecendo agora" : status === "prevista" ? `Edição prevista${mon ? ` · ~${mon}` : ""}` : status === "futura" ? (days == null ? "Próxima edição" : days <= 0 ? "Começa hoje" : days === 1 ? "Amanhã" : `Em ${days} dias`) : `Realizado${mon ? ` · ${mon}` : ""}`;
  return <span className={`lo-when w-${status}`}><i />{l}</span>;
}
/** Origem do fato em cor: verde = programação desta edição · âmbar = da edição anterior (com o ano) · cinza = ainda não publicada. */
export function Base({ x, lead = " · " }: { x: { base: { start_date?: string | null } | null; prevBase: boolean }; lead?: string }) {
  if (!x.base) return <span className="tx-none">{lead}programação ainda não publicada</span>;
  return x.prevBase ? <>{lead}<span className="tx-past">edição passada, {(x.base.start_date || "").slice(0, 4)}</span></> : <span className="tx-cur">{lead}programação desta edição</span>;
}
/** nome e cidade do estabelecimento pelo cadastro, quando ele não tem volume da linha (nunca "Estabelecimento CNES" sem nome) */
const estName = (lo: LO, cn: string[]) => { for (const c of cn) { const e = lo.estOf.get(c); if (e?.name || e?.legal_name) return e.name || e.legal_name; } return `Cadastro CNES ${cn[0]}`; };
const estCity = (lo: LO, cn: string[]) => { for (const c of cn) { const e = lo.estOf.get(c); if (e?.name || e?.legal_name) return [e.city, e.uf].filter(Boolean).join("/"); } return "nome ainda não lido no cadastro"; };
/** crescimento nacional da família em 12 meses (referência para dizer "acima do mercado") */
const natG = (lo: LO) => lo.natG ?? 0;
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
    // aula distinta (a mesma aula com três nomes conta uma; mesa não é aula), igual à ficha do congresso
    const famLessons = re ? lessons(I.talks.filter((t) => t.c?.status !== "descartado") as any).filter((t) => talkOf(lo.fam, t.talk, t.session)) : [];
    for (const t of famLessons) { const id = t.key.split("|")[0]; aortaCongs.set(id, (aortaCongs.get(id) || 0) + 1); }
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
      s.push({ k: "Volume SUS", max: wV, pts: h.q12 > 0 ? Math.round((10 + pc * 30) * wV / 40) : 0, fact: `${fmtN(h.q12)} ${lo.fam?.proc} ${pagos(lo.fam?.proc)} pelo SUS nos 12 meses até ${compLabel(ref)}${h.q12 > 0 ? ` · acima de ${Math.round(pc * 100)}% dos hospitais que fazem` : ""}` });
      const g = h.growth;
      s.push({ k: "Crescimento", max: wC, pts: g == null ? 0 : Math.round(Math.max(0, Math.min(1, (g + 0.25) / 1.25)) * wC), fact: g == null ? (lo.full ? "Base anterior pequena demais para comparar" : "Série de 24 meses ainda sendo carregada") : `${pct(g)} contra os 12 meses anteriores (${fmtN(h.qprev)})` });
      const buys = lo.buysOf(h);
      const open = buys.filter(isOpen);
      if (pncpOn && wE) s.push({ k: "Edital público", max: wE, pts: open.length ? wE : buys.length ? Math.round(wE * 0.6) : 0, fact: open.length ? `${open.length} edita${open.length === 1 ? "l aberto" : "is abertos"} com item de ${lo.fam?.device}` : buys.length ? `${buys.length} edita${buys.length === 1 ? "l público" : "is públicos"} de ${lo.fam?.device} nos últimos 2 anos` : `Nenhum edital público de ${lo.fam?.device} ligado ao CNPJ do hospital` });
      const nx = h.uf ? nextByUf.get(h.uf) || [] : [], pa = h.uf ? pastAortaByUf.get(h.uf) || 0 : 0;
      s.push({ k: "Agenda científica no estado", max: wA, pts: Math.round(((nx.length ? 8 : 0) + (pa ? 7 : 0)) * wA / 15), fact: [nx.length ? `${nx.length} congresso${nx.length > 1 ? "s" : ""} da especialidade em ${ufName(h.uf)} nos próximos 12 meses` : "", pa ? `${pa} palestra${pa > 1 ? "s" : ""} sobre ${lo.fam?.short.toLowerCase()} em congressos de ${ufName(h.uf)} nos últimos 2 anos` : ""].filter(Boolean).join(" · ") || `Sem congresso da especialidade com data anunciada em ${ufName(h.uf)}` });
      // sem base de compras públicas para a família, o peso é redistribuído (nota sobre 75 → escala 0–100), e isso fica escrito
      const raw = s.reduce((a, x) => a + x.pts, 0), mx = s.reduce((a, x) => a + x.max, 0);
      return { total: Math.round((raw / mx) * 100), s, buys, open, next: nx, rescaled: !pncpOn };
    };
    const ranked = lo.hospitals.filter((h) => h.q12 > 0).map((h) => ({ h, ...score(h) })).sort((a, b) => b.total - a.total || b.h.q12 - a.h.q12);
    return { I, aortaCongs, famTalks, famLessons, score, ranked, nextByUf, canal };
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
  const Q = useQuem(ls, lo, I.talks as any);
  return useMemo(() => {
    if (!lo.ready) return [];
    // memória do motor de sinais (nascem, continuam, encerram); sem memória ainda, calcula na hora
    // sinais que nasceram na 1ª carga da memória não são "novos": existiam antes de a Lonora começar a observar
    // o TEXTO do sinal é sempre calculado agora (prazo, "em N dias", edital que fechou hoje); a memória só diz desde quando ele existe
    const live = buildInsights(ls, lo, I.talks as any, today(), ci).map((x) => {
      // quem, o quê e onde, já na linha do sinal (só na tela: a memória e o boletim não guardam nome de pessoa)
      const k = x.id.split(":")[0], h = x.cnes ? lo.hospitals.find((y) => y.cnes === x.cnes) : undefined;
      if (k === "palco" && x.cnes) return { ...x, who: Q.daConta(x.cnes).filter((p) => p.theme) };
      if (k === "jan" && h) { const b = lo.buysOf(h).filter(isOpen)[0]; return b ? { ...x, buy: b } : x; }
      if (k === "est" && x.cnes) return { ...x, trials: (lo.trialsOf.get(x.cnes) || []).filter((y) => /RECRUITING|NOT_YET|ENROLLING|ACTIVE/i.test(y.status || "")).slice(0, 2) };
      if (k === "cg" || k === "grade") { const c = ci.find((y) => y.c.id === x.go[1]); return c?.base ? { ...x, who: Q.pick(c.famPeople, c.base.id).filter((p) => p.theme) } : x; }
      return x;
    });
    if (!lo.signals.length) return live;
    const boot = lo.signals.map((r) => r.first_seen).sort()[0], bootEnd = Date.parse(boot) + 864e5, mem = new Map(lo.signals.map((r) => [r.sig, r]));
    return live.map((x) => { const r = mem.get(x.id); if (x.past) return x; /* edição passada é histórico: nunca entra como novidade */ return r ? { ...x, k_prev: r.k_prev && r.k_prev !== x.k ? r.k_prev : undefined, first_seen: Date.parse(r.first_seen) > bootEnd ? r.first_seen : undefined } : x; });
  },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lo.ready, lo.fam?.id, lo.hospitals, lo.buys, lo.cap, lo.links, lo.trials, lo.staff, lo.staffH, I, ls.congresses, ci, ls.files, Q]);
}
/** os três maiores hospitais da rede, pelo nome */
const hospNomes = (lo: LO, cs: string[]) => { const l = lo.hospitals.filter((h) => cs.includes(h.cnes)).slice(0, 3).map((h) => h.name); return l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`; };
/** ano da edição passada, quando o sinal é histórico (os boletins já gravados guardavam só no texto) */
const pastOf = (x: Insight) => x.past || (x.id?.startsWith("cg:") ? x.kl?.match(/programa[çc][ãa]o de (\d{4})/)?.[1] : undefined);
function InsightCard({ x, nav, compact, detail }: { x: Insight; nav: Nav; compact?: boolean; detail?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`lo-ins ${compact ? "sm" : ""}`} role="link" tabIndex={0} onClick={() => nav.go(x.go[0], x.go[1])} onKeyDown={(e) => e.key === "Enter" && nav.go(x.go[0], x.go[1])}>
      <span className="lo-ins-tone"><i style={{ background: TONE[x.tone]?.c }} />{pastOf(x) ? <>Histórico <span className="tx-past">Edição passada, {pastOf(x)}</span></> : TONE[x.tone]?.l}{!pastOf(x) && x.first_seen ? (Date.now() - Date.parse(x.first_seen) < 7 * 864e5 ? <em className="lo-new">Novo</em> : <em className="lo-since">desde {new Date(x.first_seen).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</em>) : null}</span>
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
/** Sinal em linha: tipo colorido, número, título e fontes; a evidência abre embaixo, sem sair da lista. */
function InsightRow({ x, nav }: { x: Insight; nav: Nav }) {
  const [open, setOpen] = useState(false);
  const past = pastOf(x), isNew = !past && x.first_seen && Date.now() - Date.parse(x.first_seen) < 7 * 864e5;
  return (
    <div className={`lo-sr-row t-${x.tone} ${open ? "open" : ""}`}>
      <button className="lo-sr-main" onClick={() => nav.go(x.go[0], x.go[1])}>
        <span className="lo-sr-tag"><i />{past ? "Histórico" : TONE[x.tone]?.l}{isNew ? <em>Novo</em> : null}</span>
        <span className="lo-sr-t"><b>{x.title}</b><small>{past ? <span className="tx-past">Edição passada, {past}</span> : null}{past ? " " : ""}{[...new Set(x.chips.map((c) => c.s))].map((src) => SRC_LABEL[src]).join(" · ")}</small></span>
        <span className="lo-sr-k"><b>{x.k}</b><small>{x.kl}</small></span>
      </button>
      <button className="lo-sr-why" onClick={() => setOpen(!open)} aria-label="Evidência">{open ? "Fechar" : "Evidência"}</button>
      {x.who?.length || x.buy || x.trials?.length ? <div className="lo-sr-det">
        {x.who?.length ? <Gente list={x.who} go={(id) => nav.go("medicos", id)} max={2} semCong={!!x.go[1] && x.go[0] === "eventos"} /> : null}
        {x.buy ? <Edital b={x.buy} max={1} /> : null}
        {x.trials?.length ? <div className="qm"><ul>{x.trials.map((y) => <li key={y.id}><b>{y.title}</b>{safeHref(y.url || "") ? <span><a href={safeHref(y.url || "")} target="_blank" rel="noreferrer">Registro {y.nct} ↗</a></span> : null}</li>)}</ul></div> : null}
      </div> : null}
      {open ? <div className="lo-sr-ev"><p>{x.body}</p>{x.chips.map((c, i) => <div key={i}><i style={{ background: SRC_COLOR[c.s] }} /><u>{SRC_LABEL[c.s]}</u>{c.t}</div>)}</div> : null}
    </div>
  );
}
/** Mapa das fontes cruzadas: cada base com o que trouxe, todas ligadas ao núcleo de cruzamento. */
function CrossHero({ ls, lo, ins, nav }: { ls: LS; lo: LO; ins: Insight[]; nav: Nav }) {
  const q12 = lo.hospitals.reduce((a, h) => a + h.q12, 0);
  const spec = lo.peopleBR.n;
  const prices = lo.buys.reduce((a, b) => a + (b.prices?.length || 0), 0);
  const SG = useSignals(ls, lo), famTalks = SG.famLessons.length, famEds = SG.aortaCongs.size;
  const pz = lo.pulse, pNow = pz[pz.length - 1]?.stats, pOld = [...pz].reverse().find((p) => Date.parse(p.day) <= Date.parse(pz[pz.length - 1]?.day || "") - 6 * 864e5)?.stats;
  const dw = (k: string) => (pNow && pOld && Number(pNow[k]) - Number(pOld[k])) || 0;
  const wk: Record<string, number> = { SUS: dw("q12"), CNES: dw("especialistas"), PNCP: dw("editais"), Congressos: dw("palestras_tema"), "Ciência": dw("publicacoes"), Estudos: dw("estudos") };
  const nodes: { s: SrcK; big: string; l: string; go: string; side: 0 | 1; y: number }[] = [
    { s: "SUS", big: fmtN(q12), l: `${lo.fam?.proc} em 12 meses · ${fmtN(lo.hospitals.filter((h) => h.q12).length)} hospitais`, go: "hospitais", side: 0, y: 16 },
    { s: "CNES", big: fmtN(spec), l: `especialistas (pessoas) em ${fmtN(lo.peopleBR.hosp)} estabelecimentos`, go: "hospitais", side: 0, y: 50 },
    { s: "PNCP", big: fmtN(lo.buys.length), l: `editais de ${lo.fam?.device} · ${fmtN(prices)} preços homologados`, go: "compras", side: 0, y: 84 },
    { s: "Congressos", big: fmtN(famTalks), l: `palestras sobre ${lo.fam?.short.toLowerCase()} em ${fmtN(famEds)} congresso${famEds === 1 ? "" : "s"}`, go: "eventos", side: 1, y: 16 },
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
/** Próximos `n` meses depois de AAAAMM. */
export const nextComps = (c: string, n: number) => Array.from({ length: n }, (_, k) => { const d = new Date(Date.UTC(Number(c.slice(0, 4)), Number(c.slice(4)) + k, 1)); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`; });
/** Projeção de UMA conta: só com série de 24 meses, volume que sustente a conta (10+ por mês) e estado sem mês faltando. */
const projH = (v: number[], h: Hospital, lo: LO) => (lo.full && v.length === 24 && v.slice(-12).reduce((a, b) => a + b, 0) >= 120 && !lo.gapUF.has(h.uf || "") ? projectOLS(v, 6) : null);
/** Ícones em linha fina da faixa de números do Briefing. */
const KI_P: Record<string, React.ReactNode> = {
  pulse: <path d="M2.5 12h3.6l2.2-5.2 3.6 10.4 2.6-6.6 1.6 1.4h5.4" />,
  pin: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></>,
  sus: <><path d="M4 20.5V8.5L12 4l8 4.5v12" /><path d="M2.5 20.5h19" /><path d="M12 9.2v5.6M9.2 12h5.6" /></>,
  plan: <><path d="M12 3.2 19 6v5.4c0 4.6-3 8-7 9.4-4-1.4-7-4.8-7-9.4V6l7-2.8Z" /><path d="m9 12 2.1 2.1L15.3 10" /></>,
  cal: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 9.8h17M8 3v3.6M16 3v3.6" /><circle cx="12" cy="14.8" r="1.1" /></>,
  target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.6" /><circle cx="12" cy="12" r="1" /></>,
};
function KI({ n }: { n: keyof typeof KI_P | string }) {
  return <i className="ki"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">{KI_P[n]}</svg></i>;
}
/** Pulso do mercado: série mensal nacional (ou de um estado) em linha fina, com projeção justificada. */
function Pulse({ lo, uf, compact }: { lo: LO; uf?: string; compact?: boolean }) {
  const [how, setHow] = useState(false);
  const byM = new Map<string, number>();
  for (const m of lo.month) if (!uf || m.uf === uf) byM.set(m.comp, (byM.get(m.comp) || 0) + m.qty);
  // calendário corrido: mês sem produção conta como zero (não some da série)
  const comps = lo.comps.slice(-24);
  if (comps.length < 3 || !byM.size) return null;
  const v = comps.map((c) => byM.get(c) || 0);
  const l12 = v.slice(-12).reduce((a, b) => a + b, 0), p12 = v.length >= 24 ? v.slice(0, 12).reduce((a, b) => a + b, 0) : 0;
  const gap = uf ? lo.gapUF.get(uf) : undefined;
  // Brasil: variação só com os estados completos; projeção só se o que falta pesar menos de 0,5% do volume
  const d = !uf ? lo.natG : p12 >= MIN_PREV && !gap ? (l12 - p12) / p12 : null;
  const pr = v.length >= 12 && !gap && (uf || lo.gapShare < 0.005) ? projectOLS(v, 6) : null;
  const pLabels = pr ? Array.from({ length: 6 }, (_, k) => { const c = comps[comps.length - 1]; const y0 = Number(c.slice(0, 4)), m0 = Number(c.slice(4)); const m = m0 + k + 1; return compLabel(`${y0 + Math.floor((m - 1) / 12)}${String(((m - 1) % 12) + 1).padStart(2, "0")}`); }) : [];
  const procU = (lo.fam?.proc || "procedimentos");
  const where = uf ? ufName(uf) : "Brasil";
  return (
    <section className={`lo-pulse ${compact ? "sm" : "big"}`}>
      {compact ? <div className="lo-pulse-h">
        <span className="lo-pulse-l">Mercado no SUS · {where}</span>
        <span className="lo-pulse-q"><b>{fmtN(l12)}</b> em 12 meses{d != null ? <> · <em className={d >= 0 ? "lo-up" : "lo-down"}>{pct(d)}</em></> : null}</span>
      </div> : <div className="lo-pulse-top">
        <div className="lo-pulse-tt">
          <span className="lo-pulse-l"><KI n="pulse" />Mercado no SUS · {where}</span>
          <h3>{capF(procU)} {pagos(procU)} pelo SUS, mês a mês</h3>
          <p>A linha mostra quantos o SUS pagou em cada mês. O trecho pontilhado é uma projeção: onde a série chega nos próximos 6 meses se a tendência atual continuar.</p>
        </div>
        <div className="lo-pulse-st">
          <div><b>{fmtN(l12)}</b><span>nos últimos 12 meses</span></div>
          {d != null ? <div className={d >= 0 ? "up" : "down"}><b>{pct(d)}</b><span>frente aos 12 meses anteriores</span></div> : null}
          {pr ? <div className="pj"><b>≈ {fmtN(Math.round(pr.sum))}</b><span><Nature k="projecao" /> próximos 6 meses · faixa provável entre {fmtN(Math.round(pr.lo))} e {fmtN(Math.round(pr.hi))} (95% de confiança) · <button className="lo-proj-q" onClick={() => setHow(!how)}>{how ? "fechar" : "como calculamos"}</button></span></div> : null}
        </div>
      </div>}
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden><defs><linearGradient id="lo-aqua-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#1EA8E0" stopOpacity=".16" /><stop offset="1" stopColor="#1EA8E0" stopOpacity="0" /></linearGradient><linearGradient id="lo-aqua-line" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#1EA8E0" /><stop offset="1" stopColor="#1FC8B0" /></linearGradient></defs></svg>
      <LineChart values={v} labels={[...comps.map(compLabel), ...pLabels]} proj={pr?.p} band={pr?.band} height={compact ? 110 : 200} />
      {!compact ? <div className="lo-pulse-leg"><span><i className="a" />Pagos por mês (SIH/SUS, mês de processamento)</span>{pr ? <span><i className="b" />Projeção · faixa provável de 95%</span> : null}</div> : null}
      {how && pr ? <p className="lo-proj-how">Tendência linear por mínimos quadrados sobre os últimos {pr.n} meses (inclinação {pr.slope >= 0 ? "+" : ""}{pr.slope.toFixed(1).replace(".", ",")} por mês). Faixa de 95% = projeção ± 1,96 × erro padrão dos resíduos ({fmtN(Math.round(pr.se))}/mês), alargada pela incerteza da própria tendência.{pr.seasonal ? " Sazonalidade corrigida: cada mês recebe o seu índice histórico." : " Sazonalidade só é corrigida com 36 meses de série."} Supõe que a tendência recente continue; não prevê mudanças de política do SUS.</p> : null}
    </section>
  );
}


/* ───────────── Sistema vivo: batimento e "hoje" ───────────── */
const ago = (iso?: string | null) => {
  if (!iso) return "há pouco";
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  return m < 60 ? `há ${m || 1} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`;
};
/** Último ciclo real dos robôs/motores e o próximo ciclo agendado (08:30 de Brasília, todo dia). */
function Heartbeat({ ls, lo }: { ls: LS; lo: LO }) {
  const last = [...lo.runs.filter((r) => (r.status === "ok" || r.status === "parcial") && r.finished_at).map((r) => r.finished_at!), ...ls.runs.filter((r) => r.finished_at).map((r) => r.finished_at!)].sort().pop();
  const recent = (t?: string | null) => !!t && Date.now() - Date.parse(t) < 3 * 3600e3;
  const live = lo.runs.some((r) => r.status === "running" && recent(r.started_at)) || ls.runs.some((r) => r.status === "running" && recent(r.started_at));
  if (!last && !live) return null;
  return <span className={`lo-beat ${live ? "live" : ""}`} title="Última conferência das fontes pela Lonora (diária às 08:30 de Brasília; completa às segundas). O mês dos dados de cada fonte aparece ao lado."><i />{live ? "Atualizando agora" : `Fontes conferidas ${ago(last)}`}</span>;
}
/** "Hoje": o que mudou desde a última visita + o que merece atenção agora. Tudo com data e fonte. */
function TodayBrief({ ls, lo, ins, nav }: { ls: LS; lo: LO; ins: Insight[]; nav: Nav }) {
  const ci = useCI(ls, lo);
  const key = `lonora.visto.${ls.area}.${lo.fam?.id || "-"}`;
  const [since] = useState<string | null>(() => { try { return localStorage.getItem(key); } catch { return null; } });
  useEffect(() => { const t = setTimeout(() => { try { localStorage.setItem(key, new Date().toISOString()); } catch {} }, 8000); return () => clearTimeout(t); }, [key]);
  const tday = today();
  const firstAll = ls.congresses.map((c) => c.first_seen_at || "").filter(Boolean).sort()[0] || "";
  const bootEnd = firstAll ? new Date(Date.parse(firstAll) + 7 * 864e5).toISOString() : "";
  // programação nova = de congresso que ainda vai acontecer (ler hoje a grade de 2021 não é novidade de mercado)
  const futIds = new Set(ls.congresses.filter((c) => (c.end_date || c.start_date || "") >= tday).map((c) => c.id));
  const countFrom = (from: string) => ({
    newC: ls.congresses.filter((c) => c.status !== "descartado" && (c.first_seen_at || "") > from && (c.first_seen_at || "") > bootEnd && (c.start_date || "") >= tday),
    newP: new Set(((ls as any).files || []).filter((f: any) => futIds.has(f.congress_id) && ls.gradeIds.has(f.congress_id) && (f.captured_at || "") > from && (f.captured_at || "") > bootEnd).map((f: any) => f.congress_id)).size,
    newB: lo.buys.filter((b) => (b.published_at || "") > from).length,
    newS: ins.filter((x) => (x.first_seen || "") > from).length,
  });
  // nunca abre com tudo zerado: se nada mudou desde a última visita, mostra 7 dias; se ainda nada, 30 dias
  const d7 = new Date(Date.now() - 7 * 864e5).toISOString(), d30 = new Date(Date.now() - 30 * 864e5).toISOString();
  const tries: [string, string][] = [...(since ? [[since, "visita"] as [string, string]] : []), [d7, "7"], [d30, "30"]];
  const pick = tries.find(([f]) => { const c = countFrom(f); return c.newC.length + c.newP + c.newB + c.newS > 0; }) || tries[tries.length - 1];
  const from = pick[0], winL = pick[1];
  const { newC, newP, newB, newS } = countFrom(from);
  const runs = lo.runs.filter((r) => (r.status === "ok" || r.status === "parcial") && (r.finished_at || "") > from).length;
  // próximo congresso com o tema na programação, por DATA (nunca por nota)
  const next = ci.filter((x) => x.future && !x.partial && x.famTalks > 0).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""))[0];
  const soon = ci.filter((x) => x.future && !x.predicted && (x.daysTo ?? 999) <= 30).sort((a, b) => (a.daysTo || 0) - (b.daysTo || 0))[0];
  const closing = lo.buys.filter((b) => isOpen(b) && b.closes_at).sort((a, b) => (a.closes_at || "").localeCompare(b.closes_at || ""))[0];
  const top = ins.find((x) => x.tone !== "agenda") || ins[0];
  const d = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
  const tiles: { k: string; l: string; go?: () => void }[] = [
    ...(lo.signals.length ? [{ k: fmtN(newS), l: `sina${newS === 1 ? "l novo" : "is novos"}`, go: () => nav.go("descobertas") }] : []),
    { k: fmtN(newC.length), l: `congresso${newC.length === 1 ? "" : "s"} anunciado${newC.length === 1 ? "" : "s"}`, go: () => nav.go("eventos") },
    { k: fmtN(newP), l: `programaç${newP === 1 ? "ão nova publicada" : "ões novas publicadas"}`, go: () => nav.go("eventos") },
    { k: fmtN(newB), l: `edita${newB === 1 ? "l" : "is"} de ${lo.fam?.device}`, go: () => nav.go("compras") },
    ...(lo.signals.length ? [] : [{ k: fmtN(runs), l: `ciclo${runs === 1 ? "" : "s"} dos motores`, go: () => nav.go("motores") }]),
  ];
  // nunca um zero na frente: mostra só o que mudou; se for pouco, completa com o panorama de hoje (o que está valendo)
  const moved = tiles.filter((x) => x.k !== "0");
  const openB = lo.buys.filter(isOpen).length, futC = ci.filter((x) => x.future && (x.daysTo ?? 999) <= 365).length;
  const stock = [
    { k: fmtN(ins.length), l: "sinais ativos agora", go: () => nav.go("descobertas"), stock: true },
    { k: fmtN(openB), l: `edita${openB === 1 ? "l aberto" : "is abertos"}`, go: () => nav.go("compras"), stock: true },
    { k: fmtN(futC), l: "congressos nos próximos 12 meses", go: () => nav.go("eventos"), stock: true },
  ].filter((x) => x.k !== "0");
  const show: { k: string; l: string; go?: () => void; stock?: boolean }[] = moved.length >= 2 ? moved : [...moved, ...stock].slice(0, 4);
  const focus: { tag: string; t: string; s: string; go: () => void }[] = [];
  if (soon) focus.push({ tag: cap1(emDias(soon.daysTo, soon.status === "acontecendo")), t: soon.c.name, s: `${[soon.c.city, soon.c.state].filter(Boolean).join("/")}${soon.base ? ` · ${soon.famTalks ? `${soon.famTalks} palestra${soon.famTalks === 1 ? "" : "s"} sobre ${lo.fam?.short.toLowerCase()} ${edWhere(soon)}` : ""}${soon.prevBase ? `${soon.famTalks ? "; " : ""}${edWait(soon)}` : ""}` : " · programação ainda não publicada"}`, go: () => nav.go("eventos", soon.c.id) });
  else if (next) focus.push({ tag: next.prevBase ? "Próximo congresso que já teve o tema" : "Próximo congresso com o tema", t: next.c.name, s: `${next.predicted ? "edição prevista" : emDias(next.daysTo, next.status === "acontecendo")} · ${next.famTalks} palestra${next.famTalks === 1 ? "" : "s"} sobre ${lo.fam?.short.toLowerCase()} ${edWhere(next)}${next.prevBase ? `; ${edWait(next)}` : ""}`, go: () => nav.go("eventos", next.c.id) });
  if (top) focus.push({ tag: TONE[top.tone].l, t: top.title, s: `${top.k} ${top.kl}`, go: () => nav.go(top.go[0], top.go[1]) });
  if (closing) focus.push({ tag: "Edital encerrando", t: closing.orgao_name || "Órgão público", s: `encerra em ${new Date(closing.closes_at!).toLocaleDateString("pt-BR")}${closing.uf ? ` · ${closing.uf}` : ""}`, go: () => nav.go("compras") });
  else if (next && soon && next.c.id !== soon.c.id) focus.push({ tag: next.prevBase ? "Próximo congresso que já teve o tema" : "Próximo congresso com o tema", t: next.c.name, s: `${next.predicted ? "edição prevista" : emDias(next.daysTo, next.status === "acontecendo")} · ${next.famTalks} palestra${next.famTalks === 1 ? "" : "s"} sobre ${lo.fam?.short.toLowerCase()} ${edWhere(next)}${next.prevBase ? `; ${edWait(next)}` : ""}`, go: () => nav.go("eventos", next.c.id) });
  return (
    <section className="lo-today">
      <div className="lo-today-h">
        <span className="lo-today-d">{d}</span>
        <h2>{!moved.length ? <>Panorama de hoje<small>sem mudanças nos últimos 30 dias; abaixo, o que está valendo agora</small></> : winL === "visita" && since ? <>Desde a sua última visita <small>{new Date(since).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} às {new Date(since).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</small></> : <>Nos últimos {winL} dias{since ? <small>nada mudou desde a sua última visita</small> : null}</>}</h2>
      </div>
      <div className="lo-today-n">{show.map((x) => <button key={x.l} onClick={x.go} className={x.stock ? "stock" : "new"}><b>{x.k}</b>{x.l}</button>)}</div>
      {focus.length ? <div className="lo-today-f">{focus.slice(0, 3).map((f, i) => <button key={i} onClick={f.go}><em>{f.tag}</em><b>{f.t}</b><small>{f.s}</small></button>)}</div> : null}
    </section>
  );
}

/* ───────────── 1. Visão (as 5 perguntas) ───────────── */
export function LoOverview({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const S = useSignals(ls, lo);
  const ci = useCI(ls, lo);
  const ins = useInsights(ls, lo);
  if (!lo.ready) return <Wait lo={lo} />;
  const H = lo.hospitals.filter((h) => h.q12 > 0);
  const q12 = H.reduce((a, h) => a + h.q12, 0);
  const ref = lo.hospitals[0]?.ref_comp;
  const byUf = new Map<string, { q: number; p: number }>();
  for (const h of lo.hospitals) { if (!h.uf) continue; const v = byUf.get(h.uf) || { q: 0, p: 0 }; v.q += h.q12; v.p += h.qprev; byUf.set(h.uf, v); }
  const ufMoves = !lo.full ? [] : [...byUf.entries()].filter(([u, v]) => v.p >= MIN_PREV && !lo.gapUF.has(u)).map(([uf, v]) => ({ uf, ...v, d: (v.q - v.p) / v.p })).sort((a, b) => b.d - a.d);
  const aortaC = [...S.aortaCongs.entries()].map(([id, n]) => ({ c: ls.byId.get(id), n })).filter((x) => x.c && (x.c.end_date || x.c.start_date || "") < today() && (x.c.start_date || "") >= new Date(Date.parse(today()) - 730 * 864e5).toISOString().slice(0, 10)).sort((a, b) => (b.c!.start_date || "").localeCompare(a.c!.start_date || ""));
  // decidir é no futuro: próximos 12 meses (com a programação desta edição ou, enquanto não sai, a da anterior, com o ano)
  const nextCg = ci.filter((x) => x.future && x.base && x.famTalks > 0 && (x.daysTo ?? 999) <= 365).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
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
      <Head ls={ls} lo={lo} title={lo.fam?.members ? "Radar de mercado" : `Radar · ${lo.fam?.short || ""}`} sub="Seis bases oficiais — SUS, CNES, compras públicas, congressos, ciência e estudos clínicos — cruzadas num único ativo de inteligência de mercado. Cada número abre a sua evidência." />
      <TodayBrief ls={ls} lo={lo} ins={ins} nav={nav} />
      <CrossHero ls={ls} lo={lo} ins={ins} nav={nav} />
      <Pulse lo={lo} />
      {ins.length ? (
        <section className="lo-detect">
          <div className="lo-detect-h"><h2><span className="lo-spark" />Inteligência Lonora</h2><p>O que só aparece quando as bases se cruzam.</p><button className="lo-more" onClick={() => nav.go("descobertas")}>Ver os {ins.length} sinais →</button></div>
          <div className="lo-sig-list">{diversify(ins, 6).map((x) => <InsightRow key={x.id} x={x} nav={nav} />)}</div>
        </section>
      ) : null}
      <StrategicStrip ls={ls} lo={lo} nav={nav} />
      <h2 className="lo-h2">As cinco perguntas estratégicas</h2>
      <div className="lo-qs">
        <Q n={1} q={`Quais hospitais concentram ${lo.fam?.proc}?`} go={() => nav.go("hospitais")} goL="Todos os hospitais"
          a={H.length ? <>Os 10 primeiros concentram <b>{Math.round((H.slice(0, 10).reduce((a, h) => a + h.q12, 0) / (q12 || 1)) * 100)}%</b> dos {fmtN(q12)} {lo.fam?.proc} {pagos(lo.fam?.proc)} pelo SUS nos 12 meses até {compLabel(ref)}.</> : "A produção do SUS ainda está sendo carregada."}>
          {H.slice(0, 6).map((h) => <a key={h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("hospitais", h.cnes)}><span><b>{h.name}</b><small>{h.city || "Cidade não informada"} · {h.uf} · CNES {h.cnes}</small></span><Bar v={h.q12} max={H[0].q12} /><b>{fmtN(h.q12)}</b></a>)}
        </Q>
        <Q n={2} q="Quais regiões mudaram de volume?" go={() => nav.go("hospitais")} goL="Ver por estado"
          a={ufMoves.length ? <>Maior alta: <b>{ufName(ufMoves[0].uf)}</b> ({pct(ufMoves[0].d)}).{ufMoves[ufMoves.length - 1].d < 0 ? <> Maior queda: <b>{ufName(ufMoves[ufMoves.length - 1].uf)}</b> ({pct(ufMoves[ufMoves.length - 1].d)}).</> : " Todos os estados comparáveis em alta."} Comparação dos últimos 12 meses com os 12 anteriores.</> : <>A comparação precisa de 24 meses de produção. Já carregados: <b>{lo.comps.length} de 24</b> — o motor completa a série nas próximas execuções.{byUf.size ? " Por enquanto, os estados com mais procedimentos:" : ""}</>}>
          {!ufMoves.length ? [...byUf.entries()].sort((a, b) => b[1].q - a[1].q).slice(0, 6).map(([uf, v]) => <div key={uf} className="ix-row"><span>{ufName(uf)}</span><Bar v={v.q} max={Math.max(...[...byUf.values()].map((x) => x.q))} /><b>{fmtN(v.q)}</b></div>) : null}
          {[...ufMoves.slice(0, 3), ...ufMoves.slice(-3).reverse()].filter((x, i, l) => l.indexOf(x) === i).map((x) => <div key={x.uf} className="ix-row"><span>{ufName(x.uf)}</span><Bar v={x.q} max={Math.max(...ufMoves.map((u) => u.q))} color={x.d >= 0 ? "#1FC8B0" : "#F59A4A"} /><b>{pct(x.d)}</b></div>)}
        </Q>
        <Q n={3} q="Quais próximos congressos têm ou já tiveram o tema na programação?" go={() => nav.go("eventos")} goL="Todos os congressos"
          a={nextCg.length ? <><b>{nextCg.length}</b> congresso{nextCg.length === 1 ? "" : "s"} dos próximos 12 meses {nextCg.every((x) => x.prevBase) ? (nextCg.length === 1 ? "teve" : "tiveram") : nextCg.length === 1 ? "tem" : "têm"} {lo.fam?.short.toLowerCase()} na {nextCg.every((x) => x.prevBase) ? "edição passada; a programação nova deles ainda não saiu" : nextCg.some((x) => x.prevBase) ? "programação nova ou na edição passada, como indicado em cada um" : "programação desta edição"}. O primeiro: <b>{nextCg[0].c.name}</b>.</> : `Nenhum congresso dos próximos 12 meses com ${lo.fam?.short.toLowerCase()} na programação lida até agora.`}>
          {nextCg.slice(0, 6).map((x) => <a key={x.c.id} className="ix-li lo-li-when" onClick={() => nav.go("eventos", x.c.id)}><When status={x.status} days={x.daysTo} date={x.c.start_date} /><b>{x.c.name}</b><small>{place(x.c.city, x.c.state)} · {x.famTalks} palestra{x.famTalks === 1 ? "" : "s"} sobre {lo.fam?.short.toLowerCase()}<Base x={x} /></small></a>)}
          {aortaC.length ? <p className="lo-evid">Evidência: nos últimos 2 anos, {aortaC.length} congressos já realizados somaram {fmtN(aortaC.reduce((a, x) => a + x.n, 0))} palestras sobre {lo.fam?.short.toLowerCase()}. <a onClick={() => nav.go("congressos")}>Ver na agenda →</a></p> : null}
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

/** Linha sem código no SUS: o que existe de verdade sobre ela, no lugar de telas zeradas. */
function NoSus({ ls, lo, nav, title }: { ls: LS; lo: LO; nav: Nav; title: string }) {
  const S = useSignals(ls, lo), ci = useCI(ls, lo), nm = (lo.fam?.short || "").toLowerCase();
  const people = new Set(S.famTalks.map((t) => t.person_id)).size;
  const prox = ci.filter((x) => x.future && x.famTalks > 0 && (x.daysTo ?? 999) <= 365).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || "")).slice(0, 5);
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title={title} sub={<>O SUS não tem código próprio para {nm}: não existe volume por hospital nem por estado para medir. O que se mede desta linha está nos congressos e na ciência.</>} />
      <Facts list={[{ v: S.famLessons.length, l: S.famLessons.length === 1 ? "palestra sobre o tema" : "palestras sobre o tema", tone: "roxo" }, { v: people, l: "médicos falaram do tema", tone: "agua" }, { v: S.aortaCongs.size, l: "congressos com o tema na programação", tone: "piscina" }, { v: lo.works.length, l: "publicações com autor no Brasil", tone: "roxo" }]} />
      {prox.length ? <div className="ix-box" style={{ marginTop: 14 }}><div className="ix-box-h"><Gem />{prox.every((x) => x.prevBase) ? <>Próximos congressos que já tiveram {nm} na edição passada; a programação nova ainda não saiu</> : <>Próximos congressos e {nm}</>}</div>
        {prox.map((x) => <a key={x.c.id} className="ix-li lo-li-when" onClick={() => nav.go("eventos", x.c.id)}><When status={x.status} days={x.daysTo} date={x.c.start_date} /><b>{x.c.name}</b><small>{place(x.c.city, x.c.state)} · {x.famTalks} palestra{x.famTalks === 1 ? "" : "s"} sobre {nm}<Base x={x} /></small></a>)}</div> : null}
      <Instead act={{ l: "Ver ciência da linha", go: () => nav.go("ciencia") }}>Para ver hospitais, estados e editais, some outra linha no Recorte: elas aparecem juntas, cada hospital contado uma vez.</Instead>
      <Src>Programações públicas de congressos e OpenAlex. A tabela de procedimentos do SUS (SIGTAP) não traz código específico para esta linha.</Src>
    </div>
  );
}

/* ───────────── 2. Hospitais ───────────── */
export function LoHospitals({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const Q = useQuem(ls, lo, useIntel(ls).talks as any);
  const mo = useMore(`${ls.area}`);
  const [q, setQ] = useState(""), [uf, setUf] = useState(""), [only, setOnly] = useState<"todos" | "compra" | "part" | "plano">("todos"), [ord, setOrd] = useState<"rel" | "vol" | "acr">("rel");
  const S = useSignals(ls, lo);
  const ins = useInsights(ls, lo);
  const pf = usePayerFlags();
  const { prefs } = usePrefs();
  const mine = prefs?.ufs || [];
  const [terr, setTerr] = useState(true), [allProc, setAllProc] = useState(false);
  const rank = useMemo(() => new Map(S.ranked.map((r, i) => [r.h.cnes, { i, total: r.total }])), [S]);
  const qs = useMemo(() => lo.hospitals.map((h) => h.q12).filter((x) => x > 0).sort((a, b) => a - b), [lo]);
  const pctl = (n: number) => { let i = 0; while (i < qs.length && qs[i] < n) i++; return qs.length ? i / qs.length : 0; };
  const list = useMemo(() => {
    const s = normTxt(q);
    const l = lo.hospitals.filter((h) => (uf ? h.uf === uf : !terr || !mine.length || (!!h.uf && mine.includes(h.uf))) && (!s || normTxt(`${h.name} ${h.city} ${h.cnes} ${h.est?.legal_name || ""}`).includes(s)) && (only === "todos" || (only === "compra" ? lo.buysOf(h).length : only === "part" ? pf?.get(h.cnes)?.part : pf?.get(h.cnes)?.plano)));
    // acréscimo = procedimentos a mais em 12 meses (escala real do crescimento, não só o %)
    return ord === "rel" ? [...l].sort((a, b) => (rank.get(a.cnes)?.i ?? 1e9) - (rank.get(b.cnes)?.i ?? 1e9)) : ord === "acr" && lo.full ? [...l].sort((a, b) => (b.q12 - b.qprev) - (a.q12 - a.qprev)) : l;
  }, [lo, q, uf, only, ord, rank, terr, mine.join(), pf]);
  // volta para a última conta aberta (por área e família), em vez de sempre a primeira da lista
  const lastKey = `lonora.ultimaConta.${ls.area}.${lo.fam?.id || "-"}`;
  const last = (() => { try { return localStorage.getItem(lastKey); } catch { return null; } })();
  const sel = nav.sel && lo.hospitals.some((h) => h.cnes === nav.sel) ? nav.sel : last && list.some((h) => h.cnes === last) ? last : list[0]?.cnes;
  useEffect(() => { if (nav.sel) try { localStorage.setItem(lastKey, nav.sel); } catch {} }, [nav.sel, lastKey]);
  const h = lo.hospitals.find((x) => x.cnes === sel);
  const [series, setSeries] = useState<{ comp: string; proc: string; qty: number; value: number }[]>([]);
  const [serSt, setSerSt] = useState<"lendo" | "ok" | "erro">("lendo");
  useEffect(() => {
    if (!h) return; let alive = true;
    // só os códigos da família, em páginas e com ordem fixa (antes o corte de 2.000 linhas parava a série no meio do ano)
    const codes = lo.procs.filter((p) => p.include).map((p) => p.code);
    setSerSt("lendo"); setSeries([]);
    if (!codes.length) { setSerSt("ok"); return; }
    readAll<{ comp: string; proc: string; qty: number; value: number }>("lo_sus_production", "comp,proc,qty,value", (q: any) => q.eq("cnes", h.cnes).in("proc", codes)).then((d) => { if (alive) { setSeries(d); setSerSt("ok"); } }).catch(() => { if (alive) setSerSt("erro"); }); /* AUDIT-OK: códigos de uma linha */
    return () => { alive = false; };
  }, [h?.cnes, lo.procs.length]);
  if (!lo.ready) return <Wait lo={lo} />;
  if (lo.noSus) return <NoSus ls={ls} lo={lo} nav={nav} title="Contas-chave" />;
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
        right={<ExportMenu n={list.length} items={[
          { k: "Planilha (Excel)", d: "Todas as colunas da Lonora", run: () => exportCsv(`Hospitais · ${lo.fam?.short}`, ["Hospital", "CNES", "Cidade", "UF", "Procedimentos em 12 meses", "12 meses anteriores", "Variação", "Endovascular 12m", "Cirurgia aberta 12m", "Valor SUS 12m (R$)", "Compras públicas ligadas"], list.map((x) => [x.name, x.cnes, x.city, x.uf, x.q12, x.qprev, x.growth == null ? "" : Math.round(x.growth * 100) + "%", x.endo12, x.open12, x.v12, lo.buysOf(x).length])) },
          { k: "Salesforce · Contas", d: "Contas, pronto para o assistente de importação", run: () => exportCsv(`Salesforce Account · ${lo.fam?.short}`, ["Name", "AccountNumber", "Type", "Industry", "BillingCity", "BillingState", "BillingCountry", "Description"], list.map((x) => [x.name, x.cnes, "Hospital", "Healthcare", x.city, x.uf, "Brasil", crmDesc(lo, x)]), { raw: true }) },
          { k: "Veeva CRM · Contas", d: "Contas com o CNES como identificador externo", run: () => exportCsv(`Veeva Account · ${lo.fam?.short}`, ["External_ID_vod__c", "Name", "Description", "City_vod__c", "State_vod__c"], list.map((x) => [`CNES-${x.cnes}`, x.name, crmDesc(lo, x), x.city, x.uf]), { raw: true }) },
        ]} />} />
      <div className="lx-bar">
        <label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar hospital, cidade ou CNES" /></label>
        <div className="lx-filters">
          <div className="seg"><button className={ord === "rel" ? "on" : ""} onClick={() => setOrd("rel")}>Mais relevantes</button><button className={ord === "vol" ? "on" : ""} onClick={() => setOrd("vol")}>Maior volume</button>{lo.full ? <button className={ord === "acr" ? "on" : ""} onClick={() => setOrd("acr")}>Maior acréscimo</button> : null}</div>
          <div className="seg"><button className={only === "todos" ? "on" : ""} onClick={() => setOnly("todos")}>Todas</button><button className={only === "compra" ? "on" : ""} onClick={() => setOnly("compra")}>Com edital público</button>{pf ? <><button className={only === "part" ? "on" : ""} title="Hospitais que declaram internação particular no cadastro CNES" onClick={() => setOnly("part")}>Atende particular</button><button className={only === "plano" ? "on" : ""} title="Hospitais que declaram internação por plano de saúde no cadastro CNES" onClick={() => setOnly("plano")}>Atende plano</button></> : null}</div>
          <select className="lx-select" value={uf || (terr && mine.length ? "__meu" : "")} onChange={(e) => { const v = e.target.value; if (v === "__meu") { setUf(""); setTerr(true); } else { setUf(v); setTerr(false); } }}>{mine.length ? <option value="__meu">Meu território ({mine.length <= 3 ? mine.join(", ") : `${mine.length} estados`})</option> : null}<option value="">Todo o Brasil</option>{ufs.map((u) => <option key={u} value={u}>{ufName(u)}</option>)}</select>
        </div>
      </div>
      {!lo.hospitals.length ? <Empty lo={lo} what="produção do SUS carregada" /> : (
        <div className="lx-md ix-md">
          <div className="lx-md-list"><div className="lx-md-scroll">
            {list.slice(0, mo.n).map((x) => (
              <button key={x.cnes} className={`lx-doc ${x.cnes === sel ? "on" : ""}`} onClick={() => nav.go("hospitais", x.cnes)}>
                <span className="lx-doc-n">{x.name}<small>{x.city || "Cidade não informada"} · {x.uf}{ord === "rel" && rank.get(x.cnes) ? ` · índice da conta ${rank.get(x.cnes)!.total}/100` : ""}</small><span className="lo-thesis">{thesisOf(lo, x, pctl(x.q12)).t}</span></span>
                <span className="lo-doc-n">{ord === "acr" && lo.full ? <><b>{x.q12 - x.qprev >= 0 ? "+" : ""}{fmtN(x.q12 - x.qprev)}</b><small>procedimentos</small></> : <><b>{fmtN(x.q12)}</b>{x.growth != null ? <em className={x.growth >= 0 ? "lo-up" : "lo-down"}>{pct(x.growth)}</em> : <small>12 meses</small>}</>}</span>
              </button>
            ))}
            <MoreBtn total={list.length} m={mo} />
            {!list.length ? <div className="lx-empty">Esse filtro não encontra hospital. Limpe a busca ou amplie o estado.</div> : null}
          </div></div>
          <div className="lx-md-detail">
            {!h ? <div className="lx-empty">Escolha um hospital.</div> : (
              <div className="lx-md-scroll">
                <div className="ix-prof lo-prof"><div><h2>{h.name}</h2><p className="lo-city">{facts(h.city, h.uf ? ufName(h.uf) : null) || "local a confirmar"}</p><p>{[h.est?.kind, h.est?.legal_name && h.est.legal_name !== h.name ? h.est.legal_name : null, `CNES ${h.cnes}`, h.est?.cnpj ? `CNPJ ${h.est.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")}` : null].filter(Boolean).join(" · ")}</p>
                  <div className="lo-links">{(h.est as any)?.raw?.lat ? <a className="lo-link" href={safeHref(`https://www.google.com/maps?q=${(h.est as any).raw.lat},${(h.est as any).raw.lng}`)} target="_blank" rel="noreferrer">Ver no mapa ↗</a> : null}<a className="lo-link" href={safeHref(`https://cnes.datasus.gov.br/pages/estabelecimentos/consulta.jsp?search=${h.cnes}`)} target="_blank" rel="noreferrer">Ficha no CNES ↗</a></div></div><div className="lo-prof-act"><button className="lo-btn-ghost lo-visit-btn" onClick={() => nav.go("visita", h.cnes)}><Gem size={12} />Ficha de visita</button><SaveBtn kind="hospital" refId={h.cnes} label={`${h.name} · ${h.city || ""}/${h.uf || ""}`} /><AccountTag cnes={h.cnes} label={`${h.name} · ${h.city || ""}/${h.uf || ""}`} /></div></div>
                <div className="lx-kpis ix-kpis">
                  {h.q12 ? <span><b>{fmtN(h.q12)}</b>{lo.fam?.proc} nos últimos 12 meses</span> : <span><b>{fmtN(h.qprev)}</b>{lo.fam?.proc} nos 12 meses anteriores; sem registro no período atual</span>}{h.growth != null && h.q12 ? <span><b className={Math.abs(h.growth) < 0.005 ? "" : h.growth > 0 ? "lo-up" : "lo-down"}>{pct(h.growth)}</b>{Math.abs(h.growth) > 3 ? `de ${fmtN(h.qprev)} para ${fmtN(h.q12)} em 12 meses` : "em relação aos 12 meses anteriores"}</span> : null}{h.endo12 > 0 ? <><span><b>{fmtN(h.endo12)}</b>endovasculares</span>{h.open12 ? <span><b>{fmtN(h.open12)}</b>cirurgias abertas</span> : null}</> : null}{h.v12 ? <span><b>{brl(h.v12)}</b>pago pelo SUS em 12 meses</span> : null}
                </div>
                {sc ? (() => { const who = Q.daConta(h.cnes); const th = thesisOf(lo, h, pctl(h.q12), who); const f = hospFacts(lo, h.cnes); const spk = who.length; return (
                  <Verdict src={th.s.length ? th.s : ["SUS"]}
                    fact={<>{th.t}. Índice da conta: <b>{sc.total}</b> de 100.</>}
                    means={sc.total >= 70 ? <>Conta de alta relevância para {lo.fam?.short.toLowerCase()}: volume e sinais públicos ao mesmo tempo.</> : h.growth != null && h.growth >= Math.max(0.2, natG(lo) + 0.1) ? <>Conta em expansão: {pct(h.growth)} em 12 meses{(() => { const a = lo.hospitals.reduce((x, y) => x + y.q12, 0), b = lo.hospitals.reduce((x, y) => x + y.qprev, 0); return lo.full && b ? `, enquanto o Brasil ${moveu((a - b) / b)}` : ""; })()}.</> : sc.total >= 45 ? <>Conta relevante, com sinais pontuais.</> : <>Conta de acompanhamento: poucos sinais públicos no momento.</>}
                    next={f.open.length ? <>Há edital aberto: prazos e itens em Compras públicas, abaixo.</> : spk ? <>{nomes(who, 3)} {spk === 1 ? "já deu aula" : "já deram aula"}. Abaixo, a aula de cada um e quando o congresso volta.</> : <>Salve em Minha lista: as mudanças desta conta aparecem lá.</>} />
                ); })() : null}
                <div className="lo-rings">
                  <ShareRing v={h.q12 / (lo.hospitals.reduce((a, x) => a + x.q12, 0) || 1)} label="Participação nacional" sub={`${fmtN(h.q12)} de ${fmtN(lo.hospitals.reduce((a, x) => a + x.q12, 0))}`} />
                  <ShareRing v={h.q12 / ((h.uf && lo.hospitals.filter((x) => x.uf === h.uf).reduce((a, x) => a + x.q12, 0)) || 1)} label={h.uf ? `Participação em ${h.uf}` : "Participação no estado"} sub="do volume do estado" />
                  {h.endo12 ? <ShareRing v={h.q12 ? h.endo12 / h.q12 : 0} label="Via endovascular" sub={`${fmtN(h.endo12)} de ${fmtN(h.q12)}`} /> : null}
                  <ShareRing v={(() => { const c = lo.peopleOf.get(h.cnes); return c?.n ? c.n_sus / c.n : 0; })()} label="Especialistas que atendem SUS" sub="da equipe da área neste hospital" />
                </div>
                {(() => { const mine = ins.filter((x) => x.cnes === h.cnes); return mine.length ? (
                  <div className="lo-here"><div className="ix-box-h"><span className="lo-spark" />Inteligência desta conta</div>{mine.map((x) => <InsightCard key={x.id} x={x} nav={nav} compact detail />)}</div>
                ) : null; })()}
                <HospitalPayers lo={lo} h={h} />
                <HospitalCapacity lo={lo} h={h} nav={nav} />
                <HospitalStages ls={ls} lo={lo} h={h} nav={nav} />
                <div className="ix-box">
                  <div className="ix-box-h">{lo.fam?.proc} por mês · SUS</div>
                  {(() => { const pj = projH(perM, h, lo); return serSt !== "ok" ? <p className="ix-empty">{serSt === "erro" ? "A produção mensal não respondeu agora. Reabra esta conta em instantes." : "Carregando série…"}</p> : months.length ? <><LineChart values={perM} labels={[...months.map(compLabel), ...(pj ? nextComps(months[months.length - 1], 6).map(compLabel) : [])]} proj={pj?.p} band={pj?.band} head={(() => { const s12 = perM.slice(-12).reduce((a, b) => a + b, 0), av = s12 / Math.min(12, perM.length); return s12 ? <div className="lo-line-head"><b>{fmtN(s12)}</b><small>nos últimos 12 meses{av >= 1 ? ` · média de ${fmtN(Math.round(av))} por mês` : ""}</small></div> : undefined; })()} />{pj ? <p className="ix-note"><Nature k="projecao" /> Se o ritmo dos últimos 24 meses continuar, são cerca de {fmtN(pj.sum)} {lo.fam?.proc} nos próximos 6 meses (faixa de 95%: {fmtN(pj.lo)} a {fmtN(pj.hi)}). Reta por mínimos quadrados sobre a série do SUS; não é meta nem promessa.</p> : null}</> : <p className="ix-empty">Carregando série…</p>; })()}
                </div>
                <div className="ix-grid2">
                  <div className="ix-box">
                    <div className="ix-box-h">Que procedimentos (12 meses)</div>
                    {(() => {
                      // por tipo (ex.: angioplastia × cirurgia; transcateter × cirurgia valvar): cada produto conversa com uma parte do volume
                      const byRule = new Map<string, number>(); for (const [code, n] of byProc) { const r = procName.get(code)?.rule || "outros"; if (/^material/.test(r)) continue; byRule.set(r, (byRule.get(r) || 0) + n); }
                      const tot = [...byRule.values()].reduce((a, b) => a + b, 0);
                      return byRule.size > 1 ? <div className="lo-split">{[...byRule].sort((a, b) => b[1] - a[1]).map(([r, n]) => <span key={r}><b>{n / tot < 0.005 ? "<1" : Math.round((n / tot) * 100)}%</b>{r}<small>{fmtN(n)}</small></span>)}</div> : null;
                    })()}
                    {(allProc ? byProc : byProc.slice(0, 8)).map(([code, n]) => <div key={code} className="ix-row lo-procs"><span title={code}>{procName.get(code)?.name}</span><Bar v={n} max={byProc[0][1]} color={/endovascular|angioplastia|transcateter|endourologia|ressec|abla/.test(procName.get(code)?.rule || "") ? "#1d2430" : "#a3abb7"} /><b>{n}</b></div>)}
                    {byProc.length > 8 ? <button className="lo-more" onClick={() => setAllProc(!allProc)}>{allProc ? "Mostrar menos" : `Ver os ${byProc.length} procedimentos`}</button> : null}
                    {!byProc.length ? <p className="ix-empty">O último registro do SUS nesta linha é anterior aos 12 meses mostrados.</p> : null}
                  </div>
                  <div className="ix-box">
                    <div className="ix-box-h">Tese da conta</div>
                    {sc?.s.filter((x) => x.pts > 0).map((x) => <div key={x.k} className="lo-sig"><span className="lo-sig-g"><Arc v={(x.pts / x.max) * 100} size={44} tone="mix"><b style={{ fontSize: 13 }}>{x.pts}</b></Arc><small>de {x.max}</small></span><span><em>{x.k}</em>{x.fact}</span></div>)}
                    {sc?.s.some((x) => !x.pts) ? <p className="lo-evid">Ainda não somam no índice: {sc.s.filter((x) => !x.pts).map((x) => x.k.toLowerCase()).join(" e ")}.</p> : null}
                    <p className="ix-note">Índice da conta ({sc?.total}/100), calculado só com fatos públicos sobre a instituição. Não avalia pessoas.</p>
                  </div>
                </div>
                <div className="ix-box">
                  <div className="ix-box-h">Compras públicas ligadas ao CNPJ</div>
                  {sc?.buys.length ? sc.buys.map((b) => <BuyLine key={b.id} b={b} />) : <Instead tone="piscina" act={{ l: "Ver editais do estado", go: () => nav.go("compras") }}>Este hospital compra {lo.fam?.device} fora do portal público ou por outro CNPJ. {(() => { const k = lo.buys.filter((b) => b.uf === h.uf).length; return k ? `Em ${ufName(h.uf)}, ${k} edita${k === 1 ? "l saiu" : "is saíram"} nos últimos 2 anos.` : "O motor confere todo dia."; })()}</Instead>}
                </div>
                <div className="ix-box">
                  <div className="ix-box-h">Congressos da especialidade em {ufName(h.uf)} · próximos 12 meses</div>
                  {sc?.next.length ? sc.next.map((c) => <a key={c.id} className="ix-li" onClick={() => nav.go("eventos", c.id)}><b>{c.name}</b><small>{fmtRange(c.start_date, c.end_date)} · {place(c.city, c.state)}</small></a>) : (() => { const nx = ls.congresses.filter((c) => c.status !== "descartado" && (c.start_date || "") >= today()).sort((a, b) => a.start_date!.localeCompare(b.start_date!))[0]; return nx ? <><p className="lo-evid">Sem data anunciada em {ufName(h.uf)} até agora. O próximo da especialidade no Brasil:</p><a className="ix-li" onClick={() => nav.go("eventos", nx.id)}><b>{nx.name}</b><small>{fmtRange(nx.start_date, nx.end_date)} · {place(nx.city, nx.state)}</small></a></> : <p className="ix-empty">O robô procura novas datas todo dia.</p>; })()}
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
      <div className="lo-buy-h"><span className={`lo-pill ${open ? "ok" : ""}`}>{open ? "Aberta" : b.prices?.length ? "Com resultado" : /^abert/i.test(b.status || "") || !b.status ? "Prazo encerrado" : b.status}</span><b>{b.orgao_name || b.unit_name}</b><SaveBtn kind="compra" refId={b.id} label={b.orgao_name || b.title || b.id} /></div>
      <p>{b.title}</p>
      <small>{[b.city && `${b.city}/${b.uf}`, b.modality, b.published_at && `publicada em ${new Date(b.published_at).toLocaleDateString("pt-BR")}`, b.closes_at && (isCred(b) ? `credenciamento ${open ? "aberto" : "encerrado"} · janela até ${new Date(b.closes_at).getFullYear()}` : `${open ? "encerra" : "encerrou"} em ${new Date(b.closes_at).toLocaleDateString("pt-BR")}`), itemsValue(b) ? `itens da linha: ${brl(itemsValue(b))} estimados` : null, b.value_est && Math.abs(Number(b.value_est) - itemsValue(b)) > 1 ? `edital completo: ${brl(b.value_est)}` : null].filter(Boolean).join(" · ")}</small>
      {b.items?.length ? <ul>{b.items.slice(0, 6).map((it, i) => { const hp = (b.prices || []).find((p) => p.n === it.n); return <li key={i}>{it.qtd ? <b>{fmtN(Number(it.qtd))} {it.unidade || "un"}</b> : null} {(it.descricao || "").replace(/\(\s*\)/g, "").trim()}{hp ? <em className="lo-hp"> · homologado {brl(hp.unit)} cada</em> : it.valor_unit_est ? <em> · {brl(it.valor_unit_est)} cada (estimado)</em> : null}</li>; })}</ul> : null}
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
          {famHabs.length ? famHabs.map((x) => <div key={x.c} className="lo-hab on"><i />{capF(x.d)}</div>) : <p className="ix-empty">{lo.fam?.short} não exige habilitação própria neste cadastro, ou ela ainda não foi registrada no CNES.</p>}
          {otherHabs.slice(0, 4).map((x) => <div key={x.c} className="lo-hab"><i />{capF(x.d)}</div>)}
          {equip.length ? <div className="lo-equip">{equip.slice(0, 8).map(([c, e]) => <span key={c}><b>{e.n}</b>{capF(e.d)}{e.sus ? <small> · {e.sus} SUS</small> : null}</span>)}</div> : null}
        </div>
        <div className="ix-box">
          <div className="ix-box-h">Capital humano · especialistas no CNES</div>
          {counts.length ? Object.entries(cbos).map(([cbo, l]) => { const c = counts.find((x) => x.cbo === cbo); return c ? <div key={cbo} className="ix-row"><span>{l}</span><span className="lo-dim">{c.n_sus ? `${c.n_sus} atende${c.n_sus === 1 ? "" : "m"} SUS` : "fora do SUS"}</span><b>{c.n}</b></div> : null; }) : <p className="ix-empty">O cadastro deste hospital no CNES ainda não lista especialistas da área com vínculo próprio.</p>}
          {counts.length > 1 && lo.peopleOf.get(h.cnes) ? <div className="ix-row"><span><b>Total de pessoas</b></span><span className="lo-dim">{lo.peopleOf.get(h.cnes)!.n_sus} atendem SUS</span><b>{lo.peopleOf.get(h.cnes)!.n}</b></div> : null}
          {spk.length ? <p className="lo-a" style={{ marginTop: 8 }}>Quem já deu aula em congressos da base:</p> : null}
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
      <p className="ix-note">Ligação por nome e especialidade com o cadastro público do CNES (regra estrita, sem IA). O volume é do hospital, nunca da pessoa. Se a ligação estiver errada, avise para corrigirmos.</p>
    </div>
  );
}

/** Publicações do palestrante: só autoria brasileira com o nome escrito exatamente igual (nome de 3+ palavras, sem IA). */
export function PersonWorks({ name }: { name: string }) {
  const lo = useContext(LoCtx);
  const fams = (lo?.fams || []).map((f) => f.id).filter((x) => /^[a-z_]+$/.test(x));
  const [rows, setRows] = useState<{ id: string; title: string | null; year: number | null; venue: string | null; doi: string | null; url: string | null }[] | null>(null);
  const [bad, setBad] = useState(false);
  const strict = name.trim().split(/\s+/).length >= 3;
  useEffect(() => {
    if (!strict || !fams.length) { setRows([]); return; }
    let alive = true; setRows(null); setBad(false);
    // só as famílias desta área (o id é "família:W…"); a mesma obra aparece uma vez por família → uma linha por obra
    supa().from("lo_works").select("id,title,year,venue,doi,url").filter("authors", "cs", JSON.stringify([{ name: name.trim(), br: true }])) /* jsonb: o array vai como JSON (antes ia como "[object Object]" e a busca falhava) */.or(fams.map((f) => `id.like.${f}:*`).join(",")).order("year", { ascending: false }).order("id").limit(150)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) { setBad(true); return; }
        const seen = new Set<string>(), out: any[] = [];
        for (const x of (data as any[]) || []) { const k = String(x.id).split(":")[1] || x.id; if (seen.has(k)) continue; seen.add(k); out.push(x); }
        setRows(out);
      }, () => alive && setBad(true));
    return () => { alive = false; };
  }, [name, fams.join()]);
  const [all, setAll] = useState(false);
  if (bad) return <div className="ix-box"><div className="ix-box-h"><Gem />Publicações</div><Instead>A base de publicações não respondeu agora. Reabra o perfil em instantes.</Instead></div>;
  if (!rows?.length) return null;
  return (
    <div className="ix-box">
      <div className="ix-box-h"><Gem />Publicações · OpenAlex · {rows.length}</div>
      {(all ? rows : rows.slice(0, 8)).map((w) => (
        <a key={w.id} className="ix-li" href={safeHref(w.doi ? `https://doi.org/${w.doi.replace(/^https?:\/\/doi\.org\//, "")}` : w.url || "") || undefined} target="_blank" rel="noreferrer"><b>{w.title || "Sem título"}</b><small>{[w.year, w.venue].filter(Boolean).join(" · ")}{w.doi ? " · DOI ↗" : ""}</small></a>
      ))}
      {rows.length > 8 ? <button className="lo-more" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver todas (${rows.length})`}</button> : null}
      <p className="ix-note">Autoria brasileira com o nome idêntico, nos temas desta área. Pode haver homônimos: confira pelo link.</p>
    </div>
  );
}

/* ───────────── 3. Compras públicas ───────────── */
export function LoPurchases({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  const [st0, setSt] = useState<"abertas" | "todas" | null>(null), [q, setQ] = useState("");
  const sc = useUfScope();
  if (!lo.ready) return <Wait lo={lo} />;
  // abre em "Abertas" só quando existe edital aberto no recorte; senão já mostra o histórico
  const hasOpen = lo.buys.some((b) => isOpen(b) && sc.inScope(b.uf)), st = st0 || (hasOpen ? "abertas" : "todas");
  const s = normTxt(q);
  const list = lo.buys.filter((b) => (st === "todas" || isOpen(b)) && sc.inScope(b.uf) && (!s || normTxt(`${b.orgao_name} ${b.unit_name} ${b.title} ${b.city} ${(b.items || []).map((i) => i.descricao).join(" ")}`).includes(s)))
    .sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || (b.published_at || "").localeCompare(a.published_at || ""));
  const ufs = [...new Set(lo.buys.map((b) => b.uf).filter(Boolean) as string[])].sort();
  const total = list.reduce((a, b) => a + itemsValue(b), 0); // só os itens da linha, não o edital inteiro
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Compras públicas" sub={<>Editais com item de {lo.fam?.device} publicados no PNCP nos últimos 2 anos.{lo.buys.some(isOpen) ? ` ${lo.buys.filter(isOpen).length} com prazo aberto agora.` : ""} Só editais de compra de material (credenciamento de serviço fica fora). Mostramos o que foi pedido, o órgão, o valor dos itens da linha e o preço homologado agregado — nunca o nome de quem venceu.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Compras públicas · ${lo.fam?.short}`, ["Situação", "Órgão", "Cidade", "UF", "Objeto", "Modalidade", "Publicação", "Encerramento", "Valor estimado (R$)", "Itens", "Link"], list.map((b) => [isOpen(b) ? "Aberta" : b.status, b.orgao_name, b.city, b.uf, b.title, b.modality, b.published_at?.slice(0, 10), b.closes_at?.slice(0, 10), b.value_est, (b.items || []).map((i) => `${i.qtd || ""} ${i.descricao}`).join(" | "), b.url]))} />} />
      {lo.buys.length ? (() => { const open = lo.buys.filter(isOpen); const pg = priceGroups(lo).find((g) => !g.wide && g.n >= 3); const byUf = [...open.reduce((m, b) => m.set(b.uf || "?", (m.get(b.uf || "?") || 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]); const exp = lo.buys.filter((b) => b.valid_until && b.valid_until >= today() && b.valid_until <= new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10)).length; return (
        <Verdict src={["PNCP"]} compact
          fact={<>{open.length ? <><b>{open.length}</b> edita{open.length === 1 ? "l aberto" : "is abertos"}</> : <><b>{lo.buys.length}</b> edita{lo.buys.length === 1 ? "l publicado" : "is publicados"} em 2 anos</>} com item de {lo.fam?.device}{byUf[0] && byUf[0][0] !== "?" ? <>, mais em <b>{ufName(byUf[0][0])}</b></> : null}{pg ? <>; preço homologado mediano de {pg.label.toLowerCase()}: <b>{brl(pg.med)}</b></> : null}.</>}
          means={open.length ? <>Editais em andamento agora; o preço homologado é a referência pública do mercado.</> : <>O histórico mostra o ritmo das publicações e o preço de referência; o próximo edital aparece aqui no dia em que sair.</>}
          next={exp ? <>{exp} ata{exp === 1 ? "" : "s"} de registro de preços vence{exp === 1 ? "" : "m"} nos próximos 120 dias (veja a vigência no painel de preços).</> : <>Filtre por estado e acompanhe os editais abertos em Minha lista.</>} />
      ); })() : null}
      <MyShare lo={lo} />
      <div className="lx-bar">
        <label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar órgão, cidade ou item" /></label>
        <div className="lx-filters">
          <div className="seg">{hasOpen ? <button className={st === "abertas" ? "on" : ""} onClick={() => setSt("abertas")}>Abertas</button> : null}<button className={st === "todas" ? "on" : ""} onClick={() => setSt("todas")}>Todas</button></div>
          <UfSelect s={sc} ufs={ufs} />
        </div>
      </div>
      {!lo.buys.length ? <Empty lo={lo} what="compras públicas carregadas" /> : (
        <>
          <BuyRhythm lo={lo} inScope={sc.inScope} />
          <PricePanel lo={lo} />
          {list.length ? <p className="lo-a" style={{ margin: "0 0 14px" }}>{list.length} edita{list.length === 1 ? "l" : "is"}{total ? <> · itens da linha somam <b>{brl(total)}</b> estimados</> : null}</p> : null}
          <div className="lo-buys">{list.map((b) => <BuyLine key={b.id} b={b} />)}</div>
          {!list.length ? <Instead tone="piscina" act={{ l: "Ver todos os editais", go: () => { setQ(""); setSt("todas"); sc.setUf(sc.mine.length ? "__br" : ""); } }}>{q ? <>A busca “{q}” não aparece nos editais deste recorte.</> : <>Os editais desta linha saíram em outros estados. Veja o Brasil inteiro.</>}</Instead> : null}
        </>
      )}
      <Src>Fonte: PNCP (Portal Nacional de Contratações Públicas). Edital não é compra realizada; valor estimado não é preço contratado. Preço homologado é mostrado só agregado (mediana e faixa), sem nome de fornecedor.</Src>
    </div>
  );
}


/** Ritmo das compras públicas: editais publicados por mês (24 meses) e onde estão — fato do PNCP. */
function BuyRhythm({ lo, inScope }: { lo: LO; inScope: (u?: string | null) => boolean }) {
  const buys = lo.buys.filter((b) => b.published_at && inScope(b.uf));
  const end = new Date(); const months: string[] = [];
  for (let i = 23; i >= 0; i--) { const d = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - i, 1)); months.push(d.toISOString().slice(0, 7)); }
  const n = months.map((m) => buys.filter((b) => b.published_at!.slice(0, 7) === m).length);
  const v = months.map((m) => buys.filter((b) => b.published_at!.slice(0, 7) === m).reduce((a, b) => a + itemsValue(b), 0));
  const y1 = n.slice(-12).reduce((a, b) => a + b, 0);
  const byUf = [...buys.filter((b) => b.published_at! >= months[12]).reduce((m, b) => m.set(b.uf || "?", (m.get(b.uf || "?") || 0) + 1), new Map<string, number>())].filter(([u]) => u !== "?").sort((a, b) => b[1] - a[1]).slice(0, 6);
  const mx = Math.max(1, ...byUf.map((x) => x[1]));
  if (buys.length < 3) return null;
  return (
    <div className="ix-grid2 lo-rhythm">
      <div className="ix-box">
        <div className="ix-box-h">Editais publicados por mês <Nature k="fato" /></div>
        <LineChart values={n} labels={months.map((m) => compLabel(m.replace("-", "")))} height={130} fmt={(x) => `${fmtN(x)} edita${x === 1 ? "l" : "is"}`} />
        <div className="lx-kpis ix-kpis lo-mini-kpis"><span><b>{fmtN(y1)}</b>editais desde {compLabel(months[12].replace("-", ""))}</span>{v.slice(-12).some((a) => a > 0) ? <span><b>{brlShort(v.slice(-12).reduce((a, b) => a + b, 0))}</b>estimado nos itens da linha</span> : null}</div>
      </div>
      <div className="ix-box">
        <div className="ix-box-h">Onde os editais saíram · desde {compLabel(months[12].replace("-", ""))} <Nature k="fato" /></div>
        {byUf.map(([u, c]) => <div key={u} className="ln-bar"><span>{ufName(u)}</span><i style={{ width: `${(c / mx) * 100}%` }} /><b>{fmtN(c)}</b></div>)}
        <p className="ix-note">Valor estimado do órgão, só dos itens da linha; não é preço contratado. Data de publicação no PNCP. O número de editais cresce também porque mais órgãos passaram a publicar no portal.</p>
      </div>
    </div>
  );
}

/** Participação da PRÓPRIA empresa nos resultados homologados: ela e "o resto do mercado", nunca outro nome. */
type Share = { configured: boolean; small?: boolean; since?: string; until?: string; total_bids?: number; share_pct?: number; total_value_k?: number; mine_value_k?: number; mine_bids?: number; error?: string };
export function MyShare({ lo }: { lo: LO }) {
  const { me } = useMe();
  const [d, setD] = useState<Share | null>(null);
  useEffect(() => {
    if (me?.role !== "cliente" || !lo.fam || lo.fam.members) return; let alive = true; // participação: uma linha por vez (a proteção é por linha no gateway)
    fetch(`/api/share?family=${lo.fam.id}`, { cache: "no-store" }).then((r) => r.json()).then((j) => alive && setD(j)).catch(() => alive && setD(null));
    return () => { alive = false; };
  }, [me?.role, lo.fam?.id]);
  if (me?.role !== "cliente" || !d || d.error) return null;
  const per = d.since && d.until ? `${new Date(d.since + "T12:00").toLocaleDateString("pt-BR", { month: "short", year: "numeric" })} a ${new Date(Date.parse(d.until + "T12:00") - 864e5).toLocaleDateString("pt-BR", { month: "short", year: "numeric" })}` : "";
  if (!d.configured) return <div className="lo-share off"><Gem size={13} /><span><b>Sua participação nos editais</b>Para ver a fatia da {me.org?.name || "sua empresa"} nos resultados homologados, peça à Lonora o cadastro do CNPJ da empresa. Só vocês veem esse número.</span></div>;
  // a base mínima é decidida no servidor: com poucas outras empresas, "o resto do mercado" poderia expor uma delas
  if (d.small) return <div className="lo-share off"><Gem size={13} /><span><b>Sua participação nos editais</b>Ainda não há outras empresas suficientes nos resultados homologados de {lo.fam?.device} ({per}) para comparar sem expor nenhuma delas. O número aparece aqui assim que a base permitir.</span></div>;
  const v = (d.share_pct || 0) / 100;
  return (
    <div className="lo-share">
      <ShareRing v={v} label="Sua participação" sub="valor homologado" size={86} />
      <div className="lo-share-t">
        <span className="lx-eyebrow"><Gem />Só a {me.org?.name || "sua empresa"} vê</span>
        <b>{String(d.share_pct).replace(".", ",")}% do valor homologado em editais públicos de {lo.fam?.device}</b>
        <small>Cerca de {brl((d.mine_value_k || 0) * 1000)} de {brl((d.total_value_k || 0) * 1000)} · {fmtN(d.mine_bids || 0)} de {fmtN(d.total_bids || 0)} editais com resultado · {per} (meses fechados). O restante é o mercado somado, sem nome de empresa.</small>
      </div>
    </div>
  );
}

/** Preço homologado agregado e anônimo + atas que vencem (recompra prevista). */
function PricePanel({ lo }: { lo: LO }) {
  const all = priceGroups(lo).filter((g) => g.n >= 3), // 3 editais no mínimo: com 2, a "mediana" já foi média de uma fibra e um aparelho
     groups = all.filter((g) => !g.wide), wide = all.filter((g) => g.wide);
  const [more, setMore] = useState(false);
  const t = today();
  const atas = lo.buys.filter((b) => b.valid_until && b.valid_until >= t).sort((a, b) => (a.valid_until || "").localeCompare(b.valid_until || "")).slice(0, 8);
  if (!groups.length && !atas.length) return null;
  return (
    <div className="ix-grid2" style={{ marginTop: 0, marginBottom: 16 }}>
      <div className="ix-box">
        <div className="ix-box-h">Preço homologado · dado público agregado</div>
        {groups.length ? (more ? groups : groups.slice(0, 6)).map((g) => (
          <div key={g.label} className="lo-pr">
            {(() => { const span = Math.max(1, g.max - g.min), at = (v: number) => `${Math.max(0, Math.min(100, ((v - g.min) / span) * 100))}%`; return (<>
            <div className="lo-pr-h"><b>{g.label}</b><span><em>{brl(g.med)}</em>preço do meio</span></div>
            {/* faixa estática (não é controle): linha = do menor ao maior preço; trecho cheio = metade central dos editais; traço = preço do meio */}
            <div className="lo-pr-bar" aria-hidden="true"><i style={{ left: at(g.p25), width: `calc(${at(g.p75)} - ${at(g.p25)})` }} /><u style={{ left: at(g.med) }} /></div>
            <div className="lo-pr-l"><span>{brl(g.min)}<small>menor</small></span><span className="mid">{brl(g.p25)} a {brl(g.p75)}<small>metade dos editais</small></span><span>{brl(g.max)}<small>maior</small></span></div>
            <small className="lo-pr-n">{g.n} edita{g.n === 1 ? "l" : "is"} com resultado · {g.ufs} estado{g.ufs === 1 ? "" : "s"}</small>
            </>); })()}
          </div>
        )) : <p className="ix-empty">Os preços homologados aparecem quando os editais têm resultado publicado.</p>}
        {groups.length > 6 ? <button className="lo-more" onClick={() => setMore(!more)}>{more ? "Mostrar menos" : `Ver os ${groups.length} itens`}</button> : null}
        {wide.length ? <p className="lo-evid">Sem preço de referência, porque o mesmo nome reúne produtos muito diferentes: {wide.map((g) => g.label.toLowerCase()).join(", ")}.</p> : null}
        <p className="ix-note">Mediana dos preços homologados no Portal Nacional de Contratações Públicas (PNCP), um voto por edital. Fora da conta: serviço, lote, kit, pacote, item externo ou temporário e valores fora da faixa central. Sem nome de fornecedor e sem marca.</p>
      </div>
      <div className="ix-box">
        <div className="ix-box-h">Vigência de atas de registro de preços</div>
        {atas.length ? atas.map((b) => { const d = Math.round((Date.parse(b.valid_until!.slice(0, 10)) - Date.parse(t)) / 864e5); return (
          <a key={b.id} className="ix-li" href={safeHref(b.url) || undefined} target="_blank" rel="noreferrer"><b>{b.orgao_name}</b><small>{b.city ? `${b.city}/${b.uf} · ` : ""}vigência até ~{new Date(b.valid_until!).toLocaleDateString("pt-BR")} ({d} dia{d === 1 ? "" : "s"})</small></a>
        ); }) : <p className="ix-empty">As atas lidas já venceram. Novas atas entram aqui no dia em que o resultado é homologado.</p>}
        <p className="ix-note">Ata de registro de preços vale até 1 ano (Lei 14.133, art. 84). Data estimada a partir da homologação.</p>
      </div>
    </div>
  );
}

/* ───────────── 4. Ciência ───────────── */
export function LoScience({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  const mo = useMore(lo.fam?.id || "");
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
      <Head ls={ls} lo={lo} title="Ciência e evidência" sub={<>{fmtN(lo.works.length)} publicações sobre {lo.fam?.sci} com pelo menos um autor de instituição brasileira, desde 2021{lo.trials.length ? <>, e {fmtN(lo.trials.length)} estudo{lo.trials.length === 1 ? "" : "s"} clínico{lo.trials.length === 1 ? "" : "s"} com centro no Brasil</> : null}.</>}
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
            {list.slice(0, mo.n).map((w) => (
              <div key={w.id} className="lo-work">
                <div className="lo-buy-h"><span className="lo-pill">{w.year}</span><b>{w.title}</b><SaveBtn kind="publicacao" refId={w.id} label={w.title || w.id} /></div>
                <small>{[w.venue, (w.institutions || []).slice(0, 3).map((i) => i.name).join(" · "), w.cited_by ? `${w.cited_by} citações` : null].filter(Boolean).join(" · ")}</small>
                <p>{(w.authors || []).slice(0, 8).map((a) => a.name).join(", ")}{(w.authors || []).length > 8 ? ` e mais ${(w.authors || []).length - 8}` : ""}</p>
                {safeHref(w.url) ? <a className="lo-link" href={safeHref(w.url)} target="_blank" rel="noreferrer">{w.doi ? `DOI ${w.doi}` : "Abrir"} ↗</a> : null}
              </div>
            ))}
            <MoreBtn total={list.length} m={mo} />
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
  const { prefs } = usePrefs();
  const [uf, setUf] = useState(""), [openQ, setOpenQ] = useState<string | null>(null), [all, setAll] = useState(false);
  if (!lo.ready) return <Wait lo={lo} />;
  if (lo.noSus) return <NoSus ls={ls} lo={lo} nav={nav} title="Oportunidades" />;
  const mine = prefs?.ufs || [];
  const inT = (u?: string | null) => (uf ? u === uf : !mine.length || (!!u && mine.includes(u)));
  const nat = natG(lo), t = today(), in120 = new Date(Date.parse(t + "T12:00:00Z") + 120 * 864e5).toISOString().slice(0, 10);
  const vols = lo.hospitals.map((h) => h.q12).filter((x) => x > 0).sort((a, b) => a - b);
  const med = vols.length ? vols[Math.floor(vols.length / 2)] : 0;
  const hs = lo.hospitals.filter((h) => h.q12 > 0 && inT(h.uf));
  type Row = { id: string; t: string; s: string; k: string; go: () => void };
  const H = (h: Hospital, k: string, s: string): Row => ({ id: h.cnes, t: h.name, s: `${place(h.city, h.uf)} · ${s}`, k, go: () => nav.go("hospitais", h.cnes) });
  // 1. crescem acima do Brasil, com base de comparação mínima — ordenadas pelo acréscimo real (não só o %)
  const grow = lo.full ? hs.filter((h) => h.qprev >= MIN_PREV && h.growth != null && h.growth >= nat + 0.1).sort((a, b) => (b.q12 - b.qprev) - (a.q12 - a.qprev)).map((h) => H(h, `+${fmtN(h.q12 - h.qprev)}`, `${pct(h.growth)} em 12 meses (Brasil ${pct(nat)})`)) : [];
  // 2. edital aberto ou ata que vence em até 120 dias
  const bids = hs.map((h) => { const b = lo.buysOf(h); const o = b.filter(isOpen); const at = b.filter((x) => x.valid_until && x.valid_until >= t && x.valid_until <= in120).sort((x, y) => (x.valid_until || "").localeCompare(y.valid_until || "")); return { h, o, at }; })
    .filter((x) => x.o.length || x.at.length).sort((a, b) => b.o.length - a.o.length || (a.at[0]?.valid_until || "9").localeCompare(b.at[0]?.valid_until || "9"))
    .map(({ h, o, at }) => H(h, o.length ? "aberto" : "ata", o.length ? (isCred(o[0]) ? `credenciamento aberto${o[0].closes_at ? ` até ${new Date(o[0].closes_at).getFullYear()}` : ""}` : `edital aberto${o[0].closes_at ? `, prazo ${new Date(o[0].closes_at).toLocaleDateString("pt-BR")}` : ""}`) : `ata vence em ${new Date(at[0].valid_until!).toLocaleDateString("pt-BR")}`));
  // 3. estrutura pronta e volume abaixo da metade dos hospitais que fazem
  const room = hs.map((h) => ({ h, f: hospFacts(lo, h.cnes) })).filter(({ h, f }) => f.habs.length && f.eq > 0 && h.q12 < med).sort((a, b) => b.f.eq - a.f.eq)
    .map(({ h, f }) => H(h, `${f.eq} equip.`, `habilitado no CNES, ${fmtN(h.q12)} ${lo.fam?.proc} em 12 meses (metade dos hospitais faz mais de ${fmtN(med)})`));
  // 4. estados com peso no volume e nenhum congresso da especialidade nos próximos 12 meses
  const tot = lo.hospitals.reduce((x, h) => x + h.q12, 0) || 1;
  const byUf = new Map<string, number>(); for (const h of lo.hospitals) if (h.uf) byUf.set(h.uf, (byUf.get(h.uf) || 0) + h.q12);
  // edição prevista (marca anual/bienal ainda não anunciada) entra na frase: "sem congresso" seria contraditório com o calendário
  const t0 = today(), in12 = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
  const predUf = new Map<string, string[]>();
  for (const sr of buildSeries(ls.congresses)) if (sr.predicted && sr.predicted >= t0 && sr.predicted <= in12 && sr.last.state) predUf.set(sr.last.state, [...(predUf.get(sr.last.state) || []), sr.predicted]);
  const stage = [...byUf].filter(([u, v]) => v / tot >= 0.02 && !(S.nextByUf.get(u) || []).length && (!uf || u === uf)).sort((a, b) => b[1] - a[1])
    .map(([u, v]): Row => { const pr = (predUf.get(u) || []).sort()[0]; return { id: u, t: ufName(u), s: `${fmtN(v)} ${lo.fam?.proc} em 12 meses · ${((v / tot) * 100).toFixed(1).replace(".", ",")}% do Brasil${pr ? ` · edição prevista ~${compLabel(pr.slice(0, 4) + pr.slice(5, 7))}, ainda não anunciada` : ""}`, k: pr ? "só previsto" : "sem congresso", go: () => nav.go("mapa", u) }; });
  const Q = [
    { id: "grow", c: "aqua", q: "Onde o volume cresce acima do Brasil?", d: `Hospitais com ${lo.fam?.proc} subindo pelo menos 10 pontos acima do país, ordenados pelo acréscimo real.`, rows: grow, empty: lo.full ? `As contas do recorte seguem o ritmo do país (${pct(nat)} em 12 meses).` : "A comparação precisa de 24 meses de série, ainda em carga." },
    { id: "bids", c: "steel", q: "Onde há edital agora ou em breve?", d: `Edital público aberto com ${lo.fam?.device}, ou ata de registro de preços que vence em até 120 dias.`, rows: bids, empty: "Sem prazo correndo nas contas do recorte. O motor confere os editais todo dia às 08:30." },
    { id: "room", c: "lav", q: "Onde há estrutura e pouco volume?", d: `Habilitados e equipados para a linha no CNES, mas abaixo da metade dos hospitais em volume. Espaço para crescer.`, rows: room, empty: "No recorte, nenhuma conta habilitada e equipada ficou abaixo da metade dos hospitais em volume." },
    { id: "stage", c: "slate", q: "Onde não há congresso da especialidade?", d: `Estados com pelo menos 2% do volume do Brasil e sem congresso anunciado para os próximos 12 meses (edição só prevista aparece marcada).`, rows: stage, empty: "Os estados do recorte com 2% ou mais do volume têm congresso anunciado." },
  ];
  const ufs = [...byUf.keys()].sort();
  const rank = S.ranked.filter((x) => inT(x.h.uf));
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Oportunidades" sub={<>Quatro perguntas que a sua equipe faz toda semana, respondidas com fatos públicos. Cada resposta diz por que a conta está ali.</>}
        right={<select className="lx-select" value={uf} onChange={(e) => setUf(e.target.value)}>{mine.length ? <option value="">Meu território ({mine.length <= 3 ? mine.join(", ") : `${mine.length} estados`})</option> : <option value="">Todo o Brasil</option>}{ufs.map((u) => <option key={u} value={u}>{ufName(u)}</option>)}</select>} />
      <div className="lo-oq">
        {Q.filter((x) => x.rows.length).map((x) => { const open = openQ === x.id; const rows = open ? x.rows : x.rows.slice(0, 5); return (
          <section key={x.id} className={`lo-oq-c c-${x.c}`}>
            <header><i /><span>{x.q}</span><b>{fmtN(x.rows.length)}</b></header>
            <p>{x.d}</p>
            <div className="lo-oq-l">
              {rows.map((r) => <button key={r.id} onClick={r.go}><span><b>{r.t}</b><small>{r.s}</small></span><em>{r.k}</em></button>)}
            </div>
            {x.rows.length > 5 ? <button className="lo-oq-more" onClick={() => setOpenQ(open ? null : x.id)}>{open ? "Mostrar menos" : `Ver as ${fmtN(x.rows.length)}`}</button> : null}
          </section>
        ); })}
      </div>
      {Q.some((x) => !x.rows.length) ? <div className="lo-oq-ok">{Q.filter((x) => !x.rows.length).map((x) => <Instead key={x.id} tone="agua"><b>{x.q}</b> {x.empty}</Instead>)}</div> : null}
      <section className="lo-oq-all">
        <button className="lo-oq-tg" onClick={() => setAll(!all)}><span>Todas as contas pelo índice da conta</span><small>Volume, crescimento, editais e agenda científica no estado, somados de 0 a 100 · {fmtN(rank.length)} contas</small><em>{all ? "Fechar" : "Abrir"}</em></button>
        {all ? <div className="lo-oq-rank">
          {rank.slice(0, 150).map((x) => <button key={x.h.cnes} onClick={() => nav.go("hospitais", x.h.cnes)}><b>{x.total}</b><span><strong>{x.h.name}</strong><small>{place(x.h.city, x.h.uf)} · {x.s.filter((y) => y.pts).map((y) => y.k.toLowerCase()).join(" · ") || "poucos sinais"}</small></span></button>)}
          <div className="lo-oq-exp"><Xls n={rank.length} onClick={() => exportCsv(`Oportunidades · ${lo.fam?.short}`, ["Hospital", "Cidade", "UF", "Índice da conta", ...(S.ranked[0]?.s.map((x) => x.k) || []), "Motivos"], rank.map((x) => [x.h.name, x.h.city, x.h.uf, x.total, ...x.s.map((y) => y.pts), x.s.map((y) => y.fact).join(" | ")]))} /></div>
        </div> : null}
      </section>
      <Src>SIH/SUS, CNES, PNCP e agenda de congressos, cruzados por regras fixas. Índice só de instituições; nenhuma avaliação de pessoas.</Src>
    </div>
  );
}

/* ───────────── 6. Motores (mapa vivo, com dados reais) ───────────── */
const MOTORS = [
  { k: "M01 Taxonomia · SIGTAP", t: "M01", n: "Motor que classifica os procedimentos", src: "SIGTAP / DATASUS", freq: "semanal" },
  { k: "M02 Produção SUS · SIH", t: "M02", n: "Motor que lê a produção do SUS", src: "SIH / DATASUS", freq: "semanal" },
  { k: "M03 Hospitais · CNES", t: "M03", n: "Motor que identifica os hospitais", src: "CNES + IBGE", freq: "semanal" },
  { k: "M04 Capacidade e especialistas · CNES", t: "M04", n: "Motor que lê estrutura e especialistas", src: "CNES (HB, EQ, LT, PF)", freq: "semanal" },
  { k: "M05 Compras públicas · PNCP", t: "M05", n: "Motor que lê compras públicas e preços", src: "PNCP", freq: "diário" },
  { k: "M09 Ciência · OpenAlex", t: "M09", n: "Motor que lê publicações científicas", src: "OpenAlex", freq: "semanal" },
  { k: "M10 Estudos clínicos · ClinicalTrials.gov", t: "M10", n: "Motor que lê estudos clínicos", src: "ClinicalTrials.gov", freq: "semanal" },
];
export function LoMotors({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  const { isOwner } = useMe();
  if (!lo.ready) return <Wait lo={lo} />;
  const last = (k: string) => lo.runs.find((r) => r.motor === k);
  const lastOk = (k: string) => lo.runs.find((r) => r.motor === k && (r.status === "ok" || r.status === "parcial"));
  const crawl = ls.runs.find((r) => r.status !== "running");
  const inc = lo.procs.filter((p) => p.include), exc = lo.procs.filter((p) => !p.include);
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Motores de inteligência" sub="A origem de cada ativo de dados: fonte oficial → motor → portão de qualidade → banco com origem e data → cruzamento. O que não passa no portão fica retido, com o motivo." />
      <div className="lo-flow">
        <div className="lo-flow-col"><span className="lo-flow-h">Fontes</span>{MOTORS.map((m) => <div key={m.t} className="lo-node src">{m.src}</div>)}<div className="lo-node src">Sites de congressos</div></div>
        <div className="lo-flow-arrow" />
        <div className="lo-flow-col"><span className="lo-flow-h">Motores</span>
          {MOTORS.map((m) => { const r = last(m.k); return <div key={m.t} className={`lo-node eng ${r?.status || "nunca"}`}>{m.n}<small>{r ? (r.status === "running" ? "rodando agora" : r.status === "erro" ? "tenta de novo no próximo ciclo" : `${fmtN(r.accepted)} aceitos`) : "aguardando 1ª execução"}</small></div>; })}
          <div className={`lo-node eng ${crawl?.status === "error" ? "erro" : "ok"}`}>Motor que encontra congressos<small>{fmtN(ls.congresses.length)} edições</small></div>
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
              <div className="lo-buy-h"><span className={`lo-pill ${r?.status === "ok" || r?.status === "parcial" ? "ok" : r?.status === "erro" ? "err" : ""}`}>{r ? (r.status === "ok" ? "Em dia" : r.status === "parcial" ? "Em dia, continua no próximo ciclo" : r.status === "running" ? "Rodando" : "Tenta de novo no próximo ciclo") : "Aguardando"}</span><b>{m.n}</b><small className="lo-dim">{m.freq}</small></div>
              <p className="ix-mini">{m.src}{ok ? ` · última carga ${new Date(ok.finished_at || ok.started_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : ""}</p>
              {r ? <div className="lx-kpis ix-kpis">{r.accepted ? <span><b>{fmtN(r.accepted)}</b>registros aceitos</span> : <span><b>em dia</b>nada mudou na fonte</span>}{r.rejected ? <span><b>{fmtN(r.rejected)}</b>retidos em conferência</span> : null}</div> : null}
              {r?.status === "erro" && r.notes?.erro ? <p className="ix-note">Motivo: {String(r.notes.erro)}</p> : null}
              {isOwner ? lo.quar.filter((q) => q.motor === m.k).slice(0, 4).map((q) => <p key={q.id} className="lo-q-item"><b>{q.ref}</b> {q.reason}</p>) : null}
            </div>
          );
        })}
      </div>
      <div className="ix-box" style={{ marginTop: 16 }}>
        <div className="ix-box-h">Taxonomia · procedimentos da linha {lo.fam?.short} (SIGTAP {inc[0]?.competence || ""})</div>
        {inc.map((p) => <div key={p.code} className="ix-row"><span>{p.name}</span><span className="lo-dim">{p.rule}</span><b className="lo-code">{p.code}</b></div>)}
        {exc.length ? <details className="lo-details"><summary>{exc.length} procedimentos parecidos deixados de fora (cardíacos, congênitos, oclusivos)</summary>{exc.map((p) => <div key={p.code} className="ix-row"><span>{p.name}</span><span className="lo-dim">fora</span><b className="lo-code">{p.code}</b></div>)}</details> : null}
        <p className="ix-note">Classificação por regras públicas (código e nome da tabela SIGTAP), revisada em 09/12/2026: códigos fora da linha — como dissecção do pescoço, pseudoaneurisma periférico e artrodeses de membros — ficam de fora.</p>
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
  const [tone, setTone] = useState<Tone | "">("");
  const sc = useUfScope();
  if (!lo.ready) return <Wait lo={lo} />;
  const list = ins.filter((x) => (!tone || x.tone === tone) && (!x.uf || sc.inScope(x.uf)));
  const ufs = [...new Set(ins.map((x) => x.uf).filter(Boolean) as string[])].sort();
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Sinais de mercado" sub={<>{ins.length ? `${ins.length} sinais` : "Sinais"} de inteligência sobre {lo.fam?.label.toLowerCase()}, gerados pelo cruzamento das bases. Primeiro o que pede ação. Peso só para instituições, territórios e eventos — nunca para pessoas.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Sinais de mercado · ${lo.fam?.short}`, ["Tipo", "Sinal", "Detalhe", "Fontes", "UF"], list.map((x) => [TONE[x.tone].l, x.title, x.body, x.chips.map((c) => `${c.s}: ${c.t}`).join(" | "), x.uf]))} />} />
      <div className="lx-bar">
        <div className="lx-filters">
          <div className="seg"><button className={!tone ? "on" : ""} onClick={() => setTone("")}>Todas · {ins.length}</button>{(Object.keys(TONE) as Tone[]).map((t) => { const n = ins.filter((x) => x.tone === t).length; return n ? <button key={t} className={tone === t ? "on" : ""} onClick={() => setTone(t)}>{TONE[t].l} · {n}</button> : null; })}</div>
          <UfSelect s={sc} ufs={ufs} />
        </div>
      </div>
      {!ins.length ? <Empty lo={lo} what="sinais (os motores de inteligência ainda estão cruzando as bases)" /> : <div className="lo-sig-list">{list.map((x) => <InsightRow key={x.id} x={x} nav={nav} />)}</div>}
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
  // estado escolhido: o Brasil sai e o estado ocupa o mapa inteiro, com os hospitais dele
  const box = useMemo(() => {
    if (!sel || !BR_PATHS[sel]) return null;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const m of BR_PATHS[sel].matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)) { const x = +m[1], y = +m[2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const span = Math.max(x1 - x0, y1 - y0), pad = span * 0.08;
    return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2, span };
  }, [sel]);
  const ptsUf = useMemo(() => {
    if (!box || !sel) return [];
    const H = pts.filter((p) => p.h.uf === sel); const m = Math.max(1, ...H.map((p) => p.h.q12));
    return H.map((p) => ({ ...p, r: box.span * (0.006 + Math.sqrt(p.h.q12 / m) * 0.03) }));
  }, [box, pts, sel]);
  const tip = (e: React.MouseEvent, t: string, s2: string) => { const r = ref.el?.getBoundingClientRect(); if (r) setHov({ x: e.clientX - r.left, y: e.clientY - r.top, t, s: s2 }); };
  const dark = (u: string) => { const v = val(u); return !diverging && v != null && v > 0 && Math.sqrt(v / max) > 0.62; };
  return (
    <div className="lo-br" ref={(el) => { ref.el = el; }} onMouseLeave={() => setHov(null)}>
      {box && sel ? (
        <div className="lo-br-state" key={sel}>
          <button className="lo-br-back" onClick={() => onPick(sel)}>← Brasil inteiro</button>
          <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} className="lo-br-svg st" role="img" aria-label={`Mapa de ${UF_NAMES[sel] || sel} · ${layer}`}>
            <defs><linearGradient id="lo-st-g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#f4f7fa" /><stop offset="1" stopColor="#dfe7ee" /></linearGradient><filter id="lo-st-sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy={box.span * 0.012} stdDeviation={box.span * 0.018} floodColor="#1e293b" floodOpacity=".16" /></filter></defs>
            <path d={BR_PATHS[sel]} className="lo-br-uf st" style={{ fill: "url(#lo-st-g)" }} filter="url(#lo-st-sh)" onMouseMove={(e) => tip(e, UF_NAMES[sel] || sel, `${layer}: ${show(val(sel))}`)} />
            {dots ? ptsUf.map(({ h, x, y, r }) => (
              <circle key={h.cnes} cx={x} cy={y} r={r} className="lo-br-dot st" onClick={(e) => { e.stopPropagation(); onHosp(h.cnes); }}
                onMouseMove={(e) => { e.stopPropagation(); tip(e, h.name, `${h.city || ""} · ${fmtN(h.q12)} ${lo.fam?.proc} em 12m`); }} />
            )) : null}
          </svg>
          <span className="lo-br-stn"><b>{UF_NAMES[sel] || sel}</b>{layer}: {show(val(sel))} · {ptsUf.length} hospitais com {lo.fam?.proc} no SUS</span>
        </div>
      ) : (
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
      )}
      {hov ? <div className="lo-br-tip" style={{ left: hov.x, top: hov.y }}><b>{hov.t}</b><span>{hov.s}</span></div> : null}
      <div className="lo-br-legend">
        <span className="lo-br-l">{layer}</span>
        <span className={`lo-br-ramp ${diverging ? "div" : ""}`} />
        <span className="lo-br-mm"><small>{diverging ? "queda" : "menor"}</small><small>{diverging ? "alta" : "maior"}</small></span>
        <button className={`lo-br-toggle ${dots ? "on" : ""}`} onClick={() => setDots(!dots)}><i />Hospitais · {fmtN(sel ? ptsUf.length : pts.length)}</button>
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
  { k: "priv", ask: "Onde os planos de saúde pagam mais?" },
  { k: "part", ask: "Onde há cirurgia particular registrada?" },
  { k: "benef", ask: "Onde há mais gente com plano de saúde?" },
] as const;
type LayerK = (typeof LENSES)[number]["k"];
export function LoMap({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ins = useInsights(ls, lo);
  const S = useSignals(ls, lo);
  const [layer, setLayer] = useState<LayerK>("vol");
  const [moreL, setMoreL] = useState(false);
  // além do SUS: quem declara atender particular (CNES), registros fora do SUS (CIHA, piso) e pessoas com plano (ANS)
  const pf = usePayerFlags(), ben = useBenef(), ciha = useCiha(lo, lo.ready);
  const declara = useMemo(() => { const m = new Map<string, { n: number; part: number; plano: number }>(); if (pf) for (const h of lo.hospitals) if (h.uf && h.q12) { const v = m.get(h.uf) || { n: 0, part: 0, plano: 0 }; v.n++; const f = pf.get(h.cnes); if (f?.part) v.part++; if (f?.plano) v.plano++; m.set(h.uf, v); } return m; }, [pf, lo.hospitals]);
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
    if (layer === "benef") return ben?.by.get(u) ?? null;
    if (layer === "part") return ciha?.by.get(u)?.part || null;
    const v = data.get(u); if (!v) return null;
    return layer === "vol" ? v.vol : layer === "cresc" ? (lo.full && v.prev >= MIN_PREV && !lo.gapUF.has(u) ? (v.vol - v.prev) / v.prev : null) : layer === "pncp" ? v.pncp : layer === "spec" ? v.spec : layer === "cong" ? v.famT : layer === "trial" ? v.trial : layer === "priv" ? (lo.ans?.ready ? lo.ans.byUf.get(u)?.events ?? null : null) : v.ins;
  };
  const ufsAll = Object.keys(BR_PATHS);
  const vals = ufsAll.map(val).filter((x): x is number => x != null);
  const max = Math.max(1e-9, ...vals.map(Math.abs));
  const color = (x: number | null) => {
    if (x == null || x === 0) return "rgba(255,255,255,.72)";
    if (layer === "cresc") return x >= 0 ? `rgba(31,200,176,${0.16 + 0.66 * Math.min(1, x / max)})` : `rgba(245,154,74,${0.16 + 0.66 * Math.min(1, -x / max)})`;
    return `rgba(18,136,190,${0.07 + 0.78 * Math.sqrt(x / max)})`;
  };
  const show = (x: number | null) => (x == null ? "sem registro" : layer === "cresc" ? pct(x) : fmtN(Math.round(x)));
  if (!lo.ready) return <Wait lo={lo} />;
  if (lo.noSus) return <NoSus ls={ls} lo={lo} nav={nav} title="Território" />;
  const unit: Record<LayerK, string> = { vol: `${lo.fam?.proc} ${pagos(lo.fam?.proc)} pelo SUS em 12 meses`, cresc: "variação de 12 meses contra os 12 anteriores", spec: "especialistas da área (pessoas distintas) no cadastro de estabelecimentos", pncp: `editais de ${lo.fam?.device} nos últimos 2 anos`, cong: `palestras sobre ${lo.fam?.short.toLowerCase()} nos congressos do estado (programações lidas)`, trial: "estudos clínicos com centro no estado", ins: "sinais de mercado ativos", part: `registros particulares informados pelos hospitais (CIHA${ciha ? `, ${compLabel(ciha.from)} a ${compLabel(ciha.to)}` : ""}; é o mínimo observado)`, benef: `pessoas com plano de assistência médica (ANS${ben ? `, ${ben.period}` : ""})`, priv: `internações pagas por planos (ANS, ${compLabel(lo.ans?.from)} a ${compLabel(lo.ans?.to)})` };
  const ranked = ufsAll.map((u) => ({ u, v: val(u) })).filter((x): x is { u: string; v: number } => x.v != null && x.v !== 0).sort((a, b) => b.v - a.v);
  // especialistas: a base é o total de PESSOAS no Brasil (quem atua em dois estados não conta duas vezes)
  const total = layer === "cresc" ? 0 : layer === "spec" ? lo.peopleBR.n || ranked.reduce((a, x) => a + x.v, 0) : ranked.reduce((a, x) => a + x.v, 0);
  const share = (v: number) => (total ? ` (${Math.round((v / total) * 100)}%)` : "");
  const answer = !ranked.length ? (layer === "cresc" && !lo.full ? "A comparação de crescimento precisa de 24 meses de série, ainda em carga." : "Nenhum estado tem registro desta pergunta para a linha escolhida.")
    : layer === "cresc" && ranked[0].v < 0 ? <>Estados comparáveis em queda. Menor: <b>{ufName(ranked[0].u)}</b> ({pct(ranked[0].v)}); maior queda: <b>{ufName(ranked[ranked.length - 1].u)}</b> ({pct(ranked[ranked.length - 1].v)}).</>
    : layer === "cresc" ? <>Maior alta: <b>{ufName(ranked[0].u)}</b> ({pct(ranked[0].v)}).{ranked[ranked.length - 1].v < 0 ? <> Maior queda: <b>{ufName(ranked[ranked.length - 1].u)}</b> ({pct(ranked[ranked.length - 1].v)}).</> : " Todos os comparáveis em alta."}</>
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
      <div className="lo-lens" role="tablist">{LENSES.filter((x) => (x.k !== "priv" || lo.ans?.ready) && (x.k !== "benef" || ben) && (x.k !== "part" || ciha?.part) && (moreL || x.k === layer || (["vol", "cresc", "priv", "pncp"] as string[]).includes(x.k)) && !(x.k === "pncp" && lo.ans?.ready && !moreL && layer !== "pncp")).map((x) => <button key={x.k} role="tab" aria-selected={layer === x.k} className={layer === x.k ? "on" : ""} onClick={() => setLayer(x.k)}>{x.ask}</button>)}<button className="lo-lens-more" onClick={() => setMoreL(!moreL)}>{moreL ? "Menos perguntas" : "Mais perguntas"}</button></div>
      <section className="lo-answer"><p>{answer}</p><small>Quanto mais {layer === "cresc" ? "intensa a cor (água é alta, laranja é queda), maior a variação de 12 meses contra os 12 anteriores" : `escuro o estado, maior o número de ${unit[layer]}`}.</small></section>
      <div className="lo-map">
        <BrazilMap lo={lo} val={val} color={color} show={show} sel={sel} layer={LENSES.find((x) => x.k === layer)!.ask.replace("?", "")} max={max} diverging={layer === "cresc"} onPick={pick} onHosp={(c) => nav.go("hospitais", c)} />
        <div className="lo-map-side">
          {!sel || !d ? (
            <>
              <div className="lo-side-h"><span>Ranking dos estados</span><small>{LENSES.find((x) => x.k === layer)!.ask}</small></div>
              {ranked.slice(0, 12).map((x, i) => (
                <a key={x.u} className="lo-rank" onClick={() => pick(x.u)}>
                  <span className="lo-rank-n">{i + 1}</span><span className="lo-rank-u">{ufName(x.u)}</span>
                  <span className="lo-rank-bar"><i style={{ width: `${Math.max(3, (Math.abs(x.v) / max) * 100)}%`, background: layer === "cresc" ? (x.v >= 0 ? "#1FC8B0" : "#F59A4A") : "linear-gradient(90deg, #1EA8E0, #8B6CF0)" }} /></span>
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
              {(() => { const g = lo.full && d.prev >= MIN_PREV && !lo.gapUF.has(sel) ? (d.vol - d.prev) / d.prev : null; const share = d.vol / all; return (
                <Verdict src={["SUS", "Congressos", "PNCP"]}
                  fact={<><b>{(share * 100).toFixed(1).replace(".", ",")}%</b> do volume nacional{g != null ? <>, <b>{pct(g)}</b> em 12 meses</> : null}; {d.cong ? <>{d.cong} congresso{d.cong === 1 ? "" : "s"} da especialidade nos próximos 12 meses</> : <>nenhum congresso da especialidade com data anunciada</>}{d.open ? <>; {d.open} edita{d.open === 1 ? "l aberto" : "is abertos"}</> : null}{lo.gapUF.has(sel) ? <>. Falta mês no DATASUS ({lo.gapUF.get(sel)!.map(compLabel).join(", ")}): sem comparação até sair</> : null}.</>}
                  means={g != null && g >= Math.max(0.15, natG(lo) + 0.05) && !d.cong ? <>Território crescendo acima do Brasil (que {moveu(natG(lo))}), sem congresso da área com data anunciada.</> : g != null && g >= Math.max(0.15, natG(lo) + 0.05) ? <>Território crescendo acima do Brasil (que {moveu(natG(lo))}), com agenda científica ativa.</> : share >= 0.08 ? <>Território central: peso grande no volume nacional.</> : g != null && g < 0 ? <>Território em retração no SUS.</> : g == null ? <>Crescimento ainda sem base de comparação.</> : <>Território estável.</>}
                  next={<>Veja as contas-chave do estado abaixo{d.cong ? " e os congressos que acontecem aqui" : ""}.</>} />
              ); })()}
              <ShareRing v={d.vol / all} label="do volume nacional" sub={`${fmtN(d.vol)} ${lo.fam?.proc} em 12 meses`} size={70} />
              <div className="lo-map-kpis" style={{ marginTop: 10 }}>
                <K k="vol" b={fmtN(d.vol)} l={`${lo.fam?.proc} em 12 meses`} sub={`${((d.vol / all) * 100).toFixed(1).replace(".", ",")}% do Brasil${lo.full && d.prev >= MIN_PREV && !lo.gapUF.has(sel) ? ` · ${pct((d.vol - d.prev) / d.prev)}` : ""}`} />
                <K k="spec" b={fmtN(d.spec)} l="especialistas no CNES" sub={`${d.hosp} hospitais com produção`} />
                <K k="pncp" b={fmtN(d.pncp)} l="editais públicos" sub={`${d.open} abertos`} />
                <K k="cong" b={fmtN(d.famT)} l={`palestras sobre ${lo.fam?.short.toLowerCase()}`} sub={`em ${d.famC} congresso${d.famC === 1 ? "" : "s"} · ${d.cong} congresso${d.cong === 1 ? "" : "s"} nos próximos 12 meses`} />
                <K k="trial" b={fmtN(d.trial)} l="estudos clínicos" />
                <K k="ins" b={fmtN(d.ins)} l="sinais ativos" />
                {lo.ans?.ready ? <K k="priv" b={fmtN(lo.ans.byUf.get(sel)?.events || 0)} l="internações por planos de saúde" sub={`ANS · ${compLabel(lo.ans.from)} a ${compLabel(lo.ans.to)} · ${(((lo.ans.byUf.get(sel)?.events || 0) / (lo.ans.events || 1)) * 100).toFixed(1).replace(".", ",")}% do Brasil`} /> : null}
                {declara.get(sel)?.part ? <K k="part" b={fmtN(declara.get(sel)!.part)} l="hospitais da linha que declaram internação particular" sub={`de ${fmtN(declara.get(sel)!.n)} com produção no SUS · cadastro CNES`} /> : null}
                {ciha?.by.get(sel)?.part ? <K k="part" b={`${fmtN(ciha.by.get(sel)!.part)}+`} l="registros particulares da linha em 12 meses" sub="CIHA · mínimo informado pelos hospitais" /> : null}
                {ben?.by.get(sel) ? <K k="benef" b={`${(ben.by.get(sel)! / 1e6).toFixed(ben.by.get(sel)! >= 1e6 ? 1 : 2).replace(".", ",")} mi`} l="pessoas com plano de assistência médica" sub={`ANS · ${ben.period}`} /> : null}
              </div>
              <Pulse lo={lo} uf={sel} compact />
              {mine.length ? <div className="lo-here"><div className="ix-box-h"><span className="lo-spark" />Sinais em {ufName(sel)}</div>{mine.slice(0, 4).map((x) => <InsightCard key={x.id} x={x} nav={nav} compact detail />)}</div> : null}
              {lo.full && d.prev >= MIN_PREV && !lo.gapUF.has(sel) ? (() => {
                // contribuição de cada hospital para a variação do estado (escala real, não só o %)
                const delta = d.vol - d.prev; if (Math.abs(delta) < Math.max(10, d.prev * 0.01)) return null; // variação mínima não tem "quem puxou"
                const hs = lo.hospitals.filter((h) => h.uf === sel).map((h) => ({ h, dd: h.q12 - h.qprev })).filter((x) => (delta > 0 ? x.dd > 0 : x.dd < 0)).sort((a, b) => (delta > 0 ? b.dd - a.dd : a.dd - b.dd)).slice(0, 4);
                if (!hs.length) return null;
                return <div className="ix-box" style={{ marginTop: 12 }}><div className="ix-box-h">{delta > 0 ? `Quem puxou o crescimento (+${fmtN(delta)} no estado)` : `Onde está a queda (${fmtN(delta)} no estado)`}</div>
                  {hs.map(({ h, dd }) => <a key={h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("hospitais", h.cnes)}><span><b>{h.name}</b><small>{place(h.city, null)} · {dd > 0 ? "+" : ""}{fmtN(dd)} procedimentos</small></span><b>{Math.abs(dd / delta) <= 1 ? `${Math.round((dd / delta) * 100)}%` : `${dd > 0 ? "+" : ""}${fmtN(dd)}`}</b></a>)}
                  <p className="ix-note">Parte de cada hospital na variação do estado em 12 meses. Quando um hospital sozinho mexeu mais que o estado inteiro (outros andaram ao contrário), aparece o número, não o percentual.</p>
                </div>;
              })() : null}
              {top.length ? <div className="ix-box" style={{ marginTop: 12 }}><div className="ix-box-h">Contas-chave do estado</div>{top.map((h) => <a key={h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("hospitais", h.cnes)}><span><b>{h.name}</b><small>{h.city}</small></span><Bar v={h.q12} max={top[0].q12} /><b>{fmtN(h.q12)}</b></a>)}</div> : null}
            </>
          )}
        </div>
      </div>
      <Src>Contornos: IBGE. Volume: SIH/SUS{lo.ans?.ready ? " · Saúde suplementar: ANS D-TISS (12 meses fechados; os meses mais recentes ficam de fora porque os prestadores enviam com atraso)" : ""} · Especialistas: CNES · Editais: PNCP · Congressos: base Lonora · Estudos: ClinicalTrials.gov. Pontos = hospitais, do tamanho do volume no SUS.</Src>
    </div>
  );
}


/* ───────────── Cruzamentos estratégicos (congresso × palestrante × hospital × mercado) ───────────── */
type TalkX = { person_id: string; congress_id: string; talk: string; session?: string | null; role?: string; c: any; medico: string };
/** O que cada hospital traz para a mesa: volume, habilitação, equipamento, compras, estudos. */
export function hospFacts(lo: LO, cnes: string) {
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
      <em className={measured ? "m" : x.base ? "e" : "n"}>{measured ? "números da programação desta edição" : x.base ? `números da edição passada, ${edYear(x)}; ${edWait(x)}` : x.future ? "programação ainda não publicada" : "programação desta edição não lida"}</em>
    </span>
  );
}
/** Congresso: fatos cruzados da programação e a rede (palestrante → hospital → mercado → outros congressos). Nunca recomenda. */
function CongressCross({ ls, lo, x, nav }: { ls: LS; lo: LO; x: CI; nav: Nav }) {
  const I = useIntel(ls);
  const [all, setAll] = useState(false);
  const t = today();
  const talks = I.talks as unknown as TalkX[];
  const base = x.base;
  const grade = base ? talks.filter((a) => a.congress_id === base.id) : [];
  // quem PALESTRA (mesa e moderação não entram): os mesmos nomes que formam os números da ficha
  const gl = lessons(grade as any), spkIds = new Set(x.people);
  const people = [...new Map(grade.filter((a) => spkIds.has(a.person_id)).map((a) => [a.person_id, a.medico])).entries()];
  const famRe = lo.fam?.talk;
  const rows = people.map(([pid, name]) => {
    const cn = [...(lo.linksBy.byPerson.get(pid) || [])];
    const other = talks.filter((a) => a.person_id === pid && a.congress_id !== base?.id);
    const nextOther = other.filter((a) => (a.c.start_date || "") >= t).sort((a, b) => a.c.start_date.localeCompare(b.c.start_date))[0];
    const famHere = gl.filter((l) => l.people.includes(pid) && famRe && talkOf(lo.fam, l.talk, l.session)).length;
    return { pid, name, cn, others: new Set(other.map((a) => a.congress_id)).size, nextOther, famHere };
  }).filter((r) => r.cn.length).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const reach = x.reachHosp.map((c) => hospFacts(lo, c));
  const nHab = reach.filter((f) => f.habs.length).length, nEq = reach.filter((f) => f.eq).length, nBuy = reach.filter((f) => f.buys.length).length, nOpen = reach.filter((f) => f.open.length).length, nTr = reach.filter((f) => f.trials.length).length;
  const multi = rows.filter((r) => r.nextOther).length;
  const ufH = x.c.state ? lo.hospitals.filter((h) => h.uf === x.c.state) : [];
  const ufG = lo.full && !lo.gapUF.has(x.c.state || "") && ufH.reduce((a, h) => a + h.qprev, 0) >= MIN_PREV ? (ufH.reduce((a, h) => a + h.q12, 0) - ufH.reduce((a, h) => a + h.qprev, 0)) / ufH.reduce((a, h) => a + h.qprev, 0) : null;
  const why: { s: SrcK; t: React.ReactNode }[] = [];
  const L = x.basisLead;
  if (x.reachVol) why.push({ s: "SUS", t: <>{L}{L ? "os" : "Os"} palestrantes atuam em <b>{x.reachHosp.length} hospitais</b> que fazem <b>{Math.round(x.reachShare * 100)}%</b> dos {lo.fam?.proc} do SUS ({fmtN(x.reachVol)} por ano).</> });
  if (nHab || nEq) why.push({ s: "CNES", t: <><b>{nHab}</b> desses hospitais têm habilitação da linha e <b>{nEq}</b> têm {equipOf(lo.fam).label}.</> });
  if (nBuy) why.push({ s: "PNCP", t: <><b>{nBuy}</b> {nBuy === 1 ? "hospital fez" : "hospitais fizeram"} edital público de {lo.fam?.device} nos últimos 2 anos{nOpen ? <> — <b>{nOpen}</b> com edital aberto agora</> : null}.</> });
  if (nTr) why.push({ s: "Estudos", t: <><b>{nTr}</b> {nTr === 1 ? "é centro" : "são centros"} de estudos clínicos ativos da linha.</> });
  if (x.famTalks) why.push({ s: "Congressos", t: <>{L}<b>{x.famTalks} palestras</b> sobre {lo.fam?.short.toLowerCase()} ({Math.round(x.famShare * 100)}% da programação{x.themeIdx ? `, ${x.themeIdx.toFixed(1).replace(".", ",")}× a média das programações do ano` : ""}).</> });
  if (multi) why.push({ s: "Congressos", t: <><b>{multi}</b> palestrantes {L ? `da edição passada, de ${edYear(x)},` : "desta programação"} também estão em programações de outros congressos dos próximos 12 meses.</> });
  if (x.c.state) why.push({ s: "SUS", t: <>{ufName(x.c.state)} concentra <b>{Math.round(x.ufShare * 100)}%</b> do volume nacional{ufG != null ? <> e <b>{moveu(ufG)}</b> em 12 meses</> : null}.</> });
  if (x.overlap.length) why.push({ s: "Congressos", t: <>Na mesma data: <b>{x.overlap[0].name}</b>{x.overlap.length > 1 ? ` e mais ${x.overlap.length - 1}` : ""}.</> });
  // histórico da marca: palestras do tema em cada edição com programação lida (fato, sem nota)
  const hist = [...x.editions].filter((e) => e.start_date).sort((a, b) => a.start_date!.localeCompare(b.start_date!)).map((e) => {
    const g = lessons(talks.filter((a) => a.congress_id === e.id) as any); const fam = g.filter((a) => talkOf(lo.fam, a.talk, a.session)).length;
    return { y: e.start_date!.slice(0, 4), n: g.length, fam, share: g.length ? fam / g.length : 0 };
  }).filter((h) => h.n >= 20);
  return (
    <>
      {hist.length >= 2 ? (
        <div className="ix-box">
          <div className="ix-box-h">Palestras sobre {lo.fam?.short.toLowerCase()} em cada edição da marca <Nature k="fato" /></div>
          <LineChart values={hist.map((h) => h.fam)} labels={hist.map((h) => h.y)} height={110} fmt={(v) => `${fmtN(v)} palestras`} />
          <div className="ln-yr">{hist.map((h) => <span key={h.y}><b>{(h.share * 100).toFixed(1).replace(".", ",")}%</b>{h.y} · {fmtN(h.n)} na grade</span>)}</div>
          <p className="ix-note">Só edições com programação lida (20+ palestras). Descreve a programação; não mede público nem retorno.</p>
        </div>
      ) : null}
      <div className="lo-why">
        <div className="ix-box-h"><Gem />{x.prevBase ? `Cruzamentos da edição passada, de ${edYear(x)}` : "Cruzamentos desta programação"}</div>
        {why.length ? why.map((w, i) => <div key={i} className="lo-why-r"><i style={{ background: SRC_COLOR[w.s] }} /><span>{w.t}</span><u title={SRC_HINT[w.s]}>{SRC_LABEL[w.s]}</u></div>) : <p className="ix-empty">Os cruzamentos aparecem quando a programação (desta ou da última edição) for lida.</p>}
      </div>
      {x.base ? <div className="ix-box">
        <div className="ix-box-h">{x.prevBase ? `Quem palestrou na edição passada, de ${edYear(x)}, e onde atua` : "Quem palestra e onde atua"}</div>
        {rows.length ? (
          <div className="lo-net">
            <div className="lo-net-h"><span>Palestrante</span><span>Onde atua</span><span>O hospital no mercado</span><span>Outros congressos</span></div>
            {(all ? rows : rows.slice(0, 12)).map((r) => {
              const f = hospFacts(lo, r.cn.sort((a, b) => (lo.hospitals.find((h) => h.cnes === b)?.q12 || 0) - (lo.hospitals.find((h) => h.cnes === a)?.q12 || 0))[0]);
              return (
                <div key={r.pid} className="lo-net-r">
                  <a onClick={() => nav.go(THEMES[ls.area] ? "perfis" : "medicos", r.pid)}><b>{r.name}</b>{r.famHere ? <small>{r.famHere} palestra{r.famHere === 1 ? "" : "s"} do tema</small> : null}</a>
                  <a onClick={() => f.h && nav.go("hospitais", f.h.cnes)}>{f.h?.name || estName(lo, r.cn)}<small>{f.h?.city ? `${f.h.city}/${f.h.uf}` : estCity(lo, r.cn)}{r.cn.length > 1 ? ` · +${r.cn.length - 1}` : ""}</small></a>
                  <FactChips f={f} />
                  <span>{r.nextOther ? <a onClick={() => nav.go("eventos", r.nextOther!.congress_id)}>{r.nextOther.c.name}<small>{fmtD(r.nextOther.c.start_date)}</small></a> : <small className="lo-dim">{r.others ? `${r.others} já realizado${r.others === 1 ? "" : "s"}` : "só este, até aqui"}</small>}</span>
                </div>
              );
            })}
            {rows.length > 12 ? <button className="lo-more" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver os ${rows.length} (A–Z)`}</button> : null}
          </div>
        ) : lo.miss?.includes("Vínculos") || lo.miss?.includes("Especialistas") ? <Instead>O cadastro de hospitais não respondeu agora. Recarregue em instantes para ver onde cada palestrante atua.</Instead> : <Instead>Os palestrantes desta programação ainda não têm vínculo único no cadastro de hospitais. A ligação só é feita quando não há dúvida de quem é a pessoa.</Instead>}
        <p className="ix-note">Fatos públicos em ordem A–Z: programação do congresso, cadastro do CNES, SIH/SUS, PNCP e ClinicalTrials.gov. Ligação palestrante ↔ hospital feita automaticamente por nome e especialidade (pode conter erro). Sem nota ou ranking de médicos.</p>
      </div> : null}
    </>
  );
}

/** Hospital: onde encontrar os especialistas desta conta (palcos passados e futuros). */
function HospitalStages({ ls, lo, h, nav }: { ls: LS; lo: LO; h: Hospital; nav: Nav }) {
  const I = useIntel(ls);
  const ci = useCI(ls, lo);
  const spk = new Set((lo.linksBy.byCnes.get(h.cnes) || []).map((l) => l.person_id));
  if (!spk.size) return null;
  const t = today(), ago24 = new Date(Date.parse(t) - 730 * 864e5).toISOString().slice(0, 10);
  const by = new Map<string, { c: any; p: Set<string>; fam: number }>();
  for (const a of I.talks as unknown as TalkX[]) {
    if (!spk.has(a.person_id) || (a.c.start_date || "") < ago24 || (a.c.end_date || a.c.start_date || "") >= t) continue;
    const v = by.get(a.congress_id) || { c: a.c, p: new Set(), fam: 0 };
    v.p.add(a.person_id); if (talkOf(lo.fam, a.talk, a.session)) v.fam++;
    by.set(a.congress_id, v);
  }
  const past = [...by.values()].sort((a, b) => (b.c.start_date || "").localeCompare(a.c.start_date || ""));
  if (!past.length) return null;
  // para cada marca em que a equipe palestrou, a próxima edição (anunciada ou prevista) é onde dá para agir
  const rows: { nx: CI; ev: typeof past[number] }[] = [], seen = new Set<string>();
  for (const ev of past) { const nx = ci.filter((x) => x.future && sameBrand(x.c, ev.c)).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""))[0]; if (nx && !seen.has(nx.c.id)) { seen.add(nx.c.id); rows.push({ nx, ev }); } }
  rows.sort((a, b) => (a.nx.c.start_date || "").localeCompare(b.nx.c.start_date || ""));
  const rest = past.length - rows.length;
  return (
    <div className="ix-box">
      <div className="ix-box-h">Onde a equipe desta conta já palestrou, e quando o congresso volta</div>
      {rows.slice(0, 6).map(({ nx, ev }) => (
        <a key={nx.c.id} className="ix-li lo-li-when" onClick={() => nav.go("eventos", nx.c.id)}>
          <When status={nx.status} days={nx.daysTo} date={nx.c.start_date} /><b>{nx.c.name}</b>
          <small><span className="tx-past">edição passada, {(ev.c.start_date || "").slice(0, 4)}</span> {ev.p.size} especialista{ev.p.size === 1 ? "" : "s"} desta conta {ev.p.size === 1 ? "palestrou" : "palestraram"}{ev.fam ? ` (${ev.fam} palestra${ev.fam === 1 ? "" : "s"} sobre ${lo.fam?.short.toLowerCase()})` : ""}</small>
        </a>
      ))}
      {!rows.length ? <p className="ix-empty">A equipe palestrou em {past.length} congresso{past.length === 1 ? "" : "s"} realizado{past.length === 1 ? "" : "s"}; a próxima edição de cada um aparece aqui quando for anunciada.</p> : rest > 0 ? <p className="lo-evid">E em mais {rest} congresso{rest === 1 ? "" : "s"} realizado{rest === 1 ? "" : "s"} sem próxima edição anunciada.</p> : null}
      <p className="ix-note">Onde a indústria encontra o corpo clínico desta conta. Fonte: programações públicas × cadastro do CNES.</p>
    </div>
  );
}

/* ───────────── 10. Congressos (fatos das programações — a Lonora não avalia nem recomenda congressos) ───────────── */
const fmtD = (d?: string | null) => (d && !isNaN(Date.parse(d + "T12:00")) ? new Date(d + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "").replace(" de ", " ") : "data a confirmar");
const yr = (x: CI) => (x.base?.start_date || "").slice(0, 4);
/** Aviso fixo: descrever, nunca indicar. */
function NeutralNote() {
  return <p className="lo-neutral"><Gem size={12} />A Lonora não avalia, não classifica nem recomenda congressos. Mostra fatos públicos das programações; a decisão é sua.</p>;
}
/** Os fatos de uma programação em anéis (proporções medidas, sem nota). */
/** Fatos da grade para a linha escolhida: densidade, ritmo do tema, choque de sala, sessões compartilhadas e carteira. */
function GridFacts({ x, lo }: { x: CI; lo: LO }) {
  const { me } = useMe();
  const [acc, setAcc] = useState<{ cnes: string; status: string }[] | null>(null);
  useEffect(() => {
    if (me?.role !== "cliente") return; let alive = true;
    fetch("/api/priv", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "accounts_list" }) }).then((r) => r.json()).then((j) => alive && setAcc(j.results || [])).catch(() => alive && setAcc([]));
    return () => { alive = false; };
  }, [me?.role]);
  if (!x.base || !x.famTalks) return null;
  const pp = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toFixed(1).replace(".", ",")} p.p.`;
  const pc = (v: number) => `${(v * 100).toFixed(1).replace(".", ",").replace(",0", "")}%`;
  const y = (x.base.start_date || "").slice(0, 4);
  const mine = (acc || []).filter((a) => a.status !== "perdida" && a.status !== "inativa");
  const inGrid = mine.filter((a) => x.reachHosp.includes(a.cnes));
  const c = x.clash;
  return (
    <div className="lo-gf">
      <div className="lo-gf-c">
        <span className="lo-gf-k">Densidade da grade</span>
        {x.famTalks ? <b>{x.famTalks}<small> de {x.talks} palestras · {pc(x.famShare)}</small></b> : <b>{x.talks}<small> palestras lidas, nenhuma sobre o tema</small></b>}
        <small>{facts(x.famDirect ? `${x.famDirect} com o tema no título` : null, x.famRelated ? `${x.famRelated} pelo tema da sessão` : null)}</small>
      </div>
      {x.yearShare || x.prevShare != null ? (
        <div className="lo-gf-c">
          <span className="lo-gf-k">Ritmo do tema</span>
          <b>{!x.famTalks ? <small>fora desta grade</small> : x.yearShare ? <>{(x.famShare / x.yearShare).toFixed(1).replace(".", ",")}×<small> a média de {y}</small></> : <>{pc(x.famShare)}</>}</b>
          <small>{x.yearShare ? `média das programações de ${y}: ${pc(x.yearShare)}` : ""}{x.yearShare && x.prevShare != null ? " · " : ""}{x.prevShare != null ? `${pp(x.famShare - x.prevShare)} sobre a edição anterior` : ""}</small>
        </div>
      ) : null}
      <div className="lo-gf-c">
        <span className="lo-gf-k">Equipe no evento</span>
        {c.timed >= 2 ? <>
          <b>{c.attend}<small> de {c.timed} palestras para 1 pessoa</small></b>
          <small>{c.peak > 1 ? `até ${c.peak} palestras do tema ao mesmo tempo: cobertura integral pede ${c.peak} pessoas` : `as palestras do tema com horário não se sobrepõem: uma pessoa acompanha as ${c.timed}`}{c.timed < c.total ? ` · ${c.total - c.timed} sem horário completo` : ""}</small>
        </> : <><b>{x.famPeople.length || x.speakers}<small> palestrante{(x.famPeople.length || x.speakers) === 1 ? "" : "s"}{x.famPeople.length ? " do tema" : ""}</small></b><small>a programação não traz o horário de fim; a sobreposição aparece quando trouxer</small></>}
      </div>
      {x.cooc.length ? (
        <div className="lo-gf-c">
          <span className="lo-gf-k">Na mesma sessão</span>
          <b>{x.cooc[0][1]}<small> de {x.famSessions} sessões · {pc(x.cooc[0][2])}</small></b>
          <small>com palestra do tema dividem a mesa com {x.cooc[0][0].toLowerCase()}{x.cooc.length > 1 ? `; também aparecem ${x.cooc.slice(1).map((k) => k[0].toLowerCase()).join(", ").replace(/, ([^,]*)$/, " e $1")}` : ""}</small>
        </div>
      ) : null}
      {me?.role === "cliente" && acc ? (
        <div className="lo-gf-c">
          <span className="lo-gf-k">Sua carteira</span>
          {mine.length ? (inGrid.length ? <><b>{inGrid.length}<small> de {mine.length} contas</small></b><small>{x.prevBase ? `com especialistas que palestraram ${edWhere(x)}` : "com especialistas palestrando nesta programação"}</small></> : <><b style={{ fontSize: 15 }}>{mine.length} conta{mine.length === 1 ? "" : "s"} acompanhada{mine.length === 1 ? "" : "s"}</b><small>{x.prevBase ? `sem especialistas delas ${edWhere(x)}` : "os especialistas delas ainda não estão nesta programação"}</small></>) : <><b style={{ fontSize: 15 }}>Cadastre a carteira</b><small>em Portfólio e carteira, e veja quais contas palestram aqui</small></>}
        </div>
      ) : null}
    </div>
  );
}
function CgRings({ x, lo, small }: { x: CI; lo: LO; small?: boolean }) {
  const sz = small ? 62 : 78, y = x.prevBase ? ` · em ${yr(x)}` : "";
  if (!x.base) return <div className="lo-rings one"><ShareRing size={sz} v={x.ufShare} label={x.c.state ? `Peso de ${ufName(x.c.state)}` : "Peso do estado"} sub={`no volume SUS de ${lo.fam?.short.toLowerCase()}`} /></div>;
  return (
    <div className={`lo-rings ${small ? "sm" : ""}`}>
      <ShareRing size={sz} v={x.famShare} label={`Programação sobre ${lo.fam?.short.toLowerCase()}`} sub={`${x.famTalks} de ${x.talks} palestras${y}`} />
      <ShareRing size={sz} v={x.reachShare} label="Volume SUS onde os palestrantes atuam" sub={`${x.reachHosp.length} hospita${x.reachHosp.length === 1 ? "l" : "is"}${y}`} />
      <ShareRing size={sz} v={x.speakers ? x.inCnes / x.speakers : 0} label="Palestrantes com vínculo hospitalar" sub={`${x.inCnes} de ${x.speakers}${y}`} />
      <ShareRing size={sz} v={x.ufShare} label={x.c.state ? `Peso de ${ufName(x.c.state)}` : "Peso do estado"} sub={`no volume SUS de ${lo.fam?.short.toLowerCase()}`} />
    </div>
  );
}
const dateCell = (x: CI) => x.predicted ? new Date(x.c.start_date! + "T12:00:00").toLocaleDateString("pt-BR", { month: "short", year: "numeric" }).replace(".", "") : fmtD(x.c.start_date);
/** Vitrine do Radar: os próximos congressos com o tema na programação, por DATA (nunca por nota). */
function StrategicStrip({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ci = useCI(ls, lo);
  const list = ci.filter((x) => x.future && (x.daysTo ?? 999) <= 365 && x.famTalks > 0).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || "")).slice(0, 4);
  if (!list.length) return null;
  return (
    <section className="lo-detect">
      <div className="lo-detect-h"><h2><Gem size={15} />{list.every((x) => x.prevBase) ? <>Próximos congressos que já tiveram {lo.fam?.short.toLowerCase()} na edição passada</> : <>Próximos congressos e {lo.fam?.short.toLowerCase()}</>}</h2><p>Em ordem de data, sem avaliação.{list.some((x) => x.prevBase) ? " Onde está escrito edição passada, a programação nova ainda não saiu." : ""}</p><button className="lo-more" onClick={() => nav.go("eventos")}>Ver todos →</button></div>
      <div className="lo-cg-grid">
        {list.map((x) => (
          <button key={x.c.id} className="lo-cg" onClick={() => nav.go("eventos", x.c.id)}>
            <div className="lo-cg-top"><span className="lo-cg-date"><b>{dateCell(x)}</b><small>{x.predicted ? "data prevista" : emDias(x.daysTo, x.status === "acontecendo")}</small></span></div>
            <b className="lo-cg-n">{x.c.name}</b>
            <small className="lo-cg-l">{[x.c.city, x.c.state].filter(Boolean).join("/") || "Local a confirmar"}</small>
            <EdBadge x={x} />
            <small className="lo-cg-f"><b>{x.famTalks}</b> palestra{x.famTalks === 1 ? "" : "s"} sobre {lo.fam?.short.toLowerCase()}{x.famHosp.length ? <> · palestrantes em <b>{x.famHosp.length}</b> hospita{x.famHosp.length === 1 ? "l" : "is"}</> : null}{x.prevBase ? ` em ${yr(x)}` : ""}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
type CgSort = "data" | "tema" | "rede" | "porte";
const CG_SORT: Record<CgSort, string> = { data: "Data", tema: "Palestras do tema", rede: "Volume SUS da rede", porte: "Tamanho da programação" };
/** Sessões do tema: o "plano do congresso" (o que acontece, quando e quem fala), só fatos da programação. */
function ThemeSessions({ ls, lo, x }: { ls: LS; lo: LO; x: CI }) {
  const I = useIntel(ls);
  const [all, setAll] = useState(false);
  if (!x.base) return null;
  const rows = (I.talks as unknown as TalkX[]).filter((a) => a.congress_id === x.base!.id && talkOf(lo.fam, a.talk, a.session) && !/moderador|coordenador|presidente|debatedor|secret/.test((a as any).role || ""));
  const by = new Map<string, { day: string; start: string; talk: string; who: string[] }>();
  for (const a of rows as any[]) { const k = talkId(a); const r = by.get(k) || { day: a.day || "", start: a.start_time || "", talk: a.talk, who: [] as string[] }; if (a.medico && !r.who.includes(a.medico)) r.who.push(a.medico); by.set(k, r); }
  const list = [...by.values()].sort((a, b) => (a.day + a.start).localeCompare(b.day + b.start) || a.talk.localeCompare(b.talk, "pt-BR"));
  if (!list.length) return null;
  return (
    <div className="ix-box">
      <div className="ix-box-h"><Gem />Palestras sobre {lo.fam?.short.toLowerCase()} {edWhere(x)}</div>
      <div className="lo-sess">
        {(all ? list : list.slice(0, 10)).map((r, i) => <div key={i} className="lo-sess-r"><span className="t">{facts(dayLabel(r.day), r.start ? r.start.slice(0, 5) : null) || "horário na programação"}</span><span><b>{r.talk}</b>{r.who.length ? <small>{[...r.who].sort((a, b) => a.localeCompare(b, "pt-BR")).join(" · ")}</small> : null}</span></div>)}
      </div>
      {list.length > 10 ? <button className="lo-more" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver as ${list.length} palestras`}</button> : null}
      <p className="ix-note">Na ordem da programação. Nomes como publicados pelo congresso; sem avaliação de pessoas.</p>
    </div>
  );
}

export function LoEvents({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ci = useCI(ls, lo);
  // congressos atraem o país todo: a lista abre no Brasil inteiro; "Meu recorte" fica a um clique
  const sc = useUfScope(true), uf = sc.uf;
  const [when, setWhen] = useState<"prox" | "real">("prox"), [cmp, setCmp] = useState<string[]>([]), [ord, setOrd] = useState<CgSort>("data"), [showCmp, setShowCmp] = useState(false);
  const t = today();
  const list = useMemo(() => {
    const l = ci.filter((x) => (when === "prox" ? x.future && (x.daysTo ?? 999) <= 400 : !x.future && x.c.start_date! >= new Date(Date.parse(t) - 730 * 864e5).toISOString().slice(0, 10)) && sc.inScope(x.c.state));
    const byDate = (a: CI, b: CI) => (when === "prox" ? 1 : -1) * (a.c.start_date || "").localeCompare(b.c.start_date || "");
    // ordem por um FATO que o próprio usuário escolheu; sem programação vai para o fim nessas ordens
    const key = (x: CI) => (ord === "tema" ? x.famTalks : ord === "rede" ? x.reachShare : ord === "porte" ? x.talks : 0);
    return [...l].sort((a, b) => (ord === "data" ? byDate(a, b) : Number(!a.base) - Number(!b.base) || key(b) - key(a) || byDate(a, b)));
  }, [ci, when, uf, t, ord]);
  const tcount = useMemo(() => { const m = new Map<string, number>(); for (const t of lessons(ls.apps as any)) { const id = t.key.split("|")[0]; m.set(id, (m.get(id) || 0) + 1); } return m; }, [ls.apps]);
  if (!lo.ready) return <Wait lo={lo} />;
  const sel = ci.find((x) => x.c.id === nav.sel) || list[0];
  const ufs = [...new Set(ci.map((x) => x.c.state).filter(Boolean) as string[])].sort();
  const toggle = (id: string) => setCmp((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id].slice(-3)));
  const comp = cmp.map((id) => ci.find((x) => x.c.id === id)).filter(Boolean) as CI[];
  const hBy = new Map(lo.hospitals.map((h) => [h.cnes, h]));
  return (
    <div className="page fade-in lx-page-fill">
      <Head ls={ls} lo={lo} title="Congressos" sub={<>Agenda e fatos das programações sobre {lo.fam?.short.toLowerCase()}. Enquanto a programação nova não sai, mostramos o histórico da edição passada, sempre com o ano.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Congressos · ${lo.fam?.short}`, ["Congresso", "Início", "Cidade", "UF", "Situação", "Programação usada", "Palestras", "Palestrantes", "Dias", "Palestras do tema", "% do tema na programação", "Hospitais na rede", "% do volume SUS da rede", "% do volume SUS do estado"], list.map((x) => [x.c.name, x.c.start_date, x.c.city, x.c.state, x.status, x.base ? (x.prevBase ? `edição de ${yr(x)}` : "esta edição") : "não publicada", x.base ? x.talks : "", x.base ? x.speakers : "", x.base ? x.days : "", x.base ? x.famTalks : "", x.base ? Math.round(x.famShare * 1000) / 10 : "", x.base ? x.reachHosp.length : "", x.base ? Math.round(x.reachShare * 1000) / 10 : "", Math.round(x.ufShare * 1000) / 10]))} />} />
      <NeutralNote />
      <div className="lx-bar">
        <div className="lx-filters">
          <div className="seg"><button className={when === "prox" ? "on" : ""} onClick={() => setWhen("prox")}>Próximos e previstos</button><button className={when === "real" ? "on" : ""} onClick={() => setWhen("real")}>Realizados (2 anos)</button></div>
          <UfSelect s={sc} ufs={ufs} />
          <select className="lx-select" value={ord} onChange={(e) => setOrd(e.target.value as CgSort)} aria-label="Ordenar por">{(Object.keys(CG_SORT) as CgSort[]).map((k) => <option key={k} value={k}>Ordenar: {CG_SORT[k]}</option>)}</select>
        </div>
      </div>
      {comp.length >= 2 && showCmp ? (
        <div className="ix-box lo-cmp">
          <div className="ix-box-h"><Gem />Lado a lado · só fatos<button className="lo-cmp-x" onClick={() => setShowCmp(false)}>Fechar</button></div>
          <div className="lo-cmp-grid" style={{ ["--n" as any]: comp.length }}>
            <span />{comp.map((x) => <b key={x.c.id} className="lo-cmp-h">{x.c.name}<small>{x.predicted ? "data prevista" : fmtD(x.c.start_date)} · {place(x.c.city, x.c.state)}</small><EdBadge x={x} /></b>)}
            <span className="lo-cmp-k">Programação</span>{comp.map((x) => <span key={x.c.id + "p"} className="lo-cmp-v">{x.base ? <><b>{x.talks}<small> palestras</small></b>{x.speakers} palestrantes · {x.days} dia{x.days === 1 ? "" : "s"}{x.prevBase ? ` · edição passada, ${yr(x)}` : ""}</> : <b className="na">ainda não publicada</b>}</span>)}
            <span className="lo-cmp-k">Tema</span>{comp.map((x) => <span key={x.c.id + "t"} className="lo-cmp-v">{x.base ? (x.famTalks ? <><b>{x.famTalks}<small> palestras</small></b>{p1(x.famShare)}% da programação</> : <b className="na">fora da grade lida</b>) : <b className="na">ainda não publicada</b>}</span>)}
            <span className="lo-cmp-k">Rede de hospitais</span>{comp.map((x) => <span key={x.c.id + "r"} className="lo-cmp-v">{x.base ? (x.reachHosp.length ? <><b>{x.reachHosp.length}<small> hospitais</small></b>{p1(x.reachShare)}% do volume SUS</> : <b className="na">sem vínculo confirmado</b>) : <b className="na">ainda não publicada</b>}</span>)}
            <span className="lo-cmp-k">Hospitais novos na rede</span>{(() => {
              // quanto de rede NOVA cada congresso soma aos que estão à esquerda (hospital já contado não conta de novo)
              const tot = lo.hospitals.reduce((a, h) => a + h.q12, 0) || 1, seen = new Set<string>();
              return comp.map((x, i) => {
                const extra = x.reachHosp.filter((c) => !seen.has(c)); const vol = extra.reduce((a, c) => a + (hBy.get(c)?.q12 || 0), 0);
                x.reachHosp.forEach((c) => seen.add(c));
                return <span key={x.c.id + "ad"} className="lo-cmp-v">{i ? <><b>+{extra.length}<small> hospitais</small></b>+{p1((vol / tot))}% do volume, somados aos congressos à esquerda</> : <><b>{x.reachHosp.length}<small> hospitais</small></b>ponto de partida da comparação</>}</span>;
              });
            })()}
            <span className="lo-cmp-k">Palestrantes novos</span>{(() => {
              // palestrantes do tema que cada congresso acrescenta aos anteriores (mesma pessoa não conta de novo)
              const seen = new Set<string>();
              return comp.map((x, i) => {
                const extra = x.famPeople.filter((p) => !seen.has(p)); x.famPeople.forEach((p) => seen.add(p));
                return <span key={x.c.id + "sp"} className="lo-cmp-v">{x.base ? (i ? <><b>+{extra.length}<small> palestrantes</small></b>do tema, que não estavam nos anteriores</> : <><b>{x.famPeople.length}<small> palestrantes</small></b>do tema · ponto de partida</>) : <b className="na">ainda não publicada</b>}</span>;
              });
            })()}
            <span className="lo-cmp-k">Choque de sala</span>{comp.map((x) => <span key={x.c.id + "cl"} className="lo-cmp-v">{x.base && x.clash.timed >= 2 ? <><b>{x.clash.attend}<small> de {x.clash.timed}</small></b>palestras do tema que uma pessoa assiste inteiras</> : <b className="na">{x.base ? "a programação não traz horário de fim" : "ainda não publicada"}</b>}</span>)}
            <span className="lo-cmp-k">Território</span>{comp.map((x) => <span key={x.c.id + "u"} className="lo-cmp-v"><b>{p1(x.ufShare)}%<small> do volume</small></b>{x.c.state ? ufName(x.c.state) : "local a confirmar"}</span>)}
          </div>
          <p className="ix-note">A ordem das colunas é a ordem em que você marcou; "hospitais novos" e "palestrantes novos" somam só o que cada congresso acrescenta aos anteriores. Palestra com vários palestrantes conta uma vez.</p>
        </div>
      ) : null}
      <div className="lx-md ix-md">
        <div className="lx-md-list"><div className="lx-md-scroll">
          {list.map((x) => (
            <div key={x.c.id} className={`lx-doc lo-ev ${x.c.id === sel?.c.id ? "on" : ""}`} role="button" tabIndex={0} onClick={() => nav.go("eventos", x.c.id)}>
              <span className={`lo-ev-d s-${x.status} ${x.predicted ? "pred" : ""}`}><b>{x.predicted ? "~" : (x.c.start_date || "").slice(8, 10)}</b><small>{["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number((x.c.start_date || "").slice(5, 7)) - 1]}{x.c.start_date!.slice(0, 4) !== today().slice(0, 4) ? ` ${x.c.start_date!.slice(2, 4)}` : ""}</small></span>
              <span className="lx-doc-n">{x.c.name}<small>{x.predicted ? "Edição prevista · " : x.status === "acontecendo" ? "Acontecendo agora · " : ""}{[x.c.city, x.c.state].filter(Boolean).join("/") || "Local a confirmar"}</small><small className="lo-ev-fact">{x.base ? facts(x.famTalks ? `${x.famTalks} palestra${x.famTalks === 1 ? "" : "s"} do tema` : `${x.talks} palestras, tema fora da grade`, x.reachHosp.length ? `${x.reachHosp.length} hospita${x.reachHosp.length === 1 ? "l" : "is"}` : null) : null}<Base x={x} lead={x.base ? " · " : ""} /></small></span>
              {cmp.includes(x.c.id) ? <span className="lo-ev-in" title="Na comparação">✓</span> : null}
            </div>
          ))}
          {!list.length ? <div className="lx-empty">Esse filtro não encontra congresso. Limpe a busca ou troque o período.</div> : null}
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
                  <div className="lo-links"><button className={`lo-cmp-add ${cmp.includes(sel.c.id) ? "on" : ""}`} onClick={() => { toggle(sel.c.id); }}>{cmp.includes(sel.c.id) ? "✓ Na comparação" : "+ Comparar"}</button><a className="lo-link" onClick={() => { document.body.classList.add("print-ev"); setTimeout(() => { window.print(); document.body.classList.remove("print-ev"); }, 60); }}>Exportar PDF</a>{safeHref(sel.c.official_url) ? <a className="lo-link" href={safeHref(sel.c.official_url)} target="_blank" rel="noreferrer">Site oficial ↗</a> : null}{!sel.predicted ? <SaveBtn kind="congresso" refId={sel.c.id} label={sel.c.name} /> : null}</div>
                </div>
              </div>
              {sel.prevBase ? <div className="lo-past" role="note"><b>{edWait(sel).replace(/^a/, "A")}.</b><span>Tudo o que aparece abaixo sobre palestras e palestrantes é da edição de {yr(sel)}, já realizada.</span></div> : null}
              <div className="lo-facts">
                <div className="lo-facts-k"><Gem />{sel.base ? (sel.prevBase ? `Histórico: edição passada, de ${yr(sel)}` : "Fatos da programação desta edição") : "Programação ainda não publicada"}</div>
                <p>{sel.base ? <><b>{sel.talks}</b> palestras · <b>{sel.speakers}</b> palestrantes · <b>{sel.days}</b> dia{sel.days === 1 ? "" : "s"}. {sel.famTalks ? <><b>{sel.famTalks}</b> palestra{sel.famTalks === 1 ? "" : "s"} sobre {lo.fam?.short.toLowerCase()}</> : <>{lo.fam?.short} ficou fora desta grade</>}{sel.reachHosp.length ? <>; {sel.prevBase ? "quem palestrou atua" : "os palestrantes atuam"} em <b>{sel.reachHosp.length}</b> hospita{sel.reachHosp.length === 1 ? "l" : "is"} que soma{sel.reachHosp.length === 1 ? "" : "m"} <b>{sel.reachShare < 0.0005 ? "menos de 0,1" : p1(sel.reachShare)}%</b> dos {lo.fam?.proc} do SUS</> : null}.</> : <>Quando a programação sair, a Lonora lê e mostra os fatos dela. {sel.c.state ? <>{ufName(sel.c.state)} concentra <b>{p1(sel.ufShare)}%</b> dos {lo.fam?.proc} do SUS.</> : null}</>}{sel.prevBase && sel.baseGap ? ` Edições de ${sel.baseGap} sem programação na base.` : ""}{sel.prevBase ? ` ${edWait(sel).replace(/^a/, "A")}; quando sair, os números passam a ser dela.` : ""}</p>
              </div>
              <CgRings x={sel} lo={lo} />
              <GridFacts x={sel} lo={lo} />
              <CongressCross ls={ls} lo={lo} x={sel} nav={nav} />
              <ThemeSessions ls={ls} lo={lo} x={sel} />
              <div className="ix-grid2">
                {sel.base ? <div className="ix-box">
                  <div className="ix-box-h">{sel.prevBase ? `Onde atua quem palestrou em ${yr(sel)}` : "Onde atuam os palestrantes"} · instituições</div>
                  {sel.reachHosp.slice(0, 8).map((c) => { const h = hBy.get(c)!; return <a key={c} className="ix-row ix-click lo-hrow" onClick={() => nav.go("hospitais", c)}><span><b>{h.name}</b><small>{h.city}/{h.uf}</small></span><Bar v={h.q12} max={hBy.get(sel.reachHosp[0])!.q12} /><b>{fmtN(h.q12)}</b></a>; })}
                  {!sel.reachHosp.length ? <p className="ix-empty">{sel.inCnes ? `${sel.inCnes} palestrantes no CNES, em hospitais sem volume de ${lo.fam?.short.toLowerCase()}.` : lo.miss?.includes("Vínculos") ? "O cadastro de hospitais não respondeu agora. Recarregue em instantes." : "Palestrantes ainda não ligados ao cadastro dos hospitais."}</p> : null}
                  <p className="ix-note">Instituições (CNES) e volume SUS de {lo.fam?.proc} em 12 meses. Sem avaliação de pessoas.</p>
                </div> : null}
                <div className="ix-box">
                  <div className="ix-box-h">Edições da marca</div>
                  {(() => { const eds = sel.editions.filter((e) => (tcount.get(e.id) || 0) > 0); return eds.length >= 2 ? <LineChart values={eds.map((e) => tcount.get(e.id) || 0)} labels={eds.map((e) => (e.start_date || "").slice(0, 4))} height={120} head={<div className="lo-line-head"><b>{sel.editions.length}</b><small>edições na base · palestras por edição</small></div>} /> : <p className="ix-empty">{sel.editions.length} ediç{sel.editions.length === 1 ? "ão" : "ões"} na base; a série aparece com 2 programações lidas.</p>; })()}
                  {sel.overlap.length ? <><div className="ix-box-h" style={{ marginTop: 14 }}>Na mesma data</div>{sel.overlap.slice(0, 4).map((o) => <a key={o.id} className="ix-li" onClick={() => nav.go("eventos", o.id)}><b>{o.name}</b><small>{fmtRange(o.start_date, o.end_date)} · {place(o.city, o.state)}</small></a>)}</> : null}
                </div>
              </div>
              {sel.c.state ? <Pulse lo={lo} uf={sel.c.state} compact /> : null}
            </div>
          )}
        </div>
      </div>
      {comp.length ? (
        <div className="lo-tray" role="region" aria-label="Comparação">
          <span className="lo-tray-k">Comparar</span>
          {comp.map((x) => <span key={x.c.id} className="lo-tray-c">{x.c.name.length > 34 ? x.c.name.slice(0, 32) + "…" : x.c.name}<button aria-label="Tirar" onClick={() => toggle(x.c.id)}>×</button></span>)}
          {comp.length < 3 ? <span className="lo-tray-h">{comp.length === 1 ? "escolha mais um ou dois" : "pode somar mais um"}</span> : null}
          <button className="lo-tray-go" disabled={comp.length < 2} onClick={() => { setShowCmp(true); setTimeout(() => document.querySelector(".lo-cmp")?.scrollIntoView({ block: "start", behavior: "smooth" }), 80); }}>Ver lado a lado</button>
          <button className="lo-tray-clear" onClick={() => { setCmp([]); setShowCmp(false); }}>Limpar</button>
        </div>
      ) : null}
      <Src>Programações públicas cruzadas com o cadastro de hospitais (CNES) e a produção do SUS (SIH).</Src>
    </div>
  );
}


/** Com várias linhas, o boletim abre como banca: uma edição por linha, a mais recente de cada. */
function BulletinIndex({ lo }: { lo: LO }) {
  const { fams, setSel } = useContext(FamCtx);
  const ids = famIds(lo.fam).join(",");
  const [rows, setRows] = useState<{ family: string; edition: number; week_start: string; stats: any; items: any }[] | null>(null);
  useEffect(() => { let on = true; const l = ids.split(","); supa().from("lo_digests").select("family,edition,week_start,stats,items").in("family", l.slice(0, 40)).order("week_start", { ascending: false }).order("family").limit(120).then(({ data }) => { if (!on) return; const m = new Map<string, any>(); for (const d of data || []) if (!m.has(d.family)) m.set(d.family, d); setRows([...m.values()]); }, () => on && setRows([])); return () => { on = false; }; }, [ids]);
  if (!rows) return <div className="ix-box"><p className="ix-empty">Abrindo as edições da semana…</p></div>;
  if (!rows.length) return <div className="ix-box"><Instead tone="agua">A próxima edição sai na segunda-feira, depois da leitura completa das fontes.</Instead></div>;
  const mx = Math.max(1, ...rows.map((r) => r.stats?.ativos || 0));
  return <div className="lo-bidx">{rows.sort((a, b) => (b.stats?.ativos || 0) - (a.stats?.ativos || 0)).map((r) => { const f = fams.find((x) => x.id === r.family), t = r.items?.top?.[0]; if (!f) return null; return (
    <button key={r.family} onClick={() => setSel([r.family])}>
      <header><b>{f.short}</b><small>edição nº {r.edition} · {fmtD(r.week_start)}</small></header>
      <p>{t?.title || "Agenda e mercado da semana"}</p>
      <footer>{r.stats?.ativos ? <><Arc v={(r.stats.ativos / mx) * 100} size={34} tone="mix"><b style={{ fontSize: 12.5 }}>{r.stats.ativos}</b></Arc><span>{facts(r.stats.ativos === 1 ? "sinal ativo" : "sinais ativos", r.stats.novos ? `${r.stats.novos} novos` : null, r.stats.palestras_tema ? `${fmtN(r.stats.palestras_tema)} palestras` : null)}</span></> : <span>{facts(r.stats?.palestras_tema ? `${fmtN(r.stats.palestras_tema)} palestras do tema` : null, r.stats?.hospitais ? `${fmtN(r.stats.hospitais)} hospitais` : null)}</span>}</footer>
    </button>); })}</div>;
}

/* ───────────── 11. Boletim de Inteligência (edição semanal numerada) ───────────── */
export function LoBulletin({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const [i, setI] = useState(0);
  if (!lo.ready) return <Wait lo={lo} />;
  const ed = lo.digests[i];
  const st = ed?.stats || {};
  const top: Insight[] = (ed?.items?.top || []).map((x: any) => ({ ...x, w: 0 }));
  const cg: { id: string; name: string; start: string; uf: string; famTalks?: number; hosp?: number; status?: string; base?: string | null }[] = ed?.items?.congressos || [];
  const wk = ed ? new Date(ed.week_start + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }) : "";
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Boletim de Inteligência" sub="Toda segunda a edição da semana é congelada: o que nasceu, o que mudou e a agenda de congressos com o tema. As edições anteriores ficam no arquivo." right={ed ? <button className="lx-xls no-print" onClick={() => window.print()}><span className="lx-kind" style={{ background: "#0e1116" }}>PDF</span>Baixar edição</button> : null} />
      {!ed ? (lo.fam?.members ? <BulletinIndex lo={lo} /> : <div className="ix-box"><Instead tone="agua">A primeira edição desta linha sai no próximo ciclo dos sinais. Eles são recalculados todo dia, e a edição da semana congela na primeira execução.</Instead></div>) : (
        <>
          {lo.digests.length > 1 ? <div className="lo-lens no-print">{lo.digests.map((d, k) => <button key={d.id} className={k === i ? "on" : ""} onClick={() => setI(k)}>Nº {d.edition} · {new Date(d.week_start + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</button>)}</div> : null}
          <section className="lo-bull">
            <div className="lo-bull-cover">
              <span className="lo-pulse-l">Lonora · Boletim de Inteligência</span>
              <h2>Edição nº {ed.edition}</h2>
              <p>{lo.fam?.label} · semana de {wk}</p>
            </div>
            <div className="lo-bull-n">
              {([[st.ativos, "sinais ativos"], [st.novos, "novos na semana"], [st.encerrados, "encerrados"], [st.q12, `${lo.fam?.proc} em 12 meses`], [st.palestras_tema, "palestras do tema nas programações"], [st.editais, "editais públicos"], [st.hospitais, "hospitais com produção"], [st.publicacoes, "publicações com autor no Brasil"]] as [number, string][]).filter(([v]) => v > 0).slice(0, 6).map(([v, l]) => <span key={l}><b>{fmtN(v)}</b>{l}</span>)}
            </div>
          </section>
          <h2 className="lo-h2">Os sinais da semana</h2>
          <div className="lo-ins-grid">{top.map((x) => <InsightCard key={x.id} x={x} nav={nav} detail />)}</div>
          {cg.length ? (
            <>
              <h2 className="lo-h2"><Gem size={15} />{cg.some((c) => c.base) ? "Próximos congressos e o tema" : "Próximos congressos com o tema na programação"}</h2>
              <div className="lo-cg-grid">{cg.map((c) => <button key={c.id} className="lo-cg" onClick={() => nav.go("eventos", c.id)}><div className="lo-cg-top"><span className="lo-cg-date"><b>{c.status === "prevista" ? `~${new Date(c.start + "T12:00:00").toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }).replace(". de ", "/").replace(".", "")}` : fmtD(c.start)}</b>{c.uf ? <small>{c.uf}</small> : null}</span></div><b className="lo-cg-n">{c.name}</b>{c.famTalks ? <small className="lo-cg-f"><b>{c.famTalks}</b> palestra{c.famTalks === 1 ? "" : "s"} do tema{c.hosp ? <> · <b>{c.hosp}</b> hospita{c.hosp === 1 ? "l" : "is"} na rede</> : null}{c.base ? <> <span className="tx-past">edição passada, {c.base}</span></> : ""}</small> : <small className="lo-cg-l">{c.status === "prevista" ? "edição prevista" : "programação em acompanhamento"}</small>}</button>)}</div>
            </>
          ) : null}
          <Src>Edição gerada automaticamente pelo motor de sinais (regras fixas, sem IA) em {new Date(ed.created_at).toLocaleString("pt-BR")}. Os números são a foto daquele dia.</Src>
        </>
      )}
    </div>
  );
}

/* ═════════════ Briefing executivo · recorte por perfil · conclusões ═════════════ */
const printBrief = () => { document.body.classList.add("print-brief"); setTimeout(() => { window.print(); document.body.classList.remove("print-brief"); }, 60); };
export { PERFIS, CANAIS, usePrefs } from "../prefs";
export type { Perfil, Canal, Prefs } from "../prefs";
import { PERFIS, CANAIS, USE, usePrefs, type Perfil, type Canal, type Prefs } from "../prefs";

/** Tese de uma conta em uma linha (fatos com fonte; sem recomendação comercial). */
function thesisOf(lo: LO, h: Hospital, pctl?: number, who?: Pessoa[]): { t: string; s: SrcK[] } {
  const f = hospFacts(lo, h.cnes);
  const parts: { t: string; s: SrcK }[] = [];
  if (f.open.length) parts.push({ t: `edital público aberto com ${lo.fam?.device}`, s: "PNCP" });
  if (h.growth != null && h.growth >= 0.2) parts.push({ t: `volume ${pct(h.growth)} em 12 meses`, s: "SUS" });
  // com nome: "3 especialistas" sozinho não diz nada a quem vai visitar a conta (a ficha impressa segue sem nomes)
  const spk = who ? who.length : (lo.linksBy.byCnes.get(h.cnes) || []).length;
  if (spk) parts.push({ t: `${who ? nomes(who, 2) : `${spk} especialista${spk === 1 ? "" : "s"} da casa`} ${spk === 1 ? "já palestrou" : "já palestraram"} em congressos da área`, s: "Congressos" });
  if (f.trials.length) parts.push({ t: `centro de ${f.trials.length} estudo${f.trials.length === 1 ? "" : "s"} clínico${f.trials.length === 1 ? "" : "s"} ativo${f.trials.length === 1 ? "" : "s"}`, s: "Estudos" });
  if (f.habs.length && f.eq) parts.push({ t: "habilitado e equipado para a linha", s: "CNES" });
  if (parts.length < 2 && pctl != null && h.q12) parts.push(1 - pctl <= 0.25 ? { t: `entre os ${Math.max(1, Math.round((1 - pctl) * 100))}% maiores volumes de ${lo.fam?.proc} do SUS`, s: "SUS" } : { t: `${fmtN(h.q12)} ${lo.fam?.proc} pelo SUS em 12 meses`, s: "SUS" });
  const top = parts.slice(0, 2);
  return { t: top.length ? cap1(top.map((x) => x.t).join(" · ")) : `${fmtN(h.q12)} ${lo.fam?.proc} no SUS em 12 meses`, s: [...new Set(top.map((x) => x.s))] };
}

/** Conclusão no topo de cada tela: o fato, o que significa, o próximo passo (decisão sempre do cliente). */
function Verdict({ fact, means, next, src, compact }: { fact: React.ReactNode; means: React.ReactNode; next: React.ReactNode; src?: SrcK[]; compact?: boolean }) {
  return (
    <div className={`lo-verdict ${compact ? "sm" : ""}`}>
      <div className="lo-verdict-h"><span className="lo-spark" />Conclusão{src?.length ? <span className="lo-verdict-src">{src.map((s) => <i key={s} title={SRC_HINT[s]} style={{ background: SRC_COLOR[s] }} />)}</span> : null}</div>
      <div className="lo-verdict-r"><em>O fato</em><p>{fact}</p></div>
      <div className="lo-verdict-r"><em>O que significa</em><p>{means}</p></div>
      <div className="lo-verdict-r"><em>Próximo passo</em><p>{next}</p></div>
    </div>
  );
}

export function useTerritory(lo: LO, S: ReturnType<typeof useSignals>) {
  return useMemo(() => {
    const by = new Map<string, { uf: string; q12: number; qprev: number }>();
    for (const h of lo.hospitals) { if (!h.uf) continue; const v = by.get(h.uf) || { uf: h.uf, q12: 0, qprev: 0 }; v.q12 += h.q12; v.qprev += h.qprev; by.set(h.uf, v); }
    const tot = [...by.values()].reduce((a, x) => a + x.q12, 0), totPrev = [...by.values()].reduce((a, x) => a + x.qprev, 0);
    const rows = [...by.values()].map((x) => ({ ...x, g: lo.full && x.qprev >= MIN_PREV && !lo.gapUF.has(x.uf) ? (x.q12 - x.qprev) / x.qprev : null, share: x.q12 / (tot || 1), next: (S.nextByUf.get(x.uf) || []).length }));
    return { rows, tot, totPrev, g: lo.natG };
  }, [lo, S]);
}

/** Página de entrada: briefing executivo numerado, com três conclusões na ordem do perfil. */
export function LoBriefing({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const S = useSignals(ls, lo);
  const ci = useCI(ls, lo);
  const T = useTerritory(lo, S);
  const { me } = useMe();
  const Q = useQuem(ls, lo, useIntel(ls).talks as any);
  const { prefs, loaded, save } = usePrefs();
  const [edit, setEdit] = useState(false);
  if (!lo.ready) return <Wait lo={lo} />;
  const p: Prefs = prefs || { perfil: "marketing", ufs: [] };
  const inT = (uf?: string | null) => !p.ufs.length || (!!uf && p.ufs.includes(uf));
  const qs = lo.hospitals.map((h) => h.q12).filter((x) => x > 0).sort((a, b) => a - b);
  const pctl = (q: number) => { let i = 0; while (i < qs.length && qs[i] < q) i++; return qs.length ? i / qs.length : 0; };
  // congressos dos próximos 12 meses com o tema na programação, por DATA: a Lonora descreve, não indica
  const fut = ci.filter((x) => x.future && x.base && x.famTalks > 0 && (x.daysTo ?? 999) <= 365).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
  const futAll = ci.filter((x) => x.future && (x.daysTo ?? 999) <= 365).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
  // a lista mistura os 3 mais próximos no calendário com os que já têm o tema na programação lida (sempre por data)
  const bfRows = [...new Map([...fut.slice(0, 3), ...futAll.slice(0, 3)].map((x) => [x.c.id, x])).values()].sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || "")).slice(0, 5);
  const predUF = new Set(futAll.filter((x) => x.predicted && x.c.state).map((x) => x.c.state as string)), nPred = futAll.filter((x) => x.predicted).length;
  const allPrev = fut.length > 0 && fut.every((x) => x.prevBase);
  const contas = S.ranked.filter((r) => inT(r.h.uf)).slice(0, 5);
  // estados que mais crescem em %, só entre os que pesam no mercado (≥ 3% do volume nacional): sem exagero de base pequena
  const terr = T.rows.filter((r) => inT(r.uf) && r.g != null && (r.share >= 0.03 || p.ufs.length)).sort((a, b) => b.g! - a.g!).slice(0, 3);
  // recorte com menos de 3 estados: completa com a referência nacional (maiores altas entre os estados de peso), rotulada
  const ref = p.ufs.length && terr.length < 3 ? T.rows.filter((r) => !inT(r.uf) && r.g != null && r.share >= 0.03).sort((a, b) => b.g! - a.g!).slice(0, 4 - terr.length) : [];
  const recV = T.rows.filter((r) => inT(r.uf)).reduce((a, r) => a + r.q12, 0);
  const recR = lo.hospitals.filter((h) => inT(h.uf)).reduce((a, h) => a + (h.v12 || 0), 0);
  const ansR = lo.ans?.ready ? (p.ufs.length ? p.ufs.reduce((a, u) => a + (lo.ans!.byUf.get(u)?.value || 0), 0) : lo.ans.value) : 0;
  const recSpec = p.ufs.length ? p.ufs.reduce((a, u) => a + (lo.peopleUF.get(u)?.n || 0), 0) : 0;
  const short = (n: string) => n.split(/\s[–—-]\s/)[0].trim();
  const ed = lo.digests[0]?.edition;
  const date = new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
  const proc = lo.fam?.proc || "procedimentos";
  const topUF = terr[0], topC = futAll.find((x) => !x.predicted) || futAll[0];
  const scope = p.ufs.length ? (p.ufs.length <= 3 ? p.ufs.map(ufName).join(", ") : `${p.ufs.length} estados`) : "Brasil";
  const sec = {
    congressos: (
      <section key="c" className="lo-bf-sec s-cong">
        <div className="lo-bf-k"><Gem />Congressos · próximos 12 meses</div>
        {futAll.length ? <h3>{futAll.length} congresso{futAll.length === 1 ? "" : "s"} da área nos próximos 12 meses{nPred && nPred < futAll.length ? ` (${futAll.length - nPred} com data anunciada, ${nPred} previsto${nPred === 1 ? "" : "s"} pelo histórico)` : ""}; {fut.length ? <>{fut.length} {allPrev ? (fut.length === 1 ? "teve" : "tiveram") : fut.length === 1 ? "tem" : "têm"} {lo.fam?.members ? "palestras dessas linhas" : lo.fam?.short.toLowerCase()} na {allPrev ? "edição passada; a programação nova ainda não saiu" : fut.some((x) => x.prevBase) ? "programação nova ou na edição passada" : "programação desta edição"}. O mais próximo: {short(topC.c.name)}, {topC.predicted ? "com data prevista" : topC.status === "acontecendo" ? "acontecendo agora" : `${emDias(topC.daysTo)}`}.</> : <>o mais próximo é {short(topC.c.name)}. {lo.fam?.short} aparece aqui assim que uma programação trouxer o tema.</>}</h3> : <h3>O robô procura as próximas datas todo dia; a última edição de cada marca está em Congressos.</h3>}
        {futAll.length ? <div className="lo-bf-rings">
          {(() => { const pub = futAll.filter((x) => x.base && !x.prevBase).length; if (!pub && futAll.filter((x) => x.base && x.prevBase).length === fut.length) return null; return pub
            ? <ShareRing size={62} v={pub / futAll.length} label="Com programação desta edição publicada" sub={`${pub} de ${futAll.length} congressos`} />
            : (() => { const pv = futAll.filter((x) => x.base && x.prevBase).length; return pv ? <ShareRing size={62} v={pv / futAll.length} label="Só com a edição passada lida" sub={`${pv} de ${futAll.length} · a programação nova ainda não saiu`} /> : null; })(); })()}
          <ShareRing size={62} v={fut.length / futAll.length} label={`Com ${lo.fam?.members ? "palestras dessas linhas" : lo.fam?.short.toLowerCase()} na ${allPrev ? "edição passada" : "programação lida"}`} sub={`${fut.length} de ${futAll.length} congressos`} />
          {(() => {
            // a relação que só a Lonora faz: palestrantes do tema → hospitais onde atuam (CNES) → peso no SUS (contagem distinta)
            const hs = new Set(fut.flatMap((x) => x.famHosp)), spk = new Set(fut.flatMap((x) => x.famPeople));
            const tot = lo.hospitals.reduce((a, h) => a + h.q12, 0), vol = lo.hospitals.filter((h) => hs.has(h.cnes)).reduce((a, h) => a + h.q12, 0);
            return hs.size && tot ? <ShareRing size={62} v={vol / tot} label="Do volume SUS está nos hospitais dos palestrantes do tema" sub={`${fmtN(spk.size)} palestrantes · ${fmtN(hs.size)} hospita${hs.size === 1 ? "l" : "is"}`} /> : null;
          })()}
        </div> : null}
        {bfRows.map((x) => (
          <a key={x.c.id} className="lo-bf-row" onClick={() => nav.go("eventos", x.c.id)}>
            <span className="lo-bf-n">{x.predicted ? (x.c.start_date ? `~${["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(x.c.start_date.slice(5, 7)) - 1]}` : "~") : fmtD(x.c.start_date)}<small>{x.predicted ? "prevista" : x.status === "acontecendo" ? "agora" : emDias(x.daysTo)}</small></span>
            <span><b>{x.c.name}</b><small>{facts(x.c.state ? ufName(x.c.state) : null, x.famTalks ? `${x.famTalks} palestra${x.famTalks === 1 ? "" : "s"} ${lo.fam?.members ? (lo.fam.members.length === lo.fams.length ? "das linhas da área" : "das linhas do recorte") : `sobre ${lo.fam?.short.toLowerCase()}`}` : null, x.famTalks && x.famHosp.length ? `palestrantes do tema em ${x.famHosp.length} hospita${x.famHosp.length === 1 ? "l" : "is"}, entre eles ${hospNomes(lo, x.famHosp)}` : null)}<Base x={x} /></small></span>
          </a>
        ))}
        <div className="lo-bf-src">Bases: produção SUS · hospitais e especialistas · programações · <a onClick={() => nav.go("eventos")}>Ver todos os congressos →</a></div>
      </section>
    ),
    contas: (
      <section key="a" className="lo-bf-sec s-acc">
        <div className="lo-bf-k">Contas-chave · {scope}</div>
        {contas[0] ? <h3>{contas[0].h.name} lidera: {decap1(thesisOf(lo, contas[0].h, pctl(contas[0].h.q12), Q.daConta(contas[0].h.cnes)).t)}.</h3> : <h3>Amplie o recorte: nestes estados o SUS ainda não registrou {proc} no período.</h3>}
        {contas.length ? <div className="lo-bf-rings">
          <ShareRing size={62} v={contas.reduce((x, r) => x + r.h.q12, 0) / Math.max(1, recV)} label={`${contas.length} contas no volume ${p.ufs.length ? "do recorte" : "do Brasil"}`} sub={`${fmtN(contas.reduce((x, r) => x + r.h.q12, 0))} ${proc}`} />
          <ShareRing size={62} v={contas.filter((r) => (lo.linksBy.byCnes.get(r.h.cnes) || []).length).length / contas.length} label="Com especialistas que palestram" sub={`${contas.filter((r) => (lo.linksBy.byCnes.get(r.h.cnes) || []).length).length} de ${contas.length} contas`} />
        </div> : null}
        {contas.map((r) => { const th = thesisOf(lo, r.h, pctl(r.h.q12), Q.daConta(r.h.cnes)); return (
          <a key={r.h.cnes} className="lo-bf-row" onClick={() => nav.go("hospitais", r.h.cnes)}>
            <span className="lo-bf-n" title="Índice da conta (0–100): volume, crescimento, editais e agenda científica no estado, só com fatos públicos sobre a instituição">{r.total}<small>de 100</small></span>
            <span><b>{r.h.name}</b><small>{r.h.city}/{r.h.uf} · {th.t}</small></span>
          </a>
        ); })}
        <div className="lo-bf-src">Bases: produção SUS · cadastro CNES · compras públicas · congressos · <a onClick={() => nav.go("hospitais")}>Ver todas as contas →</a></div>
      </section>
    ),
    territorio: (
      <section key="t" className="lo-bf-sec s-ter">
        <div className="lo-bf-k">Território · onde o mercado se move</div>
        {topUF ? <h3>{p.ufs.length ? (terr.length > 1 ? <>No seu recorte, {ufName(topUF.uf)} {topUF.g! >= 0 ? "é o que mais cresce" : "é o que menos cai"}: {pct(topUF.g!)} em 12 meses</> : <>{ufName(topUF.uf)}: {pct(topUF.g!)} em 12 meses{topUF.g! < 0 ? `, enquanto o Brasil ${moveu(T.g || 0)}` : ""}</>) : topUF.g! > 0 ? <>{ufName(topUF.uf)} é onde {proc} mais crescem entre os estados de peso: {pct(topUF.g!)} em 12 meses</> : <>Estados de peso em queda: {ufName(topUF.uf)} tem a menor ({pct(topUF.g!)})</>}{topUF.next ? `, com ${topUF.next} congresso${topUF.next === 1 ? "" : "s"} da especialidade com data anunciada` : predUF.has(topUF.uf) ? ", com congresso previsto pelo histórico da marca" : ", sem congresso com data anunciada"}.</h3> : <h3>Série de 24 meses ainda incompleta para comparar estados.</h3>}
        <div className="lo-bf-rings">
          <ShareRing size={62} v={p.ufs.length ? recV / (T.tot || 1) : terr.reduce((a, r) => a + r.share, 0)} label={p.ufs.length ? `Recorte no volume do Brasil` : "Os 3 estados no volume do Brasil"} sub={`${fmtN(p.ufs.length ? recV : terr.reduce((a, r) => a + r.q12, 0))} ${proc}`} />
          {p.ufs.length && lo.peopleBR.n ? <ShareRing size={62} v={recSpec / lo.peopleBR.n} label={`Especialistas · ${scope}`} sub={`${fmtN(recSpec)} de ${fmtN(lo.peopleBR.n)} no Brasil`} /> : <ShareRing size={62} v={T.rows.filter((r) => r.g != null && r.g > 0).length / Math.max(1, T.rows.filter((r) => r.g != null).length)} label="Estados em alta" sub={`${T.rows.filter((r) => r.g != null && r.g > 0).length} de ${T.rows.filter((r) => r.g != null).length} com base de comparação`} />}
        </div>
        {terr.map((r) => (
          <a key={r.uf} className="lo-bf-row" onClick={() => nav.go("mapa", r.uf)}>
            <span className={`lo-bf-n ${r.g! >= 0 ? "up" : "down"}`}>{pct(r.g!)}<small>12 meses</small></span>
            <span><b>{ufName(r.uf)}</b><small>{fmtN(r.q12)} {proc} · {(r.share * 100).toFixed(1).replace(".", ",")}% do volume nacional · {r.next ? `${r.next} congresso${r.next === 1 ? "" : "s"} em 12 meses` : predUF.has(r.uf) ? "congresso previsto pelo histórico da marca" : "sem data anunciada no estado"}</small></span>
          </a>
        ))}
        {ref.length ? <div className="lo-bf-sub-k">Referência nacional · maiores altas</div> : null}
        {ref.map((r) => (
          <a key={r.uf} className="lo-bf-row ref" onClick={() => nav.go("mapa", r.uf)}>
            <span className={`lo-bf-n ${r.g! >= 0 ? "up" : "down"}`}>{pct(r.g!)}<small>12 meses</small></span>
            <span><b>{ufName(r.uf)}</b><small>{fmtN(r.q12)} {proc} · {(r.share * 100).toFixed(1).replace(".", ",")}% do volume nacional</small></span>
          </a>
        ))}
        {lo.ans?.ready ? (() => { const a = lo.ans!; const mineE = p.ufs.length ? p.ufs.reduce((x, u) => x + (a.byUf.get(u)?.events || 0), 0) : a.events; return (
          <a className="lo-bf-row ref" onClick={() => nav.go("mapa")}>
            <span className="lo-bf-n">{fmtN(mineE)}<small>planos de saúde</small></span>
            <span><b>Saúde suplementar{p.ufs.length ? " no seu recorte" : ", Brasil"}</b><small>internações com {proc} pagas por planos, {compLabel(a.from)} a {compLabel(a.to)} · ANS</small></span>
          </a>
        ); })() : null}
        <div className="lo-bf-src">Bases: produção SUS{lo.ans?.ready ? " · ANS (planos de saúde)" : ""} · agenda de congressos · <a onClick={() => nav.go("mapa")}>Ver o território →</a></div>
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
        <div className="lo-bf-l">
          <div className="lx-eyebrow lo-eyebrow">Briefing executivo{ed ? ` nº ${ed}` : ""} · {date}</div>
          <h1 className="lo-bf-h1">{!lo.fam?.members ? lo.fam?.short : lo.fam.members.length === lo.fams.length ? AREA_META[ls.area].label : `${lo.fam.members.length} linhas`}{p.ufs.length ? <span> · {scope}</span> : <span> · Brasil</span>}</h1>
          <p className="lo-bf-sub"><span className="lo-chip-p">{PERFIS[p.perfil].l}</span>Três conclusões, cada uma com a sua base.</p>
        </div>
        <div className="lo-bf-actions">
          <FamilyPills />
          <div className="lo-bf-btns"><button className="lo-btn-ghost" onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); openRecorte(); }}>Ajustar recorte</button><button className="lo-btn" onClick={printBrief}>Exportar PDF</button></div>
        </div>
      </div>
      {/* os números falam: um por bloco, rótulo mínimo, cor só no sinal */}
      <div className="lo-bf-kpis">
        {T.g != null ? <div className={`k ${T.g >= 0 ? "up" : "down"}`}><span><KI n="pulse" />{cap1(proc)} no SUS · Brasil · 12 meses</span><b>{pct(T.g)}</b></div> : T.tot ? <div className="k"><span><KI n="pulse" />{cap1(proc)} no SUS · Brasil · 12 meses</span><b>{fmtN(T.tot)}</b></div> : <div className="k"><span><KI n="pulse" />{lo.fam?.short} no SUS</span><b><small>sem código próprio na tabela do SUS: aqui a leitura é por congressos e ciência</small></b></div>}
        {p.ufs.length && topUF ? <div className={`k ${topUF.g! >= 0 ? "up" : "down"}`}><span><KI n="pin" />{ufName(topUF.uf)} · {p.ufs.length > 1 ? "maior variação do recorte" : "seu recorte"}</span><b>{pct(topUF.g!)}</b></div> : !p.ufs.length && topUF && topUF.g! > 0 ? <div className="k up"><span><KI n="pin" />{ufName(topUF.uf)} · maior alta entre os estados de peso</span><b>{pct(topUF.g!)}</b></div> : null}
        {recR ? <div className="k c-steel"><span><KI n="sus" />Pagos pelo SUS{p.ufs.length ? " no recorte" : ""} · até {compLabel(lo.hospitals[0]?.ref_comp)}</span><b>{brlShort(recR)}</b></div> : null}
        {lo.ans?.ready ? <div className="k c-lav"><span><KI n="plan" />Pagos por planos de saúde · {compLabel(lo.ans.from)} a {compLabel(lo.ans.to)}</span><b>{brlShort(ansR)}</b></div> : null}
        {p.perfil === "vendas" && contas[0] ? <div className="k c-aqua k-name" onClick={() => nav.go("hospitais", contas[0].h.cnes)}><span><KI n="target" />{contas[0].h.name}</span><b>{contas[0].total}<small>/100</small></b></div>
          : topC ? <div className="k c-aqua k-name" onClick={() => nav.go("eventos", topC.c.id)}><span><KI n="cal" />Até {short(topC.c.name)}</span><b>{topC.predicted ? "~" : ""}{topC.daysTo ? <>{topC.daysTo}<small> dia{topC.daysTo === 1 ? "" : "s"}</small></> : "agora"}</b></div> : null}
      </div>
      {lo.noSus ? null : <p className="lo-bf-note"><Nature k="fato" /> Valores de reembolso pagos aos hospitais, não o faturamento da indústria. Fontes: DATASUS e ANS.</p>}
      <LinesStrip ls={ls} nav={nav} />
      <div className="lo-bf-grid">{PERFIS[p.perfil].order.filter((k) => !lo.noSus || k === "congressos").map((k) => sec[k])}</div>
      {lo.noSus ? <Instead act={{ l: "Ver ciência da linha", go: () => nav.go("ciencia") }}>O SUS não tem código próprio para {(lo.fam?.short || "").toLowerCase()}: contas-chave e território não se medem nesta linha. O retrato dela está nos congressos e nas {fmtN(lo.works.length)} publicações com autor no Brasil.</Instead> : null}
      <section className="lo-use">
        <div className="lo-use-h"><Gem size={13} />Seu roteiro na Lonora · {PERFIS[p.perfil].l}</div>
        <div className="lo-use-g">{USE[p.perfil].map(([t, d, pg], i) => <button key={i} onClick={() => (pg === "print" ? printBrief() : nav.go(pg))}><em>{String(i + 1).padStart(2, "0")}</em><b>{t}</b><small>{d}</small></button>)}</div>
      </section>
      <p className="lo-bf-foot">Como a Lonora chega a essas conclusões: <a onClick={() => nav.go("metodo")}>método, bases e limites →</a></p>
      <Src>Fatos de bases públicas oficiais (SIH/SUS, CNES, PNCP, programações científicas, OpenAlex, ClinicalTrials.gov), cruzados por regras fixas e auditáveis. Índice só para instituições; congressos e pessoas, só fatos.</Src>
    </div>
  );
}

/** Primeiro acesso: perfil, território e um tour de 4 passos. */
export function Onboarding({ initial, hospUFs, onDone, onClose }: { initial: Prefs | null; hospUFs: string[]; onDone: (p: Prefs) => void; onClose?: () => void }) {
  const [step, setStep] = useState(0);
  const [perfil, setPerfil] = useState<Perfil>(initial?.perfil || "marketing");
  const [ufs, setUfs] = useState<string[]>(initial?.ufs || []);
  const [canal, setCanal] = useState<Canal>(initial?.canal || "licitacao");
  const famCtx = useFam();
  const [lines, setLines] = useState<string[]>(famCtx.sel);
  const TOUR = [
    { k: "Briefing executivo", t: "Toda semana, três conclusões no seu recorte: congressos, contas-chave e território. É por aqui que você começa." },
    { k: "Congressos", t: "Agenda e fatos das programações: tamanho, palestras do tema, hospitais onde os palestrantes atuam e o plano de sessões. Sem nota e sem indicação; compare até três lado a lado." },
    { k: "Contas-chave", t: "Cada hospital com a sua tese em uma linha: volume SUS, especialistas que palestram, capacidade instalada, editais e estudos clínicos." },
    { k: "Minha lista", t: "Salve contas e congressos. A Lonora mostra o que mudou em cada um desde que você salvou." },
  ];
  const toggle = (u: string) => setUfs((l) => (l.includes(u) ? l.filter((x) => x !== u) : [...l, u]));
  // direto no corpo da página: o primeiro acesso cobre também o menu
  return createPortal(
    <div className="lo-ob" role="dialog" aria-modal="true" aria-label="Primeiro acesso">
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
          <h2>Quais linhas e estados você acompanha?</h2>
          <p className="lo-ob-p">Deixe em branco para ver o Brasil todo. Dá para mudar quando quiser.</p>
          <div className="lo-ob-ufs">{hospUFs.map((u) => <button key={u} className={ufs.includes(u) ? "on" : ""} onClick={() => toggle(u)} title={ufName(u)}>{u}</button>)}</div>
          {famCtx.fams.length > 1 ? <><h3 className="lo-ob-h3">Linhas de produto</h3><p className="lo-ob-p">Marque todas as que interessam. A Lonora junta as linhas sem contar duas vezes o mesmo hospital, edital ou palestra.</p><LineChecklist fams={famCtx.fams} draft={lines} setDraft={setLines} /></> : null}
          <ObLines />
          <div className="lo-ob-nav"><button className="lo-btn-ghost" onClick={() => setStep(0)}>Voltar</button><button className="lo-btn" disabled={famCtx.fams.length > 1 && !lines.length} onClick={() => { if (lines.length) famCtx.setSel(lines); setStep(2); }}>Continuar</button></div>
        </>) : (<>
          <div className="lx-eyebrow">Como usar</div>
          <h2>Quatro lugares, uma rotina.</h2>
          <div className="lo-ob-tour">{TOUR.map((x, i) => <div key={x.k}><span>{i + 1}</span><p><b>{x.k}</b>{x.t}</p></div>)}</div>
          <div className="lo-ob-nav"><button className="lo-btn-ghost" onClick={() => setStep(1)}>Voltar</button><button className="lo-btn" onClick={() => onDone({ perfil, ufs, canal, tour: true })}>Abrir minha página</button></div>
        </>)}
      </div>
    </div>, document.body);
}

/** Recorte · linhas de produto da empresa (M21): o que ela vende define famílias e aulas que aparecem. */
function ObLines() {
  const { me, lines } = useMe();
  if (me?.role !== "cliente") return null;
  const area = (typeof location !== "undefined" ? location.hash.split("/")[1] : "") || "vascular";
  const mine = lines.filter((l) => l.area === area);
  return (
    <div className="lo-ob-lines">
      <h3 className="lo-ob-h3">Suas linhas de produto</h3>
      {mine.length ? <div className="lo-ob-chips">{mine.map((l) => <span key={l.id}>{l.name}</span>)}</div> : <p className="lo-ob-p">Nenhuma linha cadastrada: a Lonora mostra todas as linhas da área.</p>}
      <a onClick={() => { location.hash = `/${area}/linhas`; }}>{mine.length ? "Editar linhas →" : "Cadastrar linhas →"}</a>
    </div>
  );
}

/** Método: como a Lonora chega às conclusões (rigor e limites, por escrito). */
export function LoMethod({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  return (
    <div className="page fade-in lo-method">
      <Head ls={ls} lo={lo} title="Como a Lonora chega às conclusões" sub="Bases públicas oficiais, regras fixas e auditáveis, método exposto. Sem inteligência artificial nas conclusões." />
      <div className="lo-method-grid">
        <section><h3>1 · Bases</h3><p><b>Produção SUS</b> (SIH/DATASUS): procedimentos aprovados por hospital e mês. <b>CNES</b>: habilitações, equipamentos, leitos e especialistas de cada estabelecimento. <b>ANS · D-TISS</b>: internações pagas por planos de saúde, por município do hospital, com a mesma lista de procedimentos (tabela TUSS) de cada linha; só 12 meses fechados e completos. <b>PNCP</b>: editais e preços homologados de órgãos públicos, sem nome de fornecedor na tela (o CNPJ do fornecedor fica em tabela privada, só para mostrar a cada cliente a própria participação). <b>Programações científicas</b> publicadas pelos congressos. <b>OpenAlex</b> e <b>ClinicalTrials.gov</b>: ciência e estudos clínicos com centro no Brasil.</p></section>
        <section><h3>2 · Cruzamentos</h3><p>Palestrante → hospital: nome e especialidade iguais aos do cadastro público, candidato único no país (na dúvida, não liga). Hospital → mercado: volume SUS da linha de produto. Congresso → mercado: soma do volume dos hospitais onde atuam os palestrantes.</p></section>
        <section><h3>3 · Índices e congressos</h3><p><b>Congressos</b>: a Lonora não avalia, não classifica nem recomenda congressos. Mostra só fatos das programações públicas (tamanho, palestras do tema, hospitais onde os palestrantes atuam e o volume do SUS deles, peso do estado), sempre dizendo de qual edição é a programação usada. <b>Índice da conta</b> (0–100): volume SUS por percentil, crescimento (só com base anterior de 30 ou mais), edital público do próprio hospital e agenda científica no estado. Os pesos seguem o canal de venda escolhido no seu recorte: licitação 40/20/25/15 · público e privado 40/25/15/20 · distribuidores 45/30/5/20 · hospitais privados 50/30/0/20. Cada ponto mostra o fato que o gerou. Nunca há nota, posição ou avaliação de pessoas.</p></section>
        <section><h3>Fatos, projeções e estimativas</h3><p>A Lonora mostra três tipos de número, sempre com selo: <b>Fato</b> (dado oficial publicado pela fonte, com data), <b>Projeção</b> (tendência calculada sobre a série oficial, com faixa provável de 95% de confiança — o resultado real pode ficar fora da faixa) e <b>Estimativa</b> (valor mínimo observado, como a cirurgia particular informada à CIHA, ou categoria aproximada, como uma NCM que junta duas linhas). Projeção e estimativa nunca são apresentadas como fato, e números de fontes diferentes não são somados.</p></section>
        <section><h3>4 · Projeções</h3><p>Sempre rotuladas como projeção. Tendência por mínimos quadrados com correção de sazonalidade (36 meses ou mais) e faixa de previsão de 95% (inclui a incerteza da própria tendência). Supõem que a tendência continue; não preveem mudanças de política.</p></section>
        <section><h3>5 · Atualização</h3><p>Compras públicas todo dia; produção SUS, cadastro e ciência toda semana; planos de saúde (ANS) todo mês; agenda e programações de congressos todo dia. Cada número mostra a data de referência.</p></section>
        <section><h3>6 · Limites</h3><p>O SUS não mostra o mercado privado; a saúde suplementar (ANS) cobre os planos de saúde, não o particular pago do próprio bolso, e chega com alguns meses de atraso. Participação nos editais: só para a própria empresa, contra o mercado somado. Programações dependem do que cada congresso publica. Conteúdo informativo de inteligência a partir de dados públicos: não é recomendação comercial; as decisões são do usuário.</p></section>
      </div>
    </div>
  );
}

/* ═════════════ Ficha de visita (uma conta, uma página, imprimível e legível no celular) ═════════════ */
export function LoVisit({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const S = useSignals(ls, lo);
  const h = lo.hospitals.find((x) => x.cnes === nav.sel) || null;
  if (!lo.ready) return <Wait lo={lo} />;
  if (!h) return <div className="page fade-in"><div className="lo-empty"><b>Conta não encontrada nesta seleção de linhas.</b><span><a onClick={() => nav.go("hospitais")}>Voltar às contas-chave →</a></span></div></div>;
  const qs = lo.hospitals.map((x) => x.q12).filter((x) => x > 0).sort((a, b) => a - b);
  const pc = qs.length ? qs.filter((x) => x < h.q12).length / qs.length : 0;
  const th = thesisOf(lo, h, pc);
  const f = hospFacts(lo, h.cnes);
  const cap = lo.capOf.get(h.cnes);
  const eq = Object.values(cap?.equip || {}).filter((e) => equipOf(lo.fam).re.test(e.d));
  const ppl = lo.peopleOf.get(h.cnes);
  const spk = [...(lo.linksBy.byCnes.get(h.cnes) || [])].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const sc = S.score(h);
  const t = today();
  const atas = f.buys.filter((b) => b.valid_until && b.valid_until >= t).sort((a, b) => (a.valid_until || "").localeCompare(b.valid_until || ""));
  const recent = f.buys.filter((b) => !isOpen(b)).sort((a, b) => (b.published_at || "").localeCompare(a.published_at || "")).slice(0, 3);
  const date = new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
  const dd = (d?: string | null) => (d ? new Date(d.length === 10 ? d + "T12:00" : d).toLocaleDateString("pt-BR") : "sem data");
  // pontos de conferência: só fatos que valem confirmar pessoalmente (nunca sugestão de compra)
  const check: string[] = [];
  if (f.open[0]) check.push(`Edital de ${f.open[0].orgao_name || "órgão público"} com item de ${lo.fam?.device}, prazo até ${dd(f.open[0].closes_at)}.`);
  if (atas[0]) check.push(`Ata de registro de preços com vigência estimada até ${dd(atas[0].valid_until)}.`);
  if (h.growth != null && Math.abs(h.growth) >= 0.2) check.push(`Volume no SUS ${h.growth > 0 ? "subiu" : "caiu"} ${pct(Math.abs(h.growth)).replace("+", "")} em 12 meses: entender o que mudou no serviço.`);
  if (f.habs.length && !eq.length) check.push(`Habilitado no CNES para a linha, sem equipamento de ${equipOf(lo.fam).label} cadastrado.`);
  if (f.trials[0]) check.push(`Centro de estudo clínico ativo: ${f.trials[0].title.slice(0, 90)}${f.trials[0].title.length > 90 ? "…" : ""}`);
  const print = () => { document.body.classList.add("print-visit"); setTimeout(() => { window.print(); document.body.classList.remove("print-visit"); }, 60); };
  return (
    <div className="page fade-in lo-visit">
      <div className="lo-visit-bar no-print">
        <button className="lo-btn-ghost" onClick={() => nav.go("hospitais", h.cnes)}>‹ Voltar à conta</button>
        <span>Uma página com o essencial da conta, para levar à visita.</span>
        <button className="lo-btn" onClick={print}>Imprimir ou salvar em PDF</button>
      </div>
      <article className="lo-visit-sheet">
        <header className="lo-vs-h">
          <div className="lo-vs-brand"><Brain size={20} stroke={1.2} /><span>Lonora</span><em>Ficha de visita · {lo.fam?.label} · {date}</em></div>
          <h1>{h.name}</h1>
          <p>{[h.city && `${h.city}/${h.uf}`, h.est?.kind, `CNES ${h.cnes}`, h.est?.cnpj ? `CNPJ ${h.est.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")}` : null].filter(Boolean).join(" · ")}</p>
          {h.est?.legal_name && h.est.legal_name !== h.name ? <p className="lo-vs-dim">Razão social: {h.est.legal_name}</p> : null}
        </header>
        <section className="lo-vs-thesis"><Gem size={14} /><div><em>A conta em uma linha</em><b>{th.t}.</b></div><span className="lo-vs-ix">Índice da conta<b>{sc.total}</b><small>de 100 · só fatos sobre a instituição</small></span></section>
        <section className="lo-vs-kpis">
          <span><b>{fmtN(h.q12)}</b>{lo.fam?.proc} no SUS · 12 meses</span>
          <span><b className={h.growth == null ? "" : h.growth >= 0 ? "lo-up" : "lo-down"}>{pct(h.growth)}</b>contra os 12 meses anteriores</span>
          <span><b>{brl(h.v12)}</b>pago pelo SUS · 12 meses</span>
          {h.endo12 > 0 ? <span><b>{Math.round((h.endo12 / Math.max(1, h.q12)) * 100)}%</b>por via endovascular</span> : <span><b>{Math.round(pc * 100)}%</b>dos hospitais do SUS têm volume menor</span>}
        </section>
        <div className="lo-vs-grid">
          <section>
            <h3>Estrutura · CNES {cap ? compLabel(cap.comp) : ""}</h3>
            <ul>
              <li><b>Leitos</b>{cap?.beds?.total ? `${fmtN(cap.beds.total)} (${fmtN(cap.beds.sus || 0)} SUS · ${fmtN(cap.beds.uti || 0)} UTI)` : "não informado"}</li>
              {f.habs.length ? <li><b>Habilitação da linha</b>{f.habs.map((x) => capF(x.d)).join(" · ")}</li> : null}
              <li><b>Equipamento-chave</b>{eq.length ? eq.map((e) => `${e.n} ${capF(e.d)}`).join(" · ") : `confirmar na visita: ${equipOf(lo.fam).label} não consta no cadastro`}</li>
            </ul>
          </section>
          <section>
            <h3>Equipe · CNES</h3>
            <ul>
              <li><b>Especialistas da área</b>{ppl?.n ? `${fmtN(ppl.n)}${ppl.n_sus ? ` (${fmtN(ppl.n_sus)} atendem SUS)` : ""}` : "confirmar na visita"}</li>
              {spk.length ? <li><b>Palestram em congressos</b>{spk.length} da equipe</li> : null}
            </ul>
            <p className="lo-vs-dim">Ficha impressa sem nomes de pessoas. Os nomes, com a fonte, ficam na conta dentro da Lonora.</p>
          </section>
          <section>
            <h3>Compras públicas · PNCP</h3>
            {f.open.map((b) => <p key={b.id} className="lo-vs-li"><span className="lo-pill ok">Aberto</span>{b.orgao_name || b.unit_name} · prazo {dd(b.closes_at)}{itemsValue(b) ? ` · itens da linha ${brl(itemsValue(b))} estimados` : ""}</p>)}
            {atas.slice(0, 2).map((b) => <p key={b.id} className="lo-vs-li"><span className="lo-pill">Ata</span>{b.orgao_name || b.unit_name} · vigência estimada até {dd(b.valid_until)}</p>)}
            {recent.map((b) => <p key={b.id} className="lo-vs-li"><span className="lo-pill">{dd(b.published_at)}</span>{(b.title || "").slice(0, 110)}</p>)}
            {!f.buys.length ? <p className="lo-vs-dim">Compra de {lo.fam?.device} fora do portal público ou por outro CNPJ: perguntar como o hospital compra.</p> : null}
          </section>
          <section>
            <h3>Agenda e ciência</h3>
            {sc.next.slice(0, 3).map((c) => <p key={c.id} className="lo-vs-li"><span className="lo-pill">{c.start_date ? new Date(c.start_date + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).replace(/\./g, "").replace(/ de /g, " ") : "a confirmar"}</span>{c.name}{c.city ? ` · ${c.city}` : ""}</p>)}
            {!sc.next.length ? <p className="lo-vs-dim">Sem data anunciada em {ufName(h.uf)}: ver a agenda nacional em Congressos.</p> : null}
            {f.trials.slice(0, 2).map((x) => <p key={x.id} className="lo-vs-li"><span className="lo-pill">Estudo</span>{x.title.slice(0, 100)}{x.title.length > 100 ? "…" : ""}</p>)}
          </section>
        </div>
        {check.length ? <section className="lo-vs-check"><h3>Para confirmar na visita</h3><ol>{check.slice(0, 4).map((c, i) => <li key={i}>{c}</li>)}</ol></section> : null}
        <footer className="lo-vs-f">Fontes: SIH/SUS (produção até {compLabel(h.ref_comp)}), CNES, PNCP, ClinicalTrials.gov e programações públicas de congressos. Fatos públicos, sem nota de pessoas. Conteúdo informativo, não é recomendação comercial. Gerado pela Lonora em {date}.</footer>
      </article>
    </div>
  );
}

/* ═════════════ O que mudou (alertas dentro da Lonora) ═════════════ */
type Ended = { id: string; title: string; tone: Tone; k: string; kl: string; last_seen: string; ended_at: string | null; go: [string, string?] | null; cnes: string | null };
export function LoAlerts({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ins = useInsights(ls, lo);
  const { saved } = useMe();
  const key = `lonora.visto.${ls.area}.${lo.fam?.id || "-"}`; // a mesma "última visita" do Radar
  const [since] = useState<string | null>(() => { try { return localStorage.getItem(key); } catch { return null; } });
  const [win, setWin] = useState<"visita" | "7" | "30">("30");
  useEffect(() => { const t = setTimeout(() => { try { localStorage.setItem(key, new Date().toISOString()); } catch {} }, 8000); return () => clearTimeout(t); }, [key]);
  // janela estável (início do dia em Brasília): sem isso a hora mudava a cada render e a busca não parava
  const from = useMemo(() => (win === "visita" && since ? since : new Date(Date.parse(today() + "T03:00:00Z") - (win === "30" ? 30 : 7) * 864e5).toISOString()), [win, since]);
  const [ended, setEnded] = useState<Ended[]>([]);
  useEffect(() => {
    if (!lo.fam) return; let alive = true;
    readAll<Ended>("lo_signals", "id,title,tone,k,kl,last_seen,ended_at,go,cnes", (q: any) => q.in("family", famIds(lo.fam!)).eq("status", "encerrado") /* AUDIT-OK: até 15 linhas */.gte("ended_at", from)).then((d) => alive && setEnded([...new Map(d.map((x) => [x.title, x])).values()])).catch(() => alive && setEnded([]));
    return () => { alive = false; };
  }, [lo.fam?.id, from]);
  if (!lo.ready) return <Wait lo={lo} />;
  const t = today(), in60 = new Date(Date.parse(t + "T12:00:00Z") + 60 * 864e5).toISOString().slice(0, 10);
  const firstAll = ls.congresses.map((c) => c.first_seen_at || "").filter(Boolean).sort()[0] || "";
  const bootEnd = firstAll ? new Date(Date.parse(firstAll) + 7 * 864e5).toISOString() : "";
  const born = ins.filter((x) => (x.first_seen || "") > from);
  const newC = ls.congresses.filter((c) => c.status !== "descartado" && (c.first_seen_at || "") > from && (c.first_seen_at || "") > bootEnd && (c.start_date || "") >= t).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  const futIds = new Map(ls.congresses.filter((c) => (c.end_date || c.start_date || "") >= t).map((c) => [c.id, c]));
  const progIds = [...new Set(((ls as any).files || []).filter((f: any) => futIds.has(f.congress_id) && ls.gradeIds.has(f.congress_id) && (f.captured_at || "") > from && (f.captured_at || "") > bootEnd).map((f: any) => f.congress_id as string))].map((id) => futIds.get(id as string)!).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  const newB = lo.buys.filter((b) => (b.published_at || "") > from).sort((a, b) => (b.published_at || "").localeCompare(a.published_at || ""));
  const atas = lo.buys.filter((b) => b.valid_until && b.valid_until >= t && b.valid_until <= in60).sort((a, b) => (a.valid_until || "").localeCompare(b.valid_until || ""));
  // na lista do cliente: o que mudou em cada item salvo
  const mineH = new Set(saved.filter((s) => s.kind === "hospital").map((s) => s.ref)), mineC = new Set(saved.filter((s) => s.kind === "congresso").map((s) => s.ref));
  const onList = [
    ...born.filter((x) => (x.cnes && mineH.has(x.cnes)) || (x.go[0] === "eventos" && x.go[1] && mineC.has(x.go[1]))).map((x) => ({ id: "s" + x.id, tag: "Sinal novo", t: x.title, s: `${x.k} ${x.kl}`, go: () => nav.go(x.go[0], x.go[1]) })),
    ...ended.filter((x) => x.cnes && mineH.has(x.cnes)).map((x) => ({ id: "e" + x.id, tag: "Sinal encerrado", t: x.title, s: `encerrado em ${new Date(x.ended_at || x.last_seen).toLocaleDateString("pt-BR")}`, go: () => x.cnes && nav.go("hospitais", x.cnes) })),
    ...newB.filter((b) => lo.hospitals.some((h) => mineH.has(h.cnes) && lo.buysOf(h).some((y) => y.id === b.id))).map((b) => ({ id: "b" + b.id, tag: "Edital novo", t: b.orgao_name || "Órgão público", s: `publicado em ${new Date(b.published_at!).toLocaleDateString("pt-BR")}${b.closes_at ? ` · prazo ${new Date(b.closes_at).toLocaleDateString("pt-BR")}` : ""}`, go: () => nav.go("compras") })),
    ...progIds.filter((c) => mineC.has(c.id)).map((c) => ({ id: "p" + c.id, tag: "Programação nova publicada", t: c.name, s: `programação desta edição · ${fmtRange(c.start_date, c.end_date)}`, go: () => nav.go("eventos", c.id) })),
  ];
  // linha do tempo: tudo o que aconteceu na janela, por data (cada fato com a sua fonte)
  type Ev = { id: string; at: string; c: string; tag: string; t: string; s: string; go: () => void };
  const progAt = new Map<string, string>(); for (const f of ((ls as any).files || []) as any[]) if (futIds.has(f.congress_id) && ls.gradeIds.has(f.congress_id) && (f.captured_at || "") > from && (f.captured_at || "") > bootEnd) progAt.set(f.congress_id, f.captured_at > (progAt.get(f.congress_id) || "") ? f.captured_at : progAt.get(f.congress_id)!);
  const evs: Ev[] = [
    ...born.map((x) => ({ id: "s" + x.id, at: x.first_seen || "", c: "aqua", tag: `Sinal novo · ${TONE[x.tone]?.l}`, t: x.title, s: `${x.k} ${x.kl}`, go: () => nav.go(x.go[0], x.go[1]) })),
    ...ended.map((x) => ({ id: "e" + x.id, at: x.ended_at || x.last_seen, c: "slate", tag: "Sinal encerrado", t: x.title, s: "deixou de valer com os dados novos", go: () => (x.go ? nav.go(x.go[0], x.go[1]) : undefined) as any })),
    ...newC.map((c) => ({ id: "c" + c.id, at: c.first_seen_at || "", c: "lav", tag: "Congresso anunciado", t: c.name, s: `${fmtRange(c.start_date, c.end_date)}${c.city ? ` · ${c.city}` : ""}`, go: () => nav.go("eventos", c.id) })),
    ...progIds.map((c) => ({ id: "p" + c.id, at: progAt.get(c.id) || "", c: "lav", tag: "Programação nova publicada", t: c.name, s: `programação desta edição · ${fmtRange(c.start_date, c.end_date)}`, go: () => nav.go("eventos", c.id) })),
    ...newB.map((b) => ({ id: "n" + b.id, at: b.published_at || "", c: "steel", tag: "Edital publicado", t: b.orgao_name || "Órgão público", s: `${b.city ? `${b.city}/${b.uf}` : b.uf || ""}${itemsValue(b) ? ` · ${brl(itemsValue(b))} em itens da linha` : ""}`, go: () => nav.go("compras") })),
  ].filter((e) => e.at).sort((x, y) => y.at.localeCompare(x.at));
  const days = [...evs.reduce((m, e) => { const d = e.at.slice(0, 10); (m.get(d) || m.set(d, []).get(d)!).push(e); return m; }, new Map<string, Ev[]>())];
  const dayL = (d: string) => { const x = new Date(d + "T12:00"); const diff = Math.round((Date.parse(t + "T12:00") - x.getTime()) / 864e5); return diff === 0 ? "Hoje" : diff === 1 ? "Ontem" : cap1(x.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })); };
  // o que vem aí: prazos, atas e congressos dos próximos dias (não é mudança; é agenda)
  const in30 = new Date(Date.parse(t + "T12:00:00Z") + 30 * 864e5).toISOString().slice(0, 10);
  const soon = [
    ...lo.buys.filter((b) => isOpen(b) && b.closes_at && b.closes_at.slice(0, 10) <= in30).map((b) => ({ id: "x" + b.id, d: b.closes_at!.slice(0, 10), c: "steel", tag: "Prazo de edital", t: b.orgao_name || "Órgão público", go: () => nav.go("compras") })),
    ...atas.map((b) => ({ id: "a" + b.id, d: b.valid_until!.slice(0, 10), c: "steel", tag: "Fim de vigência de ata", t: b.orgao_name || "Órgão público", go: () => nav.go("compras") })),
  ].sort((x, y) => x.d.localeCompare(y.d)).slice(0, 6);
  soon.unshift(...ls.congresses.filter((c) => c.status !== "descartado" && (c.start_date || "") >= t).sort((a, b) => a.start_date!.localeCompare(b.start_date!)).slice(0, 3).map((c) => ({ id: "g" + c.id, d: c.start_date!, c: "lav", tag: "Congresso", t: c.name, go: () => nav.go("eventos", c.id) })));
  const nS = born.length, nB = newB.length, nC = new Set([...newC, ...progIds].map((c) => c.id)).size;
  const total = nS + ended.length + nB + nC;
  const since2 = win === "visita" && since ? `desde a sua última visita, ${new Date(since).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}` : `nos últimos ${win} dias`;
  return (
    <div className="page fade-in lo-al">
      <Head ls={ls} lo={lo} title="O que mudou" sub={<>Em {lo.fam?.short.toLowerCase()}, {since2}.</>}
        right={<div className="seg"><button className={win === "30" ? "on" : ""} onClick={() => setWin("30")}>30 dias</button><button className={win === "7" ? "on" : ""} onClick={() => setWin("7")}>7 dias</button>{since ? <button className={win === "visita" ? "on" : ""} onClick={() => setWin("visita")}>Desde a última visita</button> : null}</div>} />
      <section className="lo-al-hero">
        <p>{total ? <>{(() => { const parts = [nS ? <Fragment key="s"><b>{fmtN(nS)}</b> sina{nS === 1 ? "l nasceu" : "is nasceram"}</Fragment> : null, nB ? <Fragment key="b"><b>{fmtN(nB)}</b> edita{nB === 1 ? "l foi publicado" : "is foram publicados"}</Fragment> : null, nC ? <Fragment key="c"><b>{fmtN(nC)}</b> congresso{nC === 1 ? "" : "s"} {progIds.length ? (newC.length ? (nC === 1 ? "anunciou data ou programação nova" : "anunciaram data ou programação nova") : nC === 1 ? "publicou a programação nova" : "publicaram a programação nova") : nC === 1 ? "anunciou data" : "anunciaram data"}</Fragment> : null, !nS && !nB && !nC ? <Fragment key="e"><b>{fmtN(ended.length)}</b> sina{ended.length === 1 ? "l deixou" : "is deixaram"} de valer com os dados novos</Fragment> : null].filter(Boolean); return parts.map((x, i) => <Fragment key={i}>{i ? (i === parts.length - 1 ? " e " : ", ") : ""}{x}</Fragment>); })()}.</> : <>As fontes foram conferidas e seguem iguais {since2}. O que está valendo e o que vem aí estão abaixo.</>}</p>
        <Facts list={[{ v: nS, l: nS === 1 ? "sinal novo" : "sinais novos", tone: "agua" }, { v: nB, l: nB === 1 ? "edital publicado" : "editais publicados", tone: "piscina" }, { v: nC, l: progIds.length ? "congressos com data ou programação nova" : nC === 1 ? "congresso com data anunciada" : "congressos com data anunciada", tone: "roxo" }, { v: ended.length, l: ended.length === 1 ? "sinal encerrado" : "sinais encerrados", tone: "laranja" }, { v: ins.length, l: "sinais valendo agora", tone: "agua", go: () => nav.go("descobertas") }, { v: soon.length, l: "datas à frente", tone: "roxo" }]} />
      </section>
      <div className="lo-al-cols">
        <section className="lo-al-tl">
          <div className="lo-al-h">Linha do tempo</div>
          {saved.length && onList.length ? <div className="lo-al-mine2"><em>Na sua lista</em>{onList.slice(0, 4).map((r) => <button key={r.id} onClick={r.go}><b>{r.t}</b><small>{r.tag} · {r.s}</small></button>)}</div> : null}
          {days.length ? days.map(([d, l]) => (
            <div key={d} className="lo-al-day">
              <div className="lo-al-dl">{dayL(d)}</div>
              {l.slice(0, 12).map((e) => <button key={e.id} className={`lo-al-ev c-${e.c}`} onClick={e.go}><i /><span><em>{e.tag}</em><b>{e.t}</b><small>{e.s}</small></span></button>)}
              {l.length > 12 ? <p className="lo-al-more">e mais {l.length - 12} neste dia</p> : null}
            </div>
          )) : <div className="lo-al-calm"><span className="lo-al-orb" /><b>Fontes conferidas, sem mudança {since2}.</b><small>A Lonora confere todo dia às 08:30. Quando algo mudar, aparece aqui com data e fonte.</small></div>}
        </section>
        <aside className="lo-al-next">
          <div className="lo-al-h">O que vem aí</div>
          {soon.length ? soon.map((x) => { const n = Math.round((Date.parse(x.d + "T12:00") - Date.parse(t + "T12:00")) / 864e5); return (
            <button key={x.id} className={`lo-al-nx c-${x.c}`} onClick={x.go}><span className="lo-al-when"><b>{n <= 0 ? "hoje" : n === 1 ? "amanhã" : n}</b>{n > 1 ? <small>dias</small> : null}</span><span><em>{x.tag}</em><b>{x.t}</b><small>{new Date(x.d + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "short" })}</small></span></button>
          ); }) : <p className="lo-al-empty">Os próximos prazos e congressos estão a mais de 30 dias. A agenda completa fica em Congressos.</p>}
        </aside>
      </div>
      <Src>Sinais recalculados depois de cada ciclo dos motores, com a mesma regra das telas. Editais: data de publicação no PNCP. Congressos e programações: robô diário.</Src>
    </div>
  );
}
