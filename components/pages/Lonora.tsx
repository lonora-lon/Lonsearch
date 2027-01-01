"use client";
import { buscar } from "@/lib/intel/busca";
import { ACERTO } from "@/lib/intel/prova";
import { GOV } from "@/lib/legal";
import { baixaIcs } from "@/lib/ics";
import { BASE_N, Brilho, Check, Descoberta, Diamante, Novo, useNovo } from "../Selo";
import { Tm } from "../Tempo";
import { Abrindo } from "../Abrindo";
import { Instead, Waiting, facts } from "../Live";
import { Fragment, createContext, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Menu } from "../Pop";
import { useQuem, Nomes, Gente, Edital, nomes, un, type Pessoa } from "../Quem";
import type { LS } from "../store";
import type { Nav } from "../App";
import { AREA_META } from "./Home";
import { useIntel } from "./Intel";
import { Nucleo, type Entra, type Sai } from "../Nucleo";
import { exportCsv } from "./Talks";
import { type LO, type Hospital, type Purchase, compLabel, brl, pct, isOpen, isBid, isCred, useFam, LoCtx, MIN_PREV, equipOf, itemsValue, sumItems, semRepub, itemOk, daTela, FAMILIES, doBR, parte, arred, p1, FamCtx, famIds, pagos, dosP, moveu, cresceu, nomeHosp, janela12 } from "../lonora";
import { SaveBtn, useMe } from "../me";
import { Acompanhar, useAcompanho } from "../acompanho";
import { safeHref, today, fmtRange, normTxt, sameBrand, buildSeries } from "../ui";
import { supa, readAll } from "@/lib/supa";
import { acentos } from "@/lib/intel/acentos";
import { Capa, Partes, fatos } from "../Folha";
import { SoAmb } from "../Ambulatorio";
import { UF_NAMES, emUF, deUF, oUF, OUF, noLugar, doLugar, maiu, THEMES, nomeLugar, ufsDe } from "@/lib/intel/themes";
import { Guia } from "../Guia";
import { itemClaro, itemNome, itemMudo } from "@/lib/intel/itemClaro";
import dynamic from "next/dynamic";
import { emDias, buildInsights, diversify, priceGroups, SRC_COLOR, SRC_LABEL, SRC_HINT, TONE, type Insight, type Src as SrcK, type Tone } from "../insights";
import { AREA_CBO, KEY_EQUIP, talkOf, useObras } from "../lonora";
import { lembra } from "@/lib/intel/lembra";
import { precoDoLugar, periodoPreco, mesAno, type Sc } from "../precoLugar";
import { usePayerFlags, useBenef, useCiha } from "../payers";
import { useMore, MoreBtn } from "../More";
import { variaUF, lugar, soDe, semQuem, porQueFora, aulasDaLinha, quemFalou, carimbo, proxAnunciado, proxTema, porVolume } from "../livro";
import { congressIntel, edWait, edWhere, teveTema, type CI } from "../congressIntel";
import { Brain, Marca } from "../Brand";
import { Nature, NatureLegend } from "../Nature";
import { HospitalPayers, AccountTag } from "./Lonora2";
import { LinesStrip } from "./Lines";
import { Resposta, useEmpresa } from "../empresa";
import { CAMINHO, caminhoOf, etapaOf } from "../jornada";
import { Planos } from "../Planos";
import { TresCurvas } from "./Pesquisa";
import { Congelar } from "./Empresa";
import { openRecorte } from "../FamPicker";
import { FamPicker, LineChecklist } from "../FamPicker";

