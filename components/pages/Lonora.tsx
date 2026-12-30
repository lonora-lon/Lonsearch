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
import type { Parada, Meses } from "./BrazilMap3";
import { noPalco } from "./Palco";
import { Dispersao } from "./Dispersao";
import { emDias, buildInsights, diversify, priceGroups, SRC_COLOR, SRC_LABEL, SRC_HINT, TONE, type Insight, type Src as SrcK, type Tone } from "../insights";
import { AREA_CBO, KEY_EQUIP, talkOf } from "../lonora";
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

/** o contorno dos estados é pesado: só chega ao abrir o Território */
const BrazilMap = dynamic(() => import("./BrazilMap"), { ssr: false, loading: () => <div className="lo-br lo-br2" /> });
const TerrPainel = dynamic(() => import("./TerrPainel").then((m) => m.TerrPainel), { ssr: false });

/* ───────────── peças ───────────── */
const fmtN = (n: number) => NF.format(Math.round(n));
/** "1 procedimento de aorta" · "23 procedimentos de aorta" (o plural do cadastro vira singular quando é um) */
export const nProc = (n: number, proc?: string) => `${fmtN(n)} ${n === 1 ? (proc || "procedimentos").replace(/^(\S+?)(ões|s)\b/, (_, a, b) => (b === "ões" ? `${a}ão` : a)) : proc || "procedimentos"}`;
/** "14d" → "14 dias" */
const diasK = (k: string) => k.replace(/^(\d+)d$/, (_, n) => `${n} dia${n === "1" ? "" : "s"}`);
/** "2026-05-26" → "26/05/2026" · "2027-12" → "12/2027" */
const dBr = (d: string) => d.split("-").reverse().join("/");
/** R$ curto para manchete: R$ 12,4 milhões · R$ 980 mil */
export const brlShort = (v: number) => { const f = (x: number) => x.toFixed(1).replace(".", ",").replace(",0", ""); return v >= 1e9 ? `R$ ${f(v / 1e9)} ${v < 2e9 ? "bilhão" : "bilhões"}` : v >= 1e6 ? `R$ ${f(v / 1e6)} ${v < 2e6 ? "milhão" : "milhões"}` : v >= 1e3 ? `R$ ${Math.round(v / 1e3)} mil` : `R$ ${Math.round(v)}`; };
const cap1 = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const decap1 = (t: string) => (t && !/^[A-Z]{2}/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
const capF = (t: string) => { const x = acentos(t.toLowerCase().replace(/\s+o$/, "")).replace(/\bsus\b/g, "SUS").replace(/\buti\b/g, "UTI").replace(/\bdrc\b/g, "doença renal crônica").replace(/ {2,}/g, " "); return x.charAt(0).toUpperCase() + x.slice(1); };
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
const Bar = ({ v, max, color }: { v: number; max: number; color?: string }) => (
  <span className="ix-bar"><i style={{ width: `${Math.max(3, (v / (max || 1)) * 100)}%`, background: color || "#0a1733" }} /></span>
);
export const Xls = ({ n, onClick, label }: { n: number; onClick: () => void; label?: string }) => (
  <button className="fo-bt" onClick={onClick} disabled={!n}>{label || "Exportar planilha"}</button>
);
function ExportMenu({ n, items }: { n: number; items: { k: string; d: string; run: () => void }[] }) {
  const [open, setOpen] = useState(false), btn = useRef<HTMLButtonElement>(null);
  return (
    <div className="lo-xm">
      <button ref={btn} className="fo-bt" disabled={!n} aria-expanded={open} onClick={() => setOpen(!open)}>Exportar</button>
      {open ? <Menu anchor={btn} onClose={() => setOpen(false)} className="lo-xm-pop">{items.map((x) => <button key={x.k} role="menuitem" onClick={() => { x.run(); setOpen(false); }}><b>{x.k}</b><small>{x.d}</small></button>)}<p>Só fatos públicos sobre as instituições. Nenhum dado de pessoa vai para o CRM.</p></Menu> : null}
    </div>
  );
}
export const Src = ({ children }: { children: React.ReactNode }) => <p className="lo-src">{children}<br /><NatureLegend /><span className="lo-legal">Conteúdo informativo, não é recomendação comercial · <a href="/privacidade" target="_blank" rel="noreferrer">termos e correções</a></span></p>;
const Empty = ({ lo, what }: { lo: LO; what: string }) => (
  <div className="lo-empty"><b>{lo.ready && (lo as any).done !== false ? `Ainda sem ${what}.` : "Carregando…"}</b>{lo.ready && (lo as any).done !== false ? <span>As bases são atualizadas toda semana; editais públicos, todo dia.</span> : null}</div>
);
export function Wait({ lo }: { lo: LO }) { return <Abrindo steps={lo.steps} />; }
export const ufName = (uf?: string | null) => (uf ? UF_NAMES[uf] || uf : "local a confirmar");
/** "Curitiba/PR", só o que existe (nunca "—/—"). */
const place = (c?: string | null, u?: string | null) => [c, u].filter(Boolean).join("/") || "local a confirmar";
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
const natG = (lo: LO) => lo.natG ?? 0;
/** alta em água, queda em laranja, estável sem cor */
const tomG = (g?: number | null) => (!g ? "" : g > 0 ? "a" : "l");
/* ───────────── sinais por hospital (nota só para instituição; nunca para pessoas) ───────────── */
export type Signal = { k: string; pts: number; max: number; fact: string; /** sem dado para medir: sai da conta, nunca vale zero */ na?: boolean };
export function useSignals(ls: LS, lo: LO) {
  const I = useIntel(ls);
  return useMemo(() => {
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
  }, [I, ls.congresses, lo]);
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
/** os três maiores hospitais da rede, pelo nome */
const hospNomes = (lo: LO, cs: string[]) => { const l = lo.hospitals.filter((h) => cs.includes(h.cnes)).slice(0, 3).map((h) => h.name); return l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`; };
/** ano da edição passada, quando o sinal é histórico (os boletins já gravados guardavam só no texto) */
const pastOf = (x: Insight) => x.past || (x.id?.startsWith("cg:") ? x.kl?.match(/programa[çc][ãa]o de (\d{4})/)?.[1] : undefined);
function InsightCard({ x, nav, compact, detail }: { x: Insight; nav: Nav; compact?: boolean; detail?: boolean }) {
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
/** Sinal em linha: tipo colorido, número, título e fontes; a evidência abre embaixo, sem sair da lista. */
/** o que o edital pede, em poucas palavras: primeiro item da linha */
const oQue = (b: Purchase) => { const l = (b.items || []).slice(0, 12).map((i) => itemNome(i.descricao)); return l.find((x) => !itemMudo(x)) || (b.title ? itemNome(daLinhaNoTitulo(frase(b.title), b.id.split(":")[0])) : l[0] || ""); };
/** por que um aviso saiu da lista, em palavras simples */
const fimDe = (id: string) => ({ jan: "não tem mais edital com prazo aberto", rec: "a ata saiu do prazo de aviso", alta: "deixou de crescer acima do país", cap: "não está mais entre os que têm estrutura e fazem pouco", palco: "saiu da lista de equipes que falaram do tema", uf: "o estado saiu da lista de estados sem congresso", est: "o estudo clínico deixou de aparecer como ativo", preco: "o preço típico foi recalculado" } as Record<string, string>)[id.split(":")[0]] || "deixou de valer com os dados novos";
/** primeira frase da explicação: o motivo do sinal, à vista, sem precisar abrir */
const frase1 = (t: string) => { const h = t.match(/^Histórico da edição de .*? (Naquela edição foram .+?\.)(?=\s|$)/); if (h) return h[1]; const m = t.match(/^.{30,230}?[.!?](?=\s+[A-ZÀ-Ý]|$)/); return m ? m[0] : t; };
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
/** Mapa das fontes cruzadas: cada base com o que trouxe, todas ligadas ao núcleo de cruzamento. */
function CrossHero({ ls, lo, ins, nav }: { ls: LS; lo: LO; ins: Insight[]; nav: Nav }) {
  const q12 = lo.hospitals.reduce((a, h) => a + h.q12, 0);
  const spec = lo.peopleBR.n;
  const prices = lo.buys.reduce((a, b) => a + (b.prices?.length || 0), 0);
  const SG = useSignals(ls, lo), famTalks = SG.famLessons.length, famEds = SG.aortaCongs.size;
  const pz = lo.pulse, pNow = pz[pz.length - 1]?.stats, pOld = [...pz].reverse().find((p) => Date.parse(p.day) <= Date.parse(pz[pz.length - 1]?.day || "") - 6 * 864e5)?.stats;
  const dw = (k: string) => (pNow && pOld && Number(pNow[k]) - Number(pOld[k])) || 0;
  const wk: Record<string, number> = { SUS: dw("q12"), CNES: dw("especialistas"), PNCP: dw("editais"), Congressos: dw("palestras_tema"), "Ciência": dw("publicacoes"), Estudos: dw("estudos") };
  const E = (k: SrcK, valor: string, frase: string, go: string): Entra => ({ id: k, nome: SRC_LABEL[k], cor: SRC_COLOR[k], valor, frase, dica: SRC_HINT[k], semana: wk[k] > 0 ? `+${fmtN(wk[k])} na semana` : undefined, go: () => nav.go(go as any) });
  const n0 = lo.hospitals.filter((h) => h.q12).length, tema = lo.fam?.members ? "sobre as suas linhas" : `sobre ${lo.fam?.short.toLowerCase()}`;
  // base sem nada para a linha não entra no desenho (nunca um zero na tela)
  const entra = [
    q12 ? E("SUS", fmtN(q12), `${lo.fam?.proc} em 12 meses, em ${fmtN(n0)} hospitais`, "hospitais") : null,
    spec ? E("CNES", fmtN(spec), `especialistas em ${fmtN(lo.peopleBR.hosp)} estabelecimentos`, "hospitais") : null,
    lo.buys.length ? E("PNCP", fmtN(lo.buys.length), `editais com itens da linha${prices ? ` e ${fmtN(prices)} preços homologados` : ""}`, "compras") : null,
    famTalks ? E("Congressos", fmtN(famTalks), `aulas ${tema}, em ${fmtN(famEds)} ${famEds === 1 ? "congresso" : "congressos"}`, "eventos") : null,
    lo.works.length ? E("Ciência", fmtN(lo.works.length), "publicações com autor no Brasil", "ciencia") : null,
    lo.trials.length ? E("Estudos", fmtN(lo.trials.length), "estudos clínicos com centro no Brasil", "ciencia") : null,
  ].filter(Boolean) as Entra[];
  const sai = (Object.keys(TONE) as Tone[]).map((t) => ({ t, l: ins.filter((x) => x.tone === t) })).filter((x) => x.l.length).sort((a, b) => b.l.length - a.l.length).slice(0, 6).map(({ t, l }): Sai => ({ id: t, nome: TONE[t].l, cor: TONE[t].c, n: l.length, ex: l[0].title, go: () => nav.go(l[0].go[0], l[0].go[1]) }));
  if (!ins.length || entra.length < 2) return null;
  const ext = ["", "", "Duas", "Três", "Quatro", "Cinco", "Seis"][entra.length] || fmtN(entra.length);
  return <Nucleo entra={entra} sai={sai} total={ins.length} go={() => nav.go("descobertas")} titulo={<>{ext} bases entram. Cruzadas, viram <em>{fmtN(ins.length)} {ins.length === 1 ? "sinal" : "sinais"} de mercado</em>.</>} nota="Números do Brasil inteiro, nas linhas que você acompanha. Toque em qualquer um para abrir." />;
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


/* ───────────── Sistema vivo: batimento e "hoje" ───────────── */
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
  // próximo congresso com o tema na programação, por DATA (nunca por nota)
  const next = proxTema(ci), diz = (x: CI) => (x.base ? `${x.famTalks} aula${x.famTalks === 1 ? "" : "s"} sobre ${lo.fam?.short.toLowerCase()} ${edWhere(x)}` : edWait(x));
  const soon = ci.filter((x) => x.future && !x.predicted && (x.daysTo ?? 999) <= 30).sort((a, b) => (a.daysTo || 0) - (b.daysTo || 0))[0];
  const meus = usePrefs().prefs?.ufs || [], meu = (u?: string | null) => !meus.length || (!!u && meus.includes(u));
  const bids = lo.buys.filter(isBid).sort((a, b) => (a.closes_at || "").localeCompare(b.closes_at || "")), closing = bids.find((b) => meu(b.uf)) || bids[0];
  // o edital já tem o seu lugar: o outro destaque é de outro assunto, de preferência nos estados da pessoa
  const outros = ins.filter((x) => x.tone !== "agenda" && !(closing && (x.buy?.id === closing.id || x.id.startsWith("jan")))), top = outros.find((x) => meus.length && !!x.uf && meus.includes(x.uf)) || outros[0];
  const d = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
  const tiles: { k: string; l: string; go?: () => void }[] = [
    ...(lo.signals.length ? [{ k: fmtN(newS), l: `sina${newS === 1 ? "l novo" : "is novos"}`, go: () => nav.go("descobertas") }] : []),
    { k: fmtN(newC.length), l: `congresso${newC.length === 1 ? "" : "s"} anunciado${newC.length === 1 ? "" : "s"}`, go: () => nav.go("eventos") },
    { k: fmtN(newP), l: `programaç${newP === 1 ? "ão nova publicada" : "ões novas publicadas"}`, go: () => nav.go("eventos") },
    { k: fmtN(newB), l: newB === 1 ? "edital novo com itens da linha" : "editais novos com itens da linha", go: () => nav.go("compras") },
  ];
  // nunca um zero na frente: mostra só o que mudou; se for pouco, completa com o panorama de hoje (o que está valendo)
  const moved = tiles.filter((x) => x.k !== "0");
  const openB = lo.buys.filter(isBid).length, futC = ci.filter((x) => x.future && (x.daysTo ?? 999) <= 365).length;
  const stock = [
    { k: fmtN(ins.length), l: "sinais ativos agora", go: () => nav.go("descobertas"), stock: true },
    { k: fmtN(openB), l: `edita${openB === 1 ? "l aberto" : "is abertos"}`, go: () => nav.go("compras"), stock: true },
    { k: fmtN(futC), l: "congressos nos próximos 12 meses", go: () => nav.go("eventos"), stock: true },
  ].filter((x) => x.k !== "0");
  const show: { k: string; l: string; go?: () => void; stock?: boolean }[] = moved.length >= 2 ? moved : [...moved, ...stock].slice(0, 4);
  const focus: { tag: string; t: string; s: string; go: () => void }[] = [];
  if (soon) focus.push({ tag: cap1(emDias(soon.daysTo, soon.status === "acontecendo")), t: soon.c.name, s: `${[soon.c.city, soon.c.state].filter(Boolean).join("/")}${soon.base ? ` · ${soon.famTalks ? `${soon.famTalks} aula${soon.famTalks === 1 ? "" : "s"} sobre ${lo.fam?.short.toLowerCase()} ${edWhere(soon)}` : ""}` : " · aguardando programação"}`, go: () => nav.go("eventos", soon.c.id) });
  else if (next) focus.push({ tag: !next.base ? "Próximo congresso que já teve o tema" : "Próximo congresso com o tema", t: next.c.name, s: `${next.predicted ? "edição prevista" : emDias(next.daysTo, next.status === "acontecendo")} · ${diz(next)}`, go: () => nav.go("eventos", next.c.id) });
  if (top) focus.push({ tag: TONE[top.tone].l, t: top.title, s: frase1(top.body), go: () => nav.go(top.go[0], top.go[1]) });
  if (closing) focus.push({ tag: meus.length && !meu(closing.uf) ? "Edital encerrando, fora dos seus estados" : "Edital encerrando", t: closing.orgao_name || "Órgão público", s: `encerra em ${new Date(closing.closes_at!).toLocaleDateString("pt-BR")}${closing.uf ? ` · ${closing.uf}` : ""}`, go: () => nav.go("compras") });
  else if (next && soon && next.c.id !== soon.c.id) focus.push({ tag: !next.base ? "Próximo congresso que já teve o tema" : "Próximo congresso com o tema", t: next.c.name, s: `${next.predicted ? "edição prevista" : emDias(next.daysTo, next.status === "acontecendo")} · ${diz(next)}`, go: () => nav.go("eventos", next.c.id) });
  return (
    <section className="rd-hj">
      <header><h2>{!moved.length ? "Panorama de hoje" : winL === "visita" && since ? "Desde a sua última visita" : `Nos últimos ${winL} dias`}</h2><span>{!moved.length ? "Sem mudanças nos últimos 30 dias. Isto é o que está valendo agora." : winL === "visita" && since ? `${new Date(since).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}, às ${new Date(since).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : cap1(d)}</span></header>
      <div className="rd-n">{show.map((x) => <button key={x.l} onClick={x.go}><b>{x.k}</b>{x.l}</button>)}</div>
      {focus.length ? <div className="rd-f">{focus.slice(0, 3).map((f, i) => <button key={i} onClick={f.go}><em>{f.tag}</em><b>{f.t}</b><small><Tm>{f.s}</Tm></small></button>)}</div> : null}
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
  const ufMoves = !lo.full ? [] : [...byUf.entries()].filter(([u, v]) => v.p >= MIN_PREV && !lo.gapUF.has(u)).map(([uf, v]) => ({ uf, ...v, d: variaUF(lo, uf) ?? 0 })).sort((a, b) => b.d - a.d);
  const aortaC = [...S.aortaCongs.entries()].map(([id, n]) => ({ c: ls.byId.get(id), n })).filter((x) => x.c && (x.c.end_date || x.c.start_date || "") < today() && (x.c.start_date || "") >= new Date(Date.parse(today()) - 730 * 864e5).toISOString().slice(0, 10)).sort((a, b) => (b.c!.start_date || "").localeCompare(a.c!.start_date || ""));
  // decidir é no futuro: próximos 12 meses que têm o tema na programação ou que já o tiveram na edição anterior (sem número emprestado)
  const nextCg = ci.filter((x) => x.future && teveTema(x) && (x.daysTo ?? 999) <= 365).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
  const speakers = new Map<string, { name: string; congs: Set<string> }>();
  for (const t of S.famTalks) { const v = speakers.get(t.person_id) || { name: t.medico, congs: new Set() }; v.congs.add(t.congress_id); speakers.set(t.person_id, v); }
  const spk = [...speakers.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name, "pt-BR"));
  const brAuthors = new Set<string>(); for (const w of lo.works) for (const a of w.authors || []) if (a.br && a.name) brAuthors.add(a.name);
  const Q = ({ n, q, a, children, go, goL }: { n: number; q: string; a: React.ReactNode; children?: React.ReactNode; go?: () => void; goL?: string }) => (
    <section className="lo-q">
      <div className="lo-q-n">{n}</div>
      <div className="lo-q-b">
        <h3>{q}</h3>
        <p className="lo-a"><Tm>{a}</Tm></p>
        {children}
        {go ? <button className="lo-more" onClick={go}>{goL || "Ver tudo"} →</button> : null}
      </div>
    </section>
  );
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title={lo.fam?.members ? "Radar de mercado" : `Radar · ${lo.fam?.short || ""}`} sub="Tudo o que a Lonora lê, cruzado em um só lugar. O que entrou, o que saiu e o que pede atenção hoje." />
      <CrossHero ls={ls} lo={lo} ins={ins} nav={nav} />
      <TodayBrief ls={ls} lo={lo} ins={ins} nav={nav} />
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
          a={H.length ? <>Os 10 primeiros concentram <b>{parte(H.slice(0, 10).reduce((a, h) => a + h.q12, 0) / (q12 || 1))}</b> {dosP(lo.fam?.proc)} {fmtN(q12)} {lo.fam?.proc} {pagos(lo.fam?.proc)} pelo SUS nos 12 meses até {compLabel(ref)}.</> : "A produção do SUS ainda está sendo carregada."}>
          {H.slice(0, 6).map((h) => <a key={h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("hospitais", h.cnes)}><span><b>{h.name}</b><small>{h.city || "Cidade não informada"} · {h.uf} · CNES {h.cnes}</small></span><Bar v={h.q12} max={H[0].q12} /><b>{fmtN(h.q12)}</b></a>)}
        </Q>
        <Q n={2} q="Quais regiões mudaram de volume?" go={() => nav.go("hospitais")} goL="Ver por estado"
          a={ufMoves.length ? <>Maior alta: <b>{ufName(ufMoves[0].uf)}</b> ({pct(ufMoves[0].d)}).{ufMoves[ufMoves.length - 1].d < 0 ? <> Maior queda: <b>{ufName(ufMoves[ufMoves.length - 1].uf)}</b> ({pct(ufMoves[ufMoves.length - 1].d)}).</> : " Todos os estados comparáveis em alta."} Comparação dos últimos 12 meses com os 12 anteriores.</> : <>A comparação precisa de 24 meses de produção. Já carregados: <b>{lo.comps.length} de 24</b> — o motor completa a série nas próximas execuções.{byUf.size ? " Por enquanto, os estados com mais procedimentos:" : ""}</>}>
          {!ufMoves.length ? [...byUf.entries()].sort((a, b) => b[1].q - a[1].q).slice(0, 6).map(([uf, v]) => <div key={uf} className="ix-row"><span>{ufName(uf)}</span><Bar v={v.q} max={Math.max(...[...byUf.values()].map((x) => x.q))} /><b>{fmtN(v.q)}</b></div>) : null}
          {[...ufMoves.slice(0, 3), ...ufMoves.slice(-3).reverse()].filter((x, i, l) => l.indexOf(x) === i).map((x) => <div key={x.uf} className="ix-row"><span>{ufName(x.uf)}</span><Bar v={x.q} max={Math.max(...ufMoves.map((u) => u.q))} color={x.d >= 0 ? "#1FC8B0" : "#F59A4A"} /><b>{pct(x.d)}</b></div>)}
        </Q>
        <Q n={3} q="Quais próximos congressos têm ou já tiveram o tema na programação?" go={() => nav.go("eventos")} goL="Todos os congressos"
          a={nextCg.length ? <><b>{nextCg.length}</b> congresso{nextCg.length === 1 ? "" : "s"} dos próximos 12 meses {nextCg.every((x) => !x.base) ? (nextCg.length === 1 ? "já teve" : "já tiveram") : nextCg.every((x) => x.base) ? (nextCg.length === 1 ? "tem" : "têm") : "têm ou já tiveram"} {lo.fam?.short.toLowerCase()} na programação{nextCg.some((x) => !x.base) ? "; onde a Lonora ainda aguarda a nova, não há número" : ""}. O primeiro: <b>{nextCg[0].c.name}</b>.</> : `Nenhum congresso dos próximos 12 meses com ${lo.fam?.short.toLowerCase()} na programação lida até agora.`}>
          {nextCg.slice(0, 6).map((x) => <a key={x.c.id} className="ix-li lo-li-when" onClick={() => nav.go("eventos", x.c.id)}><When status={x.status} days={x.daysTo} date={x.c.start_date} /><b>{x.c.name}</b><small>{place(x.c.city, x.c.state)}{x.famTalks ? <> · {x.famTalks} aula{x.famTalks === 1 ? "" : "s"} sobre {lo.fam?.short.toLowerCase()}</> : null}<Base x={x} /></small></a>)}
          {aortaC.length ? <p className="lo-evid">Evidência: nos últimos 2 anos, {aortaC.length} congressos já realizados somaram {fmtN(aortaC.reduce((a, x) => a + x.n, 0))} aulas sobre {lo.fam?.short.toLowerCase()}. <a onClick={() => nav.go("congressos")}>Ver na agenda →</a></p> : null}
        </Q>
        <Q n={4} q="Quais profissionais aparecem nessas sessões ou em publicações?" go={() => nav.go(THEMES[ls.area] ? "perfis" : "medicos")} goL={THEMES[ls.area] ? "Perfis de palestrantes" : "Médicos"}
          a={<>{fmtN(spk.length)} médicos palestraram sobre {lo.fam?.short.toLowerCase()} nas programações públicas{(() => { const n = spk.filter(([id]) => lo.linksBy.byPerson.has(id)).length; return n ? <>, <b>{fmtN(n)}</b> deles no cadastro de hospitais da base</> : null; })()}. Outros {fmtN(brAuthors.size)} autores com vínculo no Brasil publicaram sobre o tema desde 2021. Lista de A a Z, só com fatos.</>}>
          <div className="lo-names">{spk.slice(0, 18).map(([id, v]) => <a key={id} onClick={() => nav.go(THEMES[ls.area] ? "perfis" : "medicos", id)}>{v.name}<small>{v.congs.size}</small></a>)}</div>
        </Q>
        <Q n={5} q="Quais hospitais juntam vários sinais?" go={() => nav.go("oportunidades")} goL="Todas as oportunidades"
          a={S.ranked.length ? <><b>{S.ranked[0].h.name}</b> é o que mais faz: {decap1(motivo(lo, S.ranked[0]))}.</> : "Os sinais aparecem quando a produção do SUS estiver carregada."}>
          {S.ranked.slice(0, 6).map((x) => <a key={x.h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("oportunidades", x.h.cnes)}><span><b>{x.h.name}</b><small>{x.h.city || "Cidade não informada"} · {x.h.uf}. {motivo(lo, x, false)}</small></span><Bar v={x.h.q12} max={Math.max(...S.ranked.slice(0, 6).map((y) => y.h.q12))} color="#0a1733" /><b>{fmtN(x.h.q12)}</b></a>)}
        </Q>
      </div>
      <Src>Fontes: produção do SUS (SIH/DATASUS: internações aprovadas, por mês de processamento), cadastro de hospitais e especialistas (CNES), compras públicas (PNCP), ciência (OpenAlex), estudos clínicos (ClinicalTrials.gov) e programações públicas de congressos. Não inclui saúde suplementar nem particular. Inteligência informativa a partir de dados públicos; não é recomendação comercial.</Src>
    </div>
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

/* ───────────── 2. Hospitais ───────────── */
export function LoHospitals({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const Q = useQuem(ls, lo, useIntel(ls).talks as any);
  const mo = useMore(`${ls.area}`);
  const [q, setQ] = useState(""), [uf, setUf] = useState(""), [only, setOnly] = useState<"todos" | "compra" | "part" | "plano">("todos"), [ord, setOrd] = useState<"vol" | "acr" | "cre">("vol");
  const S = useSignals(ls, lo);
  const ins = useInsights(ls, lo);
  const pf = usePayerFlags();
  const { prefs } = usePrefs();
  const mine = prefs?.ufs || [];
  const [terr, setTerr] = useState(true), [allProc, setAllProc] = useState(false), [pt, setPt] = useState("fala");
  const rank = useMemo(() => new Map(S.ranked.map((r, i) => [r.h.cnes, { i, r }])), [S]);
  const qs = useMemo(() => lo.hospitals.map((h) => h.q12).filter((x) => x > 0).sort((a, b) => a - b), [lo]);
  const pctl = (n: number) => { let i = 0; while (i < qs.length && qs[i] < n) i++; return qs.length ? i / qs.length : 0; };
  const list = useMemo(() => {
    const l = buscar(lo.hospitals.filter((h) => (uf ? h.uf === uf : !terr || !mine.length || (!!h.uf && mine.includes(h.uf))) && (only === "todos" || (only === "compra" ? lo.buysOf(h).length : only === "part" ? pf?.get(h.cnes)?.part : pf?.get(h.cnes)?.plano))), q, (h) => `${h.name} ${h.city} ${h.cnes} ${h.est?.legal_name || ""}`);
    // acréscimo = procedimentos a mais em 12 meses (escala real do crescimento, não só o %)
    return ord === "cre" ? [...l].sort((a, b) => (a.q12 - a.qprev) - (b.q12 - b.qprev)) : ord === "acr" && lo.full ? [...l].sort((a, b) => (b.q12 - b.qprev) - (a.q12 - a.qprev)) : l;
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
  if (lo.noSus) return <NoSus ls={ls} lo={lo} nav={nav} title="Hospitais" />;
  if (lo.soAmb) return <SoAmb ls={ls} lo={lo} nav={nav} title="Hospitais" />;
  const procName = new Map(lo.procs.map((p) => [p.code, p]));
  const inc = series.filter((r) => procName.get(r.proc)?.include);
  // mesma janela do resumo: 24 meses terminando no mês de referência da base (mês sem produção = 0)
  const months = h?.ref_comp ? Array.from({ length: 24 }, (_, i) => { const y = Number(h.ref_comp.slice(0, 4)), m = Number(h.ref_comp.slice(4)) - 23 + i; const d = new Date(Date.UTC(y, m - 1, 1)); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`; }) : [...new Set(inc.map((r) => r.comp))].sort().slice(-24);
  const perM = months.map((m) => inc.filter((r) => r.comp === m).reduce((a, r) => a + r.qty, 0));
  const byProc = [...inc.reduce((m, r) => m.set(r.proc, (m.get(r.proc) || 0) + (months.slice(-12).includes(r.comp) ? r.qty : 0)), new Map<string, number>())].filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  // o que explica a variação: cada procedimento nas mesmas duas janelas de 12 meses do resumo (mesma regra: base mínima e estado sem mês faltando)
  const mud = h && h.growth != null && months.length === 24 ? [...inc.reduce((m, r) => { const i = months.indexOf(r.comp); if (i < 0) return m; const o = m.get(r.proc) || [0, 0]; o[i < 12 ? 0 : 1] += r.qty; return m.set(r.proc, o); }, new Map<string, [number, number]>())].map(([code, [a, b]]) => ({ code, a, b, d: b - a })).filter((x) => x.d).sort((x, y) => Math.abs(y.d) - Math.abs(x.d) || x.code.localeCompare(y.code)) : [];
  const sc = h ? S.score(h) : null;
  const ufs = [...new Set(lo.hospitals.map((x) => x.uf).filter(Boolean) as string[])].sort();
  return (
    <div className="page fade-in lx-page-fill">
      <Head ls={ls} lo={lo} title="Hospitais" sub={<><b {...(!uf && only === "todos" && !q ? carimbo("hosp", terr ? mine : []) : {})}>{fmtN(list.filter((x) => x.q12).length)} hospitais</b>{terr && mine.length && !uf ? ` ${doLugar(mine)}` : uf ? ` ${deUF(uf)}` : ""} fazem {lo.fam?.proc} pelo SUS{lo.hospitals[0]?.ref_comp ? <>, nos 12 meses até {compLabel(lo.hospitals[0].ref_comp)}</> : null}. {ord === "acr" ? "Primeiro os que mais ganharam procedimentos em um ano." : ord === "cre" ? "Primeiro os que mais perderam procedimentos em um ano." : "Do maior volume para o menor."}</>}
        right={<ExportMenu n={list.length} items={[
          { k: "Planilha (CSV, abre no Excel)", d: "Com linha, lugar, período e fonte dentro do arquivo", run: () => exportCsv(`Hospitais · ${lo.fam?.short}`, ["Hospital", "CNES", "Cidade", "UF", `Procedimentos (${janela12(lo)})`, "12 meses anteriores", "Variação", "Endovascular 12m", "Cirurgia aberta 12m", "Valor SUS 12m (R$)", "Compras públicas ligadas"], list.map((x) => [x.name, x.cnes, x.city, x.uf, x.q12, x.qprev, x.growth == null ? "" : pct(x.growth), x.endo12, x.open12, x.v12, lo.buysOf(x).length]), { linha: lo.fam?.short, lugar: nomeLugar(uf ? [uf] : terr ? mine : []), periodo: janela12(lo), fonte: "SIH/SUS (internações aprovadas), DATASUS" + "; cadastro CNES; PNCP para compras públicas" }) },
        ]} />} />
      <div className="lx-bar">
        <label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar hospital, cidade ou CNES" /></label>
        <div className="lx-filters">
          <div className="seg"><button className={ord === "vol" ? "on" : ""} onClick={() => setOrd("vol")}>Maior volume</button>{lo.full ? <button className={ord === "acr" ? "on" : ""} onClick={() => setOrd("acr")}>Mais ganharam</button> : null}{lo.full ? <button className={ord === "cre" ? "on" : ""} onClick={() => setOrd("cre")}>Mais perderam</button> : null}</div>
          <div className="seg"><button className={only === "todos" ? "on" : ""} onClick={() => setOnly("todos")}>Todas</button><button className={only === "compra" ? "on" : ""} onClick={() => setOnly("compra")}>Com edital público</button>{pf ? <><button className={only === "part" ? "on" : ""} title="Hospitais que declaram internação particular no cadastro CNES" onClick={() => setOnly("part")}>Atende particular</button><button className={only === "plano" ? "on" : ""} title="Hospitais que declaram internação por plano de saúde no cadastro CNES" onClick={() => setOnly("plano")}>Atende plano</button></> : null}</div>
          <select className="lx-select" value={uf || (terr && mine.length ? "__meu" : "")} onChange={(e) => { const v = e.target.value; if (v === "__meu") { setUf(""); setTerr(true); } else { setUf(v); setTerr(false); } }}>{mine.length ? <option value="__meu">Só {mine.length <= 3 ? mine.join(", ") : `meus ${mine.length} estados`}</option> : null}<option value="">Brasil inteiro</option>{ufs.map((u) => <option key={u} value={u}>{ufName(u)}</option>)}</select>
        </div>
      </div>
      {!lo.hospitals.length ? <Empty lo={lo} what="produção do SUS carregada" /> : (
        <div className="lx-md ix-md">
          <div className="lx-md-list"><div className="lx-md-scroll">
            {list.slice(0, mo.n).map((x) => (
              <button key={x.cnes} className={`lx-doc ${x.cnes === sel ? "on" : ""}`} onClick={() => nav.go("hospitais", x.cnes)}>
                <span className="lx-doc-n">{x.name}<small>{x.city || "Cidade não informada"} · {x.uf}</small><span className="lo-thesis">{thesisOf(lo, x, pctl(x.q12), Q.daConta(x.cnes), 1).t}</span></span>
                <span className="lo-doc-n">{ord !== "vol" && lo.full ? <><b>{x.q12 - x.qprev >= 0 ? "+" : ""}{fmtN(x.q12 - x.qprev)}</b><small>procedimentos</small></> : x.q12 ? <><b {...carimbo("hosp_vol", x.cnes)}>{fmtN(x.q12)}</b><small>{x.q12 === 1 ? "procedimento" : "procedimentos"}</small>{x.growth != null ? <em {...carimbo("hosp_varia", x.cnes)} className={x.growth > 0 ? "lo-up" : x.growth < 0 ? "lo-down" : "lo-dim"}>{pct(x.growth)}</em> : null}</> : <small>sem registro no SUS em 12 meses</small>}</span>
              </button>
            ))}
            <MoreBtn total={list.length} m={mo} />
            {!list.length ? <div className="lx-empty">Esse filtro não encontra hospital. Limpe a busca ou amplie o estado.</div> : null}
          </div></div>
          <div className="lx-md-detail">
            {!h ? <div className="lx-empty">Escolha um hospital.</div> : (
              <div className="lx-md-scroll">
                {(() => {
                  const who = Q.daConta(h.cnes), f = hospFacts(lo, h.cnes), nat = lo.hospitals.reduce((a, x) => a + x.q12, 0) || 1, est = (h.uf && lo.hospitals.filter((x) => x.uf === h.uf).reduce((a, x) => a + x.q12, 0)) || 1, eq = lo.peopleOf.get(h.cnes), dt = who.filter((w) => w.theme).length;
                  const mapa = (h.est as any)?.raw?.lat ? safeHref(`https://www.google.com/maps?q=${(h.est as any).raw.lat},${(h.est as any).raw.lng}`) : "";
                  return <>
                    <Capa pg="hospitais" nome k={facts([h.city, h.uf].filter(Boolean).join("/") || "Local a confirmar", h.est?.kind)} t={h.name}
                      p={<>{(() => { const P: React.ReactNode[] = []; const k = pctl(h.q12);
                        if (h.growth != null && h.q12) P.push(!h.growth ? <>O volume ficou estável em um ano{lo.full ? (natG(lo) ? <>, enquanto o Brasil {moveu(natG(lo))}</> : ", como no Brasil") : null}. </> : <>O volume foi de {fmtN(h.qprev)} para <b>{fmtN(h.q12)}</b> em um ano{lo.full ? <>, enquanto o Brasil {moveu(natG(lo))}</> : null}. </>);
                        if (h.q12 && 1 - k <= 0.25) P.push(<>Está entre os <b>{Math.max(1, arred((1 - k) * 100))}% maiores</b> do país nesta linha. </>);
                        if (f.trials.length) P.push(<>É centro de {f.trials.length === 1 ? "um estudo clínico ativo" : `${f.trials.length} estudos clínicos ativos`} do tema. </>);
                        return P.length ? <p>{P.map((x, i) => <span key={i}>{x}</span>)}</p> : null; })()}{f.open.length ? <p><b>{f.open.length === 1 ? "Um edital aberto agora" : `${f.open.length} editais abertos agora`}.</b> Prazos e itens mais abaixo.</p> : null}</>}
                      acts={<><button onClick={() => nav.go("visita", h.cnes)}>Ficha do hospital</button><Acompanhar k="hospital" id={h.cnes} l={`${h.name} · ${h.city || ""}/${h.uf || ""}`} area={ls.area} /><AccountTag cnes={h.cnes} label={`${h.name} · ${h.city || ""}/${h.uf || ""}`} />{mapa ? <a href={safeHref(mapa)} target="_blank" rel="noreferrer">Ver no mapa ↗</a> : null}<a href={safeHref(`https://cnes.datasus.gov.br/pages/estabelecimentos/consulta.jsp?search=${h.cnes}`)} target="_blank" rel="noreferrer">Ficha no CNES ↗</a></>}
                      list={fatos(
                        h.q12 ? { k: "O que faz", n: carimbo("hosp_vol", h.cnes), v: h.q12, u: h.q12 === 1 ? "procedimento" : "procedimentos", s: `${lo.fam?.proc && lo.fam.proc !== "procedimentos" ? lo.fam.proc.replace(/^procedimentos /, "") + ", " : ""}pelo SUS em 12 meses${h.growth != null ? `, ${pct(h.growth)} em um ano` : ""}` } : h.qprev ? { k: "O que fez", v: h.qprev, u: h.qprev === 1 ? "procedimento" : "procedimentos", s: "nos 12 meses anteriores; sem registro no período atual" } : null,
                        who.length ? { k: "Quem sobe ao palco", v: who.length, u: who.length === 1 ? "médico" : "médicos", s: dt ? `${dt === who.length ? (dt === 1 ? "já falou" : "todos já falaram") : `${dt} já ${dt === 1 ? "falou" : "falaram"}`} da sua linha em congresso` : "já deu aula em congresso da área".replace("deu", who.length === 1 ? "deu" : "deram") } : eq?.n ? { k: "A equipe", v: eq.n, u: eq.n === 1 ? "especialista" : "especialistas", s: "da área no cadastro do hospital" } : null,
                        f.eq ? { k: "Com que estrutura", v: f.eq, u: f.eq === 1 ? "equipamento" : "equipamentos", s: `${equipOf(lo.fam).label}${f.habs.length ? "; habilitado para a linha" : ""}` } : f.habs.length ? { k: "Com que estrutura", v: "Habilitado", s: "para a linha, no cadastro do Ministério da Saúde" } : null,
                        (() => { const l = lugarDe(lo, h); return l ? { k: "Que lugar ocupa", ...l } : null; })(),
                        sc?.next.length ? { k: "Congressos por perto", v: sc.next.length, u: sc.next.length === 1 ? "congresso" : "congressos", s: `da área ${emUF(h.uf)}, com data nos próximos 12 meses` } : null)} />
                    {(() => { const m = ins.filter((x) => x.cnes === h.cnes); return m.length ? <div className="lo-here"><div className="ix-box-h"><Diamante size={18} /> O que a Lonora notou aqui</div>{m.map((x) => <InsightCard key={x.id} x={x} nav={nav} compact detail />)}</div> : null; })()}
                    <Partes nome="Partes da ficha do hospital" on={pt} set={setPt} list={[
                      { id: "fala", i: "gente", l: "Quem fala", s: who.length ? `${who.length} ${who.length === 1 ? "médico já deu aula" : "médicos já deram aula"}` : "e congressos por perto" },
                      { id: "faz", i: "faz", l: "O que faz", s: h.growth != null ? `${cap1(moveu(h.growth))} em um ano` : "mês a mês e por procedimento" },
                      { id: "tem", i: "tem", l: "O que tem", s: f.eq ? `${f.eq} ${f.eq === 1 ? "equipamento da linha" : "equipamentos da linha"}` : eq?.n ? `${eq.n} ${eq.n === 1 ? "especialista" : "especialistas"}` : "estrutura e equipe" },
                      { id: "aberto", i: "prazo", l: "O que está aberto", s: f.open.length ? `${f.open.length} ${f.open.length === 1 ? "edital com prazo" : "editais com prazo"}` : f.buys.length ? `${f.buys.length} ${f.buys.length === 1 ? "edital" : "editais"} em 2 anos` : "compras públicas" }]} />
                    <p className="lo-cad">{facts(h.est?.legal_name && h.est.legal_name !== h.name ? h.est.legal_name : null, `CNES ${h.cnes}`, h.est?.cnpj ? `CNPJ ${h.est.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")}` : null)}</p>
                    {pt === "fala" && who.length ? <div className="ix-box"><div className="ix-box-h"><Diamante size={18} /> Quem já deu aula</div><Gente list={who} go={(id) => nav.go(THEMES[ls.area] ? "perfis" : "medicos", id)} max={6} /></div> : null}
                    {pt === "faz" && h.q12 ? <div className="ix-box"><div className="ix-box-h"><Check size={17} /> O tamanho deste hospital</div>
                      <div className="lx-kpis ix-kpis">
                        <span><b>{p1(h.q12 / nat) === "0,0" ? "menos de 0,1" : p1(h.q12 / nat)}%</b>do volume do Brasil</span><span><b>{p1(h.q12 / est)}%</b>do volume {deUF(h.uf)}</span>
                        {h.growth != null && Math.abs(h.growth) >= 0.005 ? <span><b className={h.growth > 0 ? "lo-up" : "lo-down"}>{h.q12 - h.qprev > 0 ? "+" : "−"}{fmtN(Math.abs(h.q12 - h.qprev))}</b>procedimentos em um ano</span> : null}
                        {h.endo12 > 0 && h.endo12 < h.q12 ? <span><b>{parte(h.endo12 / h.q12)}</b>por via endovascular</span> : null}
                        {h.v12 ? <span><b>{brlShort(h.v12)}</b>pagos pelo SUS em 12 meses</span> : null}
                        {eq?.n && eq.n_sus ? <span><b>{eq.n_sus} de {eq.n}</b>especialistas atendem SUS</span> : null}
                      </div></div> : null}
                  </>;
                })()}
                {pt === "tem" ? <>
                <HospitalPayers lo={lo} h={h} />
                <AulaCtx.Provider value={new Set(Q.daConta(h.cnes).map((w) => w.id))}><HospitalCapacity lo={lo} h={h} nav={nav} /></AulaCtx.Provider>
                </> : null}
                {pt === "fala" ? <HospitalStages ls={ls} lo={lo} h={h} nav={nav} /> : null}
                {pt === "faz" ? <>
                <div className="ix-box">
                  <div className="ix-box-h"><Check size={17} /> Mês a mês, pelo SUS<small className="ix-h-s">{lo.fam?.proc}</small></div>
                  {(() => { const pj = projH(perM, h, lo); return serSt !== "ok" ? <p className="ix-empty">{serSt === "erro" ? "A produção mensal não respondeu agora. Reabra este hospital em instantes." : "Carregando série…"}</p> : months.length ? <><LineChart values={perM} labels={[...months.map(compLabel), ...(pj ? nextComps(months[months.length - 1], 6).map(compLabel) : [])]} proj={pj?.p} band={pj?.band} head={(() => { const s12 = perM.slice(-12).reduce((a, b) => a + b, 0), av = s12 / Math.min(12, perM.length); return s12 ? <div className="lo-line-head"><b>{fmtN(s12)}</b><small>nos últimos 12 meses{av >= 1 ? ` · média de ${fmtN(Math.round(av))} por mês` : ""}</small></div> : undefined; })()} />{pj ? <p className="ix-note"><Nature k="projecao" /> Se o ritmo dos últimos 24 meses continuar, são cerca de {fmtN(pj.sum)} {lo.fam?.proc} nos próximos 6 meses (faixa de 95%: {fmtN(pj.lo)} a {fmtN(pj.hi)}). Reta por mínimos quadrados sobre a série do SUS; não é meta nem promessa.</p> : null}</> : <p className="ix-empty">Carregando série…</p>; })()}
                </div>
                <div className="ix-grid2">
                  <div className="ix-box">
                    <div className="ix-box-h"><Check size={17} /> O que é feito aqui<small className="ix-h-s">12 meses, pelo SUS</small></div>
                    {(() => {
                      // por tipo (ex.: angioplastia × cirurgia; transcateter × cirurgia valvar): cada produto conversa com uma parte do volume
                      const byRule = new Map<string, number>(); for (const [code, n] of byProc) { const r = procName.get(code)?.rule || "outros"; if (/^material/.test(r)) continue; byRule.set(r, (byRule.get(r) || 0) + n); }
                      const tot = [...byRule.values()].reduce((a, b) => a + b, 0);
                      return byRule.size > 1 ? <div className="lo-split">{[...byRule].sort((a, b) => b[1] - a[1]).map(([r, n]) => <span key={r}><b>{parte(n / tot)}</b>{r}<small>{fmtN(n)}</small></span>)}</div> : null;
                    })()}
                    {(allProc ? byProc : byProc.slice(0, 8)).map(([code, n]) => <div key={code} className="ix-row lo-procs"><span title={code}>{frase(procName.get(code)?.name)}</span><Bar v={n} max={byProc[0][1]} color={/endovascular|angioplastia|transcateter|endourologia|ressec|abla/.test(procName.get(code)?.rule || "") ? "#0a1733" : "#a3abb7"} /><b>{n}</b></div>)}
                    {byProc.length > 8 ? <button className="lo-more" onClick={() => setAllProc(!allProc)}>{allProc ? "Mostrar menos" : `Ver os ${byProc.length} procedimentos`}</button> : null}
                    {mud.length && h ? <div className="em-mud"><b>O que explica a variação</b>
                      <p>{h.q12 === h.qprev ? "O total ficou igual, com trocas entre procedimentos." : `Saiu de ${fmtN(h.qprev)} para ${fmtN(h.q12)} ${lo.fam?.proc || "procedimentos"} em 12 meses.`}</p>
                      {mud.slice(0, 4).map((x) => <div key={x.code}><span>{frase(procName.get(x.code)?.name)}</span><small>{x.a ? (x.b ? `de ${fmtN(x.a)} para ${fmtN(x.b)}` : `eram ${fmtN(x.a)}, sem registro agora`) : `sem registro antes, ${fmtN(x.b)} agora`}</small><em className={x.d > 0 ? "lo-up" : "lo-down"}>{x.d > 0 ? "+" : "−"}{fmtN(Math.abs(x.d))}</em></div>)}
                    </div> : null}
                    {!byProc.length && serSt !== "ok" ? <p className="ix-empty">Lendo os procedimentos…</p> : !byProc.length ? <p className="ix-empty">O último registro do SUS nesta linha é anterior aos 12 meses mostrados.</p> : null}
                  </div>
                  <div className="ix-box">
                    <div className="ix-box-h">Os fatos deste hospital</div>
                    {sc?.s.filter((x) => !x.na && x.pts > 0).map((x) => <div key={x.k} className="lo-mot"><i className={x.k === "Crescimento" && (h.growth ?? 0) < 0 ? "cai" : ""} /><span><em>{FATO_DE[x.k] || x.k}</em>{x.fact}.</span></div>)}
                    {sc?.s.filter((x) => x.na || !x.pts).map((x) => <p key={x.k} className="lo-evid">{x.fact}.</p>)}
                    <p className="ix-note">A lista de hospitais segue sempre o volume, do maior para o menor. Só dados públicos da instituição, nunca de pessoas nem da qualidade do atendimento.</p>
                  </div>
                </div>
                </> : null}
                {pt === "aberto" ? <div className="ix-box">
                  <div className="ix-box-h"><Check size={17} /> Compras públicas deste hospital{(() => { const k = caminhoOf(lo)(h); return k ? <span className="lo-pill ok" style={{ marginLeft: 8 }}>{CAMINHO[k]}</span> : null; })()}</div>
                  {(() => { const e = etapaOf(lo, h); return e ? <p className="em-pub"><span><b>{e.fato}.</b></span></p> : null; })()}
                  {sc?.buys.length ? <Compras key={h.cnes} list={sc.buys} /> : <Instead tone="piscina" act={{ l: "Ver editais do estado", go: () => nav.go("compras") }}>Nos últimos 2 anos, nenhum edital de {lo.fam?.device} saiu com o CNPJ deste hospital no portal público. Isso não diz como ele compra: a aquisição pode estar em outro CNPJ da rede ou fora do portal. {(() => { const k = lo.buys.filter((b) => b.uf === h.uf).length; return k ? `Em ${ufName(h.uf)}, ${k} edita${k === 1 ? "l saiu" : "is saíram"} nos últimos 2 anos.` : "O motor confere todo dia."; })()}</Instead>}
                </div> : null}
                {pt === "fala" ? <div className="ix-box">
                  <div className="ix-box-h">Próximos congressos {emUF(h.uf)}</div>
                  {sc?.next.length ? sc.next.map((c) => <a key={c.id} className="ix-li" onClick={() => nav.go("eventos", c.id)}><b>{c.name}</b><small>{fmtRange(c.start_date, c.end_date)} · {place(c.city, c.state)}</small></a>) : (() => { const nx = ls.congresses.filter((c) => c.status !== "descartado" && (c.start_date || "") >= today()).sort((a, b) => a.start_date!.localeCompare(b.start_date!))[0]; return nx ? <><p className="lo-evid">Sem data anunciada {emUF(h.uf)} até agora. O próximo da especialidade no Brasil:</p><a className="ix-li" onClick={() => nav.go("eventos", nx.id)}><b>{nx.name}</b><small>{fmtRange(nx.start_date, nx.end_date)} · {place(nx.city, nx.state)}</small></a></> : <p className="ix-empty">O robô procura novas datas todo dia.</p>; })()}
                </div> : null}
                <Src>SIH/SUS (AIH aprovadas, mês de processamento) e CNES. A produção do SUS não mostra quem operou nem a marca do material. Saúde suplementar e particular não entram.</Src>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** compras do hospital: as 3 primeiras à vista, o resto a um toque */
function Compras({ list }: { list: Purchase[] }) {
  const [all, setAll] = useState(false);
  return <>{(all ? list : list.slice(0, 3)).map((b) => <BuyLine key={b.id} b={b} />)}{list.length > 3 ? <button className="lo-more" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver as outras ${list.length - 3} compras`}</button> : null}</>;
}
/** o objeto do edital em até duas linhas; o texto inteiro está no portal oficial */
const curtoE = (t: string) => { const x = t.replace(/^\s*\[[^\]]*\]\s*[-–—]?\s*/, "").replace(/\s+/g, " ").trim(), y = x.charAt(0).toUpperCase() + x.slice(1); return y.length > 190 ? `${y.slice(0, 186).replace(/[\s,;:.(]+\S*$/, "")}…` : y; };
/** objeto que lista dezenas de itens separados por vírgula: aparecem os trechos da linha, não a "tira de pneu de retina" que veio primeiro */
function daLinhaNoTitulo(t: string, fam: string) {
  const p = t.split(/,\s+(?=[a-zà-ý]{4})/i); if (p.length < 3) return t;
  const f = Object.values(FAMILIES).flat().find((x) => x?.id === fam), alvo = [f?.talk, ...(f?.prices || []).map((x) => x[1])].filter(Boolean) as RegExp[], l = p.filter((x) => alvo.some((r) => r.test(x)) && itemOk(fam, x) && daTela(fam, x));
  return l.length && l.length < p.length ? `${frase(l.slice(0, 3).join(", "))}, entre outros itens` : t;
}
export function BuyLine({ b }: { b: Purchase }) {
  const open = isOpen(b);
  return (
    <div className="lo-buy">
      <div className="lo-buy-h"><span className={`lo-pill ${open ? "ok" : ""}`}>{open ? "Aberta" : b.prices?.length ? "Com resultado" : /^divulgad/i.test(b.status || "") ? "Publicada" : /^abert/i.test(b.status || "") || !b.status ? "Prazo encerrado" : b.status}</span><b>{b.orgao_name || b.unit_name}</b><SaveBtn kind="compra" refId={b.id} label={b.orgao_name || b.title || b.id} /></div>
      {b.items?.length ? null : <p>{curtoE(daLinhaNoTitulo(frase(b.title), b.id.split(":")[0]))}</p>}
      <small>{[b.city && `${b.city}/${b.uf}`, b.modality, b.published_at && `publicada em ${new Date(b.published_at).toLocaleDateString("pt-BR")}`, b.closes_at && (isCred(b) ? `credenciamento ${open ? "aberto" : "encerrado"} · janela até ${new Date(b.closes_at).getFullYear()}` : `${open ? "encerra" : "encerrou"} em ${new Date(b.closes_at).toLocaleDateString("pt-BR")}`), itemsValue(b) ? `itens da linha: ${brl(itemsValue(b))} estimados` : null, b.value_est && Math.abs(Number(b.value_est) - itemsValue(b)) > 1 ? `edital completo: ${brl(b.value_est)}` : null].filter(Boolean).join(" · ")}</small>
      {b.items?.length ? <ul>{b.items.slice(0, 6).map((it, i) => { const hp = (b.prices || []).find((p) => p.n === it.n); return <li key={i}>{it.qtd ? <b>{fmtN(Number(it.qtd))} {un(it.unidade, Number(it.qtd))}</b> : null} {itemClaro(it.descricao)}{hp ? <em className="lo-hp"> · homologado {brl(hp.unit)} cada</em> : it.valor_unit_est ? <em> · {brl(it.valor_unit_est)}{Number(it.qtd) === 1 ? " (estimado)" : " cada (estimado)"}</em> : null}</li>; })}</ul> : null}
      {b.valid_until ? <small className="lo-ata">Ata de registro de preços · vigência estimada até {new Date(b.valid_until).toLocaleDateString("pt-BR")}</small> : null}
      {safeHref(b.url) ? <a className="lo-link" href={safeHref(b.url)} target="_blank" rel="noreferrer">Abrir o edital no portal oficial ↗</a> : null}
      {open && !isCred(b) && b.closes_at ? <button type="button" className="lo-link bt" onClick={() => baixaIcs({ id: b.id.replace(/[^A-Za-z0-9-]/g, "-"), titulo: `Edital fecha: ${b.orgao_name || b.unit_name || "órgão público"}`, quando: b.closes_at!, local: [b.city, b.uf].filter(Boolean).join("/"), texto: curtoE(frase(b.title)), link: safeHref(b.url) || undefined })}>Pôr o prazo no meu calendário</button> : null}
    </div>
  );
}


/** Capacidade instalada (CNES) + especialistas cadastrados + estudos clínicos do hospital. */
const AulaCtx = createContext<Set<string>>(new Set());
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
  const equip = Object.entries(cap?.equip || {}).filter(([, e]) => KEY_EQUIP.test(e.d)).sort((a, b) => Number(equipOf(lo.fam).re.test(b[1].d)) - Number(equipOf(lo.fam).re.test(a[1].d)) || b[1].n - a[1].n);
  const trials = lo.trialsOf.get(h.cnes) || [];
  const aula = useContext(AulaCtx), spk = (lo.linksBy.byCnes.get(h.cnes) || []).filter((x) => !aula.has(x.person_id));
  if (!cap && !counts.length && !trials.length) return null;
  return (
    <>
      <div className="ix-grid2">
        <div className="ix-box">
          <div className="ix-box-h"><Check size={17} /> O que o hospital tem{cap ? <small className="ix-h-s">cadastro CNES de {compLabel(cap.comp)}</small> : null}</div>
          {cap?.beds?.total ? <div className="lx-kpis ix-kpis lo-mini-kpis"><span><b>{fmtN(cap.beds.total)}</b>leitos</span><span><b>{fmtN(cap.beds.sus || 0)}</b>leitos SUS</span><span><b>{fmtN(cap.beds.uti || 0)}</b>UTI</span></div> : null}
          {famHabs.length ? famHabs.map((x) => <div key={x.c} className="lo-hab on"><i />{capF(x.d)}</div>) : <p className="ix-empty">{lo.fam?.short} não exige habilitação própria neste cadastro, ou ela ainda não foi registrada no CNES.</p>}
          {otherHabs.slice(0, 4).map((x) => <div key={x.c} className="lo-hab"><i />{capF(x.d)}</div>)}
          {equip.length ? <div className="lo-equip">{equip.slice(0, 6).map(([c, e]) => <span key={c}><b>{e.n}</b>{capF(e.d)}{e.sus ? <small> · {e.sus} SUS</small> : null}</span>)}</div> : null}
        </div>
        <div className="ix-box">
          <div className="ix-box-h"><Check size={17} /> A equipe da especialidade</div>
          {counts.length ? Object.entries(cbos).map(([cbo, l]) => { const c = counts.find((x) => x.cbo === cbo); return c ? <div key={cbo} className="ix-row"><span>{l}</span><span className="lo-dim">{c.n_sus ? `${c.n_sus} atende${c.n_sus === 1 ? "" : "m"} SUS` : "fora do SUS"}</span><b>{c.n}</b></div> : null; }) : <p className="ix-empty">O cadastro deste hospital no CNES ainda não lista especialistas da área com vínculo próprio.</p>}
          {counts.length > 1 && lo.peopleOf.get(h.cnes) ? <div className="ix-row"><span><b>Total de pessoas</b></span><span className="lo-dim">{lo.peopleOf.get(h.cnes)!.n_sus} atendem SUS</span><b>{lo.peopleOf.get(h.cnes)!.n}</b></div> : null}
          {spk.length ? <p className="lo-a" style={{ marginTop: 8 }}>Também já participaram de congresso, na mesa ou como convidados:</p> : null}
          {spk.length ? <div className="lo-names">{[...spk].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map((x) => <a key={x.person_id} onClick={() => nav.go(THEMES[lo.area] ? "perfis" : "medicos", x.person_id)}>{x.name}<small>{x.cbo_name}</small></a>)}</div> : null}
          {counts.length ? <button className="lo-more" onClick={() => setOpen(!open)}>{open ? "Ocultar nomes" : "Ver nomes (A–Z)"}</button> : null}
          {open ? <div className="lo-staff">{names ? Object.values(names.reduce((m: Record<string, { name: string; cbo: string[]; spk: boolean }>, x) => { const k = x.name; m[k] = m[k] || { name: x.name, cbo: [], spk: false }; if (!m[k].cbo.includes(x.cbo_name)) m[k].cbo.push(x.cbo_name); m[k].spk ||= !!x.person_id; return m; }, {})).map((x) => <span key={x.name}>{x.name}<small>{x.cbo.join(" · ")}{x.spk ? " · palestrante" : ""}</small></span>) : <span>Carregando…</span>}</div> : null}
          <p className="ix-note">Cadastro público do CNES (nome, especialidade e estabelecimento). Sem nota, posição ou avaliação de profissionais.</p>
        </div>
      </div>
      {trials.length ? (
        <div className="ix-box">
          <div className="ix-box-h"><Diamante size={18} /> Estudos clínicos com centro neste hospital</div>
          {trials.map((t) => <TrialLine key={t.id} t={t} />)}
        </div>
      ) : null}
    </>
  );
}

const STATUS_PT: Record<string, string> = { RECRUITING: "Recrutando", NOT_YET_RECRUITING: "Ainda não recruta", ACTIVE_NOT_RECRUITING: "Ativo, sem recrutar", ENROLLING_BY_INVITATION: "Por convite", COMPLETED: "Concluído", TERMINATED: "Encerrado", WITHDRAWN: "Retirado", SUSPENDED: "Suspenso", UNKNOWN: "Situação desconhecida" };
/** centro que o estudo não nomeia ("Research Site", "Site BR01087") aparece como "centro em Salvador" */
const centro = (x: { facility?: string; city?: string }) => (!x.facility || /^(research|investigational|clinical|study|local)?\s*(research |study |trial )?sites?\b.{0,24}$/i.test(x.facility) ? `centro em ${x.city || "cidade não informada"}` : [x.facility, x.city].filter(Boolean).join(", "));
function TrialLine({ t }: { t: { id: string; nct: string; title: string; phase: string | null; status: string | null; start_date: string | null; completion_date: string | null; sites: { facility?: string; city?: string; state?: string }[] | null; url: string | null } }) {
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

/* ───────────── 3. Compras públicas ───────────── */
export function LoPurchases({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  const [st0, setSt] = useState<"abertas" | "todas" | null>(null), [q, setQ] = useState("");
  const sc = useUfScope(), mb = useMore(`${st0}|${q}|${sc.uf}|${lo.fam?.id}`, 8), [pt, setPt] = useState("editais"), [br, setBr] = useState(false);
  if (!lo.ready) return <Wait lo={lo} />;
  // abre em "Abertas" só quando existe edital aberto no recorte; senão já mostra o histórico
  const hasOpen = lo.buys.some((b) => isOpen(b) && sc.inScope(b.uf)), st = st0 || (hasOpen ? "abertas" : "todas");
  const buys = semRepub(lo.buys); // edital republicado aparece uma vez
  const list = [...buscar(buys.filter((b) => (st === "todas" || isOpen(b)) && sc.inScope(b.uf)), q, (b) => `${b.orgao_name} ${b.unit_name} ${b.title} ${b.city} ${(b.items || []).map((i) => i.descricao).join(" ")}`)]
    .sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || (b.published_at || "").localeCompare(a.published_at || ""));
  const ufs = [...new Set(lo.buys.map((b) => b.uf).filter(Boolean) as string[])].sort();
  const total = sumItems(list); // só os itens da linha, não o edital inteiro
  const pr = precoDoLugar(lo, sc, br), lugarSc = nomeLugar(ufsDe(sc)), t0 = today();
  // a exportação leva o que a aba aberta mostra (30/12/2026: em Preços, o botão baixava a lista de editais)
  const atasL = (() => { const todas = lo.buys.filter((b) => b.valid_until && b.valid_until >= t0).sort((a, b) => (a.valid_until || "").localeCompare(b.valid_until || "")), aqui = todas.filter((b) => sc.inScope(b.uf)); return { l: aqui.length ? aqui : todas, lugar: aqui.length ? lugarSc : "Brasil inteiro" }; })();
  const baixa = pt === "precos"
    ? { l: "Exportar preços", n: pr.groups.length, run: () => exportCsv(`Preços homologados · ${lo.fam?.short}`, ["Produto", "Lugar", "Preço por", "Editais com resultado", "Estados", "Menor (R$)", "Metade dos editais: de (R$)", "Preço típico (R$)", "Metade dos editais: até (R$)", "Maior (R$)", "Primeiro resultado", "Último resultado", "Situação"], pr.groups.map((g) => [g.label, pr.lugar, "unidade", g.n, g.ufs, arred(g.min, 2), arred(g.p25, 2), arred(g.med, 2), arred(g.p75, 2), arred(g.max, 2), mesAno(g.de), mesAno(g.ate), g.wide ? "sem preço de referência: o mesmo nome reúne produtos muito diferentes" : ""]), { linha: lo.fam?.short, lugar: pr.lugar, periodo: periodoPreco(pr.groups), fonte: "PNCP (Portal Nacional de Contratações Públicas), preços homologados", nota: pr.recuo ? `${maiu(noLugar(pr.quer))} não há 3 editais com resultado para o mesmo produto; os preços são do Brasil inteiro.` : "Mediana por unidade, um voto por edital. Sem nome de fornecedor e sem marca." }) }
    : pt === "atas"
    ? { l: "Exportar atas", n: atasL.l.length, run: () => exportCsv(`Atas de preços a vencer · ${lo.fam?.short}`, ["Órgão", "Cidade", "UF", "Vigência estimada até", "Link"], atasL.l.map((b) => [b.orgao_name, b.city, b.uf, b.valid_until?.slice(0, 10), b.url]), { linha: lo.fam?.short, lugar: atasL.lugar, fonte: "PNCP (Portal Nacional de Contratações Públicas)", nota: "Vigência ESTIMADA: um ano depois do resultado homologado (Lei 14.133, art. 84). Não é prazo oficial de edital. Confirme na ata." }) }
    : { l: "Exportar editais", n: list.length, run: () => exportCsv(`Editais · ${lo.fam?.short}`, ["Situação", "Órgão", "Cidade", "UF", "Objeto", "Modalidade", "Publicação", "Encerramento", "Valor dos itens da linha (R$)", "Itens", "Link"], list.map((b) => [isOpen(b) ? "Aberta" : b.status, b.orgao_name, b.city, b.uf, b.title, b.modality, b.published_at?.slice(0, 10), b.closes_at?.slice(0, 16).replace("T", " "), itemsValue(b) || "", (b.items || []).map((i) => `${i.qtd || ""} ${i.descricao}`).join(" | "), b.url]), { linha: lo.fam?.short, lugar: lugarSc, periodo: st === "abertas" ? "editais abertos hoje" : "todos os editais lidos", fonte: "PNCP (Portal Nacional de Contratações Públicas)", nota: "Valor estimado pelos órgãos, só nos itens da linha; não é preço contratado." }) };
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Compras públicas" sub={<>Quem publica edital com itens {lo.fam?.members ? "das suas linhas" : `de ${lo.fam?.short.toLowerCase()}`} no Brasil, quanto pede, até quando e por que preço saiu.</>}
        right={<Xls n={baixa.n} label={baixa.l} onClick={baixa.run} />} />
      {lo.buys.length ? (() => {
        const openBR = lo.buys.filter(isBid), open = openBR.filter((b) => sc.inScope(b.uf)).sort((x, y) => (x.closes_at || "9").localeCompare(y.closes_at || "9")), pg = pr.groups.find((g) => !g.wide && g.n >= 3), t = today();
        const exp = lo.buys.filter((b) => b.valid_until && b.valid_until >= t && sc.inScope(b.uf) && b.valid_until <= new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10)).sort((x, y) => x.valid_until!.localeCompare(y.valid_until!));
        const y1 = new Date(Date.parse(t) - 365 * 864e5).toISOString().slice(0, 10), ano = buys.filter((b) => sc.inScope(b.uf) && (b.published_at || "") >= y1), v = sumItems(ano), p0 = open[0], n0 = p0?.closes_at ? Math.max(0, Math.round((Date.parse(p0.closes_at.slice(0, 10)) - Date.parse(t)) / 864e5)) : null;
        return <Capa pg="compras"
          t={open.length ? <><b className="l" {...carimbo("abertos", sc.uf === "__br" ? [] : sc.uf ? [sc.uf] : sc.mine)}>{open.length === 1 ? "Um edital aberto" : `${fmtN(open.length)} editais abertos`}</b> {open.length === 1 ? "tem" : "têm"} itens da linha agora. {open.length === 1 ? "Fecha" : "O primeiro fecha"} {n0 == null ? "em data a confirmar" : n0 === 0 ? "hoje" : n0 === 1 ? "amanhã" : `em ${n0} dias`}: {p0.orgao_name || "órgão público"}{p0.uf && !normTxt(p0.orgao_name || "").includes(normTxt(ufName(p0.uf))) ? `, ${emUF(p0.uf)}` : ""}.</> : openBR.length ? <>Nenhum edital aberto {sc.mine.length === 1 ? "no seu estado" : "nos seus estados"} hoje. No Brasil, <b className="l">{openBR.length === 1 ? "há um" : `há ${openBR.length}`}</b> com prazo correndo.</> : <>Nenhum edital da linha com prazo correndo hoje. Abaixo, o que já saiu e por quanto; o próximo aparece aqui no dia em que for publicado.</>}
          list={fatos(
            pg ? { k: "Preço típico", v: brl(pg.med), s: `${pg.label.toLowerCase()}, ${pr.ufs.length ? noLugar(pr.ufs) : "no Brasil inteiro"}, em ${pg.n} editais com resultado` } : null,
            exp.length ? { k: "Atas que vencem", v: exp.length, u: exp.length === 1 ? "ata" : "atas", s: `em até 120 dias; a primeira em ${dBr(exp[0].valid_until!.slice(0, 10))}` } : null,
            ano.length ? { k: "Publicados em um ano", v: ano.length, u: ano.length === 1 ? "edital" : "editais", s: `${sc.uf && sc.uf !== "__br" ? emUF(sc.uf) : sc.uf === "__br" || !sc.mine.length ? "em todo o Brasil" : (sc.mine.length === 1 ? "no seu estado" : "nos seus estados")}, com item da linha` } : null,
            v > 0 ? { k: "Valor estimado", v: brlShort(v).replace("R$ ", "R$ "), s: "pelos órgãos, só nos itens da linha; não é preço contratado" } : null)} />;
      })() : null}
      <MyShare lo={lo} />
      {lo.buys.length ? <Partes nome="Partes de Compras públicas" on={pt} set={setPt} list={[
        { id: "editais", i: "prazo", l: "Editais", s: hasOpen ? "do prazo mais curto ao mais longo" : "o que já saiu" }, { id: "precos", i: "preco", l: "Preços", s: "por quanto saiu cada produto" },
        { id: "atas", i: "ata", l: "Atas a vencer", s: "preços registrados que terminam" }, { id: "ritmo", i: "mes", l: "Ritmo", s: "por mês, estado e planejamento" }]} /> : null}
      {pt === "editais" ? <>
      <div className="ix-box" style={{ marginTop: 34 }}><div className="ix-box-h">{st === "abertas" ? "Editais abertos agora" : "Editais da linha, do mais novo para o mais antigo"}</div></div>
      <div className="lx-bar">
        <label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar órgão, cidade ou item" /></label>
        <div className="lx-filters">
          <div className="seg">{hasOpen ? <button className={st === "abertas" ? "on" : ""} onClick={() => setSt("abertas")}>Abertas</button> : null}<button className={st === "todas" ? "on" : ""} onClick={() => setSt("todas")}>Todas</button></div>
          <UfSelect s={sc} ufs={ufs} />
        </div>
      </div>
      {!lo.buys.length ? <Empty lo={lo} what="compras públicas carregadas" /> : (
        <>
          {list.length ? <p className="lo-a" style={{ margin: "0 0 14px" }}>{(() => { const c = st === "abertas" ? list.filter(isCred).length : 0, n = list.length - c; return <>{n ? `${n} edita${n === 1 ? "l" : "is"}${c ? " com prazo" : ""}` : ""}{c ? `${n ? " e " : ""}${c === 1 ? "1 credenciamento contínuo" : `${c} credenciamentos contínuos`}` : ""}</>; })()}{total ? <> · itens da linha somam <b>{brl(total)}</b> estimados</> : null}</p> : null}
          {st === "abertas" ? porPrazo(list).map((g) => <section key={g.l} className="cp-p"><header><b>{g.l}</b><small>{g.x.length} {g.x.length === 1 ? "edital" : "editais"}</small></header><div className="lo-buys">{g.x.slice(0, mb.n).map((b) => <BuyLine key={b.id} b={b} />)}</div></section>)
            : <div className="lo-buys">{list.slice(0, mb.n).map((b) => <BuyLine key={b.id} b={b} />)}</div>}<MoreBtn total={st === "abertas" ? Math.max(0, ...porPrazo(list).map((g) => g.x.length)) : list.length} m={mb} />
          {!list.length ? <Instead tone="piscina" act={{ l: "Ver todos os editais", go: () => { setQ(""); setSt("todas"); sc.setUf(sc.mine.length ? "__br" : ""); } }}>{q ? <>A busca “{q}” não aparece nestes editais.</> : <>Os editais desta linha saíram em outros estados. Veja o Brasil inteiro.</>}</Instead> : null}
        </>
      )}
      </> : null}
      {pt === "precos" || pt === "atas" ? <div className="lx-bar"><div className="lx-filters"><UfSelect s={sc} ufs={ufs} /></div></div> : null}
      {pt === "precos" ? <PricePanel lo={lo} parte="precos" sc={sc} pr={pr} br={br} setBr={setBr} /> : pt === "atas" ? <PricePanel lo={lo} parte="atas" sc={sc} pr={pr} br={br} setBr={setBr} /> : pt === "ritmo" ? <><BuyRhythm lo={lo} inScope={sc.inScope} /><Planos lo={lo} inScope={sc.inScope} /></> : null}
      <Src>Fonte: PNCP (Portal Nacional de Contratações Públicas). Só editais de compra de material; credenciamento de serviço fica fora. Edital não é compra realizada; valor estimado não é preço contratado. Preço homologado é mostrado só agregado (mediana e faixa), nunca o nome de quem venceu.</Src>
    </div>
  );
}


/** o que fecha antes vem antes, em faixas que a pessoa entende sem fazer conta */
function porPrazo(l: Purchase[]): { l: string; x: Purchase[] }[] {
  const t = today(), d = (b: Purchase) => (isCred(b) || !b.closes_at ? 1e6 : Math.round((Date.parse(b.closes_at.slice(0, 10)) - Date.parse(t)) / 864e5));
  const s = [...l].sort((a, b) => d(a) - d(b));
  return [{ l: "Fecha em até 7 dias", x: s.filter((b) => d(b) <= 7) }, { l: "Fecha em até 30 dias", x: s.filter((b) => d(b) > 7 && d(b) <= 30) }, { l: "Tem mais de 30 dias", x: s.filter((b) => d(b) > 30 && d(b) < 1e6) }, { l: "Sem data de fechamento", x: s.filter((b) => d(b) >= 1e6) }].filter((g) => g.x.length);
}
/** Ritmo das compras públicas: editais publicados por mês (24 meses) e onde estão — fato do PNCP. */
function BuyRhythm({ lo, inScope }: { lo: LO; inScope: (u?: string | null) => boolean }) {
  const buys = semRepub(lo.buys).filter((b) => b.published_at && inScope(b.uf));
  const end = new Date(); const months: string[] = [];
  for (let i = 23; i >= 0; i--) { const d = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - i, 1)); months.push(d.toISOString().slice(0, 7)); }
  const n = months.map((m) => buys.filter((b) => b.published_at!.slice(0, 7) === m).length);
  const byUf = [...buys.filter((b) => b.published_at! >= months[12]).reduce((m, b) => m.set(b.uf || "?", (m.get(b.uf || "?") || 0) + 1), new Map<string, number>())].filter(([u]) => u !== "?").sort((a, b) => b[1] - a[1]).slice(0, 6);
  const mx = Math.max(1, ...byUf.map((x) => x[1]));
  if (buys.length < 3) return null;
  return (
    <div className="ix-grid2 lo-rhythm">
      <div className="ix-box">
        <div className="ix-box-h">Editais publicados por mês <Nature k="fato" /></div>
        <LineChart values={n} picked={n.length - 1 - Math.max(0, [...n].reverse().findIndex((x) => x > 0))} labels={months.map((m) => compLabel(m.replace("-", "")))} height={130} fmt={(x) => `${fmtN(x)} edita${x === 1 ? "l" : "is"}`} />
        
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

/** Preço homologado agregado e anônimo + atas que vencem (recompra prevista). */
function PricePanel({ lo, parte, sc, pr, br, setBr }: { lo: LO; parte: "precos" | "atas"; sc: Sc; pr: ReturnType<typeof precoDoLugar>; br: boolean; setBr: (v: boolean) => void }) {
  const inScope = sc.inScope, all = pr.groups,
     groups = all.filter((g) => !g.wide), wide = all.filter((g) => g.wide), noL = pr.ufs.length ? noLugar(pr.ufs) : "no Brasil inteiro";
  const [more, setMore] = useState(false);
  const t = today();
  // primeiro as dos estados da pessoa; sem nenhuma ali, as do Brasil, e a tela diz isso
  const todas = lo.buys.filter((b) => b.valid_until && b.valid_until >= t).sort((a, b) => (a.valid_until || "").localeCompare(b.valid_until || "")), aqui = todas.filter((b) => inScope(b.uf)), atas = (aqui.length ? aqui : todas).slice(0, 20), so = aqui.length > 0 && aqui.length < todas.length;
  return (
    <>
      {parte === "precos" ? <div className="ix-box cp-pr">
        <div className="ix-box-h"><Check size={17} /> Preço típico por produto, <span className="cp-lugar">{noL}</span><small className="ix-h-s">por unidade · editais públicos com resultado{periodoPreco(groups) ? ` · ${periodoPreco(groups)}` : ""}</small></div>
        {pr.recuo ? <p className="lo-a cp-recuo">{maiu(noLugar(pr.quer))} ainda não há 3 editais com resultado para o mesmo produto. Os preços abaixo são do <b>Brasil inteiro</b>.</p>
          : pr.quer.length ? <p className="lo-a cp-recuo">{br ? <>Preços do <b>Brasil inteiro</b>. </> : <>Preços só dos editais {doLugar(pr.quer)}. </>}<button className="lo-more" onClick={() => setBr(!br)}>{br ? `Ver só ${noLugar(pr.quer)}` : "Ver o Brasil inteiro"}</button></p> : null}
        {groups.length ? (more ? groups : groups.slice(0, 6)).map((g) => (
          <div key={g.label} className="lo-pr">
            {(() => { const span = Math.max(1, g.max - g.min), at = (v: number) => `${Math.max(0, Math.min(100, ((v - g.min) / span) * 100))}%`; return (<>
            <div className="lo-pr-h"><b>{g.label}</b><span><em>{brl(g.med)}</em>preço típico</span></div>
            {/* faixa estática (não é controle): linha = do menor ao maior preço; trecho cheio = metade central dos editais; traço = preço do meio */}
            <div className="lo-pr-bar" aria-hidden="true"><i style={{ left: at(g.p25), width: `calc(${at(g.p75)} - ${at(g.p25)})` }} /><u style={{ left: at(g.med) }} /></div>
            <div className="lo-pr-l"><span>{brl(g.min)}<small>menor</small></span><span className="mid">{brl(g.p25)} a {brl(g.p75)}<small>metade dos editais</small></span><span>{brl(g.max)}<small>maior</small></span></div>
            <small className="lo-pr-n">{pr.lugar} · {g.n} edita{g.n === 1 ? "l" : "is"} com resultado · {g.ufs} estado{g.ufs === 1 ? "" : "s"}{periodoPreco([g]) ? ` · ${periodoPreco([g])}` : ""}</small>
            </>); })()}
          </div>
        )) : <p className="ix-empty">Os preços homologados aparecem quando os editais têm resultado publicado.</p>}
        {groups.length > 6 ? <button className="lo-more" onClick={() => setMore(!more)}>{more ? "Mostrar menos" : `Ver os ${groups.length} itens`}</button> : null}
        {wide.length ? <p className="lo-evid">Sem preço de referência, porque o mesmo nome reúne produtos muito diferentes: {wide.map((g) => g.label.toLowerCase()).join(", ")}.</p> : null}
        <p className="ix-note">Mediana dos preços homologados no Portal Nacional de Contratações Públicas (PNCP), sempre por unidade (caixa com 10 é dividida por 10), um voto por edital. Fora da conta: embalagem sem quantidade, serviço, lote, kit, pacote, item externo ou temporário e valores fora da faixa central. Sem nome de fornecedor e sem marca.</p>
      </div> : <div className="ix-box">
        <div className="ix-box-h"><Check size={17} /> Atas de preços que vão vencer{so ? "" : ", no Brasil"}</div>
        {atas.length ? atas.map((b) => { const d = Math.round((Date.parse(b.valid_until!.slice(0, 10)) - Date.parse(t)) / 864e5); return (
          <a key={b.id} className="ix-li" href={safeHref(b.url) || undefined} target="_blank" rel="noreferrer"><b>{b.orgao_name}</b><small>{b.city ? `${b.city}/${b.uf} · ` : ""}vigência estimada até {new Date(b.valid_until!).toLocaleDateString("pt-BR")} ({d} dia{d === 1 ? "" : "s"})</small></a>
        ); }) : <p className="ix-empty">As atas lidas já venceram. Novas atas entram aqui no dia em que o resultado é homologado.</p>}
        <p className="ix-note">Ata de registro de preços vale até 1 ano (Lei 14.133, art. 84). Data estimada a partir da homologação.</p>
      </div>}
    </>
  );
}

/* ───────────── 4. Ciência ───────────── */
export function LoScience({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  const mo = useMore(lo.fam?.id || "", 12);
  const [q, setQ] = useState(""), [y, setY] = useState(""), [trialsN, setTrialsN] = useState(4);
  if (!lo.ready) return <Wait lo={lo} />;
  const years = [...new Set(lo.works.map((w) => w.year).filter((x) => x && x <= new Date().getFullYear()) as number[])].sort(); // artigo adiantado, já datado do ano que vem, fica na lista e fora do gráfico
  const perY = years.map((yy) => lo.works.filter((w) => w.year === yy).length);
  const inst = new Map<string, number>(); for (const w of lo.works) for (const i of w.institutions || []) if (i.name) inst.set(i.name, (inst.get(i.name) || 0) + 1);
  const insts = [...inst.entries()].sort((a, b) => b[1] - a[1]);
  const list = [...buscar(lo.works.filter((w) => !y || String(w.year) === y), q, (w) => [`${w.title} ${w.venue} ${(w.institutions || []).map((i) => i.name).join(" ")}`, ...(w.authors || []).map((a) => a.name || "")])].sort((a, b) => (b.year || 0) - (a.year || 0) || (a.title || "").localeCompare(b.title || ""));
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Publicações e estudos clínicos" sub={<>O que a ciência brasileira publica e testa sobre {lo.fam?.sci}, com o link de cada trabalho.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Publicações · ${lo.fam?.short}`, ["Ano", "Título", "Periódico", "Instituições no Brasil", "Autores", "DOI", "PMID"], list.map((w) => [w.year, w.title, w.venue, (w.institutions || []).map((i) => i.name).join("; "), (w.authors || []).map((a) => a.name).join("; "), w.doi, w.pmid]), { linha: lo.fam?.short, fonte: "OpenAlex e PubMed, autoria com instituição brasileira" })} />} />
      {lo.works.length || lo.trials.length ? (() => {
        const fim = years.filter((x) => x < new Date().getFullYear()), i0 = years.indexOf(fim[0]), i1 = years.indexOf(fim[fim.length - 1]), a = perY[i0] || 0, b = perY[i1] || 0, at = lo.trials.filter((t) => /RECRUITING|NOT_YET|ENROLLING|ACTIVE/i.test(t.status || "")).length, rec = lo.trials.filter((t) => /^RECRUITING|^ENROLLING/i.test(t.status || "")).length;
        return <Capa pg="ciencia"
          t={fim.length > 1 && a && b ? <>Os artigos brasileiros sobre {lo.fam?.sci} foram de <b>{fmtN(a)}</b> em {fim[0]} para <b className={b >= a ? "a" : "l"}>{fmtN(b)}</b> em {fim[fim.length - 1]}.{at ? <> E {at === 1 ? "um estudo clínico está" : `${at} estudos clínicos estão`} em andamento no país.</> : null}</> : <>Tudo o que se publica e se estuda no Brasil sobre {lo.fam?.sci}, em um lugar só.</>}
          list={fatos({ k: "Publicações", v: lo.works.length, u: "artigos", s: "com autor de instituição brasileira, desde 2021" }, { k: "De onde vêm", v: insts.length, u: insts.length === 1 ? "instituição" : "instituições", s: insts[0] ? `a mais presente: ${insts[0][0]}` : undefined }, { k: "Estudos clínicos", v: lo.trials.length, u: lo.trials.length === 1 ? "estudo" : "estudos", s: `com centro no Brasil${rec ? `, ${rec} ${rec === 1 ? "recrutando" : "recrutando agora"}` : ""}` })} />;
      })() : null}
      <Guia mapa={[["Palco, publicações", "Ano a ano"], ["Publicações e estudos", "Ano a ano"], ["Instituições", "Quem publica"], ["Estudos clínicos", "Estudos clínicos"], ["Os artigos", "Artigos"]]} />
      <TresCurvas ls={ls} lo={lo} />
      {!lo.works.length ? <Empty lo={lo} what="publicações carregadas" /> : (
        <>
          <div>
            <div className="ix-box">
              <div className="ix-box-h"><Check size={17} /> Instituições brasileiras que mais publicam</div>
              {insts.slice(0, 8).map(([n, c]) => <a key={n} className="ix-row ix-click" onClick={() => setQ(n)}><span>{n}</span><Bar v={c} max={insts[0][1]} color="#0a1733" /><b>{c}</b></a>)}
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
          <div className="ix-box"><div className="ix-box-h">Os artigos, do mais novo para o mais antigo</div></div>
          <div className="lx-bar" style={{ marginTop: 16 }}>
            <label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar título, autor, instituição ou periódico" /></label>
            <div className="lx-filters"><div className="seg"><button className={!y ? "on" : ""} onClick={() => setY("")}>Todos os anos</button>{[...years].reverse().map((yy) => <button key={yy} className={y === String(yy) ? "on" : ""} onClick={() => setY(String(yy))}>{yy}</button>)}</div></div>
          </div>
          <div className="lo-works">
            {list.slice(0, mo.n).map((w) => (
              <div key={w.id} className="lo-work">
                <div className="lo-buy-h"><span className="lo-pill">{w.year}</span><b>{w.title}</b><SaveBtn kind="publicacao" refId={w.id} label={w.title || w.id} /></div>
                <small>{[w.venue, (w.institutions || []).slice(0, 3).map((i) => i.name).join(" · "), w.cited_by ? `${w.cited_by} citaç${w.cited_by === 1 ? "ão" : "ões"}` : null].filter(Boolean).join(" · ")}</small>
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
  if (lo.soAmb) return <SoAmb ls={ls} lo={lo} nav={nav} title="Oportunidades" />;
  const mine = prefs?.ufs || [];
  const inT = (u?: string | null) => (uf ? u === uf : !mine.length || (!!u && mine.includes(u)));
  const nat = natG(lo), t = today(), in120 = new Date(Date.parse(t + "T12:00:00Z") + 120 * 864e5).toISOString().slice(0, 10);
  const vols = lo.hospitals.map((h) => h.q12).filter((x) => x > 0).sort((a, b) => a - b);
  const med = vols.length ? vols[Math.floor(vols.length / 2)] : 0;
  const hs = lo.hospitals.filter((h) => h.q12 > 0 && inT(h.uf));
  type Row = { id: string; t: string; s: string; k: string; go: () => void };
  const H = (h: Hospital, k: string, s: string): Row => ({ id: h.cnes, t: h.name, s: `${place(h.city, h.uf)} · ${s}`, k, go: () => nav.go("hospitais", h.cnes) });
  // 1. crescem acima do Brasil, com base de comparação mínima — ordenadas pelo acréscimo real (não só o %)
  const grow = lo.full ? hs.filter((h) => h.growth != null && h.growth > 0 && h.growth >= nat + 0.1).sort((a, b) => (b.q12 - b.qprev) - (a.q12 - a.qprev)).map((h) => H(h, `+${fmtN(h.q12 - h.qprev)} procedimentos`, `${pct(h.growth)} em 12 meses: de ${fmtN(h.qprev)} para ${fmtN(h.q12)}`)) : [];
  // 2. edital aberto ou ata que vence em até 120 dias
  const bids = hs.map((h) => { const b = lo.buysOf(h); const o = b.filter(isBid).sort((x, y) => x.closes_at!.localeCompare(y.closes_at!)); const at = b.filter((x) => x.valid_until && x.valid_until >= t && x.valid_until <= in120).sort((x, y) => (x.valid_until || "").localeCompare(y.valid_until || "")); return { h, o, at }; })
    .filter((x) => x.o.length || x.at.length).sort((a, b) => Number(!!b.o.length) - Number(!!a.o.length) || (a.o[0]?.closes_at || "").localeCompare(b.o[0]?.closes_at || "") || (a.at[0]?.valid_until || "9").localeCompare(b.at[0]?.valid_until || "9"))
    .map(({ h, o, at }) => H(h, o.length ? "edital aberto" : "ata a vencer", o.length ? `edital aberto, prazo ${new Date(o[0].closes_at!).toLocaleDateString("pt-BR")}` : `ata vence em ${new Date(at[0].valid_until!).toLocaleDateString("pt-BR")}`));
  const creds = hs.filter((h) => { const b = lo.buysOf(h).filter(isOpen); return b.some(isCred) && !b.some(isBid); });
  // 3. estrutura pronta e volume abaixo da metade dos hospitais que fazem
  const room = hs.map((h) => ({ h, f: hospFacts(lo, h.cnes) })).filter(({ h, f }) => f.habs.length && f.eq > 0 && h.q12 < med).sort((a, b) => b.f.eq - a.f.eq)
    .map(({ h, f }) => H(h, `${f.eq} equipamento${f.eq === 1 ? "" : "s"}`, `habilitado no CNES; fez ${h.q12 === 1 ? "1 procedimento" : `${fmtN(h.q12)} ${lo.fam?.proc}`} em 12 meses`));
  // 4. estados com peso no volume e nenhum congresso da especialidade nos próximos 12 meses
  const tot = lo.hospitals.reduce((x, h) => x + h.q12, 0) || 1;
  const byUf = new Map<string, number>(); for (const h of lo.hospitals) if (h.uf) byUf.set(h.uf, (byUf.get(h.uf) || 0) + h.q12);
  // edição prevista (marca anual/bienal ainda não anunciada) entra na frase: "sem congresso" seria contraditório com o calendário
  const t0 = today(), in12 = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
  const predUf = new Map<string, string[]>();
  for (const sr of buildSeries(ls.congresses)) if (sr.predicted && sr.predicted >= t0 && sr.predicted <= in12 && sr.last.state) predUf.set(sr.last.state, [...(predUf.get(sr.last.state) || []), sr.predicted]);
  const stage = [...byUf].filter(([u, v]) => v / tot >= 0.02 && !(S.nextByUf.get(u) || []).length && (!uf || u === uf)).sort((a, b) => b[1] - a[1])
    .map(([u, v]): Row => { const pr = (predUf.get(u) || []).sort()[0]; return { id: u, t: ufName(u), s: `${fmtN(v)} ${lo.fam?.proc} em 12 meses · ${doBR(v / tot)}${pr ? ` · edição prevista para ${compLabel(pr.slice(0, 4) + pr.slice(5, 7))}, ainda não anunciada` : ""}`, k: pr ? "só previsto" : "sem congresso", go: () => nav.go("mapa", u) }; });
  const Q = [
    { id: "grow", c: "aqua", q: "Onde o volume cresce acima do Brasil?", d: `Hospitais com ${lo.fam?.proc} subindo pelo menos 10 pontos acima do país, ordenados pelo acréscimo real.`, rows: grow, empty: lo.full ? `Os hospitais seguem o ritmo do país (${pct(nat)} em 12 meses).` : "A comparação precisa de 24 meses de série, ainda em carga." },
    { id: "bids", c: "steel", q: "Onde há edital agora ou em breve?", d: `Edital público aberto com itens da linha, ou ata de registro de preços que vence em até 120 dias.${creds.length ? ` Além desses, ${creds.length === 1 ? "um hospital mantém" : `${creds.length} hospitais mantêm`} credenciamento contínuo, sem data para disputar: ${creds.slice(0, 3).map((h) => h.name).join(", ")}${creds.length > 3 ? ` e mais ${creds.length - 3}` : ""}.` : ""}`, rows: bids, empty: "Sem prazo correndo nos hospitais dos seus estados. O motor confere os editais todo dia às 08:30." },
    { id: "room", c: "lav", q: "Onde há estrutura e pouco volume?", d: `Estrutura cadastrada no CNES (habilitação e equipamento da linha) e volume no SUS abaixo da metade dos hospitais. É pista, não conclusão: a pergunta para a visita é onde a rede faz os procedimentos dessa linha.`, rows: room, empty: "Nestes estados, nenhum hospital habilitado e equipado ficou abaixo da metade dos hospitais em volume." },
    { id: "stage", c: "slate", q: "Onde não há congresso da especialidade?", d: `Estados com pelo menos 2% do volume do Brasil e sem congresso anunciado para os próximos 12 meses (edição só prevista aparece marcada).`, rows: stage, empty: "Os estados que você vê com 2% ou mais do volume têm congresso anunciado." },
  ];
  const ufs = [...byUf.keys()].sort();
  const rank = S.ranked.filter((x) => inT(x.h.uf));
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Oportunidades" sub={<>Quatro perguntas que a sua equipe faz toda semana, já respondidas, com o nome de cada hospital.</>}
        right={<select className="lx-select" value={uf} onChange={(e) => setUf(e.target.value)}>{mine.length ? <option value="">Só {mine.length <= 3 ? mine.join(", ") : `meus ${mine.length} estados`}</option> : <option value="">Brasil inteiro</option>}{ufs.map((u) => <option key={u} value={u}>{ufName(u)}</option>)}</select>} />
      {Q.some((x) => x.rows.length) ? <Capa pg="oportunidades" fio={false}
        t={grow[0] ? <>{grow[0].t} é o hospital que mais ganhou volume: <b className="a">{grow[0].k}</b> em um ano{bids.length ? <>. E {bids.length === 1 ? "um hospital tem" : `${bids.length} hospitais têm`} <b className="l">edital ou ata com prazo</b></> : null}.</> : bids[0] ? <>{bids[0].t}: <b className="l">{bids[0].k}</b>, {bids[0].s.split(" · ").slice(1).join(", ")}.</> : <>{fmtN(room.length)} hospitais têm estrutura pronta e ainda fazem pouco volume nesta linha.</>}
        list={fatos({ k: "Crescem acima do Brasil", v: grow.length, u: grow.length === 1 ? "hospital" : "hospitais", s: `o país ${moveu(nat)} em um ano` }, { k: "Com prazo de edital ou ata", v: bids.length, u: bids.length === 1 ? "hospital" : "hospitais", s: "edital aberto ou ata que vence em 120 dias" }, { k: "Com estrutura e pouco volume", v: room.length, u: room.length === 1 ? "hospital" : "hospitais", s: `habilitados, com ${equipOf(lo.fam).label}` }, { k: "Sem congresso à vista", v: stage.length, u: stage.length === 1 ? "estado" : "estados", s: "com peso no volume e nenhuma data anunciada" })} /> : null}
      <div className="lo-oq">
        {Q.filter((x) => x.rows.length).map((x) => { const open = openQ === x.id; const rows = open ? x.rows : x.rows.slice(0, 5); return (
          <section key={x.id} className={`lo-oq-c c-${x.c}`}>
            <header><i /><span>{x.q}</span><b>{fmtN(x.rows.length)}<small> {x.id === "stage" ? (x.rows.length === 1 ? "estado" : "estados") : x.rows.length === 1 ? "hospital" : "hospitais"}</small></b></header>
            <p>{x.d}</p>
            <div className="lo-oq-l">
              {rows.map((r) => <button key={r.id} onClick={r.go}><span><b>{r.t}</b><small>{r.s}</small></span><em>{r.k}</em></button>)}
            </div>
            {x.rows.length > 5 ? <button className="lo-oq-more" onClick={() => setOpenQ(open ? null : x.id)}>{open ? "Mostrar menos" : `Ver ${x.id === "stage" ? `os ${fmtN(x.rows.length)} estados` : `os ${fmtN(x.rows.length)} hospitais`}`}</button> : null}
          </section>
        ); })}
      </div>
      {Q.some((x) => !x.rows.length) ? <div className="lo-oq-ok">{Q.filter((x) => !x.rows.length).map((x) => <Instead key={x.id} tone="agua"><b>{x.q}</b> {x.empty}</Instead>)}</div> : null}
      <section className="lo-oq-all">
        <button className="lo-oq-tg" onClick={() => setAll(!all)}><span>Todos os hospitais, com o motivo</span><small>Do maior volume para o menor · {fmtN(rank.length)} hospitais</small><em>{all ? "Fechar" : "Abrir"}</em></button>
        {all ? <div className="lo-oq-rank">
          {rank.slice(0, 150).map((x) => <button key={x.h.cnes} onClick={() => nav.go("hospitais", x.h.cnes)}><b>{fmtN(x.h.q12)}<small>em 12 meses</small></b><span><strong>{x.h.name}</strong><small>{place(x.h.city, x.h.uf)}. {motivo(lo, x, false)}</small></span></button>)}
          <div className="lo-oq-exp"><Xls n={rank.length} onClick={() => exportCsv(`Oportunidades · ${lo.fam?.short}`, ["Hospital", "Cidade", "UF", "Procedimentos no SUS em 12 meses", "Motivos"], rank.map((x) => [x.h.name, x.h.city, x.h.uf, x.h.q12, x.s.map((y) => y.fact).join(" | ")]), { linha: lo.fam?.short, periodo: janela12(lo), fonte: "SIH/SUS (internações aprovadas), DATASUS" + "; PNCP; cadastro CNES", nota: "Fatos observados para investigar, não recomendação comercial." })} /></div>
        </div> : null}
      </section>
      <Src>SIH/SUS, CNES, PNCP e agenda de congressos, cruzados por regras fixas. A ordem usa só fatos da instituição; nenhuma avaliação de pessoas.</Src>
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
      {!saved.length ? <Capa t={<>Escolha os hospitais e congressos que importam. A Lonora passa a vigiar cada um e avisa aqui <b className="a">o que mudou</b>.</>} p={<p>Toque em Salvar na página de qualquer hospital ou congresso. Só a sua equipe vê esta lista.</p>} acts={<><button onClick={() => nav.go("hospitais")}>Escolher hospitais</button><button onClick={() => nav.go("eventos")}>Escolher congressos</button></>} /> : Object.keys(kinds).map((k) => {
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
  const ins = useInsights(ls, lo), mv = useMore(`${lo.fam?.id}`, typeof window !== "undefined" && window.innerWidth <= 640 ? 8 : 16);
  const [tone, setTone] = useState<Tone | "">(""), [disp, setDisp] = useState(false), { ret } = useEmpresa();
  const sc = useUfScope();
  if (!lo.ready) return <Wait lo={lo} />;
  // "já sabia" e "não serve para nós" saem da lista (continuam a um toque); o resto fica com a resposta à vista
  const fora = new Set(ret.filter((r) => r.verdict === "ja_sabia" || r.verdict === "irrelevante").map((r) => r.sig_id));
  const noRec = ins.filter((x) => !x.uf || sc.inScope(x.uf)), todos = noRec.filter((x) => !tone || x.tone === tone), list = todos.filter((x) => disp || !fora.has(x.id)), nd = todos.length - todos.filter((x) => !fora.has(x.id)).length;
  const ufs = [...new Set(ins.map((x) => x.uf).filter(Boolean) as string[])].sort();
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Sinais de mercado" sub={<>O que mudou ou tem prazo em {lo.fam?.label.toLowerCase()}, do mais urgente para o menos.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Sinais de mercado · ${lo.fam?.short}`, ["Tipo", "Sinal", "Detalhe", "Fontes", "UF"], list.map((x) => [TONE[x.tone].l, x.title, x.body, x.chips.map((c) => `${c.s}: ${c.t}`).join(" | "), x.uf]), { linha: lo.fam?.short, fonte: "Cruzamento da Lonora: SIH/SUS, CNES, PNCP, programações de congressos e estudos clínicos", nota: "Conteúdo informativo, não é recomendação comercial." })} />} />
      {list[0] && !tone ? <Capa pg="descobertas" t={<><b>{fmtN(list.length)} {list.length === 1 ? "sinal ativo" : "sinais ativos"}</b> hoje. O mais urgente: {list[0].title}.</>} list={(Object.keys(TONE) as Tone[]).map((k) => ({ k, n: todos.filter((x) => x.tone === k).length })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 4).map((x) => ({ k: TONE[x.k].l, v: x.n, u: x.n === 1 ? "sinal" : "sinais", go: () => setTone(x.k) }))} fio={false} /> : null}
      <div className="lx-bar">
        <div className="lx-filters">
          <div className="seg"><button className={!tone ? "on" : ""} onClick={() => setTone("")}>Todas · {noRec.length}</button>{(Object.keys(TONE) as Tone[]).map((t) => { const n = noRec.filter((x) => x.tone === t).length; return n ? <button key={t} className={tone === t ? "on" : ""} onClick={() => setTone(t)}>{TONE[t].l} · {n}</button> : null; })}</div>
          <UfSelect s={sc} ufs={ufs} />
        </div>
      </div>
      {!ins.length ? <Empty lo={lo} what="sinais (os motores de inteligência ainda estão cruzando as bases)" /> : <div className="lo-sig-list">{list.slice(0, mv.n).map((x) => <InsightRow key={x.id} x={x} nav={nav} />)}<MoreBtn total={list.length} m={mv} /></div>}
      {nd ? <button className="lo-more" onClick={() => setDisp(!disp)}>{disp ? "Esconder os dispensados" : `Mostrar ${nd} ${nd === 1 ? "sinal dispensado" : "sinais dispensados"} pela sua equipe`}</button> : null}
      <Src>Regras fixas e auditáveis, sem IA. Cada sinal cita a fonte de cada fato: SIH/SUS, CNES, PNCP, programações de congressos, OpenAlex e ClinicalTrials.gov. Conteúdo informativo de inteligência de mercado a partir de dados públicos. Não é recomendação de compra, venda ou investimento; as decisões são do usuário.</Src>
    </div>
  );
}



/* ───────────── 9. Mapa do Brasil (camadas cruzadas por estado) ───────────── */
/** Lentes do território: cada uma é uma pergunta de negócio com resposta direta. */
const LENSES = [
  { k: "vol", ask: "Onde está o volume?" },
  { k: "cresc", ask: "Onde está crescendo?" },
  { k: "hosp", ask: "Quais hospitais importam?" },
  { k: "palco", ask: "Onde o palco encontra o mercado?" },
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
  const S = useSignals(ls, lo), I = useIntel(ls), ci = useCI(ls, lo);
  const [layer, setLayer0] = useState<LayerK>("vol"), escolheu = useRef(false);
  const setLayer = (k: LayerK) => { escolheu.current = true; setLayer0(k); };
  const [moreL, setMoreL] = useState(false);
  const [vista, setVista] = useState<"lista" | "disp">("lista");
  // série mensal do SUS por estado (24 meses), a mesma que o Território e o mês a mês leem
  // o mapa abre na pergunta do trabalho que a pessoa marcou (marketing no palco, vendas nos hospitais, direção e inteligência no mercado)
  const perfilP = usePrefs().prefs?.perfil;
  useEffect(() => { if (escolheu.current || !perfilP) return; setLayer0(perfilP === "marketing" ? "palco" : perfilP === "vendas" ? "hosp" : "vol"); }, [perfilP]);
  // palco × mercado: de cada hospital, quem deu aula e em qual congresso (a mesma conta de Hospitais no palco)
  const palcoD = useMemo(() => (lo.ready ? noPalco(ls, lo, I.talks as any, ci) : []), [lo.ready, lo.hospitals, lo.linksBy, lo.fam?.id, I.talks, ci, ls.people]); // eslint-disable-line react-hooks/exhaustive-deps
  const meses = useMemo<Meses | undefined>(() => { if (!lo.ready || !lo.comps.length) return undefined; const v = new Map<string, number>(); for (const m of lo.month) if (m.uf) v.set(`${m.uf}|${m.comp}`, (v.get(`${m.uf}|${m.comp}`) || 0) + Number(m.qty || 0)); return { comps: lo.comps.slice(-24), v, gap: lo.gapUF }; }, [lo.ready, lo.month, lo.comps, lo.gapUF]);
  // região: o mapa, a lista e a resposta escrita mostram sempre o mesmo pedaço do país (29/12/2026)
  const { prefs: pfx } = usePrefs(), meus = pfx?.ufs || [];
  const [reg, setReg] = useState<string>("br");
  const REG: Record<string, [string, string[]]> = { br: ["Brasil", []], ...(meus.length ? { meus: [meus.length === 1 ? "Seu estado" : "Seus estados", meus] as [string, string[]] } : {}), N: ["Norte", ["AC", "AM", "AP", "PA", "RO", "RR", "TO"]], NE: ["Nordeste", ["AL", "BA", "CE", "MA", "PB", "PE", "PI", "RN", "SE"]], CO: ["Centro-Oeste", ["DF", "GO", "MS", "MT"]], SE: ["Sudeste", ["ES", "MG", "RJ", "SP"]], S: ["Sul", ["PR", "RS", "SC"]] };
  const foco = (REG[reg] || REG.br)[1], naReg = (u: string) => !foco.length || foco.includes(u), nomeReg = reg === "br" ? "" : reg === "meus" ? noLugar(meus) : `Na região ${REG[reg][0]}`;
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
    for (const b of lo.buys) if (b.uf) { const v = g(b.uf); v.pncp++; if (isBid(b)) v.open++; }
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
    return layer === "vol" || layer === "hosp" || layer === "palco" ? v.vol : layer === "cresc" ? variaUF(lo, u) : layer === "pncp" ? v.pncp : layer === "spec" ? v.spec : layer === "cong" ? v.famT : layer === "trial" ? v.trial : layer === "priv" ? (lo.ans?.ready ? lo.ans.byUf.get(u)?.events ?? null : null) : v.ins;
  };
  const ufsAll = Object.keys(UF_NAMES);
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
  if (lo.soAmb) return <SoAmb ls={ls} lo={lo} nav={nav} title="Território" />;
  const unit: Record<LayerK, string> = { vol: `${lo.fam?.proc} ${pagos(lo.fam?.proc)} pelo SUS em 12 meses`, hosp: `${lo.fam?.proc} ${pagos(lo.fam?.proc)} pelo SUS em 12 meses`, palco: `${lo.fam?.proc} ${pagos(lo.fam?.proc)} pelo SUS em 12 meses`, cresc: "variação de 12 meses contra os 12 anteriores", spec: "especialistas da área (pessoas distintas) no cadastro de estabelecimentos", pncp: `editais de ${lo.fam?.device} nos últimos 2 anos`, cong: `aulas sobre ${lo.fam?.short.toLowerCase()} nos congressos do estado (programações lidas)`, trial: "estudos clínicos com centro no estado", ins: "sinais de mercado ativos", part: `registros particulares informados pelos hospitais (CIHA${ciha ? `, ${compLabel(ciha.from)} a ${compLabel(ciha.to)}` : ""}; é o mínimo observado)`, benef: `pessoas com plano de assistência médica (ANS${ben ? `, ${ben.period}` : ""})`, priv: `internações pagas por planos (ANS, ${compLabel(lo.ans?.from)} a ${compLabel(lo.ans?.to)})` };
  const curta: Record<LayerK, string> = { vol: `${lo.fam?.proc} pelo SUS em 12 meses`, hosp: `${lo.fam?.proc} pelo SUS em 12 meses`, palco: `${lo.fam?.proc} pelo SUS em 12 meses`, cresc: "em 12 meses", spec: "especialistas da área", pncp: "editais em 2 anos", cong: "aulas sobre o tema", trial: "estudos clínicos", ins: "sinais ativos", part: "registros particulares", benef: "pessoas com plano", priv: "internações pagas por planos" };
  const ranked = ufsAll.filter(naReg).map((u) => ({ u, v: val(u) })).filter((x): x is { u: string; v: number } => x.v != null && x.v !== 0).sort((a, b) => b.v - a.v);
  const totBR = layer === "cresc" ? 0 : layer === "spec" ? lo.peopleBR.n || 0 : ufsAll.map(val).reduce<number>((a, x) => a + (x || 0), 0);
  const ultimo = lo.comps[lo.comps.length - 1], periodo = ultimo && ["vol", "cresc"].includes(layer) ? (layer === "cresc" ? `${compLabel(lo.comps[Math.max(0, lo.comps.length - 12)])} a ${compLabel(ultimo)}, contra os 12 meses anteriores` : `${compLabel(lo.comps[Math.max(0, lo.comps.length - 12)])} a ${compLabel(ultimo)}`) : layer === "pncp" ? "últimos 2 anos" : layer === "cong" ? "programações lidas" : undefined;
  /** ficha do estado no mapa: os números cruzados, cada um com a sua unidade */
  const ficha = (u: string) => { const v = data.get(u), g = variaUF(lo, u), out: { k: string; v: string }[] = [];
    if (v?.vol) out.push({ k: `${lo.fam?.proc} pelo SUS em 12 meses`, v: `${fmtN(v.vol)}${totBR && layer === "vol" ? ` · ${parte(v.vol / totBR)} do Brasil` : ""}` });
    if (g != null) out.push({ k: "variação em um ano", v: pct(g) });
    if (v?.hosp) out.push({ k: "hospitais com produção", v: fmtN(v.hosp) });
    if (v?.spec) out.push({ k: "especialistas da área no cadastro", v: fmtN(v.spec) });
    if (v?.open) out.push({ k: "editais abertos da linha", v: fmtN(v.open) });
    if (v?.cong) out.push({ k: "congressos nos próximos 12 meses", v: fmtN(v.cong) });
    if (v?.trial) out.push({ k: "estudos clínicos", v: fmtN(v.trial) });
    if (!["vol", "cresc", "spec", "pncp", "cong", "trial"].includes(layer)) { const x = val(u); if (x != null) out.push({ k: curta[layer], v: show(x) }); }
    out.push({ k: "", v: "" }); out[out.length - 1] = { k: "Toque para ver o estado inteiro", v: "" }; return out; };
  // especialistas: a base é o total de PESSOAS no Brasil (quem atua em dois estados não conta duas vezes)
  const total = layer === "cresc" ? 0 : totBR || ranked.reduce((a, x) => a + x.v, 0);
  // as duas perguntas novas: a resposta escrita vem antes do mapa, com os mesmos números da lista ao lado
  const hospReg = porVolume(lo, foco), abertoDe = (h: Hospital) => lo.buysOf(h).filter(isBid).length;
  const comAberto = hospReg.filter((h) => abertoDe(h) > 0).length;
  const palcoReg = palcoD.filter((h) => !foco.length || (!!h.uf && foco.includes(h.uf))), palcoTema = palcoReg.filter((h) => h.falas.some((x) => x.tema)), palcoBase = palcoTema.length ? palcoTema : palcoReg;
  const palcoCongs = (() => { const m = new Map<string, { cid: string; cong: string; ano: string; ja: boolean; d: string; hosp: Set<string>; n: number }>(); for (const h of palcoBase) for (const x of h.falas) { if (palcoTema.length && !x.tema) continue; const o = m.get(x.cid) || { cid: x.cid, cong: x.cong, ano: x.ano, ja: x.ja, d: ls.byId.get(x.cid)?.start_date || "", hosp: new Set<string>(), n: 0 }; o.hosp.add(h.cnes); o.n++; m.set(x.cid, o); } return [...m.values()].sort((a, b) => b.d.localeCompare(a.d)); })();
  const cidUF = (h: Hospital) => [h.city, h.uf].filter(Boolean).join("/");
  const ansHosp = hospReg.length ? <>{nomeReg ? <>{nomeReg}, os</> : "Os"} hospitais com mais {lo.fam?.proc} pelo SUS em 12 meses são <b>{nomeHosp(hospReg[0].name)}</b> ({cidUF(hospReg[0])}, {fmtN(hospReg[0].q12)}){hospReg[1] ? <>, <b>{nomeHosp(hospReg[1].name)}</b> ({cidUF(hospReg[1])}, {fmtN(hospReg[1].q12)})</> : null}{hospReg[2] ? <> e <b>{nomeHosp(hospReg[2].name)}</b> ({cidUF(hospReg[2])}, {fmtN(hospReg[2].q12)})</> : null}.{comAberto ? <> {comAberto === 1 ? "1 hospital" : `${fmtN(comAberto)} hospitais`} com produção da linha {comAberto === 1 ? "tem" : "têm"} edital aberto agora.</> : null}</> : null;
  const ansPalco = palcoBase.length ? <>{nomeReg ? <>{nomeReg}, </> : null}<b {...carimbo("palco_hosp", foco)}>{fmtN(palcoBase.length)}</b> {palcoBase.length === 1 ? "hospital tem" : "hospitais têm"} médico que deu aula {palcoTema.length ? "da linha" : ""} em {palcoCongs.length === 1 ? "1 congresso" : `${fmtN(palcoCongs.length)} congressos`} dos últimos 24 meses. No mapa, cada fio liga o congresso ao hospital onde o médico atende.</> : null;
  const answer = layer === "hosp" && ansHosp ? ansHosp : layer === "palco" && ansPalco ? ansPalco : !ranked.length ? (layer === "cresc" && !lo.full ? "A comparação de crescimento precisa de 24 meses de série, ainda em carga." : "Nenhum estado tem registro desta pergunta para a linha escolhida.")
    : layer === "cresc" ? (() => { const up = ranked.filter((x) => x.v > 0), dn = ranked.filter((x) => x.v < 0), est = ranked.length - up.length - dn.length, u = dn[dn.length - 1];
      return <>{up.length ? <><b>{OUF(up[0].u)}</b> foi quem mais cresceu, <b>{pct(up[0].v)}</b> em um ano: de {fmtN(data.get(up[0].u)?.prev || 0)} para <span {...carimbo("vol", up[0].u)}>{fmtN(data.get(up[0].u)?.vol || 0)}</span> {lo.fam?.proc}. {(() => { const q = [...up].sort((a, b) => ((data.get(b.u)?.vol || 0) - (data.get(b.u)?.prev || 0)) - ((data.get(a.u)?.vol || 0) - (data.get(a.u)?.prev || 0)))[0], n = (data.get(q.u)?.vol || 0) - (data.get(q.u)?.prev || 0); return q.u !== up[0].u && n > 0 ? <>Em quantidade, foi <b>{oUF(q.u)}</b>, com {fmtN(n)} a mais. </> : null; })()}</> : "Nenhum estado cresceu além da oscilação normal. "}{u ? <>{up.length ? "A maior queda foi" : "A maior queda"} {emUF(u.u)}, <b>{pct(u.v)}</b>. </> : null}{est ? `${est === 1 ? "Um estado ficou estável" : `${est} estados ficaram estáveis`}.` : ""}</>; })()
    : <>{nomeReg ? <>{nomeReg}, </> : null}<b>{nomeReg ? oUF(ranked[0].u) : OUF(ranked[0].u)}</b> tem mais: <b>{show(ranked[0].v)}</b> {curta[layer]}{total ? `, ${parte(ranked[0].v / total)} do Brasil` : ""}{ranked[1] ? <>. Depois vêm <b>{oUF(ranked[1].u)}</b>, com {show(ranked[1].v)}{ranked[2] ? <>, e <b>{oUF(ranked[2].u)}</b>, com {show(ranked[2].v)}</> : null}</> : null}.</>;
  const sel = nav.sel && UF_NAMES[nav.sel] ? nav.sel : undefined;
  const d = sel ? data.get(sel) : undefined;
  const top = sel ? lo.hospitals.filter((h) => h.uf === sel && h.q12).slice(0, 5) : [];
  const mine = sel ? ins.filter((x) => x.uf === sel) : [];
  const all = lo.hospitals.reduce((a, h) => a + h.q12, 0) || 1;
  const pick = (u: string) => nav.go("mapa", u === sel ? undefined : u);
  const brilho = new Set(lo.hospitals.filter((h) => h.q12 && lo.buysOf(h).some(isBid)).map((h) => h.cnes));
  // "Mostre-me": as descobertas da linha, uma por estado, com os mesmos números da lista (frases inteiras por si)
  const paradas: Parada[] = (() => {
    const proc = lo.fam?.proc || "procedimentos", volU = ufsAll.filter(naReg).map((u) => ({ u, v: data.get(u)?.vol || 0 })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v), totV = ufsAll.reduce((a, u) => a + (data.get(u)?.vol || 0), 0) || 1;
    const out: Parada[] = [], usado = new Set<string>(), add = (p: Parada) => { if (!usado.has(p.u)) { usado.add(p.u); out.push(p); } };
    if (!volU.length) return out;
    const a = volU[0]; add({ u: a.u, k: "Onde está o volume", t: <><b>{OUF(a.u)}</b> concentra <b>{parte(a.v / totV)}</b> do Brasil: <b {...carimbo("vol", a.u)}>{fmtN(a.v)}</b> {proc} pelo SUS em 12 meses.</> });
    const nat = lo.full ? natG(lo) : null, med = volU[Math.floor(volU.length / 2)]?.v || 0;
    const cr = volU.filter((x) => x.v >= med).map((x) => ({ ...x, g: variaUF(lo, x.u) })).filter((x): x is { u: string; v: number; g: number } => x.g != null).sort((p, q) => q.g - p.g)[0];
    if (nat != null && cr && cr.g > Math.max(0.05, nat + 0.05)) add({ u: cr.u, k: "Onde está crescendo", t: <><b>{OUF(cr.u)}</b> cresceu <b {...carimbo("varia", cr.u)}>{pct(cr.g)}</b> em um ano, acima do Brasil ({pct(nat)}): de {fmtN(data.get(cr.u)?.prev || 0)} para {fmtN(cr.v)} {proc}.</> });
    const ed = ufsAll.filter(naReg).map((u) => ({ u, n: data.get(u)?.open || 0 })).filter((x) => x.n > 0).sort((p, q) => q.n - p.n);
    const e1 = ed.find((x) => !usado.has(x.u)) || ed[0]; if (e1) add({ u: e1.u, k: "Onde há edital aberto", t: <><b>{OUF(e1.u)}</b> tem <b>{fmtN(e1.n)}</b> {e1.n === 1 ? "edital aberto" : "editais abertos"} com itens da linha agora, com prazo correndo.</> });
    const lac = volU.slice(0, 10).find((x) => !(data.get(x.u)?.cong) && !usado.has(x.u)); if (lac) add({ u: lac.u, k: "Volume sem palco anunciado", t: <><b>{OUF(lac.u)}</b> fez <b>{fmtN(lac.v)}</b> {proc} pelo SUS em 12 meses e não tem congresso da especialidade com data anunciada nos próximos 12 meses.</> });
    const tr = ufsAll.filter(naReg).map((u) => ({ u, n: data.get(u)?.trial || 0 })).filter((x) => x.n > 0 && !usado.has(x.u)).sort((p, q) => q.n - p.n)[0];
    if (tr && tr.n >= 3) add({ u: tr.u, k: "Onde há pesquisa clínica", t: <><b>{OUF(tr.u)}</b> tem <b>{fmtN(tr.n)}</b> estudos clínicos da linha registrados com centro no estado.</> });
    return out;
  })();
  const dispPts = ufsAll.filter(naReg).map((u) => ({ u, vol: data.get(u)?.vol || 0, g: variaUF(lo, u) })), disp = dispPts.filter((x): x is { u: string; vol: number; g: number } => x.vol > 0 && x.g != null), dispFora = dispPts.filter((x) => x.vol > 0 && x.g == null).length;
  const lentes = <div className="lo-lens" role="tablist">{LENSES.filter((x) => (x.k !== "priv" || lo.ans?.ready) && (x.k !== "benef" || ben) && (x.k !== "part" || ciha?.part) && (moreL || x.k === layer || (["vol", "cresc", "hosp", "palco"] as string[]).includes(x.k))).map((x) => <button key={x.k} role="tab" aria-selected={layer === x.k} className={layer === x.k ? "on" : ""} onClick={() => setLayer(x.k)}>{x.ask}</button>)}<button className="lo-lens-more" onClick={() => setMoreL(!moreL)}>{moreL ? "Menos perguntas" : "Mais perguntas"}</button></div>;
  const K = ({ k, b, l, sub }: { k: LayerK; b: string; l: string; sub?: string }) => (
    <button className={`lo-sk ${layer === k ? "on" : ""}`} onClick={() => setLayer(k)}><b>{b}</b>{l}{sub ? <small>{sub}</small> : null}</button>
  );
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Território" sub="Escolha a pergunta. A resposta vem escrita e o mapa muda junto." />
      {lentes}
      <div className="br2-reg" role="tablist" aria-label="Região">{Object.entries(REG).map(([k, [l]]) => <button key={k} role="tab" aria-selected={reg === k} className={reg === k ? "on" : ""} onClick={() => { setReg(k); if (sel) nav.go("mapa"); }}>{l}</button>)}</div>
      <Capa pg="mapa" t={answer} p={<p>Quanto mais {layer === "cresc" ? "intensa a cor (água é alta, laranja é queda), maior a variação de 12 meses contra os 12 anteriores" : `escuro o estado, maior o número de ${unit[layer]}`}.</p>} />
      <TerrPainel ls={ls} lo={lo} nav={nav} sel={sel} escopo={sel ? [sel] : foco} ci={ci} palco={palcoD}
        trials={(sel ? [sel] : foco.length ? foco : ufsAll).reduce((a, u) => a + (data.get(u)?.trial || 0), 0)} foraSUS={sel ? ciha?.by.get(sel)?.part || null : null}
        mapa={<BrazilMap lo={lo} val={val} color={color} show={show} sel={sel} foco={foco} periodo={periodo} ficha={ficha} layer={curta[layer].charAt(0).toUpperCase() + curta[layer].slice(1)} max={max} diverging={layer === "cresc"} onPick={pick} onHosp={(c) => nav.go("hospitais", c)} brilho={brilho} />}
        esquerda={<div className="lo-map-side">
          {!sel || !d ? (
            <>
              {lo.full && disp.length >= 4 && layer !== "hosp" && layer !== "palco" ? <div className="lo-side-tabs" role="tablist"><button role="tab" aria-selected={vista === "lista"} className={vista === "lista" ? "on" : ""} onClick={() => setVista("lista")}>Estado por estado</button><button role="tab" aria-selected={vista === "disp"} className={vista === "disp" ? "on" : ""} onClick={() => setVista("disp")}>Volume × crescimento</button></div> : null}
              {layer === "hosp" && hospReg.length ? <>
                <div className="lo-side-h"><span>{reg === "br" ? "Os hospitais com mais volume" : `${REG[reg][0]}: os hospitais com mais volume`}</span><small>{reg === "br" ? "No Brasil" : "Na região"}, <span {...carimbo("vol", foco)}>{fmtN(lugar(lo, foco).vol)}</span> {lo.fam?.proc} pelo SUS em 12 meses{periodo ? ` · ${periodo}` : ""}</small></div>
                {hospReg.slice(0, 12).map((h, i) => { const ab = abertoDe(h); return (
                  <a key={h.cnes} className="lo-rank" onClick={() => nav.go("hospitais", h.cnes)}>
                    <span className="lo-rank-n">{i + 1}</span><span className="lo-rank-u">{nomeHosp(h.name)}<small>{cidUF(h)}{h.growth != null ? ` · ${pct(h.growth)} em um ano` : ""}{ab ? ` · ${ab === 1 ? "1 edital aberto" : `${ab} editais abertos`}` : ""}</small></span>
                    <span className="lo-rank-bar"><i style={{ width: `${Math.max(3, (h.q12 / hospReg[0].q12) * 100)}%`, background: "linear-gradient(90deg, #1EA8E0, #1FC8B0)" }} /></span>
                    <b>{fmtN(h.q12)}</b>
                  </a>); })}
                <p className="ix-note">Do maior para o menor volume no SUS. Toque num hospital para abrir a ficha completa; no mapa, os que brilham são estes.</p>
                <p className="pk-d"><Descoberta de={[BASE_N.SUS, BASE_N.PNCP]} /></p>
              </> : layer === "palco" && palcoCongs.length ? <>
                <div className="lo-side-h"><span>Congressos dos últimos 24 meses</span><small>com médicos de hospitais {reg === "br" ? "do Brasil" : `da região ${REG[reg][0]}`}, do mais recente ao mais antigo. O mercado {reg === "br" ? "no Brasil" : "da região"}: <span {...carimbo("vol", foco)}>{fmtN(lugar(lo, foco).vol)}</span> {lo.fam?.proc} pelo SUS em 12 meses</small></div>
                {palcoCongs.slice(0, 12).map((c) => (
                  <a key={c.cid} className="lo-rank cg" onClick={() => nav.go("eventos", c.cid)}>
                    <span className="lo-rank-u">{c.cong}<small><Tm>{c.ja ? `edição de ${c.ano}` : `programação de ${c.ano}`}</Tm> · {c.n === 1 ? "1 aula" : `${fmtN(c.n)} aulas`}{palcoTema.length ? " da linha" : ""}</small></span>
                    <b>{c.hosp.size === 1 ? "1 hospital" : `${fmtN(c.hosp.size)} hospitais`}</b>
                  </a>))}
                <p className="ix-note">Ordem de data, sem nota: a Lonora mostra fatos, não indica congresso. Toque num congresso para abrir a ficha; no mapa, os anéis roxos são estes congressos.</p>
                <p className="pk-d"><Descoberta de={[BASE_N.Congressos, BASE_N.CNES, BASE_N.SUS]} /></p>
              </> : vista === "disp" && lo.full && disp.length >= 4 ? <Dispersao pts={disp} nat={natG(lo)} fora={dispFora} proc={lo.fam?.proc || "procedimentos"} onPick={pick} /> : <>
              <div className="lo-side-h"><span>{reg === "br" ? "Estado por estado" : `${REG[reg][0]}, estado por estado`}</span><small>{curta[layer].charAt(0).toUpperCase() + curta[layer].slice(1)}{periodo ? ` · ${periodo}` : ""}</small></div>
              {ranked.slice(0, 12).map((x, i) => (
                <a key={x.u} className="lo-rank" onClick={() => pick(x.u)}>
                  <span className="lo-rank-n">{i + 1}</span><span className="lo-rank-u">{ufName(x.u)}{layer === "cresc" ? <small>de {fmtN(data.get(x.u)?.prev || 0)} para <span {...carimbo("vol", x.u)}>{fmtN(data.get(x.u)?.vol || 0)}</span></small> : null}</span>
                  <span className="lo-rank-bar"><i style={{ width: `${Math.max(3, (Math.abs(x.v) / max) * 100)}%`, background: layer === "cresc" ? (x.v >= 0 ? "#1FC8B0" : "#F59A4A") : "linear-gradient(90deg, #1EA8E0, #8B6CF0)" }} /></span>
                  <b {...(layer === "vol" ? carimbo("vol", x.u) : layer === "cresc" ? carimbo("varia", x.u) : {})}>{show(x.v)}</b>
                </a>
              ))}
              {!ranked.length ? <p className="ix-empty">{reg === "br" ? "Esta pergunta entra no mapa assim que a base da linha for lida." : "Nesta região a pergunta ainda não tem registro. Volte ao Brasil para ver os outros estados."}</p> : null}
              <p className="ix-note">Toque num estado, no mapa ou na lista, para ver o território completo. O número ao lado é {curta[layer]}{periodo ? `, ${periodo}` : ""}.</p>
              </>}
            </>
          ) : (
            <>
              <button className="lo-back" onClick={() => nav.go("mapa")}>← Brasil</button>
              <h2>{ufName(sel)}</h2>
              {(() => { const g = variaUF(lo, sel); const share = d.vol / all; return (
                <Verdict src={["SUS", "Congressos", "PNCP"]}
                  fact={<><b>{parte(share)}</b> do volume nacional{g != null ? <>, <b>{pct(g)}</b> em 12 meses</> : null}; {d.cong ? <>{d.cong} congresso{d.cong === 1 ? "" : "s"} da especialidade nos próximos 12 meses</> : <>nenhum congresso da especialidade com data anunciada</>}{d.open ? <>; {d.open} edita{d.open === 1 ? "l aberto" : "is abertos"}</> : null}{lo.gapUF.has(sel) ? <>. Falta mês no DATASUS ({lo.gapUF.get(sel)!.map(compLabel).join(", ")}): sem comparação até sair</> : null}.</>}
                  means={g != null && g >= Math.max(0.15, natG(lo) + 0.05) && !d.cong ? <>Território crescendo acima do Brasil (que {moveu(natG(lo))}), sem congresso da área com data anunciada.</> : g != null && g >= Math.max(0.15, natG(lo) + 0.05) ? <>Território crescendo acima do Brasil (que {moveu(natG(lo))}), com agenda científica ativa.</> : share >= 0.08 ? <>Território central: peso grande no volume nacional.</> : g != null && g < 0 ? <>Território em retração no SUS.</> : g == null ? <>Crescimento ainda sem base de comparação.</> : <>Território estável.</>}
                  next={<>Veja os hospitais do estado abaixo{d.cong ? " e os congressos que acontecem aqui" : ""}.</>} />
              ); })()}
              <ShareRing v={d.vol / all} label="do volume nacional" sub={`${fmtN(d.vol)} ${lo.fam?.proc} em 12 meses`} size={70} />
              <div className="lo-map-kpis" style={{ marginTop: 10 }}>
                <K k="vol" b={fmtN(d.vol)} l={`${lo.fam?.proc} em 12 meses`} sub={`${doBR(d.vol / all)}${variaUF(lo, sel) != null ? ` · ${pct(variaUF(lo, sel))}` : ""}`} />
                <K k="spec" b={fmtN(d.spec)} l="especialistas no CNES" sub={`${d.hosp} hospitais com produção`} />
                <K k="pncp" b={fmtN(d.pncp)} l="editais públicos" sub={`${d.open} abertos`} />
                <K k="cong" b={fmtN(d.famT)} l={`aulas sobre ${lo.fam?.short.toLowerCase()}`} sub={`em ${d.famC} congresso${d.famC === 1 ? "" : "s"} · ${d.cong} congresso${d.cong === 1 ? "" : "s"} nos próximos 12 meses`} />
                <K k="trial" b={fmtN(d.trial)} l="estudos clínicos" />
                <K k="ins" b={fmtN(d.ins)} l="sinais ativos" />
                {lo.ans?.ready ? <K k="priv" b={fmtN(lo.ans.byUf.get(sel)?.events || 0)} l="internações por planos de saúde" sub={`ANS · ${compLabel(lo.ans.from)} a ${compLabel(lo.ans.to)} · ${parte((lo.ans.byUf.get(sel)?.events || 0) / (lo.ans.events || 1))} do Brasil`} /> : null}
                {declara.get(sel)?.part ? <K k="part" b={fmtN(declara.get(sel)!.part)} l="hospitais da linha que declaram internação particular" sub={`de ${fmtN(declara.get(sel)!.n)} com produção no SUS · cadastro CNES`} /> : null}
                {ciha?.by.get(sel)?.part ? <K k="part" b={`${fmtN(ciha.by.get(sel)!.part)}+`} l="registros particulares da linha em 12 meses" sub="CIHA · mínimo informado pelos hospitais" /> : null}
                {ben?.by.get(sel) ? <K k="benef" b={`${(ben.by.get(sel)! / 1e6).toFixed(ben.by.get(sel)! >= 1e6 ? 1 : 2).replace(".", ",")} mi`} l="pessoas com plano de assistência médica" sub={`ANS · ${ben.period}`} /> : null}
              </div>
              <Pulse lo={lo} uf={sel} compact />
              {mine.length ? <div className="lo-here"><div className="ix-box-h"><span className="lo-spark" />Sinais {emUF(sel)}</div>{mine.slice(0, 4).map((x) => <InsightCard key={x.id} x={x} nav={nav} compact detail />)}</div> : null}
              {variaUF(lo, sel) ? (() => {
                // contribuição de cada hospital para a variação do estado (escala real, não só o %)
                const delta = d.vol - d.prev; if (Math.abs(delta) < Math.max(10, d.prev * 0.01)) return null; // variação mínima não tem "quem puxou"
                const hs = lo.hospitals.filter((h) => h.uf === sel).map((h) => ({ h, dd: h.q12 - h.qprev })).filter((x) => (delta > 0 ? x.dd > 0 : x.dd < 0)).sort((a, b) => (delta > 0 ? b.dd - a.dd : a.dd - b.dd)).slice(0, 4);
                if (!hs.length) return null;
                return <div className="ix-box" style={{ marginTop: 12 }}><div className="ix-box-h">{delta > 0 ? `Quem puxou o crescimento (+${fmtN(delta)} no estado)` : `Onde está a queda (${fmtN(delta)} no estado)`}</div>
                  {hs.map(({ h, dd }) => <a key={h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("hospitais", h.cnes)}><span><b>{h.name}</b><small>{place(h.city, null)} · {dd > 0 ? "+" : ""}{fmtN(dd)} procedimentos</small></span><b>{Math.abs(dd / delta) <= 1 ? parte(dd / delta) : `${dd > 0 ? "+" : ""}${fmtN(dd)}`}</b></a>)}
                  <p className="ix-note">Parte de cada hospital na variação do estado em 12 meses. Quando um hospital sozinho mexeu mais que o estado inteiro (outros andaram ao contrário), aparece o número, não o percentual.</p>
                </div>;
              })() : null}
              {top.length ? <div className="ix-box" style={{ marginTop: 12 }}><div className="ix-box-h">Hospitais do estado</div>{top.map((h) => <a key={h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("hospitais", h.cnes)}><span><b>{h.name}</b><small>{h.city}</small></span><Bar v={h.q12} max={top[0].q12} /><b>{fmtN(h.q12)}</b></a>)}</div> : null}
            </>
          )}
        </div>} />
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

/** Hospital: onde encontrar os especialistas desta conta (palcos passados e futuros). */
function HospitalStages({ ls, lo, h, nav }: { ls: LS; lo: LO; h: Hospital; nav: Nav }) {
  const I = useIntel(ls);
  const ci = useCI(ls, lo);
  const spk = new Set((lo.linksBy.byCnes.get(h.cnes) || []).map((l) => l.person_id));
  if (!spk.size) return null;
  const t = today(), ago24 = new Date(Date.parse(t) - 730 * 864e5).toISOString().slice(0, 10);
  const by = new Map<string, { c: any; p: Set<string>; fam: number }>();
  for (const a of I.talks as unknown as TalkX[]) {
    if (/moderador|coordenador|presidente|debatedor|secret/.test(a.role || "") || !spk.has(a.person_id) || (a.c.start_date || "") < ago24 || (a.c.end_date || a.c.start_date || "") >= t) continue;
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
      <div className="ix-box-h"><Diamante size={18} /> Onde a equipe já falou, e quando o congresso volta</div>
      {rows.slice(0, 6).map(({ nx, ev }) => (
        <a key={nx.c.id} className="ix-li lo-li-when" onClick={() => nav.go("eventos", nx.c.id)}>
          <When status={nx.status} days={nx.daysTo} date={nx.c.start_date} /><b>{nx.c.name}</b>
          <small><span className="tx-past">edição passada, {(ev.c.start_date || "").slice(0, 4)}</span> {ev.p.size} especialista{ev.p.size === 1 ? "" : "s"} deste hospital {ev.p.size === 1 ? "palestrou" : "palestraram"}{ev.fam ? ` (${ev.fam} aula${ev.fam === 1 ? "" : "s"} sobre ${lo.fam?.short.toLowerCase()})` : ""}</small>
        </a>
      ))}
      {!rows.length ? <p className="ix-empty">A equipe palestrou em {past.length} congresso{past.length === 1 ? "" : "s"} realizado{past.length === 1 ? "" : "s"}; a próxima edição de cada um aparece aqui quando for anunciada.</p> : rest > 0 ? <p className="lo-evid">E em mais {rest} congresso{rest === 1 ? "" : "s"} realizado{rest === 1 ? "" : "s"} sem próxima edição anunciada.</p> : null}
      <p className="ix-note">O congresso volta; quem vai falar só se sabe quando sair a programação nova. Fonte: programações públicas e cadastro do CNES.</p>
    </div>
  );
}

/* ───────────── 10. Congressos (fatos das programações — a Lonora não avalia nem recomenda congressos) ───────────── */
export const fmtD = (d?: string | null) => (d && !isNaN(Date.parse(d + "T12:00")) ? new Date(d + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "").replace(" de ", " ") : "data a confirmar");
const dateCell = (x: CI) => x.predicted ? new Date(x.c.start_date! + "T12:00:00").toLocaleDateString("pt-BR", { month: "short", year: "numeric" }).replace(".", "") : fmtD(x.c.start_date);
/** Vitrine do Radar: os próximos congressos com o tema na programação, por DATA (nunca por nota). */
function StrategicStrip({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ci = useCI(ls, lo);
  const list = ci.filter((x) => x.future && (x.daysTo ?? 999) <= 365 && teveTema(x)).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || "")).slice(0, 4);
  if (!list.length) return null;
  return (
    <section className="lo-detect">
      <div className="lo-detect-h"><h2><span><Tm>{list.every((x) => !x.base) ? <>Próximos congressos que já tiveram {lo.fam?.short.toLowerCase()}</> : <>Próximos congressos e {lo.fam?.short.toLowerCase()}</>}</Tm></span></h2><p>Em ordem de data, sem avaliação.</p><button className="lo-more" onClick={() => nav.go("eventos")}>Ver todos →</button></div>
      <div className="lo-cg-grid">
        {list.map((x) => (
          <button key={x.c.id} className="lo-cg" onClick={() => nav.go("eventos", x.c.id)}>
            <div className="lo-cg-top"><span className="lo-cg-date"><b>{dateCell(x)}</b><small>{x.predicted ? "data prevista" : emDias(x.daysTo, x.status === "acontecendo")}</small></span></div>
            <b className="lo-cg-n">{x.c.name}</b>
            <small className="lo-cg-l">{[x.c.city, x.c.state].filter(Boolean).join("/") || "Local a confirmar"}</small>
            <EdBadge x={x} />
            {x.famTalks ? <small className="lo-cg-f"><b>{x.famTalks}</b> aula{x.famTalks === 1 ? "" : "s"} sobre {lo.fam?.short.toLowerCase()}{x.famHosp.length ? <> · palestrantes em <b>{x.famHosp.length}</b> hospita{x.famHosp.length === 1 ? "l" : "is"}</> : null}</small> : null}
          </button>
        ))}
      </div>
    </section>
  );
}



/** Com várias linhas, o boletim abre pela notícia da semana e, embaixo, uma manchete por linha. */
function BulletinIndex({ lo }: { lo: LO }) {
  const { fams, setSel } = useContext(FamCtx);
  const ids = famIds(lo.fam).join(",");
  const [rows, setRows] = useState<{ family: string; edition: number; week_start: string; stats: any; items: any }[] | null>(null);
  useEffect(() => { let on = true; const l = ids.split(","); supa().from("lo_digests").select("family,edition,week_start,stats,items").in("family", l.slice(0, 40)).order("week_start", { ascending: false }).order("family").limit(120).then(({ data }) => { if (!on) return; const m = new Map<string, any>(); for (const d of data || []) if (!m.has(d.family)) m.set(d.family, d); setRows([...m.values()]); }, () => on && setRows([])); return () => { on = false; }; }, [ids]);
  if (!rows) return <Waiting>Abrindo a edição desta semana…</Waiting>;
  const l = rows.map((r) => ({ r, f: fams.find((x) => x.id === r.family), t: r.items?.top?.[0] })).filter((x) => x.f).sort((a, b) => b.r.week_start.localeCompare(a.r.week_start) || (b.r.stats?.ativos || 0) - (a.r.stats?.ativos || 0));
  if (!l.length) return <Instead tone="agua">A próxima edição sai na segunda-feira, depois da leitura completa das fontes.</Instead>;
  const sem = l[0].r.week_start, desta = l.filter((x) => x.r.week_start === sem), soma = (k: string) => desta.reduce((a, x) => a + (x.r.stats?.[k] || 0), 0), ht = (x: any) => (x.cnes ? String(x.title).replace(/^([^:]+)(?=:)/, (n: string) => nomeHosp(n)) : x.title);
  return (
    <>
      <Capa pg="boletim" k={<>Semana de {new Date(sem + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}</>} t={desta[0].t ? <>{ht(desta[0].t)}.</> : <>A semana das suas linhas em uma página.</>} p={desta[0].t ? <p>É a notícia que abre a edição de {desta[0].f!.short.toLowerCase()}. As outras linhas estão logo abaixo.</p> : null}
        list={fatos(soma("novos") ? { k: "Surgiram na semana", v: soma("novos"), u: soma("novos") === 1 ? "sinal novo" : "sinais novos" } : null, { k: "Valendo nesta edição", v: soma("ativos"), u: "sinais", s: `somando ${desta.length} linhas` })} />
      <h2 className="lo-h2">Uma manchete por linha</h2>
      <div className="bo-l">{l.map(({ r, f, t }) => (
        <button key={r.family} onClick={() => setSel([r.family])}><span className="l"><b>{f!.short}</b><small>Edição nº {r.edition}, de {new Date(r.week_start + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}</small></span><span className="m">{t ? ht(t) : "Agenda e mercado da semana"}</span><small className="n">{r.stats?.ativos ? `${fmtN(r.stats.ativos)} ${r.stats.ativos === 1 ? "sinal" : "sinais"} para ler` : "agenda da semana"}</small></button>
      ))}</div>
    </>
  );
}

/* ───────────── 11. Boletim de Inteligência (edição semanal numerada) ───────────── */
export function LoBulletin({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const [i, setI] = useState(0), { prefs } = usePrefs(), meus = prefs?.ufs || [];
  if (!lo.ready) return <Wait lo={lo} />;
  const ed = lo.digests[i], ufDe = new Map(lo.hospitals.map((h) => [h.cnes, h.uf])), meu = (x: any) => meus.length > 0 && meus.includes((x.cnes && ufDe.get(x.cnes)) || x.uf || (x.go?.[0] === "mapa" ? x.go[1] : ""));
  const st = ed?.stats || {};
  const top: Insight[] = (ed?.items?.top || []).map((x: any) => ({ ...x, w: 0, title: x.cnes ? String(x.title).replace(/^([^:]+)(?=:)/, (n: string) => nomeHosp(n)) : x.title })).sort((a: any, b: any) => Number(meu(b)) - Number(meu(a))); // o que é dos estados da pessoa abre a edição
  const nMeus = top.filter(meu).length;
  const cg: { id: string; name: string; start: string; uf: string; famTalks?: number; hosp?: number; status?: string; base?: string | null }[] = ed?.items?.congressos || [];
  const wk = ed ? new Date(ed.week_start + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }) : "";
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Boletim da semana" sub="Toda segunda-feira, a semana em uma página: o que surgiu, o que mudou e os congressos que vêm aí." right={ed ? <button className="lx-xls no-print" onClick={() => window.print()}><span className="lx-kind" style={{ background: "#0a1733" }}>PDF</span>Baixar edição</button> : null} />
      {!ed ? (lo.fam?.members ? <BulletinIndex lo={lo} /> : <div className="ix-box"><Instead tone="agua">A primeira edição desta linha sai na próxima segunda-feira.</Instead></div>) : (
        <>
          {lo.digests.length > 1 ? <div className="lo-lens no-print">{lo.digests.map((d, k) => <button key={d.id} className={k === i ? "on" : ""} onClick={() => setI(k)}>Nº {d.edition} · {new Date(d.week_start + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</button>)}</div> : null}
          <Capa pg="boletim" k={<>Edição nº {ed.edition}, semana de {wk}</>} t={top[0] ? <>{top[0].title}.</> : <>A semana em uma página.</>} p={<p>{st.ativos ? <>{nMeus ? (meus.length === 1 ? "É a notícia do seu estado nesta semana." : "É a notícia dos seus estados nesta semana.") : meus.length ? "É a notícia que abre a semana no Brasil; nos seus estados, nenhum aviso ficou entre os principais." : "É a notícia que abre a semana."} Ao todo, <b>{fmtN(st.ativos)} {st.ativos === 1 ? "sinal" : "sinais"}</b> {st.ativos === 1 ? "valia" : "valiam"} nesta edição{st.novos ? <>, {fmtN(st.novos)} {st.novos === 1 ? "novo" : "novos"}</> : null}.</> : lo.fam?.label}</p>}
            list={fatos({ k: "Produção no SUS", v: st.q12, s: `${lo.fam?.proc} em 12 meses` }, { k: "Hospitais", v: st.hospitais, s: "com produção na linha" }, { k: "Aulas do tema", v: st.palestras_tema, s: "nas programações já lidas" }, { k: "Editais públicos", v: st.editais, s: "da linha na base, abertos e encerrados" })} />
          <h2 className="lo-h2">Os sinais da semana</h2>
          <div className="lo-ins-grid">{top.map((x) => <InsightCard key={x.id} x={x} nav={nav} detail />)}</div>
          {cg.length ? (
            <>
              <h2 className="lo-h2">{cg.some((c) => c.base) ? "Próximos congressos e o tema" : "Próximos congressos com o tema na programação"}</h2>
              <div className="lo-cg-grid">{cg.map((c) => <button key={c.id} className="lo-cg" onClick={() => nav.go("eventos", c.id)}><div className="lo-cg-top"><span className="lo-cg-date"><b>{c.status === "prevista" ? `${new Date(c.start + "T12:00:00").toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }).replace(". de ", "/").replace(".", "")}` : fmtD(c.start)}</b>{c.uf ? <small>{c.uf}</small> : null}</span></div><b className="lo-cg-n">{c.name}</b>{c.famTalks && !c.base ? <small className="lo-cg-f"><b>{c.famTalks}</b> aula{c.famTalks === 1 ? "" : "s"} do tema{c.hosp ? <> · <b>{c.hosp}</b> hospita{c.hosp === 1 ? "l" : "is"} na rede</> : null}</small> : <small className="lo-cg-l">{c.status === "prevista" ? "edição prevista" : "programação em acompanhamento"}</small>}</button>)}</div>
            </>
          ) : null}
          <Src>Edição fechada em {new Date(ed.created_at).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" })}, por regras fixas, sem IA. Os números são a foto daquele dia.</Src>
        </>
      )}
    </div>
  );
}

/* ═════════════ Briefing executivo · recorte por perfil · conclusões ═════════════ */
const printBrief = () => { document.body.classList.add("print-brief"); setTimeout(() => { window.print(); document.body.classList.remove("print-brief"); }, 60); };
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
const FATO_DE: Record<string, string> = { "Volume SUS": "Quanto faz", "Crescimento": "Como evoluiu", "Edital público": "Editais", "Agenda científica no estado": "Congressos no estado" };
/** Lugar do hospital pelo volume do SUS: no país, se for dos 50 maiores; senão, no estado. Só fato da instituição. */
function lugarDe(lo: LO, h: Hospital): { v: string; u: string; s: string } | null {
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
function thesisOf(lo: LO, h: Hospital, pctl?: number, who?: Pessoa[], max = 2, nAula?: number): { t: string; s: SrcK[] } {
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
    const rows = [...by.values()].map((x) => ({ ...x, g: variaUF(lo, x.uf), share: x.q12 / (tot || 1), next: (S.nextByUf.get(x.uf) || []).length }));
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
  const nmOf = new Map(ls.people.map((p) => [p.id, p.name])), gente = (ids: string[]) => ids.filter((id) => nmOf.has(id)).map((id) => ({ id, name: nmOf.get(id)! })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const fut = ci.filter((x) => x.future && teveTema(x) && (x.daysTo ?? 999) <= 365).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
  const futAll = ci.filter((x) => x.future && (x.daysTo ?? 999) <= 365).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
  // a lista mistura os 3 mais próximos no calendário com os que já têm o tema na programação lida (sempre por data)
  const bfRows = [...new Map([...fut.slice(0, 3), ...futAll.slice(0, 3)].map((x) => [x.c.id, x])).values()].sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || "")).slice(0, 5);
  const predUF = new Set(futAll.filter((x) => x.predicted && x.c.state).map((x) => x.c.state as string)), nPred = futAll.filter((x) => x.predicted).length;
  const allPrev = fut.length > 0 && fut.every((x) => !x.base);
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
  const topUF = terr[0], topC = proxAnunciado(futAll) || futAll[0], topT = proxTema(futAll), meuL = lugar(lo, p.ufs), foraU = porQueFora(meuL), semBR = semQuem(lugar(lo));
  const scope = p.ufs.length ? (p.ufs.length <= 3 ? p.ufs.map(ufName).join(", ") : `${p.ufs.length} estados`) : "Brasil";
  const sec = {
    congressos: (
      <section key="c" className="lo-bf-sec s-cong">
        <div className="lo-bf-k">Congressos · próximos 12 meses</div>
        {futAll.length ? <><h3>{futAll.length} congresso{futAll.length === 1 ? "" : "s"} nos próximos 12 meses. {fut.length ? <>Em {fut.length === futAll.length ? "todos" : fut.length === 1 ? "um deles" : `${fut.length} deles`} {allPrev ? "já se falou" : "se fala"} {lo.fam?.members ? "das suas linhas" : `de ${lo.fam?.short.toLowerCase()}`}. </> : null}{topC.predicted ? "O mais próximo tem data prevista" : "O primeiro com data anunciada"}: {short(topC.c.name)}{topC.predicted ? "" : `, ${topC.status === "acontecendo" ? "acontecendo agora" : emDias(topC.daysTo)}`}.{topT && topT !== topC ? <> O primeiro que já teve {lo.fam?.members ? "as suas linhas" : "o tema"}: {short(topT.c.name)}, {topT.predicted ? "previsto para daqui a" : "em"} {topT.daysTo} dias.</> : null}</h3>
          <p className="lo-bf-n2"><Tm>{facts(nPred && nPred < futAll.length ? `${futAll.length - nPred} com data anunciada e ${nPred} ${nPred === 1 ? "previsto" : "previstos"} pelo histórico` : null, fut.some((x) => !x.base) ? "cada um só mostra números depois que publica a própria programação" : null)}</Tm></p></> : <h3>O robô procura as próximas datas todo dia; a última edição de cada marca está em Congressos.</h3>}
        {futAll.length ? <div className="lo-bf-rings">
          {(() => { const pub = futAll.filter((x) => x.base).length; return pub ? <ShareRing size={62} v={pub / futAll.length} label="Com programação desta edição publicada" sub={`${pub} de ${futAll.length} congressos`} /> : null; })()}
          {(() => { const dt = futAll.filter((x) => !x.predicted).length; return dt ? <ShareRing size={62} v={dt / futAll.length} label="Já têm data anunciada" sub={`${dt} de ${futAll.length} congressos`} /> : null; })()}
          {(() => {
            // a relação que só a Lonora faz: palestrantes do tema → hospitais onde atuam (CNES) → peso no SUS (contagem distinta)
            const lidas = fut.map((x) => (x.base ? x : x.ant)).filter(Boolean) as CI[], hs = new Set(lidas.flatMap((x) => x.famHosp)), spk = new Set(lidas.flatMap((x) => x.famPeople));
            const tot = lo.hospitals.reduce((a, h) => a + h.q12, 0), vol = lo.hospitals.filter((h) => hs.has(h.cnes)).reduce((a, h) => a + h.q12, 0);
            return hs.size && tot ? <ShareRing size={62} v={vol / tot} label="Do volume SUS está nos hospitais de quem já falou do tema" sub={`${fmtN(spk.size)} palestrantes · ${fmtN(hs.size)} hospita${hs.size === 1 ? "l" : "is"}`} /> : null;
          })()}
        </div> : null}
        {bfRows.map((x) => (
          <div role="link" tabIndex={0} key={x.c.id} className="lo-bf-row" onClick={() => nav.go("eventos", x.c.id)}>
            <span className="lo-bf-n">{x.predicted ? (x.c.start_date ? `${["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(x.c.start_date.slice(5, 7)) - 1]}` : "prevista") : fmtD(x.c.start_date)}<small>{x.predicted ? "prevista" : x.status === "acontecendo" ? "agora" : emDias(x.daysTo)}</small></span>
            <span><b>{x.c.name}</b><small>{facts(x.c.state ? ufName(x.c.state) : null, x.famTalks ? `${x.famTalks} aula${x.famTalks === 1 ? "" : "s"} ${lo.fam?.members ? (lo.fam.members.length === lo.fams.length ? "das linhas da área" : "das suas linhas") : `sobre ${lo.fam?.short.toLowerCase()}`}` : null, null)}<Base x={x} /></small>{x.famPeople.length ? <small onClick={(e) => e.stopPropagation()}>Quem falou: <Nomes list={gente(x.famPeople)} max={3} go={(id) => nav.go("perfis", id)} />{x.famHosp.length ? <>. {x.famPeople.length === 1 ? "Atende" : "Atendem"} em {hospNomes(lo, x.famHosp)}</> : null}</small> : null}</span>
          </div>
        ))}
        <div className="lo-bf-src">Bases: produção SUS · hospitais e especialistas · programações · <a onClick={() => nav.go("eventos")}>Ver todos os congressos →</a></div>
      </section>
    ),
    contas: (
      <section key="a" className="lo-bf-sec s-acc">
        <div className="lo-bf-k">Hospitais · {scope}</div>
        {contas[0] ? <h3>{contas[0].h.name} é o que mais faz: {decap1(motivo(lo, contas[0]))}.</h3> : <h3>Amplie os estados: nestes estados o SUS ainda não registrou {proc} no período.</h3>}
        {contas.length ? <div className="lo-bf-rings">
          <ShareRing size={62} v={contas.reduce((x, r) => x + r.h.q12, 0) / Math.max(1, recV)} label={`${contas.length} hospitais no volume ${doLugar(p.ufs)}`} sub={`${fmtN(contas.reduce((x, r) => x + r.h.q12, 0))} ${proc}`} />
          <ShareRing size={62} v={contas.filter((r) => (lo.linksBy.byCnes.get(r.h.cnes) || []).length).length / contas.length} label="Com especialistas que palestram" sub={`${contas.filter((r) => (lo.linksBy.byCnes.get(r.h.cnes) || []).length).length} de ${contas.length} hospitais`} />
        </div> : null}
        {contas.map((r) => { const th = thesisOf(lo, r.h, pctl(r.h.q12), Q.daConta(r.h.cnes)); return (
          <a key={r.h.cnes} className="lo-bf-row" onClick={() => nav.go("hospitais", r.h.cnes)}>
            <span className="lo-bf-n" {...carimbo("hosp_vol", r.h.cnes)}>{fmtN(r.h.q12)}<small>em 12 meses</small></span>
            <span><b>{r.h.name}</b><small>{r.h.city}/{r.h.uf} · {th.t}</small></span>
          </a>
        ); })}
        <div className="lo-bf-src">Bases: produção SUS · cadastro CNES · compras públicas · congressos · <a onClick={() => nav.go("hospitais")}>Ver todos os hospitais →</a></div>
      </section>
    ),
    territorio: (
      <section key="t" className="lo-bf-sec s-ter">
        <div className="lo-bf-k">Território · onde o mercado se move</div>
        {topUF ? <h3>{p.ufs.length ? (terr.length > 1 ? topUF.g ? <>Entre os seus estados, {oUF(topUF.uf)} {topUF.g! >= 0 ? "é o que mais cresce" : "é o que menos cai"}: {pct(topUF.g!)} em 12 meses</> : <>Nos seus estados, nenhum volume mudou além da oscilação normal em um ano</> : <>{OUF(topUF.uf)}: {pct(topUF.g!)} em 12 meses{topUF.g! < 0 ? `, enquanto o Brasil ${moveu(T.g || 0)}` : ""}</>) : topUF.g! > 0 ? <>{OUF(topUF.uf)} é onde {proc} mais crescem entre os estados de peso: {pct(topUF.g!)} em 12 meses</> : <>Estados de peso em queda: {oUF(topUF.uf)} tem a menor ({pct(topUF.g!)})</>}{topUF.next ? `, com ${topUF.next} congresso${topUF.next === 1 ? "" : "s"} da especialidade com data anunciada` : predUF.has(topUF.uf) ? ", com congresso previsto pelo histórico da marca" : ", sem congresso com data anunciada"}.</h3> : <h3>Série de 24 meses ainda incompleta para comparar estados.</h3>}
        {foraU ? <p className="lo-bf-n2">{foraU}</p> : null}
        <div className="lo-bf-rings">
          <ShareRing size={62} v={p.ufs.length ? recV / (T.tot || 1) : terr.reduce((a, r) => a + r.share, 0)} label={p.ufs.length ? `${p.ufs.length === 1 ? "O seu estado" : "Os seus estados"} no volume do Brasil` : "Os 3 estados no volume do Brasil"} sub={`${fmtN(p.ufs.length ? recV : terr.reduce((a, r) => a + r.q12, 0))} ${proc}`} />
          {p.ufs.length && lo.peopleBR.n ? <ShareRing size={62} v={recSpec / lo.peopleBR.n} label={`Especialistas · ${scope}`} sub={`${fmtN(recSpec)} de ${fmtN(lo.peopleBR.n)} no Brasil`} /> : <ShareRing size={62} v={T.rows.filter((r) => r.g != null && r.g > 0).length / Math.max(1, T.rows.filter((r) => r.g != null).length)} label="Estados que cresceram" sub={`${T.rows.filter((r) => r.g != null && r.g > 0).length} de ${T.rows.filter((r) => r.g != null).length} com base de comparação`} />}
        </div>
        {terr.map((r) => (
          <a key={r.uf} className="lo-bf-row" onClick={() => nav.go("mapa", r.uf)}>
            <span className={`lo-bf-n ${r.g! >= 0 ? "up" : "down"}`}>{pct(r.g!)}<small>12 meses</small></span>
            <span><b>{ufName(r.uf)}</b><small>{fmtN(r.q12)} {proc} · {parte(r.share)} do volume nacional · {r.next ? `${r.next} congresso${r.next === 1 ? "" : "s"} em 12 meses` : predUF.has(r.uf) ? "congresso previsto pelo histórico da marca" : "sem data anunciada no estado"}</small></span>
          </a>
        ))}
        {ref.length ? <div className="lo-bf-sub-k">Referência nacional · maiores altas</div> : null}
        {ref.map((r) => (
          <a key={r.uf} className="lo-bf-row ref" onClick={() => nav.go("mapa", r.uf)}>
            <span className={`lo-bf-n ${r.g! >= 0 ? "up" : "down"}`}>{pct(r.g!)}<small>12 meses</small></span>
            <span><b>{ufName(r.uf)}</b><small>{fmtN(r.q12)} {proc} · {parte(r.share)} do volume nacional</small></span>
          </a>
        ))}
        {lo.ans?.ready ? (() => { const a = lo.ans!; const mineE = p.ufs.length ? p.ufs.reduce((x, u) => x + (a.byUf.get(u)?.events || 0), 0) : a.events; return (
          <a className="lo-bf-row ref" onClick={() => nav.go("mapa")}>
            <span className="lo-bf-n">{fmtN(mineE)}<small>planos de saúde</small></span>
            <span><b>Planos de saúde {noLugar(p.ufs)}</b><small>internações com {proc} pagas por planos, {compLabel(a.from)} a {compLabel(a.to)} · ANS</small></span>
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
      <header className="fo-top lo-bf-head">
        <h1>Resumo para a diretoria</h1>
        <div className="fo-tr"><Congelar ls={ls} lo={lo} nav={nav} /><button className="fo-bt" onClick={printBrief}>Exportar PDF</button><FamPicker /></div>
        <p>{!lo.fam?.members ? lo.fam?.label : lo.fam.members.length === lo.fams.length ? `Todas as linhas de ${AREA_META[ls.area].label.toLowerCase()}` : `${lo.fam.members.length} linhas`} · {scope} · {date}{ed ? ` · edição ${ed}` : ""}. Congressos, hospitais e território em uma página, para {PERFIS[p.perfil].l.toLowerCase()}.</p>
      </header>
      <Capa pg="briefing"
        t={lo.noSus ? <>{lo.fam?.short} não tem código próprio no SUS. A leitura desta linha vem dos congressos e da ciência.</> : lo.soAmb ? <>{lo.fam?.short} é feito no ambulatório, sem internação. O volume por unidade está em Hospitais; aqui, os congressos da linha.</> : <>{maiu(noLugar(p.ufs))}, o SUS pagou <b className="p" {...carimbo("vol", p.ufs)}>{fmtN(p.ufs.length ? recV : T.tot)} {proc}</b> em 12 meses{T.g != null ? (p.ufs.length ? <>{meuL.g != null ? (soDe(meuL) ? <>. {maiu(soDe(meuL))}, o volume <b className={tomG(meuL.g)} {...carimbo("varia", p.ufs)}>{moveu(meuL.g)}</b> em um ano</> : <>, volume que <b className={tomG(meuL.g)} {...carimbo("varia", p.ufs)}>{moveu(meuL.g)}</b> em um ano</>) : null}. No Brasil{semBR ? `, ${semBR}` : ""}, <b className={tomG(T.g)} {...carimbo("varia")}>{moveu(T.g)}</b></> : <>, volume que <b className={tomG(T.g)} {...carimbo("varia")}>{moveu(T.g)}</b> em um ano{semBR ? `, ${semBR}` : ""}</>) : null}.{topUF && topUF.g! > 0 && (!p.ufs.length || terr.length > 1) ? <> {OUF(topUF.uf)} é onde mais cresce, entre os {p.ufs.length ? "seus estados" : "estados de maior volume"}: <b className="a">{pct(topUF.g!)}</b>.</> : null}</>}
        list={fatos(
          topC ? { k: topC.predicted ? "Próximo congresso previsto" : "Próximo com data marcada", v: topC.daysTo || "agora", u: topC.daysTo ? (topC.daysTo === 1 ? "dia" : "dias") : undefined, s: short(topC.c.name) + (topC.predicted ? ", data prevista" : ""), go: () => nav.go("eventos", topC.c.id) } : null,
          contas[0] ? { k: "Hospital que mais faz", n: carimbo("hosp_vol", contas[0].h.cnes), v: contas[0].h.q12, u: "procedimentos", s: `${contas[0].h.name}, em 12 meses pelo SUS`, go: () => nav.go("hospitais", contas[0].h.cnes) } : null,
          recR ? { k: "Pagos pelo SUS", v: brlShort(recR), s: `12 meses até ${compLabel(lo.hospitals[0]?.ref_comp)}; reembolso, não faturamento` } : null,
          lo.ans?.ready && ansR ? { k: "Pagos por planos", v: brlShort(ansR), s: `${compLabel(lo.ans.from)} a ${compLabel(lo.ans.to)}, ANS` } : null)} />
      <LinesStrip ls={ls} nav={nav} />
      <div className="lo-bf-grid">{PERFIS[p.perfil].order.filter((k) => !(lo.noSus || lo.soAmb) || k === "congressos").map((k) => sec[k])}</div>
      {lo.noSus ? <Instead act={{ l: "Ver ciência da linha", go: () => nav.go("ciencia") }}>O SUS não tem código próprio para {(lo.fam?.short || "").toLowerCase()}: hospitais e território não se medem nesta linha. O retrato dela está nos congressos e nas {fmtN(lo.works.length)} publicações com autor no Brasil.</Instead> : null}
      <p className="lo-bf-foot">Como a Lonora chega a essas conclusões: <a onClick={() => nav.go("metodo")}>método, bases e limites →</a></p>
      <Src>Fatos de bases públicas oficiais (SIH/SUS, CNES, PNCP, programações científicas, OpenAlex, ClinicalTrials.gov), cruzados por regras fixas e auditáveis. Hospitais em ordem de volume; congressos e pessoas, só fatos.</Src>
    </div>
  );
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

/** Método: como a Lonora chega às conclusões (rigor e limites, por escrito). */
export function LoMethod({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  return (
    <div className="page fade-in lo-method">
      <Head ls={ls} lo={lo} title="Como a Lonora chega às conclusões" sub="Bases públicas oficiais, regras fixas e auditáveis, método exposto. Sem inteligência artificial nas conclusões." />
      <Capa t={<>Toda conclusão da Lonora nasce de <b className="p">base pública oficial</b>, passa por <b className="r">regra fixa</b> e chega com <b className="a">fonte e data</b>.</>} p={<p>Quem confere o número chega ao mesmo resultado. Aqui está, por escrito, de onde vem cada dado, como as bases se encontram e onde elas param.</p>} list={[{ k: "Fato", v: "Oficial", s: "publicado pela fonte, com data" }, { k: "Projeção", v: "95%", s: "de confiança na faixa provável" }, { k: "Estimativa", v: "Piso", s: "valor mínimo ou categoria aproximada" }, { k: "Pessoas", v: "Sem nota", s: "médico nunca recebe posição nem avaliação" }]} />
      <div className="lo-method-grid">
        <section><h3>De onde vêm os dados</h3><p><b>Produção SUS</b> (SIH/DATASUS): procedimentos aprovados por hospital e mês. <b>CNES</b>: habilitações, equipamentos, leitos e especialistas de cada estabelecimento. <b>ANS · D-TISS</b>: internações pagas por planos de saúde, por município do hospital, com a mesma lista de procedimentos (tabela TUSS) de cada linha; só 12 meses fechados e completos. <b>PNCP</b>: editais e preços homologados de órgãos públicos, sem nome de fornecedor na tela (o CNPJ do fornecedor fica em tabela privada, só para mostrar a cada cliente a própria participação). <b>Programações científicas</b> publicadas pelos congressos. <b>OpenAlex</b> e <b>ClinicalTrials.gov</b>: ciência e estudos clínicos com centro no Brasil.</p></section>
        <section><h3>Como as bases se encontram</h3><p>Palestrante → hospital: nome e especialidade iguais aos do cadastro público, candidato único no país (na dúvida, não liga). {ACERTO} Hospital → mercado: volume SUS da linha de produto. Congresso → mercado: soma do volume dos hospitais onde atuam os palestrantes.</p></section>
        <section><h3>Congressos e ordem dos hospitais</h3><p><b>Congressos</b>: a Lonora não avalia, não classifica nem recomenda congressos. Mostra só fatos das programações públicas (tamanho, aulas do tema, hospitais onde os palestrantes atuam e o volume do SUS deles, peso do estado), sempre dizendo de qual edição é a programação usada. <b>Ordem dos hospitais</b>: sempre a mesma, em toda tela, do maior para o menor volume no SUS em 12 meses. Crescimento, edital e agenda aparecem ao lado, como fato. Não há nota nem índice de hospital, congresso ou pessoa.</p></section>
        <section><h3>Fato, projeção e estimativa</h3><p>A Lonora mostra três tipos de número, sempre com selo: <b>Fato</b> (dado oficial publicado pela fonte, com data), <b>Projeção</b> (tendência calculada sobre a série oficial, com faixa provável de 95% de confiança; o resultado real pode ficar fora da faixa) e <b>Estimativa</b> (valor mínimo observado, como a cirurgia particular informada à CIHA, ou categoria aproximada, como uma NCM que junta duas linhas). Projeção e estimativa nunca são apresentadas como fato, e números de fontes diferentes não são somados.</p></section>
        <section><h3>Curadoria humana</h3><p>A tecnologia lê as bases e a inteligência artificial ajuda a localizar programações. Pessoas da equipe Lonora pesquisam, conferem e corrigem: nomes repetidos, congressos duvidosos, programações difíceis de ler. Os números e as conclusões seguem regras fixas, sem inteligência artificial. {GOV} define os critérios e supervisiona a curadoria.</p></section>
        <section><h3>Como a projeção é feita</h3><p>Sempre rotuladas como projeção. Tendência por mínimos quadrados com correção de sazonalidade (36 meses ou mais) e faixa de previsão de 95% (inclui a incerteza da própria tendência). Supõem que a tendência continue; não preveem mudanças de política.</p></section>
        <section><h3>Quando atualiza</h3><p>Compras públicas todo dia; produção SUS, cadastro e ciência toda semana; planos de saúde (ANS) todo mês; agenda e programações de congressos todo dia. Cada número mostra a data de referência.</p></section>
        <section><h3>Onde os dados param</h3><p>O SUS não mostra o mercado privado; a saúde suplementar (ANS) cobre os planos de saúde, não o particular pago do próprio bolso, e chega com alguns meses de atraso. Participação nos editais: só para a própria empresa, contra o mercado somado. Programações dependem do que cada congresso publica. Conteúdo informativo de inteligência a partir de dados públicos: não é recomendação comercial; as decisões são do usuário.</p></section>
      </div>
    </div>
  );
}

/* ═════════════ Ficha de visita (uma conta, uma página, imprimível e legível no celular) ═════════════ */
export function LoVisit({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const S = useSignals(ls, lo);
  const Q = useQuem(ls, lo, useIntel(ls).talks as any); // a mesma conta da página do hospital: só quem deu aula
  const h = lo.hospitals.find((x) => x.cnes === nav.sel) || null;
  if (!lo.ready) return <Wait lo={lo} />;
  if (!h) return <div className="page fade-in"><div className="lo-empty"><b>Este hospital não tem produção nas linhas escolhidas agora.</b><span><a onClick={() => openRecorte()}>Trocar as linhas</a> · <a onClick={() => nav.go("hospitais")}>Ver os hospitais destas linhas →</a></span></div></div>;
  const qs = lo.hospitals.map((x) => x.q12).filter((x) => x > 0).sort((a, b) => a - b);
  const pc = qs.length ? qs.filter((x) => x < h.q12).length / qs.length : 0;
  const spk = Q.daConta(h.cnes), th = thesisOf(lo, h, pc, undefined, 2, spk.length);
  const f = hospFacts(lo, h.cnes);
  const cap = lo.capOf.get(h.cnes);
  const eq = Object.values(cap?.equip || {}).filter((e) => equipOf(lo.fam).re.test(e.d));
  const ppl = lo.peopleOf.get(h.cnes);
  const lug = lugarDe(lo, h), sc = S.score(h);
  const t = today();
  const atas = f.buys.filter((b) => b.valid_until && b.valid_until >= t).sort((a, b) => (a.valid_until || "").localeCompare(b.valid_until || ""));
  const recent = f.buys.filter((b) => !isOpen(b)).sort((a, b) => (b.published_at || "").localeCompare(a.published_at || "")).slice(0, 3);
  const date = new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
  const dd = (d?: string | null) => (d ? new Date(d.length === 10 ? d + "T12:00" : d).toLocaleDateString("pt-BR") : "sem data");
  // pontos de conferência: só fatos que valem confirmar pessoalmente (nunca sugestão de compra)
  const check: string[] = [];
  if (f.open[0]) check.push(`Edital de ${f.open[0].orgao_name || "órgão público"} com item da linha, prazo até ${dd(f.open[0].closes_at)}.`);
  if (atas[0]) check.push(`Ata de registro de preços com vigência estimada até ${dd(atas[0].valid_until)}.`);
  if (h.growth != null && Math.abs(h.growth) >= 0.2) check.push(`Volume no SUS ${h.growth > 0 ? "subiu" : "caiu"} ${pct(Math.abs(h.growth)).replace("+", "")} em 12 meses: entender o que mudou no serviço.`);
  if (f.habs.length && !eq.length) check.push(`Habilitado no CNES para a linha, sem equipamento de ${equipOf(lo.fam).label} cadastrado.`);
  if (f.trials[0]) check.push(`Centro de estudo clínico ativo: ${f.trials[0].title.slice(0, 90)}${f.trials[0].title.length > 90 ? "…" : ""}`);
  const print = () => { document.body.classList.add("print-visit"); setTimeout(() => { window.print(); document.body.classList.remove("print-visit"); }, 60); };
  return (
    <div className="page fade-in lo-visit">
      <div className="lo-visit-bar no-print">
        <button className="lo-btn-ghost" onClick={() => nav.go("hospitais", h.cnes)}>‹ Voltar ao hospital</button>
        <span>Uma página com o essencial do hospital, para imprimir ou enviar.</span>
        <button className="lo-btn" onClick={print}>Imprimir ou salvar em PDF</button>
      </div>
      <article className="lo-visit-sheet">
        <header className="lo-vs-h">
          <div className="lo-vs-brand"><Marca h={24} /><em>Ficha do hospital · {lo.fam?.label} · {date}</em></div>
          <h1>{h.name}</h1>
          <p>{[h.city && `${h.city}/${h.uf}`, h.est?.kind, `CNES ${h.cnes}`, h.est?.cnpj ? `CNPJ ${h.est.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")}` : null].filter(Boolean).join(" · ")}</p>
          {h.est?.legal_name && h.est.legal_name !== h.name ? <p className="lo-vs-dim">Razão social: {h.est.legal_name}</p> : null}
        </header>
        <section className="lo-vs-thesis"><Diamante size={16} /><div><em>O hospital em uma linha</em><b>{th.t}.</b></div>{lug ? <span className="lo-vs-ix">Pelo volume no SUS<b>{lug.v}</b><small>{lug.u}</small></span> : null}</section>
        <section className="lo-vs-kpis">
          <span><b>{fmtN(h.q12)}</b>{lo.fam?.proc} no SUS · 12 meses até {compLabel(h.ref_comp)}</span>
          <span><b className={!h.growth ? "" : h.growth > 0 ? "lo-up" : "lo-down"}>{pct(h.growth)}</b>contra os 12 meses anteriores</span>
          <span><b>{brl(h.v12)}</b>pago pelo SUS · 12 meses até {compLabel(h.ref_comp)}</span>
          {h.endo12 > 0 ? <span><b>{parte(h.endo12 / Math.max(1, h.q12))}</b>por via endovascular</span> : <span><b>{parte(pc)}</b>dos hospitais do SUS têm volume menor</span>}
        </section>
        {(() => { const cf = [...check.slice(0, 3), ...(f.buys.length ? [] : ["Quem centraliza a compra desta linha: o próprio hospital, a mantenedora ou a rede?"])]; return cf.length ? <section className="lo-vs-check"><h3>O que confirmar na visita</h3><ol>{cf.map((c, i) => <li key={i}>{c}</li>)}</ol></section> : null; })()}
        <div className="lo-vs-grid">
          <section>
            <h3>Estrutura · CNES {cap ? compLabel(cap.comp) : ""}</h3>
            <ul>
              <li><b>Leitos</b>{cap?.beds?.total ? `${fmtN(cap.beds.total)} (${fmtN(cap.beds.sus || 0)} SUS · ${fmtN(cap.beds.uti || 0)} UTI)` : "não informado"}</li>
              {f.habs.length ? <li><b>Habilitação da linha</b>{f.habs.map((x) => capF(x.d)).join(" · ")}</li> : null}
              <li><b>Equipamento-chave</b>{eq.length ? eq.map((e) => `${e.n} ${capF(e.d)}`).join(" · ") : `confirmar com o hospital: ${equipOf(lo.fam).label} não consta no cadastro`}</li>
            </ul>
          </section>
          <section>
            <h3>Equipe · CNES</h3>
            <ul>
              <li><b>Especialistas da área</b>{ppl?.n ? `${fmtN(ppl.n)}${ppl.n_sus ? ` (${fmtN(ppl.n_sus)} atendem SUS)` : ""}` : "confirmar com o hospital"}</li>
              {spk.length ? <li><b>Já deram aula em congresso</b>{spk.length === 1 ? "1 médico" : `${fmtN(spk.length)} médicos`} da equipe</li> : null}
            </ul>
            <p className="lo-vs-dim">Ficha impressa sem nomes de pessoas. Os nomes, com a fonte, ficam no hospital, dentro da Lonora.</p>
          </section>
          <section>
            <h3>Compras públicas · PNCP</h3>
            {f.open.map((b) => <p key={b.id} className="lo-vs-li"><span className="lo-pill ok">Aberto</span>{b.orgao_name || b.unit_name} · prazo {dd(b.closes_at)}{itemsValue(b) ? ` · itens da linha ${brl(itemsValue(b))} estimados` : ""}</p>)}
            {atas.slice(0, 2).map((b) => <p key={b.id} className="lo-vs-li"><span className="lo-pill">Ata</span>{b.orgao_name || b.unit_name} · vigência estimada até {dd(b.valid_until)}</p>)}
            {recent.map((b) => <p key={b.id} className="lo-vs-li"><span className="lo-pill">{dd(b.published_at)}</span>{(b.title || "").slice(0, 110)}</p>)}
            {!f.buys.length ? <p className="lo-vs-dim">Nenhum edital de {lo.fam?.device} com o CNPJ deste hospital no portal público nos últimos 2 anos. O dado aberto não mostra por qual caminho ele compra: vale perguntar.</p> : null}
          </section>
          <section>
            <h3>Agenda e ciência</h3>
            {sc.next.slice(0, 3).map((c) => <p key={c.id} className="lo-vs-li"><span className="lo-pill">{c.start_date ? new Date(c.start_date + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).replace(/\./g, "").replace(/ de /g, " ") : "a confirmar"}</span>{c.name}{c.city ? ` · ${c.city}` : ""}</p>)}
            {!sc.next.length ? <p className="lo-vs-dim">Sem data anunciada {emUF(h.uf)}: ver a agenda nacional em Congressos.</p> : null}
            {f.trials.slice(0, 2).map((x) => <p key={x.id} className="lo-vs-li"><span className="lo-pill">Estudo</span>{x.title.slice(0, 100)}{x.title.length > 100 ? "…" : ""}</p>)}
          </section>
        </div>
        <footer className="lo-vs-f">Fontes: SIH/SUS (produção até {compLabel(h.ref_comp)}), CNES, PNCP, ClinicalTrials.gov e programações públicas de congressos. Fatos públicos, sem nota de pessoas. Conteúdo informativo, não é recomendação comercial. Gerado pela Lonora em {date}.</footer>
      </article>
    </div>
  );
}

/* ═════════════ O que mudou (alertas dentro da Lonora) ═════════════ */
type Ended = { id: string; title: string; tone: Tone; k: string; kl: string; last_seen: string; ended_at: string | null; go: [string, string?] | null; cnes: string | null };
export function LoAlerts({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ins = useInsights(ls, lo);
  const { list: sigo } = useAcompanho(ls.area), { prefs } = usePrefs(), meus = prefs?.ufs || [];
  const [onde, setOnde] = useState<"meus" | "br">("meus"), [abre, setAbre] = useState(false);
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
  const so = onde === "meus" && meus.length > 0, ufDe = new Map(lo.hospitals.map((h) => [h.cnes, h.uf])), dentro = (u?: string | null) => !so || (!!u && meus.includes(u));
  // aviso de um hospital segue o estado dele; congresso vale para todo o país, porque atrai gente de todo lugar
  const naTela = (x: { cnes?: string | null; uf?: string | null; tone?: string }) => (x.cnes ? dentro(ufDe.get(x.cnes) || x.uf) : x.tone === "agenda" || !x.uf || dentro(x.uf));
  const born = ins.filter((x) => (x.first_seen || "") > from && naTela(x));
  const newC = ls.congresses.filter((c) => c.status !== "descartado" && (c.first_seen_at || "") > from && (c.first_seen_at || "") > bootEnd && (c.start_date || "") >= t).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  const futIds = new Map(ls.congresses.filter((c) => (c.end_date || c.start_date || "") >= t).map((c) => [c.id, c]));
  const progIds = [...new Set(((ls as any).files || []).filter((f: any) => futIds.has(f.congress_id) && ls.gradeIds.has(f.congress_id) && (f.captured_at || "") > from && (f.captured_at || "") > bootEnd).map((f: any) => f.congress_id as string))].map((id) => futIds.get(id as string)!).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  const newB = semRepub(lo.buys).filter((b) => (b.published_at || "") > from && dentro(b.uf)).sort((a, b) => (b.published_at || "").localeCompare(a.published_at || ""));
  const atas = lo.buys.filter((b) => dentro(b.uf) && b.valid_until && b.valid_until >= t && b.valid_until <= in60).sort((a, b) => (a.valid_until || "").localeCompare(b.valid_until || ""));
  // o que mudou em cada hospital e congresso que a pessoa acompanha (escolha guardada só no navegador dela)
  const mineH = new Set(sigo.filter((s) => s.k === "hospital").map((s) => s.id)), mineC = new Set(sigo.filter((s) => s.k === "congresso").map((s) => s.id));
  const onList = [
    ...born.filter((x) => (x.cnes && mineH.has(x.cnes)) || (x.go[0] === "eventos" && x.go[1] && mineC.has(x.go[1]))).map((x) => ({ id: "s" + x.id, tag: "Novo", t: x.title, s: `${x.k} ${x.kl}`, go: () => nav.go(x.go[0], x.go[1]) })),
    ...newB.filter((b) => lo.hospitals.some((h) => mineH.has(h.cnes) && lo.buysOf(h).some((y) => y.id === b.id))).map((b) => ({ id: "b" + b.id, tag: "Edital novo", t: b.orgao_name || "Órgão público", s: `publicado em ${new Date(b.published_at!).toLocaleDateString("pt-BR")}${b.closes_at ? ` · prazo ${new Date(b.closes_at).toLocaleDateString("pt-BR")}` : ""}`, go: () => nav.go("compras") })),
    ...progIds.filter((c) => mineC.has(c.id)).map((c) => ({ id: "p" + c.id, tag: "Programação nova publicada", t: c.name, s: `programação desta edição · ${fmtRange(c.start_date, c.end_date)}`, go: () => nav.go("eventos", c.id) })),
  ];
  // linha do tempo: tudo o que aconteceu na janela, por data (cada fato com a sua fonte)
  type Ev = { id: string; at: string; c: string; tag: string; t: string; s: string; go: () => void };
  const progAt = new Map<string, string>(); for (const f of ((ls as any).files || []) as any[]) if (futIds.has(f.congress_id) && ls.gradeIds.has(f.congress_id) && (f.captured_at || "") > from && (f.captured_at || "") > bootEnd) progAt.set(f.congress_id, f.captured_at > (progAt.get(f.congress_id) || "") ? f.captured_at : progAt.get(f.congress_id)!);
  const evs: Ev[] = [
    ...born.map((x) => ({ id: "s" + x.id, at: x.first_seen || "", c: "aqua", tag: `Novo · ${TONE[x.tone]?.l}`, t: x.title, s: frase1(x.body) || `${diasK(x.k)} ${x.kl}`, go: () => nav.go(x.go[0], x.go[1]) })), // a segunda linha explica (quem, onde, quando), nunca repete o título
    ...newC.map((c) => ({ id: "c" + c.id, at: c.first_seen_at || "", c: "lav", tag: "Congresso anunciado", t: c.name, s: `${fmtRange(c.start_date, c.end_date)}${c.city ? ` · ${c.city}` : ""}`, go: () => nav.go("eventos", c.id) })),
    ...progIds.map((c) => ({ id: "p" + c.id, at: progAt.get(c.id) || "", c: "lav", tag: "Programação nova publicada", t: c.name, s: `programação desta edição · ${fmtRange(c.start_date, c.end_date)}`, go: () => nav.go("eventos", c.id) })),
    ...newB.map((b) => ({ id: "n" + b.id, at: b.published_at || "", c: "steel", tag: "Edital publicado", t: b.orgao_name || "Órgão público", s: `${b.city ? `${b.city}/${b.uf}` : b.uf || ""}${itemsValue(b) ? ` · ${brl(itemsValue(b))} em itens da linha` : ""}${oQue(b) ? ` · ${oQue(b)}` : ""}`, go: () => nav.go("compras") })),
  ].filter((e) => e.at).sort((x, y) => y.at.localeCompare(x.at));
  // o que deixou de valer não é notícia: vai para o fim, fechado, com o motivo
  const saiu = ended.map((x) => ({ id: "e" + x.id, t: x.title.split(": ")[0], s: fimDe(x.id), go: () => { if (x.go) nav.go(x.go[0], x.go[1]); } }));
  // por quem: o mesmo hospital, órgão ou congresso aparece uma vez, com tudo o que aconteceu nele (antes eram 115 linhas soltas)
  const quem = (e: Ev) => (e.tag === "Edital publicado" || e.id[0] === "s" ? e.t.split(": ")[0] : e.t);
  const grupos = [...evs.reduce((m, e) => { const k = quem(e); (m.get(k) || m.set(k, []).get(k)!).push(e); return m; }, new Map<string, Ev[]>())].map(([n, l]) => ({ n, l, d: l.some((e) => e.id[0] === "s"), dois: new Set(l.map((e) => e.tag.split(" ")[0])).size > 1 }));
  const dia = (d: string) => { const x = new Date(d.slice(0, 10) + "T12:00"), diff = Math.round((Date.parse(t + "T12:00") - x.getTime()) / 864e5); return diff <= 0 ? "Hoje" : diff === 1 ? "Ontem" : x.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", ""); };
  const resto = (e: Ev) => (e.t.includes(": ") && e.id[0] === "s" ? cap1(e.t.slice(e.t.indexOf(": ") + 2)) : e.id[0] === "n" ? "Edital publicado" : e.tag);
  const visG = abre ? grupos : grupos.slice(0, 8);
  // o que vem aí: prazos, atas e congressos dos próximos dias (não é mudança; é agenda)
  const in30 = new Date(Date.parse(t + "T12:00:00Z") + 30 * 864e5).toISOString().slice(0, 10);
  const soon = [
    ...lo.buys.filter((b) => isBid(b) && dentro(b.uf) && b.closes_at && b.closes_at.slice(0, 10) <= in30).map((b) => ({ id: "x" + b.id, d: b.closes_at!.slice(0, 10), c: "steel", tag: "Prazo de edital", t: b.orgao_name || "Órgão público", s: oQue(b), go: () => nav.go("compras") })),
    ...atas.map((b) => ({ id: "a" + b.id, d: b.valid_until!.slice(0, 10), c: "steel", tag: "Ata de preços vence", t: b.orgao_name || "Órgão público", s: oQue(b), go: () => nav.go("compras") })),
  ].sort((x, y) => x.d.localeCompare(y.d)).slice(0, 6);
  soon.push(...ls.congresses.filter((c) => c.status !== "descartado" && (c.start_date || "") >= t).sort((a, b) => a.start_date!.localeCompare(b.start_date!)).slice(0, 3).map((c) => ({ id: "g" + c.id, d: c.start_date!, c: "lav", tag: "Congresso", t: c.name, s: [c.city, c.state].filter(Boolean).join("/"), go: () => nav.go("eventos", c.id) })));
  soon.sort((x, y) => x.d.localeCompare(y.d)); // o prazo mais curto primeiro, seja edital, ata ou congresso
  const nS = born.length, nB = newB.length, nC = new Set([...newC, ...progIds].map((c) => c.id)).size, vale = ins.filter(naTela).length;
  const total = nS + ended.length + nB + nC, lugar = so ? noLugar(meus) : "no Brasil";
  const since2 = win === "visita" && since ? `desde a sua última visita, ${new Date(since).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}` : `nos últimos ${win} dias`;
  return (
    <div className="page fade-in lo-al">
      <Head ls={ls} lo={lo} title="O que mudou" sub={<>O que surgiu {lugar} {since2}. Congresso vale para o país todo.</>}
        right={<><div className="seg"><button className={win === "30" ? "on" : ""} onClick={() => setWin("30")}>30 dias</button><button className={win === "7" ? "on" : ""} onClick={() => setWin("7")}>7 dias</button>{since ? <button className={win === "visita" ? "on" : ""} onClick={() => setWin("visita")}>Desde a última visita</button> : null}</div>{meus.length ? <div className="seg"><button className={onde === "meus" ? "on" : ""} onClick={() => setOnde("meus")}>{meus.length === 1 ? "Seu estado" : "Seus estados"}</button><button className={onde === "br" ? "on" : ""} onClick={() => setOnde("br")}>Brasil</button></div> : null}</>} />
      <Capa pg="alertas" t={total ? <>{(() => { const parts = [nS ? <Fragment key="s"><b>{fmtN(nS)}</b> novidade{nS === 1 ? "" : "s"} na sua linha</Fragment> : null, nB ? <Fragment key="b"><b>{fmtN(nB)}</b> edita{nB === 1 ? "l foi publicado" : "is foram publicados"}</Fragment> : null, nC ? <Fragment key="c"><b>{fmtN(nC)}</b> congresso{nC === 1 ? "" : "s"} {progIds.length ? (newC.length ? (nC === 1 ? "anunciou data ou programação nova" : "anunciaram data ou programação nova") : nC === 1 ? "publicou a programação nova" : "publicaram a programação nova") : nC === 1 ? "anunciou data" : "anunciaram data"}</Fragment> : null, !nS && !nB && !nC ? <Fragment key="e"><b>{fmtN(ended.length)}</b> aviso{ended.length === 1 ? " saiu" : "s saíram"} da lista</Fragment> : null].filter(Boolean); return parts.map((x, i) => <Fragment key={i}>{i ? (i === parts.length - 1 ? " e " : ", ") : ""}{x}</Fragment>); })()}.</> : <>As fontes foram conferidas e seguem iguais {since2}. O que está valendo e o que vem aí estão abaixo.</>}
        list={fatos((() => { const n = newB.filter(isBid).length; return n ? { k: "Ainda com prazo", v: n, u: n === 1 ? "edital" : "editais", s: "entre os publicados no período", go: () => nav.go("compras") } : null; })(), onList.length ? { k: "No que você acompanha", v: onList.length, u: onList.length === 1 ? "novidade" : "novidades" } : null, ended.length ? { k: "Saíram da lista", v: ended.length, u: ended.length === 1 ? "aviso" : "avisos" } : null, { k: "Valendo hoje", v: vale, u: vale === 1 ? "sinal" : "sinais", go: () => nav.go("descobertas") })} fio={false} />
      <div className="lo-al-cols">
        <section className="lo-al-tl">
          {onList.length ? <><div className="lo-al-h">No que você acompanha</div><div className="al-g sigo">{[...onList.reduce((m, x) => { (m.get(x.t) || m.set(x.t, []).get(x.t)!).push(x); return m; }, new Map<string, typeof onList>())].slice(0, 6).map(([n, l]) => <article key={n}><header><Brilho size={16} /><b>{n}</b></header>{l.slice(0, 3).map((x) => <button key={x.id} onClick={x.go}><time>{x.tag}</time><span>{x.s}</span></button>)}{l.length > 3 ? <p>e mais {l.length - 3}</p> : null}</article>)}</div></> : null}
          <div className="lo-al-h">Quem se mexeu<small>do mais recente para o mais antigo</small></div>
          {grupos.length ? <div className="al-g">{visG.map((g) => (
            <article key={g.n}><header>{g.d ? <Diamante size={17} /> : <Check size={16} />}<b>{g.n}</b></header>
              {g.l.slice(0, 3).map((e) => <button key={e.id} onClick={e.go}><time>{dia(e.at)}</time><span>{resto(e)}<small>{e.s}</small></span></button>)}
              {g.l.length > 3 ? <p>e mais {g.l.length - 3} no período</p> : null}
            </article>
          ))}{grupos.length > 8 ? <button className="ps-mais" onClick={() => setAbre(!abre)}>{abre ? "Mostrar menos" : `Ver os outros ${grupos.length - 8}`}</button> : null}</div>
          : <div className="lo-al-calm"><span className="lo-al-orb" /><b>Fontes conferidas, sem mudança {lugar} {since2}.</b><small>A Lonora confere todo dia. Quando algo mudar, aparece aqui com data e fonte.</small>{so ? <button className="lo-btn" onClick={() => setOnde("br")}>Ver o Brasil inteiro</button> : null}</div>}
          {saiu.length ? <details className="lo-al-fim"><summary>{saiu.length === 1 ? "Um aviso saiu da lista" : `${saiu.length} avisos saíram da lista`}<small>e por quê</small></summary>{saiu.map((e) => <button key={e.id} onClick={e.go}><b>{e.t}</b><small>{e.s}</small></button>)}</details> : null}
        </section>
        <aside className="lo-al-next">
          <div className="lo-al-h">O que vem aí<small>{so ? "nos seus estados, pela data" : "pela data"}</small></div>
          {soon.length ? soon.map((x) => { const n = Math.round((Date.parse(x.d + "T12:00") - Date.parse(t + "T12:00")) / 864e5); return (
            <button key={x.id} className={`lo-al-nx c-${x.c}`} onClick={x.go}><span className="lo-al-when"><b>{n <= 0 ? "hoje" : n === 1 ? "amanhã" : n}</b>{n > 1 ? <small>dias</small> : null}</span><span><em>{x.tag}</em><b>{x.t}</b><small>{facts(new Date(x.d + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", ""), x.s)}</small></span></button>
          ); }) : <p className="lo-al-empty">Os próximos prazos e congressos estão a mais de 30 dias. A agenda completa fica em Congressos.</p>}
        </aside>
      </div>
      <Src>A lista é refeita a cada nova leitura das bases, com a mesma regra das outras telas. Edital entra pela data de publicação no portal oficial; congresso, pelo dia em que foi localizado.</Src>
    </div>
  );
}