export /* ───────────── peças ───────────── */
const fmtN = (n: number) => NF.format(Math.round(n));
/** "1 procedimento de aorta" · "23 procedimentos de aorta" (o plural do cadastro vira singular quando é um) */
export const nProc = (n: number, proc?: string) => `${fmtN(n)} ${n === 1 ? (proc || "procedimentos").replace(/^(\S+?)(ões|s)\b/, (_, a, b) => (b === "ões" ? `${a}ão` : a)) : proc || "procedimentos"}`;
/** "14d" → "14 dias" */
export const diasK = (k: string) => k.replace(/^(\d+)d$/, (_, n) => `${n} dia${n === "1" ? "" : "s"}`);
/** "2026-05-26" → "26/05/2026" · "2027-12" → "12/2027" */
export const dBr = (d: string) => d.split("-").reverse().join("/");
/** R$ curto para manchete: R$ 12,4 milhões · R$ 980 mil */
export const brlShort = (v: number) => { const f = (x: number) => x.toFixed(1).replace(".", ",").replace(",0", ""); return v >= 1e9 ? `R$ ${f(v / 1e9)} ${v < 2e9 ? "bilhão" : "bilhões"}` : v >= 1e6 ? `R$ ${f(v / 1e6)} ${v < 2e6 ? "milhão" : "milhões"}` : v >= 1e3 ? `R$ ${Math.round(v / 1e3)} mil` : `R$ ${Math.round(v)}`; };
export const cap1 = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
export const capF = (t: string) => { const x = acentos(t.toLowerCase().replace(/\s+o$/, "")).replace(/\bsus\b/g, "SUS").replace(/\buti\b/g, "UTI").replace(/\bdrc\b/g, "doença renal crônica").replace(/ {2,}/g, " "); return x.charAt(0).toUpperCase() + x.slice(1); };
/** nome oficial em grafia de frase: "Correção endovascular de aneurisma da aorta" (a fonte traz Tudo Em Maiúscula) */
export const frase = (t?: string | null) => { const s = String(t || "").trim(); const maius = (s.match(/(^|[\s/(-])[A-ZÀ-Ý]/g) || []).length, pal = s.split(/[\s/]+/).filter(Boolean).length; if (pal < 2 ? !/^[A-ZÀ-Ý]{6,}$/.test(s) : maius < pal * 0.6) return s; return capF(s.replace(/\b(PTFE|CNES|OPM|SUS|UTI|II|III|IV|CDI|TAVI|SECS?|PNCP)\b/gi, (x) => `¤${x.toUpperCase()}¤`)).replace(/¤([^¤]+)¤/g, (_, x) => x.toUpperCase()); };
/** Seletor de linhas no topo de toda tela Lonora (várias de uma vez, Todas, recortes salvos). */
export function Head({ ls, lo, title, sub, right }: { ls: LS; lo: LO; title: string; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <header className="fo-top lo-head">
      <h1>{title}</h1>
      <div className="fo-tr">{right}<FamPicker /></div>
      {sub ? <p>{sub}</p> : null}
    </header>
  );
}
/** Selo de cobertura e confiança (sempre visível): até quando vai cada base, quanto da agenda tem programação lida e o que ficou de fora. */
export function Coverage({ ls, lo, refC }: { ls: LS; lo: LO; refC: string }) {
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
          <b>Até quando vai cada base</b>
          <span><em>Produção SUS</em>até {compLabel(refC)} · o DATASUS publica com 2 a 3 meses de atraso</span>
          <span><em>Planos de saúde</em>{ans ? `${compLabel(ans.from)} a ${compLabel(ans.to)} · 12 meses fechados` : multi ? "fora da soma com mais de uma linha" : "ainda sem 12 meses completos"}</span>
          <span><em>Programações</em><Tm>{fut.length ? `${withG} de ${fut.length} congressos dos próximos 12 meses com a programação nova lida; a Lonora aguarda as dos demais` : "o robô procura novas datas todo dia"}</Tm></span>
          <span><em>Fora da soma</em>{quar ? `${quar >= 300 ? "300 ou mais" : quar} registro${quar === 1 ? "" : "s"} retido${quar === 1 ? "" : "s"} em conferência pelos motores` : "todos os registros passaram na conferência"} · palestrante só é ligado a hospital com candidato único no país</span>
          {lo.miss?.length ? <span><em>Sem resposta agora</em>{lo.miss.join(", ")} · recarregue em instantes; nenhuma conclusão usa essas bases</span> : null}
          {lo.gapUF.size ? <span><em>Fora da comparação</em>{[...lo.gapUF].slice(0, 6).map(([u, c]) => `${u} (${c.map(compLabel).join(", ")})`).join(" · ")} · mês ausente ou quase vazio no DATASUS</span> : null}
          <span className="lo-cov-f">Falta de dado aparece como lacuna, nunca como zero.</span>
        </Menu>
      ) : null}
    </span>
  );
}
export const Bar = ({ v, max, color }: { v: number; max: number; color?: string }) => (
  <span className="ix-bar"><i style={{ width: `${Math.max(3, (v / (max || 1)) * 100)}%`, background: color || "#0a1733" }} /></span>
);
export const Xls = ({ n, onClick, label }: { n: number; onClick: () => void; label?: string }) => (
  <button className="fo-bt" onClick={onClick} disabled={!n}>{label || "Exportar planilha"}</button>
);
export const Src = ({ children }: { children: React.ReactNode }) => <p className="lo-src">{children}<br /><NatureLegend /><span className="lo-legal">Conteúdo informativo, não é recomendação comercial · <a href="/privacidade" target="_blank" rel="noreferrer">termos e correções</a></span></p>;
export const Empty = ({ lo, what }: { lo: LO; what: string }) => (
  <div className="lo-empty"><b>{lo.ready && (lo as any).done !== false ? `Ainda sem ${what}.` : "Carregando…"}</b>{lo.ready && (lo as any).done !== false ? <span>As bases são atualizadas toda semana; editais públicos, todo dia.</span> : null}</div>
);
export function Wait({ lo }: { lo: LO }) { return <Abrindo steps={lo.steps} />; }
export const ufName = (uf?: string | null) => (uf ? UF_NAMES[uf] || uf : "local a confirmar");
/** "Curitiba/PR", só o que existe (nunca "—/—"). */
export const place = (c?: string | null, u?: string | null) => [c, u].filter(Boolean).join("/") || "local a confirmar";
/** Estados da tela = os do recorte, salvo se o usuário escolher outro aqui ("__br" = Brasil inteiro). */
export function useUfScope(defaultBR = false) {
  const { prefs } = usePrefs();
  const mine = prefs?.ufs || [];
  // enquanto a pessoa não escolhe, vale o padrão da tela; os estados dela chegam um instante depois (antes o padrão se perdia)
  const [pick, setUf] = useState<string | null>(null), uf = pick ?? (defaultBR && mine.length ? "__br" : "");
  const inScope = (u?: string | null) => (uf === "__br" ? true : uf ? u === uf : !mine.length || (!!u && mine.includes(u)));
  return { uf, setUf, mine, inScope };
}
export function UfSelect({ s, ufs }: { s: ReturnType<typeof useUfScope>; ufs: string[] }) {
  return (
    <select className="lx-select" value={s.uf} onChange={(e) => s.setUf(e.target.value)} aria-label="Estado">
      {s.mine.length ? <><option value="">Só {s.mine.length <= 3 ? s.mine.join(", ") : `meus ${s.mine.length} estados`}</option><option value="__br">Brasil inteiro</option></> : <option value="">Brasil inteiro</option>}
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
  const cur = hov ?? (picked != null && picked >= 0 && picked < values.length ? picked : null); // ano sem ponto no gráfico não derruba a tela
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
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle">{f > 0 && f < 0.0005 ? "<0,1" : p1(f)}%</text>
      </svg>
      <span><b><Tm>{label}</Tm></b>{sub ? <small><Tm>{sub}</Tm></small> : null}</span>
    </div>
  );
}

/** Selo de tempo único da Lonora: o usuário sabe na hora se dá para agir (futuro) ou se é evidência (passado). */
export function When({ status, days, date }: { status: "realizada" | "acontecendo" | "futura" | "prevista"; days?: number | null; date?: string | null }) {
  const mon = date ? ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(date.slice(5, 7)) - 1] + " " + date.slice(2, 4) : "";
  const l = status === "acontecendo" ? "Acontecendo agora" : status === "prevista" ? `Edição prevista${mon ? ` · ${mon}` : ""}` : status === "futura" ? (days == null ? "Próxima edição" : days <= 0 ? "Começa hoje" : days === 1 ? "Amanhã" : `Em ${days} dias`) : `Realizado${mon ? ` · ${mon}` : ""}`;
  return <span className={`lo-when w-${status}`}><i />{l}</span>;
}
/** Origem do fato em cor: verde = programação desta edição · cinza = ainda não publicada. Cada edição só mostra o que é dela. */
export function Base({ x, lead = " · " }: { x: { base: { start_date?: string | null } | null }; lead?: string }) {
  return x.base ? <>{lead}<span className="tx-cur">programação desta edição</span></> : <span className="tx-none">{lead}aguardando programação</span>;
}
/** nome e cidade do estabelecimento pelo cadastro, quando ele não tem volume da linha (nunca "Estabelecimento CNES" sem nome) */
export const estName = (lo: LO, cn: string[]) => { for (const c of cn) { const e = lo.estOf.get(c); if (e?.name || e?.legal_name) return e.name || e.legal_name; } return `Cadastro CNES ${cn[0]}`; };
export const estCity = (lo: LO, cn: string[]) => { for (const c of cn) { const e = lo.estOf.get(c); if (e?.name || e?.legal_name) return [e.city, e.uf].filter(Boolean).join("/"); } return "nome ainda não lido no cadastro"; };
/** crescimento nacional da família em 12 meses (referência para dizer "acima do mercado") */
export const natG = (lo: LO) => lo.natG ?? 0;
/* ───────────── sinais por hospital (nota só para instituição; nunca para pessoas) ───────────── */
export type Signal = { k: string; pts: number; max: number; fact: string; /** sem dado para medir: sai da conta, nunca vale zero */ na?: boolean };
export function useSignals(ls: LS, lo: LO) {
  const I = useIntel(ls);
  return useMemo(() => lembra("sinais", [I, ls.congresses, lo, today()], () => {
    const t = today();
    const in12 = new Date(Date.parse(t) + 365 * 864e5).toISOString().slice(0, 10);
    const ago24 = new Date(Date.parse(t) - 730 * 864e5).toISOString().slice(0, 10);
    const re = lo.fam?.talk;
    const famTalks = re ? I.talks.filter((t) => talkOf(lo.fam, t.talk, t.session)) : [];
    const aortaCongs = new Map<string, number>();
    // aula distinta (a mesma aula com três nomes conta uma; mesa não é aula), igual à ficha do congresso
    const famLessons = re ? aulasDaLinha(I.talks, lo.fam) : [];
    for (const t of famLessons) { const id = t.key.split("|")[0]; aortaCongs.set(id, (aortaCongs.get(id) || 0) + 1); }
    const live = ls.congresses.filter((c) => c.status !== "descartado");
    const nextByUf = new Map<string, typeof live>(), pastAortaByUf = new Map<string, number>();
    for (const c of live) {
      if (!c.state) continue;
      if ((c.start_date || "") >= t && (c.start_date || "") <= in12) nextByUf.set(c.state, [...(nextByUf.get(c.state) || []), c]);
      if (aortaCongs.has(c.id) && (c.start_date || "") >= ago24 && (c.start_date || "") < t) pastAortaByUf.set(c.state, (pastAortaByUf.get(c.state) || 0) + (aortaCongs.get(c.id) || 0));
    }
    const ref = lo.hospitals[0]?.ref_comp;
    const maiorQ = lo.hospitals.reduce((a, h) => Math.max(a, h.q12), 0);
    const pncpOn = lo.buys.length > 0;
    const score = (h: Hospital) => {
      const s: Signal[] = [];
      // só os FATOS do hospital, em português. Não há nota nem peso: a ordem de toda lista é o volume, que qualquer um confere (Guardião, 23/12/2026)
      s.push({ k: "Volume SUS", max: 1, pts: h.q12 > 0 ? 1 : 0, fact: `${fmtN(h.q12)} ${lo.fam?.proc} ${pagos(lo.fam?.proc)} pelo SUS nos 12 meses até ${compLabel(ref)}${h.q12 > 0 ? `; ${h.q12 >= maiorQ ? "o maior volume do país" : `o maior do país faz ${fmtN(maiorQ)}`}` : ""}` });
      const g = h.growth;
      s.push({ k: "Crescimento", na: g == null, max: 1, pts: g == null ? 0 : 1, fact: g == null ? (lo.full ? "Base anterior pequena demais para comparar" : "Série de 24 meses ainda sendo carregada") : `${cap1(g > 3 ? cresceu(g) : moveu(g))} contra os 12 meses anteriores, que tiveram ${fmtN(h.qprev)}` });
      const buys = lo.buysOf(h);
      const open = buys.filter(isBid);
      if (pncpOn) s.push({ k: "Edital público", max: 1, pts: buys.length ? 1 : 0, fact: open.length ? `${open.length} edita${open.length === 1 ? "l aberto" : "is abertos"} com item de ${lo.fam?.device}` : buys.length ? `${buys.length} edita${buys.length === 1 ? "l público" : "is públicos"} de ${lo.fam?.device} nos últimos 2 anos` : `Nenhum edital público de ${lo.fam?.device} ligado ao CNPJ do hospital` });
      const nx = h.uf ? nextByUf.get(h.uf) || [] : [], pa = h.uf ? pastAortaByUf.get(h.uf) || 0 : 0;
      s.push({ k: "Agenda científica no estado", max: 1, pts: nx.length || pa ? 1 : 0, fact: [nx.length ? `${nx.length} congresso${nx.length > 1 ? "s" : ""} da especialidade ${emUF(h.uf)} nos próximos 12 meses` : "", pa ? `${pa} aula${pa > 1 ? "s" : ""} sobre ${lo.fam?.short.toLowerCase()} em congressos ${deUF(h.uf)} nos últimos 2 anos` : ""].filter(Boolean).join("; ") || `Sem congresso da especialidade com data anunciada em ${ufName(h.uf)}` });
      return { s, buys, open, next: nx };
    };
    const ranked = lo.hospitals.filter((h) => h.q12 > 0).map((h) => ({ h, ...score(h) })).sort((a, b) => b.h.q12 - a.h.q12 || a.h.name.localeCompare(b.h.name, "pt-BR")); // a ordem é uma só e qualquer um confere: quem faz mais vem primeiro
    return { I, aortaCongs, famTalks, famLessons, score, ranked, nextByUf, comEdital: pncpOn };
  }), [I, ls.congresses, lo]);
}


/* ───────────── cruzamento: descobertas, mapa das fontes ───────────── */
/** Inteligência de congressos (nota do evento por família). */
/** conta pesada que todas as telas pedem: com as mesmas bases, a segunda tela recebe pronta (31/12/2026: trocar de página refazia tudo) */
export function useCI(ls: LS, lo: LO) {
  const I = useIntel(ls);
  return useMemo(() => (lo.ready && lo.fam ? lembra("ci", [ls.congresses, I.talks, lo, today()], () => congressIntel(ls.congresses, I.talks as any, lo, today())) : []),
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
      if (k === "jan" && h) { const b = lo.buysOf(h).filter(isBid)[0]; return b ? { ...x, buy: b } : x; }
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
/** ano da edição passada, quando o sinal é histórico (os boletins já gravados guardavam só no texto) */
const pastOf = (x: Insight) => x.past || (x.id?.startsWith("cg:") ? x.kl?.match(/programa[çc][ãa]o de (\d{4})/)?.[1] : undefined);
export function InsightCard({ x, nav, compact, detail }: { x: Insight; nav: Nav; compact?: boolean; detail?: boolean }) {
  const [open, setOpen] = useState(false), isNew = useNovo(x.id, pastOf(x) ? null : x.first_seen);
  return (
    <div className={`lo-ins ${compact ? "sm" : ""}`} role="link" tabIndex={0} onClick={() => nav.go(x.go[0], x.go[1])} onKeyDown={(e) => e.key === "Enter" && nav.go(x.go[0], x.go[1])}>
      <span className="lo-ins-tone"><i style={{ background: TONE[x.tone]?.c }} />{pastOf(x) ? <>Histórico <span className="tx-past">Edição passada, {pastOf(x)}</span></> : TONE[x.tone]?.l}{!pastOf(x) && x.first_seen ? (isNew ? <Novo /> : <em className="lo-since">desde {new Date(x.first_seen).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</em>) : null}</span>
      <div className="lo-ins-k"><b>{diasK(x.k)}</b><small><Tm>{x.kl}</Tm>{x.k_prev && x.k_prev !== x.k ? ` · antes ${diasK(x.k_prev)}` : ""}</small></div>
      <b className="lo-ins-t"><Tm>{x.title}</Tm></b>
      <span className="lo-ins-chips">
        <Descoberta de={x.chips.map((c) => BASE_N[c.s])} />
        {detail ? <button className="lo-ins-why" onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>{open ? "Fechar" : "De onde vem"}</button> : null}
      </span>
      {open ? <div className="lo-ins-ev" onClick={(e) => e.stopPropagation()}><p><Tm>{x.body}</Tm></p>{x.chips.map((c, i) => <div key={i}><i style={{ background: SRC_COLOR[c.s] }} /><u title={SRC_HINT[c.s]}>{SRC_LABEL[c.s]}</u>{c.t}</div>)}</div> : null}
    </div>
  );
}
/** primeira frase da explicação: o motivo do sinal, à vista, sem precisar abrir */
export const frase1 = (t: string) => { const h = t.match(/^Histórico da edição de .*? (Naquela edição foram .+?\.)(?=\s|$)/); if (h) return h[1]; const m = t.match(/^.{30,230}?[.!?](?=\s+[A-ZÀ-Ý]|$)/); return m ? m[0] : t; };
export function InsightRow({ x, nav }: { x: Insight; nav: Nav }) {
  const [open, setOpen] = useState(false), lo = useContext(LoCtx);
  const past = pastOf(x), isNew = useNovo(x.id, past ? null : x.first_seen), bases = x.chips.map((c) => BASE_N[c.s]);
  return (
    <div className={`lo-sr-row t-${x.tone} ${open ? "open" : ""} ${x.due != null ? "due" : ""}`}>
      <button className="lo-sr-main" onClick={() => nav.go(x.go[0], x.go[1])}>
        <span className="lo-sr-tag"><i />{past ? "Histórico" : TONE[x.tone]?.l}{isNew ? <Novo /> : null}</span>
        <span className="lo-sr-t"><b>{x.title}</b><small>{past ? <span className="tx-past">Edição passada, {past}</span> : null}{past ? " " : ""}<Tm>{frase1(x.body)}</Tm></small><Descoberta de={bases} /></span>
        <span className="lo-sr-k"><b>{diasK(x.k)}</b><small><Tm>{x.kl}</Tm></small></span>
      </button>
      <span className="lo-sr-ac"><button className="lo-sr-why" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Fechar" : "De onde vem"}</button>{lo ? <Resposta x={x} area={lo.area} family={lo.fam?.id} /> : null}</span>
      {x.who?.length || x.buy || x.trials?.length ? <div className="lo-sr-det">
        {x.who?.length ? <Gente list={x.who} go={(id) => nav.go("medicos", id)} max={2} semCong={!!x.go[1] && x.go[0] === "eventos"} /> : null}
        {x.buy ? <Edital b={x.buy} max={1} /> : null}
        {x.trials?.length ? <div className="qm"><ul>{x.trials.map((y) => <li key={y.id}><b>{y.title}</b>{safeHref(y.url || "") ? <span><a href={safeHref(y.url || "")} target="_blank" rel="noreferrer">Registro {y.nct} ↗</a></span> : null}</li>)}</ul></div> : null}
      </div> : null}
      {open ? <div className="lo-sr-ev"><p><Tm>{x.body}</Tm></p>{x.chips.map((c, i) => <div key={i}><i style={{ background: SRC_COLOR[c.s] }} /><u>{SRC_LABEL[c.s]}</u>{c.t}</div>)}</div> : null}
    </div>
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
export function Pulse({ lo, uf, compact }: { lo: LO; uf?: string; compact?: boolean }) {
  const [how, setHow] = useState(false);
  const byM = new Map<string, number>();
  for (const m of lo.month) if (!uf || m.uf === uf) byM.set(m.comp, (byM.get(m.comp) || 0) + m.qty);
  // calendário corrido: mês sem produção conta como zero (não some da série)
  const comps = lo.comps.slice(-24);
  if (comps.length < 3 || !byM.size) return null;
  const v = comps.map((c) => byM.get(c) || 0);
  const l12 = v.slice(-12).reduce((a, b) => a + b, 0);
  const gap = uf ? lo.gapUF.get(uf) : undefined;
  // Brasil: variação só com os estados completos; projeção só se o que falta pesar menos de 0,5% do volume
  const d = uf ? variaUF(lo, uf) : lo.natG;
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

/** Linha sem código no SUS: o que existe de verdade sobre ela, no lugar de telas zeradas. */
export function NoSus({ ls, lo, nav, title }: { ls: LS; lo: LO; nav: Nav; title: string }) {
  const S = useSignals(ls, lo), ci = useCI(ls, lo), nm = (lo.fam?.short || "").toLowerCase();
  const people = quemFalou(S.I.talks, lo.fam).size;
  const prox = ci.filter((x) => x.future && teveTema(x) && (x.daysTo ?? 999) <= 365).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || "")).slice(0, 5);
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title={title} />
      <Capa t={<>O SUS não tem código próprio para <b className="r">{nm}</b>, então não existe volume por hospital para medir.</>} p={<p>O que se mede desta linha está nos congressos e na ciência. Para ver hospitais, estados e editais, some outra linha em Vendo, no alto da página.</p>}
        list={fatos({ k: "Aulas sobre o tema", v: S.famLessons.length, u: "aulas" }, { k: "Quem falou", v: people, u: people === 1 ? "médico" : "médicos" }, { k: "Em quantos congressos", v: S.aortaCongs.size, u: S.aortaCongs.size === 1 ? "congresso" : "congressos" }, { k: "Na ciência", v: lo.works.length, u: "artigos", s: "com autor no Brasil" })} />
      {prox.length ? <div className="ix-box" style={{ marginTop: 14 }}><div className="ix-box-h"><Tm>{prox.every((x) => !x.base) ? <>Próximos congressos que já tiveram {nm}</> : <>Próximos congressos e {nm}</>}</Tm></div>
        {prox.map((x) => <a key={x.c.id} className="ix-li lo-li-when" onClick={() => nav.go("eventos", x.c.id)}><When status={x.status} days={x.daysTo} date={x.c.start_date} /><b>{x.c.name}</b><small>{place(x.c.city, x.c.state)}{x.famTalks ? <> · {x.famTalks} aula{x.famTalks === 1 ? "" : "s"} sobre {nm}</> : null}<Base x={x} /></small></a>)}</div> : null}
      <Instead act={{ l: "Ver ciência da linha", go: () => nav.go("ciencia") }}>Para ver hospitais, estados e editais, some outra linha no botão Vendo, no topo: elas aparecem juntas, cada hospital contado uma vez.</Instead>
      <Src>Programações públicas de congressos e OpenAlex. A tabela de procedimentos do SUS (SIGTAP) não traz código específico para esta linha.</Src>
    </div>
  );
}
/** o objeto do edital em até duas linhas; o texto inteiro está no portal oficial */
const curtoE = (t: string) => { const x = t.replace(/^\s*\[[^\]]*\]\s*[-–—]?\s*/, "").replace(/\s+/g, " ").trim(), y = x.charAt(0).toUpperCase() + x.slice(1); return y.length > 190 ? `${y.slice(0, 186).replace(/[\s,;:.(]+\S*$/, "")}…` : y; };
/** objeto que lista dezenas de itens separados por vírgula: aparecem os trechos da linha, não a "tira de pneu de retina" que veio primeiro */
export function daLinhaNoTitulo(t: string, fam: string) {
  const p = t.split(/,\s+(?=[a-zà-ý]{4})/i); if (p.length < 3) return t;
  const f = Object.values(FAMILIES).flat().find((x) => x?.id === fam), alvo = [f?.talk, ...(f?.prices || []).map((x) => x[1])].filter(Boolean) as RegExp[], l = p.filter((x) => alvo.some((r) => r.test(x)) && itemOk(fam, x) && daTela(fam, x));
  return l.length && l.length < p.length ? `${frase(l.slice(0, 3).join(", "))}, entre outros itens` : t;
}
/** `mud`: a última mudança que pesa neste edital (histórico de lo_purchase_changes), dita em uma linha acima do edital */
export function BuyLine({ b, mud }: { b: Purchase; mud?: React.ReactNode }) {
  const open = isOpen(b);
  return (
    <div className="lo-buy">
      {mud ? <p className="mu-tag">{mud}</p> : null}
      <div className="lo-buy-h"><span className={`lo-pill ${open ? "ok" : ""}`}>{open ? "Aberta" : b.prices?.length ? "Com resultado" : /^divulgad/i.test(b.status || "") ? "Publicada" : /^abert/i.test(b.status || "") || !b.status ? "Prazo encerrado" : b.status}</span><b>{b.orgao_name || b.unit_name}</b><SaveBtn kind="compra" refId={b.id} label={b.orgao_name || b.title || b.id} /></div>
      {b.items?.length ? null : <p>{curtoE(daLinhaNoTitulo(frase(b.title), b.id.split(":")[0]))}</p>}
      <small>{[b.city && `${b.city}/${b.uf}`, b.modality, b.published_at && `publicada em ${new Date(b.published_at).toLocaleDateString("pt-BR")}`, b.closes_at && (isCred(b) ? `credenciamento ${open ? "aberto" : "encerrado"} · janela até ${new Date(b.closes_at).getFullYear()}` : `${open ? "encerra" : "encerrou"} em ${new Date(b.closes_at).toLocaleDateString("pt-BR")}`), itemsValue(b) ? `itens da linha: ${brl(itemsValue(b))} estimados` : null, b.value_est && Math.abs(Number(b.value_est) - itemsValue(b)) > 1 ? `edital completo: ${brl(b.value_est)}` : null].filter(Boolean).join(" · ")}</small>
      {b.items?.length ? <ul>{b.items.slice(0, 6).map((it, i) => { const hp = (b.prices || []).find((p) => p.n === it.n); return <li key={i}>{it.qtd ? <b>{fmtN(Number(it.qtd))} {un(it.unidade, Number(it.qtd))}</b> : null} {itemClaro(it.descricao)}{hp ? (foraDoEstimado(Number(hp.unit), Number(it.valor_unit_est)) ? <em className="lo-hp tx-past"> · homologado {brl(hp.unit)} cada, muito longe do estimado ({brl(it.valor_unit_est)}): confira no portal; não entra no preço típico</em> : <em className="lo-hp"> · homologado {brl(hp.unit)} cada</em>) : it.valor_unit_est ? <em> · {brl(it.valor_unit_est)}{Number(it.qtd) === 1 ? " (estimado)" : " cada (estimado)"}</em> : null}</li>; })}</ul> : null}
      {b.valid_until ? <small className="lo-ata">Ata de registro de preços · vigência estimada até {new Date(b.valid_until).toLocaleDateString("pt-BR")}</small> : null}
      {safeHref(b.url) ? <a className="lo-link" href={safeHref(b.url)} target="_blank" rel="noreferrer">Abrir o edital no portal oficial ↗</a> : null}
      {open && !isCred(b) && b.closes_at ? <button type="button" className="lo-link bt" onClick={() => baixaIcs({ id: b.id.replace(/[^A-Za-z0-9-]/g, "-"), titulo: `Edital fecha: ${b.orgao_name || b.unit_name || "órgão público"}`, quando: b.closes_at!, local: [b.city, b.uf].filter(Boolean).join("/"), texto: curtoE(frase(b.title)), link: safeHref(b.url) || undefined })}>Pôr o prazo no meu calendário</button> : null}
    </div>
  );
}

const STATUS_PT: Record<string, string> = { RECRUITING: "Recrutando", NOT_YET_RECRUITING: "Ainda não recruta", ACTIVE_NOT_RECRUITING: "Ativo, sem recrutar", ENROLLING_BY_INVITATION: "Por convite", COMPLETED: "Concluído", TERMINATED: "Encerrado", WITHDRAWN: "Retirado", SUSPENDED: "Suspenso", UNKNOWN: "Situação desconhecida" };
/** centro que o estudo não nomeia ("Research Site", "Site BR01087") aparece como "centro em Salvador" */
const centro = (x: { facility?: string; city?: string }) => (!x.facility || /^(research|investigational|clinical|study|local)?\s*(research |study |trial )?sites?\b.{0,24}$/i.test(x.facility) ? `centro em ${x.city || "cidade não informada"}` : [x.facility, x.city].filter(Boolean).join(", "));
export function TrialLine({ t }: { t: { id: string; nct: string; title: string; phase: string | null; status: string | null; start_date: string | null; completion_date: string | null; sites: { facility?: string; city?: string; state?: string }[] | null; url: string | null } }) {
  const live = /RECRUITING|NOT_YET|ENROLLING|ACTIVE/i.test(t.status || "") && !/COMPLETED/.test(t.status || "");
  return (
    <div className="lo-buy">
      <div className="lo-buy-h"><span className={`lo-pill ${live ? "ok" : ""}`}>{STATUS_PT[t.status || ""] || t.status}</span><b>{t.title}</b></div>
      <small>{[t.phase && t.phase !== "NA" && t.phase.replace(/PHASE/g, "Fase ").replace(/EARLY_/g, "inicial ").replace(/NA/, "sem fase"), t.start_date && `${t.start_date > today() ? "começa" : "começou"} em ${dBr(t.start_date)}`, t.completion_date && (!live ? `término em ${dBr(t.completion_date)}` : t.completion_date.slice(0, 7) < today().slice(0, 7) ? `o término era previsto para ${dBr(t.completion_date)}; o registro ainda consta como ativo` : `término previsto para ${dBr(t.completion_date)}`), `${(t.sites || []).length} centro${(t.sites || []).length === 1 ? "" : "s"} no Brasil`].filter(Boolean).join(" · ")}</small>
      <p className="lo-dim" style={{ fontSize: 12 }}>{(t.sites || []).slice(0, 4).map(centro).join(" · ")}{(t.sites || []).length > 4 ? ` e mais ${(t.sites || []).length - 4}` : ""}</p>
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
      <div className="ix-box-h"><Diamante size={18} /> Onde atua · cadastro do CNES</div>
      {rows.map((r) => { const f = lo ? hospFacts(lo, r.cnes) : null; return <div key={r.cnes} className="ix-li"><b>{r.name || "Nome ainda não lido no cadastro"}</b><small>{[r.city && `${r.city}/${r.uf}`, r.cbo_name, `CNES ${r.cnes}`].filter(Boolean).join(" · ")}</small>{f && (f.h?.q12 || f.habs.length || f.buys.length) ? <FactChips f={f} /> : null}</div>; })}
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
  if (bad) return <div className="ix-box"><div className="ix-box-h">Publicações</div><Instead>A base de publicações não respondeu agora. Reabra o perfil em instantes.</Instead></div>;
  if (!rows?.length) return null;
  return (
    <div className="ix-box">
      <div className="ix-box-h">Publicações · OpenAlex · {rows.length}</div>
      {(all ? rows : rows.slice(0, 8)).map((w) => (
        <a key={w.id} className="ix-li" href={safeHref(w.doi ? `https://doi.org/${w.doi.replace(/^https?:\/\/doi\.org\//, "")}` : w.url || "") || undefined} target="_blank" rel="noreferrer"><b>{w.title || "Sem título"}</b><small>{[w.year, w.venue].filter(Boolean).join(" · ")}{w.doi ? " · DOI ↗" : ""}</small></a>
      ))}
      {rows.length > 8 ? <button className="lo-more" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver todas (${rows.length})`}</button> : null}
      <p className="ix-note">Autoria brasileira com o nome idêntico, nos temas desta área. Pode haver homônimos: confira pelo link.</p>
    </div>
  );
}

/** homologado a mais de 10 vezes do estimado do mesmo item: dado do portal provavelmente trocado (ex.: R$ 190 numa endoprótese estimada em R$ 17 mil, 30/12/2026) */
const foraDoEstimado = (h: number, e: number) => h > 0 && e > 0 && (h < e / 10 || h > e * 10);
/** Participação da PRÓPRIA empresa nos resultados homologados: ela e "o resto do mercado", nunca outro nome. */
type Share = { configured: boolean; small?: boolean; since?: string; until?: string; total_bids?: number; share_pct?: number; total_value_k?: number; mine_value_k?: number; mine_bids?: number; error?: string };
export function MyShare({ lo }: { lo: LO }) {
  const { me } = useMe(), dono = me?.role === "dono";
  const [d, setD] = useState<Share | null>(null);
  useEffect(() => {
    if (me?.role !== "cliente" || !lo.fam || lo.fam.members) return; let alive = true; // participação: uma linha por vez (a proteção é por linha no gateway)
    fetch(`/api/share?family=${lo.fam.id}`, { cache: "no-store" }).then((r) => r.json()).then((j) => alive && setD(j)).catch(() => alive && setD(null));
    return () => { alive = false; };
  }, [me?.role, lo.fam?.id]);
  // várias linhas ao mesmo tempo misturariam mercados: a fatia é sempre de uma linha
  if ((me?.role === "cliente" || dono) && lo.fam?.members) return <div className="lo-share off"><span><b><Diamante />A sua fatia do mercado público</b>Quanto do valor homologado em editais ficou com a sua empresa, contra o resto do mercado somado. Só vocês veem. A conta é de uma linha por vez.</span><button className="lo-btn" onClick={openRecorte}>Escolher uma linha</button></div>;
  if (dono) return <div className="lo-share off"><span><b><Diamante />A sua fatia do mercado público</b>Aqui cada cliente vê a própria participação. Ela aparece quando você cadastra o CNPJ da empresa em Clientes; a tela do dono não mostra a fatia de ninguém.</span></div>;
  if (me?.role !== "cliente" || !d || d.error) return null;
  const per = d.since && d.until ? `${new Date(d.since + "T12:00").toLocaleDateString("pt-BR", { month: "short", year: "numeric" })} a ${new Date(Date.parse(d.until + "T12:00") - 864e5).toLocaleDateString("pt-BR", { month: "short", year: "numeric" })}` : "";
  if (!d.configured) return <div className="lo-share off"><span><b><Diamante />A sua fatia do mercado público</b>Quanto do valor homologado ficou com a {me.org?.name || "sua empresa"}, contra o resto do mercado somado. Falta só o CNPJ da empresa: peça o cadastro à Lonora. Só vocês veem esse número.</span></div>;
  // a base mínima é decidida no servidor: com poucas outras empresas, "o resto do mercado" poderia expor uma delas
  if (d.small) return <div className="lo-share off"><span><b><Diamante />A sua fatia do mercado público</b>Ainda não há outras empresas suficientes nos resultados homologados de {lo.fam?.device} ({per}) para comparar sem expor nenhuma delas. O número aparece aqui assim que a base permitir.</span></div>;
  const v = (d.share_pct || 0) / 100;
  return (
    <div className="lo-share">
      <ShareRing v={v} label="Sua participação" sub="valor homologado" size={86} />
      <div className="lo-share-t">
        <span className="lx-eyebrow"><Diamante size={14} /> Só a {me.org?.name || "sua empresa"} vê</span>
        <b>{String(d.share_pct).replace(".", ",")}% do valor homologado em editais públicos de {lo.fam?.device}</b>
        <small>Cerca de {brl((d.mine_value_k || 0) * 1000)} de {brl((d.total_value_k || 0) * 1000)} · {fmtN(d.mine_bids || 0)} de {fmtN(d.total_bids || 0)} editais com resultado · {per} (meses fechados). O restante é o mercado somado, sem nome de empresa.</small>
      </div>
    </div>
  );
}
/** O que cada hospital traz para a mesa: volume, habilitação, equipamento, compras, estudos. */
export function hospFacts(lo: LO, cnes: string) {
  const h = lo.hospitals.find((x) => x.cnes === cnes);
  const cap = lo.capOf.get(cnes);
  const habs = (cap?.habs || []).filter((x) => (lo.fam?.habs || []).includes(x.c));
  const eq = Object.values(cap?.equip || {}).filter((e) => equipOf(lo.fam).re.test(e.d)).reduce((a, e) => a + e.n, 0);
  const buys = h ? lo.buysOf(h) : [];
  const trials = (lo.trialsOf.get(cnes) || []).filter((t) => /RECRUITING|NOT_YET|ENROLLING|ACTIVE/i.test(t.status || ""));
  return { h, habs, eq, buys, open: buys.filter(isBid), trials };
}
export function FactChips({ f }: { f: ReturnType<typeof hospFacts> }) {
  return (
    <span className="lo-fx">
      {f.h?.q12 ? <span><i style={{ background: SRC_COLOR.SUS }} />{fmtN(f.h.q12)} {f.h.q12 === 1 ? "procedimento" : "procedimentos"}{f.h.growth != null ? ` (${pct(f.h.growth)})` : ""}</span> : null}
      {f.habs.length ? <span><i style={{ background: SRC_COLOR.CNES }} />habilitado</span> : null}
      {f.eq ? <span><i style={{ background: SRC_COLOR.CNES }} />{f.eq} equipamento{f.eq === 1 ? "" : "s"}-chave</span> : null}
      {f.buys.length ? <span><i style={{ background: SRC_COLOR.PNCP }} />{f.buys.length} edita{f.buys.length === 1 ? "l" : "is"}{f.open.length ? " · aberto" : ""}</span> : null}
      {f.trials.length ? <span><i style={{ background: SRC_COLOR.Estudos }} />{f.trials.length} estudo{f.trials.length === 1 ? "" : "s"}</span> : null}
    </span>
  );
}
/** Selo de edição: o que é fato (grade desta edição) e o que é estimativa (grade de outra edição). */
export function EdBadge({ x, big }: { x: CI; big?: boolean }) {
  const st = x.status === "prevista" ? "Edição prevista" : x.status === "acontecendo" ? "Acontecendo agora" : x.status === "futura" ? "Próxima edição" : "Edição realizada";
  const measured = !!x.base;
  return (
    <span className={`lo-edb ${big ? "big" : ""}`}>
      <i className={x.status} />{st}
      <em className={measured ? "m" : "n"}>{measured ? "números da programação desta edição" : x.future ? "aguardando programação" : "programação desta edição não lida"}</em>
    </span>
  );
}

/* ───────────── 10. Congressos (fatos das programações — a Lonora não avalia nem recomenda congressos) ───────────── */
export const fmtD = (d?: string | null) => (d && !isNaN(Date.parse(d + "T12:00")) ? new Date(d + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "").replace(" de ", " ") : "data a confirmar");
export { PERFIS, usePrefs } from "../prefs";
export type { Perfil, Prefs } from "../prefs";
import { PERFIS, usePrefs, type Perfil, type Prefs } from "../prefs";
import { NF } from "../../lib/intel/nf";

/** O que se sabe do hospital em uma frase. Nunca nota nem índice. */
export function motivo(lo: LO, r: { h: Hospital; open: unknown[]; buys: unknown[]; next: unknown[]; s: Signal[] }, comVol = true): string {
  const { h } = r, g = h.growth, l: string[] = [], tem: string[] = [], quer = comVol ? 3 : 2, linha = lo.fam?.members ? "das suas linhas" : "da linha";
  if (comVol && h.q12) l.push(`fez ${nProc(h.q12, lo.fam?.proc)} em 12 meses`);
  if (g != null && g >= 0.05) l.push(`${cresceu(g)} em um ano`);
  if (r.s.some((x) => x.k === "Edital público")) { if (r.open.length) tem.push(r.open.length === 1 ? "edital aberto" : `${r.open.length} editais abertos`); else if (r.buys.length) l.push(`publicou edital ${linha} nos últimos 2 anos`); }
  const lug = l.length + tem.length < quer ? lugarDe(lo, h) : null;
  if (lug?.u === "do Brasil") l.push(`é o ${lug.v} do Brasil em volume`);
  if (l.length + tem.length < (comVol ? 3 : 1) && r.next.length) tem.push(`congresso da área ${emUF(h.uf)} nos próximos 12 meses`);
  if (tem.length) l.push(`tem ${tem.join(" e ")}`);
  return cap1(l.length > 1 ? `${l.slice(0, -1).join(", ")}${tem.length > 1 ? "," : " e"} ${l[l.length - 1]}` : l[0] || "");
}
/** Lugar do hospital pelo volume do SUS: no país, se for dos 50 maiores; senão, no estado. Só fato da instituição. */
export function lugarDe(lo: LO, h: Hospital): { v: string; u: string; s: string } | null {
  if (!h.q12) return null;
  const com = lo.hospitals.filter((x) => x.q12 > 0), br = com.filter((x) => x.q12 > h.q12).length + 1;
  const oQ = `pelo volume no SUS em 12 meses`;
  if (br <= 50) return { v: `${br}º`, u: "do Brasil", s: `${oQ}, entre ${fmtN(com.length)} hospitais com esta linha` };
  const uf = com.filter((x) => x.uf === h.uf), e = uf.filter((x) => x.q12 > h.q12).length + 1;
  if (!h.uf || !UF_NAMES[h.uf]) return null;
  if (uf.length === 1) return { v: "Único", u: deUF(h.uf), s: "a registrar esta linha no SUS em 12 meses" };
  return e <= Math.max(3, Math.ceil(uf.length / 2)) ? { v: `${e}º`, u: deUF(h.uf), s: `${oQ}, entre ${fmtN(uf.length)} hospitais com esta linha` } : null;
}

/** Tese de uma conta em uma linha (fatos com fonte; sem recomendação comercial). */
export function thesisOf(lo: LO, h: Hospital, pctl?: number, who?: Pessoa[], max = 2, nAula?: number): { t: string; s: SrcK[] } {
  const f = hospFacts(lo, h.cnes);
  const parts: { t: string; s: SrcK }[] = [];
  if (f.open.length) parts.push({ t: `edital público aberto agora`, s: "PNCP" });
  if (h.growth != null && h.growth >= 0.2) parts.push({ t: `${cresceu(h.growth)} em um ano`, s: "SUS" });
  // com nome: "3 especialistas" sozinho não diz nada a quem vai visitar a conta (a ficha impressa segue sem nomes)
  const spk = who ? who.length : nAula ?? (lo.linksBy.byCnes.get(h.cnes) || []).length;
  if (spk) {
    const tema = who?.filter((x) => x.theme) || [];
    parts.push(tema.length && !lo.fam?.members ? { t: `${nomes(tema, 2)} já ${tema.length === 1 ? "deu" : "deram"} aula sobre ${lo.fam!.short.toLowerCase()}`, s: "Congressos" } : { t: `${who ? nomes(who, 2) : `${spk} ${spk === 1 ? "médico" : "médicos"} da casa`} ${spk === 1 ? "já deu aula" : "já deram aula"} em congressos da área`, s: "Congressos" });
  }
  if (f.trials.length) parts.push({ t: `centro de ${f.trials.length} estudo${f.trials.length === 1 ? "" : "s"} clínico${f.trials.length === 1 ? "" : "s"} ativo${f.trials.length === 1 ? "" : "s"}`, s: "Estudos" });
  if (f.habs.length && f.eq) parts.push({ t: "tem habilitação e equipamento", s: "CNES" });
  if (pctl != null && h.q12 && (!parts.length || (parts.length < 2 && 1 - pctl <= 0.25))) parts.push(1 - pctl <= 0.25 ? { t: `entre os ${Math.max(1, arred((1 - pctl) * 100))}% maiores volumes de ${lo.fam?.proc} do SUS`, s: "SUS" } : { t: `${nProc(h.q12, lo.fam?.proc)} pelo SUS em 12 meses`, s: "SUS" });
  const top = parts.slice(0, max);
  return { t: top.length ? cap1(top.map((x) => x.t).join(" · ")) : h.q12 ? `${nProc(h.q12, lo.fam?.proc)} pelo SUS em 12 meses` : "Sem registro desta linha no SUS em 12 meses", s: [...new Set(top.map((x) => x.s))] };
}

export function useTerritory(lo: LO, S: ReturnType<typeof useSignals>) {
  return useMemo(() => {
    const by = new Map<string, { uf: string; q12: number; qprev: number }>();
    for (const h of lo.hospitals) { if (!h.uf) continue; const v = by.get(h.uf) || { uf: h.uf, q12: 0, qprev: 0 }; v.q12 += h.q12; v.qprev += h.qprev; by.set(h.uf, v); }
    const tot = [...by.values()].reduce((a, x) => a + x.q12, 0), totPrev = [...by.values()].reduce((a, x) => a + x.qprev, 0);
    const rows = [...by.values()].map((x) => ({ ...x, g: variaUF(lo, x.uf), share: x.q12 / (tot || 1), next: (S.nextByUf.get(x.uf) || []).length }));
    return { rows, tot, totPrev, g: lo.natG };
  }, [lo, S]);
}

/** Primeiro acesso: perfil, território e um tour de 4 passos. */
export function Onboarding({ initial, hospUFs, onDone, onClose }: { initial: Prefs | null; hospUFs: string[]; onDone: (p: Prefs) => void; onClose?: () => void }) {
  const [step, setStep] = useState(0);
  const [perfil, setPerfil] = useState<Perfil>(initial?.perfil || "marketing");
  const [ufs, setUfs] = useState<string[]>(initial?.ufs || []);
  const famCtx = useFam();
  const [lines, setLines] = useState<string[]>(famCtx.sel);
  const TOUR = [
    { k: "Briefing executivo", t: "Toda semana, três conclusões sobre o seu mercado: congressos, hospitais e território. É por aqui que você começa." },
    { k: "Congressos", t: "Agenda e fatos das programações: tamanho, aulas do tema, hospitais onde os palestrantes atuam e o plano de sessões. Sem nota e sem indicação; compare até três lado a lado." },
    { k: "Hospitais", t: "Cada hospital com a sua tese em uma linha: volume SUS, especialistas que palestram, capacidade instalada, editais e estudos clínicos." },
    { k: "Hospitais no palco", t: "Quem de cada hospital dá aula, sobre o quê, em qual congresso e quando o congresso volta. Já abre pronto pelos seus estados." },
  ];
  const toggle = (u: string) => setUfs((l) => (l.includes(u) ? l.filter((x) => x !== u) : [...l, u]));
  // direto no corpo da página: o primeiro acesso cobre também o menu
  return createPortal(
    <div className="lo-ob" role="dialog" aria-modal="true" aria-label="Primeiro acesso">
      <div className="lo-ob-card">
        {onClose ? <button className="lo-ob-x" onClick={onClose} aria-label="Fechar">×</button> : null}
        <div className="lo-ob-dots">{[0, 1, 2].map((i) => <i key={i} className={i === step ? "on" : ""} />)}</div>
        {step === 0 ? (<>
          <div className="lx-eyebrow">O que você quer ver</div>
          <h2>O que você decide no dia a dia?</h2>
          <div className="lo-ob-opts">{(Object.keys(PERFIS) as Perfil[]).map((k) => <button key={k} className={perfil === k ? "on" : ""} onClick={() => setPerfil(k)}><b>{PERFIS[k].l}</b><small>{PERFIS[k].d}</small></button>)}</div>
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
          <div className="lo-ob-nav"><button className="lo-btn-ghost" onClick={() => setStep(1)}>Voltar</button><button className="lo-btn" onClick={() => onDone({ perfil, ufs, tour: true })}>Abrir minha página</button></div>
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
