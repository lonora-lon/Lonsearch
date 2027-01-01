"use client";
/**
 * Personal — a página de uma pessoa só. Junta o recorte (linhas, estados), a carteira, a lista salva e o que ela mais abre,
 * e cruza com SUS, CNES, congressos, editais, planos e ciência. Tudo por regra, sem IA:
 *  1. a leitura do dia em um parágrafo · 2. o que tem prazo ou mudou · 3. as contas dela, uma por linha
 *  4. palco × contas (quem da equipe de cada conta fala em cada congresso) · 5. o que explica a mudança · quem paga
 *  6. palco, artigos e estudos na mesma linha do tempo · preços · 7. o resumo pronto para levar.
 * Congresso só como fato e por data: nunca nota, ordem de valor ou "vá".
 * Todo número traz quem, o quê, quando e o caminho direto (components/Quem.tsx); nomes de A a Z, só com a aula pública.
 */
import { Descoberta, BASE_N, Diamante, Check } from "../Selo";
import { Tm } from "../Tempo";
import { Desde } from "../Mudou";
import { Uso } from "../Folha";
import { useAmb, ondeLeu } from "../Ambulatorio";
import { Encontros, type Ligado } from "../Encontros";
import { Marca } from "../Brand";
import React, { useEffect, useMemo, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { type LO, type Hospital, compLabel, brl, pct, isOpen, isCred, itemsValue, pagos, moveu, p1, n1, arred } from "../lonora";
import { useSignals, useCI, useTerritory, hospFacts, LineChart, projectOLS, nextComps, Onboarding, MyShare, Src, Wait, motivo } from "./Lonora";
import { priceGroups, bidVsMarket } from "../insights";
import { aulas, temaPorId, temaPorAno, lugar, soDe, semQuem, porQueFora, proxAnunciado, proxTema, aulasCom, carimbo, MIN_AULAS, MIN_CONG } from "../livro";
import { passou, variacao } from "@/lib/intel/firme";
import { edYear, edWait, edWhere, teveTema, type CI } from "../congressIntel";
import { usePayerFlags, useBenef, useCiha } from "../payers";
import { usePrefs, type Prefs } from "../prefs";
import { ordena, ANEIS, andar } from "@/lib/intel/ordemPerfil";
import { SaveBtn, useMe } from "../me";
import { useAcompanho } from "../acompanho";
import { EXAMPLES } from "./Intel";
import { GUARDA_CLIENTE } from "@/lib/guarda";
import { today } from "../ui";
import { readAll } from "@/lib/supa";
import { UF_NAMES, noLugar, doLugar, maiu, emUF, temaDaLinha } from "@/lib/intel/themes";
import { Guia } from "../Guia";
import { Nature } from "../Nature";
import { Num, Thread, Wave, facts } from "../Live";
import { FamPicker, openRecorte } from "../FamPicker";
import { readUsage, mostOpened } from "../usage";
import { AREA_META } from "./Home";
import { Encontro } from "../Gem";
import { Vivo } from "../Vivo";
import { useQuem, Gente, Nomes, Edital, nomes } from "../Quem";
import { PalcoHero, Tiles, Linha24, Fatias, Regua, Junta, type NoPalco, type Tile } from "./PersonalTopo";
import { safeHref } from "../ui";
import { THEMES } from "@/lib/intel/themes";
import { Fios } from "../Fios";
import "./personal.css";
import { NF } from "../../lib/intel/nf";

const f = (n: number) => NF.format(Math.round(n));
export const s1 = (n: number, one: string, many: string) => `${f(n)} ${n === 1 ? one : many}`;
const DAY = 864e5;
const until = (iso: string, t: string) => Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(t)) / DAY);
export const inDays = (n: number) => (n <= 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`);
export const short = (n: string) => n.split(/\s[–—-]\s/)[0].trim();
const ufN = (u?: string | null) => (u ? UF_NAMES[u] || u : "");
const listE = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
const ST: Record<string, string> = { alvo: "alvo", negociacao: "em negociação", ativa: "conta ativa" };
type Acc = { h: Hospital; why: string; mine: boolean };
type Att = { id: string; a?: string; por?: string; k: string; tone: "roxo" | "agua" | "pisc" | "lar"; n: React.ReactNode; u: string; t: string; w: string; go: () => void; txt: string; p: number; d?: React.ReactNode };

/** próximo congresso em uma linha: quando, onde, quem já se sabe e quando sai a programação. Ordem por data, sem indicação. */
export function Linha({ x, tema, go, quem, perfil }: { quem?: { id: string; name: string }[]; perfil?: (id: string) => void; x: Pick<CI, "c" | "daysTo" | "predicted" | "base" | "famTalks" | "famPeople">; tema: string; go: () => void }) {
  const d = x.c.start_date || "", mes = new Date(d + "T12:00").toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""), n = x.daysTo;
  const y = x.c.start_date?.slice(0, 4);
  const base = !x.base ? "Aguardando programação" : x.famTalks ? `${aulasCom(x.famTalks, x.famPeople.length, tema)}, na programação já publicada` : `Nenhuma aula ${tema} na programação publicada`;
  return <div className="ps-lw"><button className="ps-ln" onClick={go}><span className="d"><b>{x.predicted ? mes : d.slice(8, 10)}</b><small>{x.predicted ? y : `${mes} ${y}`}</small></span><span className="n"><b>{x.c.name}</b><small>{[x.c.city, x.c.state].filter(Boolean).join("/") || "Local a confirmar"}</small><small className="q">{x.famTalks && x.famPeople.length > x.famTalks ? <>{base.slice(0, base.indexOf(" em ") + 4)}<span {...carimbo("cg_tema", x.c.id)}><Tm>{base.slice(base.indexOf(" em ") + 4)}</Tm></span></> : <span {...(x.famTalks ? carimbo("cg_tema", x.c.id) : {})}><Tm>{base}</Tm></span>}</small></span><em>{x.predicted ? "Data prevista" : n == null ? "" : n <= 0 ? "Acontecendo" : n === 1 ? "Amanhã" : `Em ${n} dias`}</em><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg></button>{quem?.length ? <p><Nomes list={quem} go={perfil} max={4} /></p> : null}</div>;
}
/** ícone fino de cada linha da capa */
export const Pt = ({ k }: { k: string }) => <svg viewBox="0 0 24 24" aria-hidden="true">{k === "m" || k === "n" ? <><path d="M3 20h18" /><path d="M4 16l5-5 4 3 7-8" /></> : k === "c" ? <><path d="M5 21V6l7-3 7 3v15M3 21h18" /><path d="M12 8v5M9.5 10.5h5M10 21v-4h4v4" /></> : k === "p" ? <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" /></> : <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>}</svg>;
/** três fios (palco, hospital, mercado) correm separados e se encontram onde o médico atende: a luz só nasce ali */
/** `cel` + `resumo`: no celular a parte vem fechada, já com a resposta escrita; um toque abre o detalhe. Nada some, e a página fica curta. */
export function Sec({ t, s, more, children, className = "", cel, resumo, sl }: { /** d = descoberta (duas ou mais bases cruzadas) · c = dado de fonte oficial */ sl?: "d" | "c"; t: React.ReactNode; s?: React.ReactNode; more?: { l: string; go: () => void }; children: React.ReactNode; className?: string; cel?: boolean; resumo?: string }) {
  const [ab, setAb] = useState(false), dobra = !!cel && !!resumo;
  if (dobra && !ab) return <section className={`ps-sec ps-db ${className}`}><button onClick={() => setAb(true)} aria-expanded={false}><span><h2>{sl === "d" ? <Diamante size={19} /> : sl === "c" ? <Check size={18} /> : null}<Tm>{t}</Tm></h2><p><Tm>{resumo}</Tm></p></span><i aria-hidden="true" /></button></section>;
  return <section className={`ps-sec ${className}`}><header><div><h2>{sl === "d" ? <Diamante size={21} /> : sl === "c" ? <Check size={20} /> : null}<Tm>{t}</Tm></h2>{s ? <p><Tm>{s}</Tm></p> : null}</div>{dobra ? <button className="ps-more" onClick={() => setAb(false)}>Fechar</button> : more ? <button className="ps-more" onClick={more.go}>{more.l}<Go /></button> : null}</header>{children}{dobra && more ? <button className="ps-more fim" onClick={more.go}>{more.l}<Go /></button> : null}</section>;
}
export const Go = () => <svg className="go" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;

/** hospital × bases: onde cada um aparece, de uma vez. O ponto cheio é registro encontrado; o vazado diz que a base não traz nada daquele hospital */
type Cel = { b: string; v: string; x?: string; q?: boolean; n?: { "data-n": string } };
function Quadro({ linhas, n, mais, aberto, abre }: { linhas: { cnes: string; nome: string; lugar: string; c: Cel[] }[]; n: number; mais: boolean; aberto: string; abre: (cnes: string) => void }) {
  const vazia = new Set((linhas[0]?.c || []).filter((_, k) => linhas.every((h) => !h.c[k].v)).map((x) => x.b)); // base que não traz nada de nenhum deles não ocupa coluna
  const lim = (h: (typeof linhas)[number]) => ({ ...h, c: h.c.filter((x) => !vazia.has(x.b)) }), l = (mais || linhas.length <= n + 1 ? linhas : linhas.slice(0, n)).map(lim); if (!l.length) return null;
  return <div className="qd" style={{ ["--k" as any]: l[0].c.length }} role="table" aria-label="Hospitais e bases em que aparecem">
    <div className="qd-h" role="row"><span role="columnheader">Hospital</span>{l[0].c.map((x) => <span key={x.b} role="columnheader">{x.b}</span>)}</div>
    {l.map((h) => { const tem = h.c.filter((x) => x.v).length; return <button key={h.cnes} role="row" className={aberto === h.cnes ? "on" : ""} aria-expanded={aberto === h.cnes} onClick={() => abre(h.cnes)}>
      <span role="cell" className="nm"><b>{h.nome}</b><small>{h.lugar}<i> · em {tem} de {h.c.length} bases</i></small></span>
      {h.c.map((x) => <span key={x.b} role="cell" className={`${x.v ? "s" : "v"} ${x.q ? "q" : ""}`} aria-label={x.v ? undefined : `${x.b}: sem registro`}><i aria-hidden="true" /><em>{x.b}</em>{x.v ? <b {...x.n}>{x.v}</b> : null}{x.x ? <small>{x.x}</small> : null}</span>)}
    </button>; })}
  </div>;
}

/** Cada número com o próprio anel ao lado: antes eram quatro arcos concêntricos e não dava para saber qual era de quem (24/12/2026). */
export function Rings({ list }: { list: { v: number; l: string; s: string; c: string; n?: { "data-n": string } }[] }) {
  const [on, setOn] = useState(false); useEffect(() => { const t = setTimeout(() => setOn(true), 80); return () => clearTimeout(t); }, []);
  const [hot, setHot] = useState<number | null>(null), C27 = 2 * Math.PI * 27;
  if (!list.length) return null;
  return (
    <div className="ps-rings">
      <ul>{list.map((x, i) => <li key={x.l} style={{ ["--c" as any]: x.c, ["--v" as any]: on ? Math.min(1, x.v) : 0 }} onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(null)} className={hot === null || hot === i ? "" : "dim"}><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" className="tr" /><circle cx="32" cy="32" r="27" className="fl" strokeDasharray={`${on ? Math.max(0.012, Math.min(1, x.v)) * C27 : 0} ${C27}`} transform="rotate(-90 32 32)" /><circle cx="32" cy="32" r="27" className="gl" pathLength={100} style={{ animationDuration: `${9 + i * 3}s` }} /></svg><b {...x.n}>{x.v > 0 && x.v < 0.0005 ? "<0,1" : <Num v={arred(x.v * 100, 1)} dig={1} />}%</b><span><Tm>{x.l}</Tm><small>{x.s}</small></span></li>)}</ul>
    </div>
  );
}

type Card = { k: string; rot: string; big?: React.ReactNode; tom: string; cap: React.ReactNode; chip?: React.ReactNode; viz?: React.ReactNode; det?: React.ReactNode; pe?: React.ReactNode };
/** linha de 24 meses, traço fino, ponto no último mês */
function Spark({ v }: { v: number[] }) {
  const n = v.length; if (n < 3 || !v.some((x) => x > 0)) return null;
  const mx = Math.max(...v), mn = Math.min(...v.filter((x) => x > 0), mx), W = 240, H = 56, y = (x: number) => H - 6 - ((x - mn) / Math.max(1, mx - mn)) * (H - 14), pts = v.map((x, i) => [(i / (n - 1)) * W, y(x)] as const);
  const d = pts.map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(1)},${b.toFixed(1)}`).join(" ");
  return <svg className="hj-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="hjsp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".16" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs><path d={`${d} L${W},${H} L0,${H} Z`} fill="url(#hjsp)" /><path d={d} className="ln" /><circle cx={pts[n - 1][0]} cy={pts[n - 1][1]} r="3" /><line x1="0" x2={W} y1={H - .5} y2={H - .5} className="ax" /><text x="0" y={H - 2} className="lb" /></svg>;
}
function Anel({ v }: { v: number }) { const C = 2 * Math.PI * 22; return <span className="hj-anel-w"><svg className="hj-anel" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="22" className="tr" /><circle cx="28" cy="28" r="22" className="fl" style={{ strokeDasharray: `${C * Math.min(1, v)} ${C}` }} /></svg><b aria-hidden="true">{p1(v)}%</b></span>; }
function Barra({ v }: { v: number }) { return <div className="hj-barra" aria-hidden="true"><i style={{ width: `${Math.max(2, Math.min(100, v * 100))}%` }} /></div>; }
/** prazos dos editais abertos nos próximos 30 dias: um ponto por edital */
function Prazos({ d }: { d: number[] }) { const l = d.filter((x) => x >= 0 && x <= 30); if (!l.length) return null; return <div className="hj-prazo" aria-hidden="true"><span>{l.map((x, i) => <i key={i} style={{ left: `${(x / 30) * 100}%` }} />)}</span><small><b>hoje</b><b>15 dias</b><b>30 dias</b></small></div>; }

/** Pergunte à base: a dúvida do dia, sem procurar tela por tela */
export function Pergunte({ area, go, linha, uf, ano }: { area: string; go: (q: string) => void; /** a linha e um estado da pessoa: os exemplos falam do mercado dela */ linha?: string; uf?: string; /** último ano com aula da linha lida: a pergunta de exemplo sempre tem resposta */ ano?: string }) {
  const [q, setQ] = useState(""), ex0 = EXAMPLES[area]; if (!ex0) return null;
  const Y = new Date().getFullYear(), ex = linha ? { ph: `Ex.: quem fala de ${linha}${uf ? ` ${emUF(uf)}` : ""}?`, list: [`Quem fala de ${linha}?`, `Aulas sobre ${linha}${ano ? ` em ${ano}` : ""}`, `Congressos em ${Y + 1}${uf ? ` ${emUF(uf)}` : ""}`] } : ex0;
  return (
    <form className="ps-ask" onSubmit={(e) => { e.preventDefault(); if (q.trim().length > 2) go(q.trim()); }}>
      <label><Encontro size={22} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Pergunte à base. ${ex.ph}`} aria-label="Pergunte à base" /></label><button type="submit" disabled={q.trim().length < 3}>Perguntar</button>
      <div>{ex.list.slice(0, 3).map((x) => <button key={x} type="button" onClick={() => go(x)}>{x}</button>)}</div>
    </form>
  );
}
/** O que a pessoa acompanha: um fato por hospital ou congresso. A escolha fica só no navegador dela */
function Sigo({ lo, ci, S, nav, area, theme }: { lo: LO; ci: CI[]; S: ReturnType<typeof useSignals>; nav: Nav; area: string; theme: string }) {
  const { list, toggle } = useAcompanho(area), by = new Map(lo.hospitals.map((h) => [h.cnes, h]));
  if (!list.length) return <p className="ps-sg0"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.200" /><path d="M10 6.800v6.400M6.800 10h6.400" /></svg><span><b>Acompanhe o que importa para você.</b> Um toque em um hospital ou congresso e ele passa a abrir esta página.</span><button onClick={() => nav.go("palco")}>Escolher hospital</button><button onClick={() => nav.go("eventos")}>Escolher congresso</button></p>;
  return (
    <Sec t="Você acompanha" s="O que vale saber hoje de cada um. Esta lista fica guardada só neste navegador." more={{ l: "O que mudou neles", go: () => nav.go("alertas") }}>
      <div className="ps-sg">{list.slice(0, 9).map((x) => {
        const h = x.k === "hospital" ? by.get(x.id) : null, c = x.k === "congresso" ? ci.find((y) => y.c.id === x.id) : null;
        const fato = h ? (h.q12 ? motivo(lo, { h, ...S.score(h) }) : "Sem registro destas linhas no SUS em 12 meses") : c ? `${c.status === "acontecendo" ? "Acontecendo agora" : c.future ? `Em ${s1(c.daysTo ?? 0, "dia", "dias")}` : "Já aconteceu"}. ${c.famTalks ? `${s1(c.famTalks, "aula", "aulas")} ${theme} ${edWhere(c)}` : c.base ? `Sem aula ${theme} ${edWhere(c)}` : c.future ? "Aguardando programação" : "Programação em pesquisa"}` : "Fora das linhas que você está vendo agora";
        return <article key={x.k + x.id}><button onClick={() => nav.go(x.k === "hospital" ? "hospitais" : "eventos", x.id)}><small>{x.k === "hospital" ? facts("Hospital", h ? [h.city, h.uf].filter(Boolean).join("/") : null) : "Congresso"}</small><b>{h?.name || (c ? short(c.c.name) : x.l.split(" · ")[0])}</b><span><Tm>{fato}{/[.!]$/.test(fato) ? "" : "."}</Tm></span></button><button className="x" title="Deixar de acompanhar" aria-label={`Deixar de acompanhar ${x.l}`} onClick={() => toggle(x.k, x.id, x.l)}>×</button></article>;
      })}</div>
    </Sec>
  );
}

export function LoPersonal({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const S = useSignals(ls, lo), ci = useCI(ls, lo), T = useTerritory(lo, S);
  const Q = useQuem(ls, lo, S.I.talks as any), perfil = (id: string) => nav.go(THEMES[ls.area] ? "perfis" : "medicos", id);
  const { me, saved } = useMe();
  const { prefs, loaded, save } = usePrefs();
  const client = me?.role === "cliente";
  const [book, setBook] = useState<{ cnes: string; status: string }[]>([]);
  const [port, setPort] = useState<number | null>(null);
  useEffect(() => {
    if (!GUARDA_CLIENTE || !client) return; let on = true;
    const ask = (action: string) => fetch("/api/priv", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) }).then((r) => r.json()).catch(() => ({}));
    ask("accounts_list").then((j) => on && setBook(j.results || [])); ask("portfolio_list").then((j) => on && setPort((j.results || []).length));
    return () => { on = false; };
  }, [client]);
  const flags = usePayerFlags(), benef = useBenef(), ciha = useCiha(lo, true), amb = useAmb(lo, !!lo.soAmb);
  const [opened] = useState(() => readUsage(ls.area));

  const p: Prefs = prefs || { perfil: "marketing", ufs: [] };
  const ufs = p.ufs, inT = (u?: string | null) => !ufs.length || (!!u && ufs.includes(u));
  const t = today();

  /* contas dela: carteira → lista salva → as que mais abre → maiores volumes do recorte (sempre dizendo de onde veio) */
  const accs = useMemo<Acc[]>(() => {
    const by = new Map(lo.hospitals.map((h) => [h.cnes, h])), out = new Map<string, Acc>();
    const add = (cnes: string, why: string, mine: boolean) => { const h = by.get(cnes); if (h && !out.has(cnes) && out.size < 8) out.set(cnes, { h, why, mine }); };
    for (const b of book) if (ST[b.status]) add(b.cnes, ST[b.status], true);
    for (const s of saved) if (s.kind === "hospital") add(s.ref, "na sua lista", true);
    if (GUARDA_CLIENTE) for (const id of mostOpened(opened.h).slice(0, 4)) if (out.size < 8) add(id, "você abre com frequência", true);
    if (out.size < 5) for (const h of lo.hospitals.filter((h) => inT(h.uf) && h.q12 > 0).sort((a, b) => b.q12 - a.q12).slice(0, 12)) if (out.size < 6) add(h.cnes, ufs.length ? (ufs.length === 1 ? "entre os maiores volumes do estado" : "entre os maiores volumes dos seus estados") : "entre os maiores volumes do país", false);
    return [...out.values()];
  }, [lo.hospitals, book, saved, opened, ufs.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const ids = accs.map((a) => a.h.cnes).join();
  const own = accs.filter((a) => a.mine).length;

  /* série mensal só das contas dela */
  const months = lo.comps.slice(-24);
  const janela12 = months.length >= 24 ? `${compLabel(months[12])} a ${compLabel(months[23])}` : "os últimos 12 meses";
  const [ser, setSer] = useState<Map<string, number[]> | null>(null);
  useEffect(() => {
    if (!ids || !months.length) return; let on = true;
    const codes = lo.procs.filter((x) => x.include).map((x) => x.code); if (!codes.length) return;
    readAll<{ cnes: string; comp: string; qty: number }>("lo_sus_production", "cnes,comp,qty", (q: any) => q.in("cnes", ids.split(",")).in("proc", codes) /* AUDIT-OK: até 8 contas e códigos do recorte */.gte("comp", months[0])).then((rows) => {
      if (!on) return; const m = new Map(ids.split(",").map((c) => [c, months.map(() => 0)]));
      for (const r of rows) { const i = months.indexOf(r.comp); if (i >= 0) m.get(r.cnes)![i] += Number(r.qty) || 0; }
      setSer(m);
    }).catch(() => {});
    return () => { on = false; };
  }, [ids, months[0], lo.procs.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const D = useMemo(() => {
  if (!lo.ready) return null;
    const rows = T.rows.filter((r) => inT(r.uf)), vol = rows.reduce((a, r) => a + r.q12, 0);
    const Lg = lugar(lo, ufs), g = Lg.g, so = soDe(Lg);
    // série do recorte
    const byM = new Map<string, number>(); for (const m of lo.month) if (inT(m.uf) && !(Lg.fora.length && Lg.comp.length && lo.gapUF.has(m.uf || ""))) byM.set(m.comp, (byM.get(m.comp) || 0) + Number(m.qty || 0));
    const v = months.map((c) => byM.get(c) || 0), hole = ufs.some((u) => lo.gapUF.has(u));
    const pr = v.length >= 12 && !hole && v.reduce((a, b) => a + b, 0) >= 120 ? projectOLS(v, 6) : null;
    // o que explica a mudança: acréscimo e queda por hospital, em procedimentos
    const mov = lo.full ? lo.hospitals.filter((h) => inT(h.uf) && !lo.gapUF.has(h.uf || "") && (h.q12 || h.qprev)).map((h) => ({ h, d: h.q12 - h.qprev })) : [];
    const up = mov.filter((x) => x.d > 0).sort((a, b) => b.d - a.d).slice(0, 4), down = mov.filter((x) => x.d < 0).sort((a, b) => a.d - b.d).slice(0, 4);
    const net = mov.reduce((a, x) => a + x.d, 0);
    // congressos: data anunciada ou prevista, até 13 meses
    const fut = ci.filter((x) => x.future && (x.daysTo ?? 999) <= 400).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
    const team = new Map(accs.map((a) => [a.h.cnes, new Set((lo.linksBy.byCnes.get(a.h.cnes) || []).map((l) => l.person_id))]));
    const cell = (cnes: string, x: CI) => { const tm = team.get(cnes); return tm ? { n: x.people.filter((q) => tm.has(q)).length, k: x.famPeople.filter((q) => tm.has(q)).length } : { n: 0, k: 0 }; };
    const based = [...new Map(fut.map((x) => (x.base ? x : x.ant)).filter((x): x is CI => !!x).map((x) => [x.c.id, x])).values()], volta = new Map(fut.filter((x) => !x.base && x.ant).map((x) => [x.ant!.c.id, x])); // no palco entra a edição que tem programação, com o nome e o ano dela; a próxima só diz quando volta
    // poucas contas dela no palco: completa com os hospitais do recorte que mais levam equipe aos próximos congressos
    const extra: Acc[] = [];
    if (accs.filter((a) => based.some((x) => cell(a.h.cnes, x).n)).length < 6) {
      const mineSet = new Set(accs.map((a) => a.h.cnes)), ppl = new Set(based.flatMap((x) => x.people));
      const cand = lo.hospitals.filter((h) => inT(h.uf) && h.q12 > 0 && !mineSet.has(h.cnes)).map((h) => ({ h, n: (lo.linksBy.byCnes.get(h.cnes) || []).filter((l) => ppl.has(l.person_id)).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || b.h.q12 - a.h.q12);
      for (const x of cand.slice(0, 6 - accs.filter((a) => based.some((y) => cell(a.h.cnes, y).n)).length)) { extra.push({ h: x.h, why: "do recorte", mine: false }); team.set(x.h.cnes, new Set((lo.linksBy.byCnes.get(x.h.cnes) || []).map((l) => l.person_id))); }
    }
    const mAll = [...accs, ...extra];
    const cols = based.filter((x) => mAll.some((a) => cell(a.h.cnes, x).n)).slice(0, 6);
    const accCols = based.filter((x) => accs.some((a) => cell(a.h.cnes, x).n));
    // palco, artigos e estudos por ano
    const les = aulas(S.I.talks), agg = temaPorAno(S.I.talks, lo.fam);
    const Y = Number(t.slice(0, 4)), years = Array.from({ length: 5 }, (_, i) => String(Y - 4 + i));
    const stage = years.map((y) => { const o = agg.get(y); return o && o.aulas >= MIN_AULAS ? o.share * 100 : null; });
    // só se afirma tendência entre anos com 3 ou mais congressos lidos: com menos, o que mudou foi a amostra
    const firme = years.map((y, i) => (stage[i] != null && agg.get(y)!.cong >= MIN_CONG ? stage[i] : null));
    const sci = years.map((y) => lo.works.filter((w) => String(w.year) === y).length || null);
    // o mesmo critério da página Ciência: vale a situação no registro, não a data prometida de término
    const vivoT = (s?: string | null) => /RECRUITING|NOT_YET|ENROLLING|ACTIVE/i.test(s || "") && !/COMPLETED/.test(s || "");
    const tri = years.map((y) => lo.trials.filter((x) => x.start_date && x.start_date.slice(0, 4) <= y && (vivoT(x.status) || (y !== years[years.length - 1] && !!x.completion_date && x.completion_date.slice(0, 4) >= y))).length || null);
    return { volta, les: les.length, rows, vol, g, so, fora: porQueFora(Lg, !!Lg.comp.length), compN: so ? listE(Lg.comp.map(ufN)) : "", v, pr, up, down, net, movers: mov.length, fut, team, cell, cols, accCols, extra, years, stage, firme, sci, tri, groups: priceGroups(lo) };
  }, [lo, T, ci, S.I, ids, ufs.join(), ls.congresses]); // eslint-disable-line react-hooks/exhaustive-deps

  /* mudança de ritmo: 3 meses mais recentes × os mesmos 3 do ano anterior */
  const pace = (cnes: string) => { const v = ser?.get(cnes); if (!v || v.length < 24) return null; const h = accs.find((a) => a.h.cnes === cnes)?.h; if (lo.gapUF.has(h?.uf || "")) return null; const a = v.slice(-3).reduce((x, y) => x + y, 0), b = v.slice(9, 12).reduce((x, y) => x + y, 0); const g = b >= 40 ? variacao(a, b, lo.fam) : null; return g ? { a, b, g } : null; }; // só quando passa da oscilação normal

  const [copied, setCopied] = useState(false), [mais, setMais] = useState(false), [contaAb, setContaAb] = useState(""), curta = typeof window !== "undefined" && window.innerWidth <= 640 ? 3 : 8; // no celular, três contas e o resto a um toque
  if (!lo.ready || !D) return <Wait lo={lo} />;

  const fam = lo.fam, proc = fam?.proc || "procedimentos", theme = fam?.members ? "das suas linhas" : `sobre ${fam?.short.toLowerCase()}`;
  const scope = !ufs.length ? "Brasil" : ufs.length <= 3 ? listE(ufs.map(ufN)) : `${ufs.length} estados`;
  const inScope = maiu(noLugar(ufs));
  const share = D.vol ? accs.filter((a) => inT(a.h.uf)).reduce((x, a) => x + a.h.q12, 0) / D.vol : 0;
  const palco = accs.filter((a) => Q.daConta(a.h.cnes).length), withStage = palco.length;
  const contasPalco = palco.length > 3 ? `${palco.slice(0, 3).map((a) => a.h.name).join(", ")} e mais ${palco.length - 3}` : listE(palco.map((a) => a.h.name));
  // prazo de hoje que já passou da hora não é mais prazo
  const open = lo.buys.filter((b) => isOpen(b) && !isCred(b) && inT(b.uf)).sort((a, b) => (a.closes_at || "").localeCompare(b.closes_at || ""));
  const accBuys = new Map(accs.flatMap((a) => lo.buysOf(a.h).map((b) => [b.id, a.h] as const)));
  // só vira manchete a equipe que falou da linha; senão, o próximo que já teve o tema; senão, o próximo da área
  const futDe = (x: CI) => (x.future ? x : D.volta.get(x.c.id) || null), porQ = (a: CI, b: CI) => (a.c.start_date || "").localeCompare(b.c.start_date || ""), nextTeam = D.accCols.filter((x) => accs.some((a) => D.cell(a.h.cnes, x).k)).map(futDe).filter((x): x is CI => !!x).sort(porQ)[0], pT = proxTema(D.fut), nextTema = pT && (pT.daysTo ?? 999) <= 200 ? pT : undefined, nextAny = nextTema || proxAnunciado(D.fut) || D.fut[0];
  const teamAt = (x: CI) => accs.reduce((o, a) => { const c = D.cell(a.h.cnes, x); return { a: o.a + (c.n ? 1 : 0), n: o.n + c.n, k: o.k + c.k, h: c.n && !o.h ? a.h.name : o.h }; }, { a: 0, n: 0, k: 0, h: "" });
  const cel = typeof window !== "undefined" && window.innerWidth <= 640;
  // nomes de A a Z; e a lista de próximos: os primeiros do calendário e, se nenhum deles traz o tema, os que já trouxeram, sempre por data
  const nm = new Map(ls.people.map((p) => [p.id, p.name])), gente = (ids: string[]) => ids.filter((i) => nm.has(i)).map((i) => ({ id: i, name: nm.get(i)! })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const nP = cel ? 3 : 5, outroAssunto = (x: CI) => !x.base && !fam?.talk.test(x.c.name) && (lo.fams || []).some((y) => y.talk.test(x.c.name)), agenda = D.fut.filter((x) => !outroAssunto(x)), comTema = agenda.filter(teveTema), pri = agenda.slice(0, nP), temT = pri.filter(teveTema).length;
  const prox = (temT >= 2 || !comTema.length ? pri : [...new Set([...agenda.slice(0, nP - 2), ...comTema.slice(0, nP - 1)])].slice(0, nP + 1)).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
  const accWord = own ? "suas contas" : `${accs.length} maiores hospitais ${ufs.length ? (ufs.length === 1 ? "do estado" : "dos seus estados") : "do país"}`;

  /* ───── o que tem prazo ou mudou ───── */
  const urgente = open.some((b) => until(b.closes_at!, t) <= 7); // prazo curto passa na frente da ordem do trabalho
  const att: Att[] = [], PERTO = 75; // congresso a mais de dois meses e meio é agenda, não é urgência: está em Próximos congressos
  open.slice(0, 12).forEach((b) => {
    const n = until(b.closes_at!, t); if (n > 45) return;
    const h = accBuys.get(b.id), vs = bidVsMarket(lo, b, D.groups), val = itemsValue(b);
    const w = facts(h ? `comprador ligado a ${h.name}` : [b.city, b.uf].filter(Boolean).join("/"), val ? `${brl(val)} em itens da linha` : null, vs ? `${vs.label.toLowerCase()}: estimado em ${brl(vs.est)}, preço típico ${brl(vs.med)} em ${vs.n} editais` : null);
    att.push({ id: b.id, k: "Edital", tone: "lar", n: n <= 0 ? "hoje" : n === 1 ? "amanhã" : n, u: n > 1 ? "dias" : `até ${new Date(b.closes_at!).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "numeric", minute: "2-digit" }).replace(":00", "h").replace(":", "h")}`, t: b.orgao_name || b.unit_name || "Órgão público", w, go: () => nav.go("compras", b.id), d: <Edital b={b} />, p: (h ? 0 : 20) + n - (vs ? 6 : 0) - (val ? 3 : 0), txt: `Edital de ${b.orgao_name || "órgão público"} fecha ${inDays(n)}${val ? `, com ${brl(val)} em itens da linha` : ""}.` });
  });
  accs.forEach((a) => {
    const q = pace(a.h.cnes); if (!q || Math.abs(q.g) < 0.25 || !passou(q.a, q.b, lo.fam)) return;
    att.push({ id: `r${a.h.cnes}`, k: q.g > 0 ? "Acelerou" : "Desacelerou", tone: q.g > 0 ? "agua" : "lar", n: pct(q.g), u: "3 meses", t: a.h.name, w: `${f(q.a)} ${proc} de ${compLabel(months[21])} a ${compLabel(months[23])}, contra ${f(q.b)} nos mesmos meses do ano anterior`, go: () => nav.go("hospitais", a.h.cnes), p: (a.mine ? 4 : 16) - Math.min(8, Math.abs(q.g) * 4), txt: `${a.h.name}: ${f(q.a)} ${proc} nos 3 meses mais recentes, contra ${f(q.b)} um ano antes (${pct(q.g)}).` });
  });
  D.accCols.filter((x) => x.future).slice(0, 2).forEach((x) => {
    const m = teamAt(x), n = x.daysTo ?? 0; if (n > PERTO) return;
    if (!m.k && !x.famTalks) return; // equipe no palco falando de outro assunto não é notícia para esta linha
    const doTema = x.famPeople, who = Q.pick(m.k ? accs.flatMap((a) => Q.team(a.h.cnes)).filter((id) => doTema.includes(id)) : doTema, x.base!.id);
    att.push({ id: `g${x.c.id}`, k: x.predicted ? "Edição prevista" : "Congresso", tone: "roxo", n: x.status === "acontecendo" ? "agora" : n, u: x.status === "acontecendo" ? "" : "dias", t: short(x.c.name), w: m.k ? `${s1(who.length, "médico", "médicos")} ${own ? "das suas contas" : "dos maiores hospitais"} ${who.length === 1 ? "falou" : "falaram"} ${theme} ${edWhere(x)}` : `${s1(x.famTalks, "aula", "aulas")} ${theme} ${edWhere(x)}. Quem fala:`, d: <Gente list={who} go={perfil} semCong />, go: () => nav.go("eventos", x.c.id), p: 10 + n / 12, txt: `${short(x.c.name)} ${x.predicted ? "tem edição prevista" : "acontece"} ${inDays(n)}: ${s1(m.n, "especialista", "especialistas")} ${m.a === 1 ? `de ${m.h}` : `de ${m.a} ${own ? "contas suas" : "dos maiores hospitais"}`} ${edWhere(x)}${who.length ? ` (${nomes(who, 6)})` : ""}.` });
  });
  if (nextAny && (nextAny.daysTo ?? 999) <= PERTO && !att.some((x) => x.id === `g${nextAny.c.id}`)) { const n = nextAny.daysTo ?? 0, now = nextAny.status === "acontecendo"; att.push({ id: `g${nextAny.c.id}`, k: "Congresso", tone: "roxo", n: now ? "agora" : n, u: now ? "" : "dias", t: short(nextAny.c.name), w: facts([nextAny.c.city, nextAny.c.state].filter(Boolean).join("/"), nextAny.base ? (nextAny.famTalks ? `${s1(nextAny.famTalks, "aula", "aulas")} ${theme} ${edWhere(nextAny)}` : null) : "aguardando programação"), go: () => nav.go("eventos", nextAny.c.id), p: 12 + n / 12, txt: `${short(nextAny.c.name)} ${now ? "está acontecendo" : `acontece ${inDays(n)}`}.` }); }
  lo.buys.filter((b) => b.valid_until && inT(b.uf) && until(b.valid_until, t) >= 0 && until(b.valid_until, t) <= 60).sort((a, b) => a.valid_until!.localeCompare(b.valid_until!)).slice(0, 2).forEach((b) => {
    const n = until(b.valid_until!, t), h = accBuys.get(b.id);
    att.push({ id: `v${b.id}`, k: "Ata vence", tone: "pisc", n: n <= 0 ? "hoje" : n === 1 ? "amanhã" : n, u: n > 1 ? "dias" : "", t: b.orgao_name || "Órgão público", w: facts(h ? `ligado a ${h.name}` : [b.city, b.uf].filter(Boolean).join("/"), `vigência estimada até ${new Date(b.valid_until!.slice(0, 10) + "T12:00").toLocaleDateString("pt-BR")}`), go: () => nav.go("compras", b.id), p: (h ? 6 : 30) + n / 3, txt: `Ata de ${b.orgao_name || "órgão público"} vence ${inDays(n)}.` });
  });
  // cada item diz por que está aqui e o que a pessoa pode abrir (ordem do Thiago, 29/12: item sem clique e sem explicação não serve)
  const ACAO: Record<string, [string, string]> = {
    Edital: ["Ver o edital", "Prazo correndo em órgão público. Abra para ver os itens da linha, o valor estimado e o link oficial."],
    "Ata vence": ["Ver a ata", "Ata de registro de preços com itens da linha perto do fim da vigência. Abra para ver o órgão, os itens e o histórico."],
    Acelerou: ["Ver o hospital", "O ritmo dos últimos 3 meses mudou contra o mesmo período do ano anterior. Abra para ver o mês a mês e quem atende lá."],
    Desacelerou: ["Ver o hospital", "O ritmo dos últimos 3 meses mudou contra o mesmo período do ano anterior. Abra para ver o mês a mês e quem atende lá."],
    Congresso: ["Ver o congresso", "Congresso perto, com a sua linha no palco. Abra para ver quem fala, onde atende e o que já se sabe da programação."],
    "Edição prevista": ["Ver o congresso", "A data é prevista pelo intervalo das edições anteriores. Abra para ver o que já se sabe e quem falou da sua linha."],
  };
  for (const x of att) { const c = ACAO[x.k]; if (c) { x.a ||= c[0]; x.por ||= c[1]; } }
  // o mais urgente primeiro, no máximo 2 de cada tipo
  const seen = new Map<string, number>();
  const prazo = (x: { n: any; u?: any }) => (/hoje|agora/i.test(String(x.n)) ? 0 : /amanh/i.test(String(x.n)) ? 1 : /dia/.test(String(x.u || "")) ? Number(x.n) : 1e6);
  const curtoT = cel ? 4 : 6, top = att.filter((x) => !(cel && x.id.startsWith("g") && prox.some((y) => `g${y.c.id}` === x.id))).sort((a, b) => a.p - b.p).filter((x) => { const k = x.k === "Desacelerou" ? "Acelerou" : x.k; const n = seen.get(k) || 0; seen.set(k, n + 1); return n < 2; }).slice(0, curtoT).sort((a, b) => prazo(a) - prazo(b)); // escolhidos os mais relevantes, o que tem prazo aparece primeiro, pela data

  /* ───── a leitura do dia ───── */
  const best = accs.filter((a) => (a.h.growth ?? 0) > 0).sort((a, b) => (b.h.q12 - b.h.qprev) - (a.h.q12 - a.h.qprev))[0];
  const B = ({ c, n, children }: { c?: string; n?: { "data-n": string }; children: React.ReactNode }) => <b className={c} {...n}>{children}</b>;
  const lead: { k: string; r: React.ReactNode; x: string; s?: React.ReactNode }[] = [];
  const nSh = (n: string) => n.replace(/^(SES|MS|HC da FMUSP)\s+(RJ\s+)?(?=(HSE|Hospital|Instituto))/i, (m) => (/FMUSP/.test(m) ? "HC da FMUSP " : "")).replace(/HC da FMUSP Hospital das Clínicas São Paulo/, "HC da FMUSP");
  if (D.vol) { const sB = semQuem(lugar(lo)), brT = (x: string) => `${x}${sB ? `, ${sB}` : ""}`; const tail = D.so ? `. ${maiu(D.so)}, ${moveu(D.g || 0)} em um ano` : D.g != null ? `, volume que ${moveu(D.g)} em um ano${ufs.length && T.g != null ? (T.g === 0 && D.g === 0 ? " (no Brasil também)" : ` (Brasil: ${brT(pct(T.g))})`) : ""}` : ""; lead.push({ k: "m", r: <>{inScope}, o SUS pagou <B c="p" n={carimbo("vol", ufs)}>{f(D.vol)} {proc}</B> em 12 meses{D.so && D.g != null ? <>. {maiu(D.so)}, <B c={!D.g ? "" : D.g > 0 ? "a" : "l"} n={carimbo("varia", ufs)}>{moveu(D.g)}</B> em um ano</> : D.g != null ? <>, volume que <B c={!D.g ? "" : D.g > 0 ? "a" : "l"} n={carimbo("varia", ufs)}>{moveu(D.g)}</B> em um ano{ufs.length && T.g != null ? (T.g === 0 && D.g === 0 ? " (no Brasil também)" : ` (Brasil: ${brT(pct(T.g))})`) : ""}</> : null}. </>, x: `${inScope}, o SUS pagou ${f(D.vol)} ${proc} em 12 meses${tail}.` }); }
  if (lo.soAmb && amb === undefined) lead.push({ k: "m", r: <>Lendo a produção ambulatorial do SUS para {proc}… </>, x: "" });
  if (lo.soAmb && amb?.l.length) {
    // só um mês e só os estados já lidos: a frase diz isso, nunca "no Brasil" com leitura pela metade
    const l = amb.l.filter((x) => inT(x.uf)), q = l.reduce((a, x) => a + x.q, 0), mes = compLabel(amb.comp), leu = ondeLeu(amb), Leu = leu.replace(/^n/, "N"), tp = l.slice(0, 3).filter((x) => x.nome), un = (n: number) => s1(n, "unidade", "unidades");
    if (!q) lead.push({ k: "m", r: <>{Leu}, o SUS pagou <B c="p">{f(amb.q)} {proc}</B> no ambulatório em {mes}, em {un(amb.l.length)}. Os seus estados ainda não entraram nessa leitura. </>, x: `${Leu}, o SUS pagou ${f(amb.q)} ${proc} no ambulatório em ${mes}, em ${un(amb.l.length)}; os estados do recorte ainda não entraram nessa leitura.` });
    else { const on = ufs.length ? inScope : Leu; lead.push({ k: "m", r: <>{on}, o SUS pagou <B c="p">{f(q)} {proc}</B> no ambulatório em {mes}, em {un(l.length)}. </>, x: `${on}, o SUS pagou ${f(q)} ${proc} no ambulatório em ${mes}, em ${un(l.length)}.` }); if (tp.length) lead.push({ k: "c", r: <>{tp.length === 3 ? "As que mais fizeram no mês" : "Entre as que mais fizeram no mês"}</>, s: <>{tp.map((x) => `${x.nome} (${[x.cidade, x.uf].filter(Boolean).join("/")})`).join(", ")}</>, x: `Entre as que mais fizeram: ${tp.map((x) => `${x.nome}, com ${f(x.q)}`).join("; ")}.` }); }
  }
  if (lo.noSus) {
    const si = D.stage.map((x, i) => [x, i] as const).filter(([x]) => x != null).pop(), tot = lo.works.length;
    if (si || tot) lead.push({ k: "n", r: <>{fam?.short} não tem código próprio no SUS, então a leitura vem do palco e da ciência: {si ? <><B c="r">{n1(si[0]!)}% das aulas</B> da área em {D.years[si[1]]}</> : null}{si && tot ? " e " : ""}{tot ? <><B c="p">{s1(tot, "artigo", "artigos")}</B> com autoria brasileira desde 2021</> : null}. </>, x: `${fam?.short} não tem código próprio no SUS; a leitura vem do palco e da ciência: ${[si ? `${n1(si[0]!)}% das aulas da área em ${D.years[si[1]]}` : "", tot ? `${s1(tot, "artigo", "artigos")} com autoria brasileira desde 2021` : ""].filter(Boolean).join(" e ")}.` });
  }
  if (share && accs.length > 1) { const up = best ? best.h.q12 - best.h.qprev : 0; lead.push({ k: "c", r: <>{own ? <>Suas {accs.length} contas</> : <>Os {accWord}</>} fazem <B c="a">{p1(share)}%</B> do volume de {proc} pelo SUS</>, s: <><Nomes list={accs.filter((a) => inT(a.h.uf)).map((a) => ({ id: a.h.cnes, name: a.h.name }))} max={3} go={(id) => nav.go("hospitais", id)} />.{best ? <> {nSh(best.h.name)} foi o que mais cresceu: {s1(up, "procedimento", "procedimentos")} a mais em um ano.</> : null}</>, x: `${own ? "Suas contas" : `Os ${accWord}`} fazem ${p1(share)}% do volume de ${proc} pelo SUS${best ? `; ${best.h.name} foi o que mais cresceu, com ${s1(up, "procedimento", "procedimentos")} a mais em um ano` : ""}.` }); }
  // congresso com equipe das contas só vira manchete se estiver no semestre; senão vale o próximo do calendário
  let proxH: NoPalco["prox"] = null;
  { const cg = nextTeam && (nextTeam.daysTo ?? 999) <= 200 ? nextTeam : null, c = cg || nextAny;
    const when = c ? (c.status === "acontecendo" ? "acontecendo agora" : `${c.predicted ? "previsto para daqui a" : "daqui a"} ${s1(c.daysTo ?? 0, "dia", "dias")}`) : "";
    if (c) proxH = { d: c.status === "acontecendo" ? "agora" : String(c.daysTo ?? 0), u: c.status === "acontecendo" ? "" : (c.daysTo === 1 ? "dia" : "dias"), t: cg || nextTema ? (!c.base ? <>{cg ? "Próximo congresso onde já falaram da sua linha" : "Próximo congresso que já teve o tema"}: <b>{short(c.c.name)}</b>{c.predicted ? ", edição prevista" : ""}. {maiu(edWait(c))}</> : <>Próximo congresso com o tema: <b>{short(c.c.name)}</b>. <span className="tx-cur">Aulas da programação atual</span></>) : <>O próximo congresso da área: <b>{short(c.c.name)}</b>{c.predicted ? ", edição prevista" : ""}.</> };
    if (withStage) lead.push({ k: "p", r: <>{/* frase inteira por si: com o trabalho de cada um, ela pode abrir o bloco (lib/intel/ordemPerfil.ts) */}<B c="r">{withStage === accs.length ? (own ? `Todas as suas ${accs.length} contas têm` : `Todos os ${accWord} têm`) : `${withStage} ${own ? `das suas ${accs.length} contas` : `dos ${accWord}`} ${withStage === 1 ? "tem" : "têm"}`} médico que dá aula</B> em congresso</>, s: c ? <><Nomes list={[...new Map(palco.flatMap((a) => Q.daConta(a.h.cnes)).map((w) => [w.id, w])).values()].sort((a, b) => Number(b.theme) - Number(a.theme) || a.name.localeCompare(b.name, "pt-BR"))} max={3} go={perfil} />. {cg || nextTema ? (!c.base ? <>{cg ? "Próximo congresso onde já falaram da sua linha" : "Próximo congresso que já teve o tema"}: {short(c.c.name)}, {when}; {edWait(c)}</> : <>Próximo congresso com o tema: {short(c.c.name)}, {when}. <span className="tx-cur">Aulas da programação atual</span></>) : <>O próximo da área: {short(c.c.name)}, {when}</>}</> : undefined, x: `${withStage} desses hospitais ${withStage === 1 ? "tem" : "têm"} médico que dá aula em congresso (${contasPalco})${c ? `; ${cg ? "o próximo congresso em que essas equipes já falaram" : "o próximo da área"}: ${short(c.c.name)}, ${when}` : ""}.` });
    else if (c) lead.push({ k: "p", r: <>{nextTema ? "Próximo congresso que já teve o tema," : "Próximo congresso da área,"} <B c="r">{when}</B></>, s: <>{short(c.c.name)}{nextTema && !c.base ? <>; {edWait(c)}</> : null}</>, x: `O próximo congresso ${nextTema ? "que já teve o tema" : "da área"} é ${short(c.c.name)}, ${when}.` }); }
  if (open[0]) { const n = until(open[0].closes_at!, t), quem = open[0].orgao_name || "órgão público"; lead.push({ k: "e", r: <><B c="l" n={carimbo("abertos", ufs)}>{s1(open.length, "edital aberto", "editais abertos")}</B> com itens da linha</>, s: <>O primeiro fecha {inDays(n)}: {quem}</>, x: `Há ${s1(open.length, "edital aberto", "editais abertos")} com itens da linha; o primeiro fecha ${inDays(n)} (${quem}).` }); }

  const upUF = T.rows.filter((r) => r.g != null);
  const rings0 = [
    D.vol && ufs.length && T.tot ? { id: "uf", n: carimbo("share", ufs), v: D.vol / T.tot, l: "do volume do Brasil", s: `está ${noLugar(ufs)}`, c: "#38BDF8" } : upUF.length ? { id: "uf", v: upUF.filter((r) => r.g! > 0).length / upUF.length, l: "dos estados fazem mais que há um ano", s: `${upUF.filter((r) => r.g! > 0).length} de ${upUF.length} estados comparados`, c: "#38BDF8" } : null,
    share ? { id: "contas", v: share, l: own ? "do volume está nas suas contas" : "do volume está nos maiores hospitais", s: `${accs.length} hospitais, somados`, c: "#2DD4BF" } : null,
    accs.length && withStage ? { id: "palco", v: withStage / accs.length, l: own ? "das suas contas têm médico que dá aula" : "dos maiores hospitais têm médico que dá aula", s: `${withStage} de ${accs.length} hospitais`, c: "#A78BFA" } : null,
    // quantas programações a Lonora já leu é assunto nosso, não do mercado: aqui só o que o congresso publicou
    D.fut.length ? (() => { const atual = D.fut.filter((x) => x.base).length, dt = D.fut.filter((x) => !x.predicted).length; return atual ? { id: "cong", v: atual / D.fut.length, l: "dos próximos congressos já publicaram a programação", s: `${atual} de ${D.fut.length} congressos`, c: "#7DD3FC" } : dt ? { id: "cong", v: dt / D.fut.length, l: "dos próximos congressos já têm data anunciada", s: `${dt} de ${D.fut.length} congressos`, c: "#7DD3FC" } : null; })() : null,
  ].filter(Boolean) as { id: string; v: number; l: string; s: string; c: string; n?: { "data-n": string } }[];
  const rings = ordena(p.perfil, rings0, (r) => r.id, ANEIS);
  const loO = ordena(p.perfil, lead.filter((l) => "mncpe".includes(l.k)), (l) => l.k), lo1 = loO[0], loR = loO.slice(1);
  /* ───── Hoje: um cartão por assunto, na ordem do trabalho (29/12/2026). Número-âncora, frase curta, gráfico pequeno e detalhe; nada sai. ───── */
  const ld = (k: string) => lead.find((l) => l.k === k), rg = (id: string) => rings0.find((r) => r.id === id);
  const cards: Card[] = [];
  { const l = ld("m") || ld("n"), u = rg("uf");
    if (l) cards.push(D.vol && !lo.soAmb && !lo.noSus ? { k: "m", rot: "Mercado no SUS", big: <span {...carimbo("vol", ufs)}>{f(D.vol)}</span>, tom: "p", cap: <>{proc} pagos pelo SUS em 12 meses, {noLugar(ufs)}</>,
        chip: D.g != null ? <span className={D.g > 0 ? "a" : D.g < 0 ? "l" : ""} {...carimbo("varia", ufs)}>{moveu(D.g)} em um ano</span> : undefined, viz: <Spark v={D.v} />, det: D.so ? <>{maiu(D.so)}. {D.fora}</> : ufs.length && T.g != null ? <>No Brasil, {moveu(T.g)} no mesmo período.</> : undefined,
        pe: u ? <><b {...(u.n || {})}>{p1(u.v)}%</b> {u.l}{/^est/.test(u.s) ? " " : " · "}{u.s}</> : undefined }
      : { k: l.k, rot: l.k === "n" ? "Palco e ciência" : "Mercado no SUS", cap: l.r, det: l.s, tom: "p" }); }
  { const l = ld("c"), u = rg("contas");
    if (l) cards.push(share && accs.length > 1 ? { k: "c", rot: own ? "Suas contas" : "Os maiores hospitais", big: <>{p1(share)}%</>, tom: "a", cap: <>do volume de {proc} está {own ? "nas suas contas" : `nos ${accWord}`}</>, viz: <Barra v={share} />, det: l.s, pe: u ? <>{u.s}</> : undefined } : { k: "c", rot: "Hospitais", cap: l.r, det: l.s, tom: "a" }); }
  { const l = ld("p"), u = rg("palco"), cg = rg("cong");
    if (l) cards.push(withStage ? { k: "p", rot: "No palco", big: <>{withStage}<small> de {accs.length}</small></>, tom: "r", cap: <>{own ? "contas têm" : "dos maiores hospitais têm"} médico que dá aula em congresso</>, viz: <Anel v={withStage / Math.max(1, accs.length)} />, det: l.s, pe: cg ? <><b>{p1(cg.v)}%</b> {cg.l} · {cg.s}</> : undefined }
      : { k: "p", rot: "Congressos", cap: l.r, det: l.s, tom: "r", pe: cg ? <><b>{p1(cg.v)}%</b> {cg.l} · {cg.s}</> : undefined }); }
  { const l = ld("e");
    if (l) cards.push({ k: "e", rot: "Editais abertos", big: <span {...carimbo("abertos", ufs)}>{open.length}</span>, tom: "l", cap: <>{open.length === 1 ? "edital aberto" : "editais abertos"} com itens da linha {noLugar(ufs)}</>, viz: <Prazos d={open.slice(0, 24).map((b) => until(b.closes_at!, t))} />, det: l.s }); }
  const hoje = ordena(p.perfil, cards, (c) => c.k);

  const hour = Number(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" }));
  const first = (me?.user?.name || "").split(" ")[0];
  const day = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
  const brief = [`${me?.org?.name ? me.org.name + " · " : ""}${AREA_META[ls.area].label} · ${fam?.label}`, `${scope}, ${day}`, "", ...lead.map((l) => l.x.trim()), ...(top.length ? ["", "O que pede atenção:", ...top.map((x) => `• ${x.txt}`)] : []), "", `Fontes: ${months.length ? `SUS até ${compLabel(months[months.length - 1])}, ` : ""}CNES, PNCP e programações públicas. Conteúdo informativo, não é recomendação comercial. Lonora.`].join("\n");
  const copy = async () => { try { await navigator.clipboard.writeText(brief); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { window.prompt("Copie o resumo:", brief); } };

  /* ───── matriz palco × contas ───── */
  const mRows = [...accs, ...D.extra].filter((a) => D.cols.some((x) => D.cell(a.h.cnes, x).n));
  const ligs: Ligado[] = mRows.slice(0, cel ? 5 : 8).map((a) => { const em = D.cols.map((x) => ({ x, ...D.cell(a.h.cnes, x) })).filter((c) => c.n); return { id: a.h.cnes, nome: nSh(a.h.name), lugar: [a.h.city, a.h.uf].filter(Boolean).join("/"), quem: [...new Map(em.flatMap((c) => Q.daConta(a.h.cnes, c.x.base!.id)).map((p) => [p.id, p])).values()], em: em.map((c) => ({ id: c.x.c.id, tema: c.k > 0 })) }; }).filter((l) => l.quem.length && !/^Hospital de cadastro/.test(l.nome));

  /* ───── quem paga (fontes lado a lado, nunca somadas) ───── */
  const ans = lo.ans?.ready ? lo.ans : null, sumU = <X,>(m: Map<string, X>, g: (x: X) => number) => ufs.reduce((a, u) => a + (m.get(u) ? g(m.get(u)!) : 0), 0);
  const pays = [
    D.vol ? { l: "SUS", v: D.vol, s: `${proc}, 12 meses até ${compLabel(months[months.length - 1])}`, k: "fato" as const, tone: "piscina" as const } : null,
    ans ? { l: "Planos de saúde", v: ufs.length ? sumU(ans.byUf, (x) => x.events) : ans.events, s: `internações, ${compLabel(ans.from)} a ${compLabel(ans.to)}`, k: "fato" as const, tone: "roxo" as const } : null,
    ciha ? { l: "Particular", v: ufs.length ? sumU(ciha.by, (x) => x.part) : ciha.part, s: `informado à CIHA, ${compLabel(ciha.from)} a ${compLabel(ciha.to)}`, k: "estimativa" as const, tone: "laranja" as const } : null,
  ].filter((x) => x && x.v) as { l: string; v: number; s: string; k: "fato" | "estimativa"; tone: "piscina" | "roxo" | "laranja" }[];
  /* ───── a ligação de hoje: um médico que deu aula do tema e atende em uma conta. Muda todo dia, em rodízio de A a Z (nunca por mérito) ───── */
  const lig = (() => {
    const de = (l: { h: Hospital; why: string; mine: boolean }[]) => l.filter((a) => a.h.q12 > 0).flatMap((a) => Q.daConta(a.h.cnes).filter((w) => w.direto && w.talk !== "Participação na programação" && !/^Simpósio satélite/i.test(w.talk || "")).map((w) => ({ a, w }))).sort((x, y) => x.w.name.localeCompare(y.w.name, "pt-BR"));
    const todos = (f0: (h: Hospital) => boolean) => lo.hospitals.filter((h) => f0(h) && lo.linksBy.byCnes.has(h.cnes)).map((h) => ({ h, why: "", mine: false }));
    let c = de(accs), onde: "maiores" | "estados" | "pais" = "maiores";
    if (!c.length && ufs.length) { c = de(todos((h) => inT(h.uf))); onde = "estados"; }
    if (!c.length) { c = de(todos(() => true)); onde = "pais"; }
    if (!c.length) return null;
    const x = c[Math.floor(Date.parse(t) / DAY) % c.length], F = hospFacts(lo, x.a.h.cnes), nx = D.accCols.filter((k) => k.people.includes(x.w.id)).map(futDe).filter((k): k is CI => !!k).sort(porQ)[0];
    return { ...x, F, nx, n: c.length, onde };
  })();
  const atras = [
    { v: D.les, l: "aulas lidas uma a uma", s: "programações oficiais dos congressos" },
    { v: lo.hospitals.filter((h) => inT(h.uf) && h.q12).length, l: `hospitais com ${proc}`, s: "SUS e cadastro nacional" },
    { v: lo.buys.filter((b) => inT(b.uf)).length, l: "editais conferidos item a item", s: "portal nacional de contratações" },
    { v: lo.works.length, l: "publicações com autor no Brasil", s: "bases científicas" },
    { v: lo.trials.length, l: "estudos clínicos com centro no Brasil", s: "registro internacional" },
  ].filter((x) => x.v > 0);
  const maxPay = Math.max(1, ...pays.map((x) => x.v));
  const benN = benef ? (ufs.length ? sumU(benef.by, (x) => x) : [...benef.by.entries()].filter(([u]) => u !== "BR").reduce((a, [, x]) => a + x, 0)) : 0;
  const payAcc = flags ? accs.filter((a) => flags.get(a.h.cnes)?.part || flags.get(a.h.cnes)?.plano).length : 0;

  const prices = D.groups.filter((g) => g.n >= 3 && !g.wide).slice(0, 3);
  const setup = [
    { l: "Escolher os estados que você atende", ok: ufs.length > 0, go: openRecorte },
    { l: "Marcar as suas linhas", ok: !!fam && famSel(lo) < lo.fams.length, go: openRecorte },
    ...(GUARDA_CLIENTE && client ? [
      { l: "Colocar 3 hospitais na carteira ou na lista", ok: accs.filter((a) => /ativa|negocia|alvo|lista/.test(a.why)).length >= 3, go: () => nav.go("hospitais") },
      { l: "Salvar um congresso que você acompanha", ok: saved.some((s) => s.kind === "congresso"), go: () => nav.go("eventos") },
      { l: "Cadastrar um produto no portfólio", ok: (port || 0) > 0, go: () => nav.go("portfolio") },
    ] : []),
  ];
  const done = setup.filter((x) => x.ok).length;
  const barMax = Math.max(1, ...D.up.map((x) => x.d), ...D.down.map((x) => -x.d));
  const pLab = D.pr ? nextComps(months[months.length - 1], 7).slice(1).map(compLabel) : [];

  /* ───── topo aprovado em 31/12/2026: No palco (escuro), O seu mercado hoje e O que só a Lonora junta ───── */
  const anoDe = (id: string) => (ls.byId.get(id)?.start_date || "").slice(0, 4), dataDe = (id: string) => ls.byId.get(id)?.start_date || "";
  const pal = new Map(accs.map((a) => [a.h.cnes, Q.palcos(a.h.cnes)]));
  const nLig = new Map<string, number>(); for (const m of pal.values()) for (const cid of m.keys()) if (ls.byId.get(cid)) nLig.set(cid, (nLig.get(cid) || 0) + 1);
  // cabem 6 congressos: os que ligam mais hospitais desta lista; na tela, por data (nunca por valor)
  const cgIds = [...nLig.entries()].sort((a, b) => b[1] - a[1] || dataDe(b[0]).localeCompare(dataDe(a[0]))).slice(0, cel ? 4 : 6).map((x) => x[0]).sort((a, b) => dataDe(b).localeCompare(dataDe(a)));
  const hero: NoPalco | null = withStage && accs.length > 1 ? {
    big: withStage, de: accs.length, linha: /^(Suas linhas|Linhas da área)$/.test(lo.fam?.short || "") ? "as suas linhas" : lo.fam?.short,
    universo: own ? <>das suas {accs.length} contas</> : <>dos {accs.length} maiores hospitais {doLugar(ufs)}</>,
    frase: <>{withStage === 1 ? "tem" : "têm"} médico que deu aula em congresso.</>,
    nomes: <Nomes list={[...new Map(palco.flatMap((a) => Q.daConta(a.h.cnes)).map((w) => [w.id, w])).values()].sort((a, b) => Number(b.theme) - Number(a.theme) || a.name.localeCompare(b.name, "pt-BR"))} max={3} go={perfil} />,
    prox: proxH,
    cgs: cgIds.map((id) => ({ id, nome: short(ls.byId.get(id)!.name).replace(/\s*\b(19|20)\d{2}\b\s*$/, ""), ano: anoDe(id) })),
    hs: accs.map((a) => ({ id: a.h.cnes, nome: nSh(a.h.name), vol: a.h.q12, ligado: Q.daConta(a.h.cnes).length > 0 })),
    fios: accs.flatMap((a) => cgIds.filter((id) => pal.get(a.h.cnes)?.has(id)).map((id) => ({ c: id, h: a.h.cnes, tema: !!pal.get(a.h.cnes)?.get(id)?.tema }))),
    datas: D.fut.length ? (() => { const on = D.fut.filter((x) => !x.predicted).length, tot = D.fut.length; return { on, tot, t: on === tot ? <>Os <b>{tot}</b> próximos congressos da área já têm data anunciada.</> : <><b>{on} de {tot}</b> próximos congressos já têm data anunciada; {tot - on === 1 ? "o outro é previsto" : `os outros ${tot - on} são previstos`} pelo histórico.</> }; })() : null,
    go: { cg: (id) => nav.go("eventos", id), h: (id) => nav.go("hospitais", id) },
  } : null;
  const topH = accs.filter((a) => inT(a.h.uf)).map((a) => a.h);
  const tiles: Tile[] = hoje.filter((c) => !(hero && c.k === "p")).map((c) => {
    if (c.k === "m" && D.vol && !lo.soAmb && !lo.noSus) return { k: "m", rot: "Mercado no SUS", tom: "p", selo: "c", big: c.big, chip: c.chip, cap: c.cap, viz: <Linha24 v={D.v} m={months} />, det: c.det };
    if (c.k === "c" && share && accs.length > 1) { const hs = accs.filter((a) => inT(a.h.uf)); return { k: "c", rot: c.rot, tom: "a", selo: "d", big: c.big, cap: c.cap, viz: <><Fatias l={hs.map((a) => ({ n: a.h.name, v: a.h.q12 }))} /><ul className="ct-hl">{hs.slice(0, 3).map((a, i) => <li key={a.h.cnes}><button onClick={() => nav.go("hospitais", a.h.cnes)}><i className={`c${i}`} /><span className="nm">{nSh(a.h.name)}</span></button><b>{f(a.h.q12)}{a.h.growth ? <small className={a.h.growth > 0 ? "a" : "l"}> {pct(a.h.growth)}</small> : null}</b></li>)}</ul></>, det: best ? <>{nSh(best.h.name)} foi o que mais cresceu: {s1(best.h.q12 - best.h.qprev, "procedimento", "procedimentos")} a mais em um ano.</> : undefined }; }
    if (c.k === "e") { const n0 = open[0] ? until(open[0].closes_at!, t) : null; return { k: "e", rot: "Editais abertos", tom: "l", selo: "c", big: c.big, chip: n0 == null ? undefined : <>o 1º fecha {n0 <= 0 ? "hoje" : n0 === 1 ? "amanhã" : `em ${n0} dias`}</>, cap: c.cap, viz: <Regua dias={open.map((b) => until(b.closes_at!, t))} go={(i) => nav.go("compras", `prazo:${i}`)} />, det: c.det }; }
    return { k: c.k, rot: c.rot, tom: (c.tom as Tile["tom"]) || "p", big: c.big, chip: c.chip, cap: c.cap, viz: c.viz, det: c.det };
  });

  return (
    <div className="page fade-in ps">
      {loaded && !prefs ? <Onboarding initial={null} hospUFs={[...new Set(lo.hospitals.map((h) => h.uf).filter(Boolean) as string[])].sort()} onDone={save} /> : null}
      <div className="ps-bar"><FamPicker grande /></div>

      <section className="ps-hoje" aria-label="Hoje">
        <header className="hj-top">
          <p><b>{hour < 5 || hour >= 18 ? "Boa noite" : hour < 12 ? "Bom dia" : "Boa tarde"}{first ? `, ${first}` : ""}.</b><span>{day.charAt(0).toUpperCase() + day.slice(1)} · {scope}</span></p>
          <nav className="hj-acts"><button onClick={() => nav.go("leitura")}>Leitura do mercado</button><button onClick={copy}>{copied ? "Copiado" : "Copiar resumo"}</button><a href={`mailto:?subject=${encodeURIComponent(`Lonora · ${AREA_META[ls.area].label} · ${day}`)}&body=${encodeURIComponent(brief)}`}>Enviar por e-mail</a><button onClick={() => window.print()}>Salvar em PDF</button></nav>
        </header>
        <Desde lo={lo} ufs={ufs} lugar={noLugar(ufs)} go={(id) => nav.go("compras", id)} />
        {hero ? <PalcoHero {...hero} /> : null}
        <div className="ct-sec"><h2>O seu mercado <em className="gc">hoje</em></h2><p>{scope} · 12 meses até {compLabel(months[months.length - 1])}</p></div>
        <Tiles l={tiles} />
        <Junta lo={lo} ufs={ufs} top={topH} proc={proc} go={(id) => nav.go("hospitais", id)} />
        <details className="hj-uso"><summary>De onde vem e para que serve</summary><Uso pg="personal" /></details>
      </section>
      <Sigo lo={lo} ci={ci} S={S} nav={nav} area={ls.area} theme={theme} />
      <Guia mapa={[["Você acompanha", "Você acompanha"], ["Agora", "Agora"], ["Próximos congressos", "Congressos"], ["Para entender", "Para entender"], ["As suas contas", "Suas contas"], ["Os maiores hospitais", "Hospitais"], ["Onde o palco", "Palco e hospitais"]]} />
      <div className="ps-andares">
      <div className="ps-fl" style={{ order: andar(p.perfil, "agora", urgente) }}>
      {/* Agora: o que fazer hoje, numa faixa só (30/12/2026) */}
      <div className="ps-agora"><h2 className="ps-and">Agora</h2>
        <Sec t="O que pede atenção" s={top.length ? "Prazos e mudanças, do mais urgente para o menos." : undefined} more={{ l: "Tudo o que mudou", go: () => nav.go("alertas") }}>
          {top.length ? <div className="ps-att">{top.map((x) => (
            <article key={x.id} className={`t-${x.tone}`}><button onClick={x.go} aria-label={`${x.a || "Abrir"}: ${x.t}`}><span className={`n ${String(x.n).length > 4 ? "sm" : ""}`}><b>{x.n}</b>{x.u ? <small>{x.u}</small> : null}</span><span className="b"><em>{x.k}</em><b>{x.t}</b><small><Tm>{x.w}</Tm></small>{x.por ? <span className="por">{x.por}</span> : null}<span className="acao">{x.a || "Abrir"}<Go /></span></span></button>{x.d ? <div className="det">{x.d}</div> : null}</article>
          ))}</div> : <p className="ps-calm">Nada vence nos próximos 45 dias e os maiores hospitais seguem no ritmo de um ano atrás.{pT ? <> O próximo compromisso da sua agenda: {short(pT.c.name)}, {pT.predicted ? "previsto para daqui a" : "em"} {s1(pT.daysTo ?? 0, "dia", "dias")}.</> : null} As fontes são conferidas todo dia.</p>}
        </Sec>
        {lig ? <section className="ps-lg">
        <header><h2><Encontro size={26} />A ligação <em className="gc">de hoje</em></h2><p>O mesmo nome no palco e {lig.onde === "pais" ? "em um hospital do país" : lig.onde === "estados" ? (ufs.length === 1 ? "em um hospital do seu estado" : "em um hospital dos seus estados") : lig.a.mine ? "na sua conta" : (ufs.length ? (ufs.length === 1 ? "em um dos maiores hospitais do estado" : "em um dos maiores hospitais dos seus estados") : "em um dos maiores hospitais do país")}. {lig.n > 1 ? "Amanhã, outra." : ""}</p><Descoberta de={[BASE_N.Congressos, BASE_N.CNES, BASE_N.SUS]} /></header>
        <Fios n={lig.nx ? 5 : 4} />
        <ol>
          <li><small>No palco</small><b>{lig.w.cong}</b><span className={lig.w.past === false ? "tx-cur" : "tx-past"}>{lig.w.past === false ? "Programação atual" : "Edição passada"}, de {lig.w.year}</span></li>
          <li><small>Quem falou</small><button onClick={() => perfil(lig.w.id)}>{lig.w.name}</button><span>“{lig.w.talk}”</span></li>
          <li><small>Onde atende</small><button onClick={() => nav.go("hospitais", lig.a.h.cnes)}>{nSh(lig.a.h.name)}</button><span>{facts([lig.a.h.city, lig.a.h.uf].filter(Boolean).join("/"), lig.a.mine ? lig.a.why : null)}</span></li>
          <li><small>O que o hospital faz</small><b {...carimbo("hosp_vol", lig.a.h.cnes)}>{s1(lig.a.h.q12, "procedimento", "procedimentos")}</b><span>de {fam?.members ? "suas linhas" : fam?.short.toLowerCase()} pelo SUS em 12 meses{lig.a.h.growth != null ? `, ${pct(lig.a.h.growth)} em um ano` : ""}{lig.F.open.length ? `; ${s1(lig.F.open.length, "edital aberto", "editais abertos")}` : ""}{lig.F.trials.length ? `; ${s1(lig.F.trials.length, "estudo clínico ativo", "estudos clínicos ativos")}` : ""}</span></li>
          {lig.nx ? <li><small>{lig.w.cong && short(lig.nx.c.name).startsWith(lig.w.cong.replace(/ (19|20)\d\d$/, "")) ? "Quando o congresso volta" : "Próximo congresso onde já falou"}</small><button onClick={() => nav.go("eventos", lig.nx!.c.id)}>{lig.nx.status === "acontecendo" ? "Agora" : `${lig.nx.predicted ? "Previsto para daqui a" : "Em"} ${s1(lig.nx.daysTo ?? 0, "dia", "dias")}`}</button><span>{short(lig.nx.c.name)}{!lig.nx.base ? `; ${edWait(lig.nx)}` : ""}</span></li> : null}
        </ol>
        </section> : null}
      </div>
      </div>
      <div className="ps-fl" style={{ order: andar(p.perfil, "cong") }}>
      {D.fut.length ? <Sec className="ps-gr" t={<>Próximos <em className="gc">congressos</em></>} s="Em ordem de data. Toque em um para ver o que já se sabe dele." more={{ l: "Todos os congressos", go: () => nav.go("eventos") }}>
        <div className="ps-lin">{prox.map((x) => <Linha key={x.c.id} x={x} tema={theme} go={() => nav.go("eventos", x.c.id)} quem={gente(x.famPeople)} perfil={perfil} />)}</div>
      </Sec> : null}
      </div>
      <div className="ps-fl" style={{ order: andar(p.perfil, "ent") }}>
      <h2 className="ps-and">Para entender</h2>
      <div className="ps-two ps-ent">
        <div>
        {D.up.length || D.down.length ? <Sec sl="c" t="Quem puxou a mudança" resumo={facts(D.up[0] ? `${D.up[0].h.name} +${f(D.up[0].d)}` : null, D.down[0] ? `${D.down[0].h.name} −${f(-D.down[0].d)}` : null)} s={`Quanto cada hospital fez a mais ou a menos de ${proc} pelo SUS: ${janela12} contra os 12 meses anteriores. ${D.net === 0 ? "Altas e quedas se compensaram" : `Somando ${f(D.movers)} hospitais, o saldo é de ${D.net > 0 ? "+" : "−"}${f(Math.abs(D.net))} ${proc}`}${ufs.length ? ` ${noLugar(ufs).replace(/^n/, "n")}` : " no Brasil"}${D.g === 0 && D.net !== 0 ? ", dentro da oscilação normal de um ano para este volume; por isso o total aparece como estável" : ""}.`}>
          <p className="ps-div-k"><span><b className="a">+</b> procedimentos a mais que no ano anterior</span><span><b className="l">−</b> procedimentos a menos</span><span>Toque em um hospital para ver o mês a mês</span></p>
          <div className="ps-div">
            {D.up.map((x) => <button key={x.h.cnes} onClick={() => nav.go("hospitais", x.h.cnes)}><span>{x.h.name}<small>{x.h.uf} · {x.h.qprev ? `${f(x.h.q12)} em 12 meses, contra ${f(x.h.qprev)} antes` : `${f(x.h.q12)} em 12 meses; não tinha produção antes`}</small></span><i className="up"><u style={{ width: `${(x.d / barMax) * 100}%` }} /></i><b className="a">+{f(x.d)}<small>a mais</small></b></button>)}
            {D.down.map((x) => <button key={x.h.cnes} onClick={() => nav.go("hospitais", x.h.cnes)}><span>{x.h.name}<small>{x.h.uf} · {f(x.h.q12)} em 12 meses, contra {f(x.h.qprev)} antes</small></span><i className="dn"><u style={{ width: `${(-x.d / barMax) * 100}%` }} /></i><b className="l">−{f(-x.d)}<small>a menos</small></b></button>)}
          </div>
        </Sec> : null}
        </div>
        <div>
        {pays.length ? <Sec sl="c" t="Quem paga" resumo={pays.map((x) => `${x.l} ${x.k === "estimativa" ? "no mínimo " : ""}${f(x.v)}`).join(" · ")} s="Fontes diferentes, lado a lado. Os períodos não são iguais, por isso não se somam.">
          <div className="ps-pay">{pays.map((x) => <div key={x.l}><span><b>{x.l}</b><small>{x.s}</small></span><em>{x.k === "estimativa" ? "no mínimo " : ""}{f(x.v)}</em><Thread v={(x.v / maxPay) * 100} tone={x.tone} /></div>)}</div>
          <p className="ps-note">{facts(benN ? `${benN >= 1e6 ? `${(benN / 1e6).toFixed(1).replace(".", ",")} milhões` : f(benN)} de pessoas com plano médico em ${ufs.length ? (ufs.length === 1 ? "seu estado" : "seus estados") : "todo o país"}` : null, payAcc ? `${payAcc} de ${accs.length} hospitais ${payAcc === 1 ? "atende" : "atendem"} particular ou plano` : null, !ans && fam?.members ? "para ver os planos de saúde, escolha uma linha só" : null)}</p>
        </Sec> : null}
        {prices.length || (client && lo.buys.length) ? <Sec sl="c" t="Por quanto saiu nos editais" s="Preço típico dos editais públicos com resultado e a faixa onde está metade deles." resumo={prices.length ? listE(prices.map((g) => `${g.label}: ${brl(g.med)}`)) : "A sua participação nos editais"} more={{ l: "Compras públicas", go: () => nav.go("compras") }}>
          <div className="ps-pr">{prices.map((g) => { const at = (v: number) => `${Math.max(0, Math.min(100, ((v - g.min) / Math.max(1, g.max - g.min)) * 100))}%`; return <div key={g.label}><span><b>{g.label}</b><small>Brasil inteiro · {g.n} editais em {s1(g.ufs, "estado", "estados")}</small></span><em>{brl(g.med)}<small>{brl(g.p25)} a {brl(g.p75)}</small></em><i aria-hidden="true"><u style={{ left: at(g.p25), width: `calc(${at(g.p75)} - ${at(g.p25)})` }} /><s style={{ left: at(g.med) }} /></i></div>; })}</div>
          <MyShare lo={lo} />
        </Sec> : null}
        </div>
      </div>
      </div>

      <div className="ps-fl" style={{ order: andar(p.perfil, "contas") }}>
      {accs.length ? <Sec sl="d" t={own ? "As suas contas" : ufs.length ? (ufs.length === 1 ? "Os maiores hospitais do estado" : "Os maiores hospitais dos seus estados") : "Os maiores hospitais do país"} s="Em quais bases cada hospital aparece. Toque em um para ver os nomes, os prazos e o mês a mês." more={{ l: "Todos os hospitais", go: () => nav.go("hospitais") }}>
        <Quadro n={curta} mais={mais} aberto={contaAb} abre={(c) => setContaAb(contaAb === c ? "" : c)} linhas={accs.map((a) => { const F = hospFacts(lo, a.h.cnes), fl = flags?.get(a.h.cnes), eq = Q.daConta(a.h.cnes), tm = eq.length, tl = eq.filter((w) => w.theme).length; return { cnes: a.h.cnes, nome: a.h.name, lugar: [a.h.city, a.h.uf].filter(Boolean).join("/"), c: [
          { b: "Palco", v: tm ? s1(tm, "médico", "médicos") : "", x: tl && !fam?.members ? `${f(tl)} ${tl === 1 ? "falou" : "falaram"} da sua linha` : "" }, { b: "SUS", v: a.h.q12 ? s1(a.h.q12, "procedimento", "procedimentos") : "", x: a.h.growth ? pct(a.h.growth) : a.h.growth === 0 ? "estável" : "", n: carimbo("hosp_vol", a.h.cnes) },
          { b: "Editais", v: F.open.length ? s1(F.open.length, "aberto", "abertos") : F.buys.length ? `${f(F.buys.length)} em 2 anos` : "", q: !!F.open.length }, { b: "Estrutura", v: F.habs.length ? "habilitado" : F.eq ? s1(F.eq, "equipamento", "equipamentos") : "" },
          { b: "Estudos", v: F.trials.length ? s1(F.trials.length, "ativo", "ativos") : "" }, { b: "Planos", v: fl?.plano && fl?.part ? "plano e particular" : fl?.plano ? "plano" : fl?.part ? "particular" : "" }] }; })} />
        {contaAb ? <div className="ps-acc">
          {accs.filter((a) => a.h.cnes === contaAb).map((a) => {
            const v = ser?.get(a.h.cnes), F = hospFacts(lo, a.h.cnes), who = Q.daConta(a.h.cnes), tm = who.length, nx = D.accCols.filter((x) => D.cell(a.h.cnes, x).n).map(futDe).filter((x): x is CI => !!x).sort(porQ)[0], q = pace(a.h.cnes), fl = flags?.get(a.h.cnes);
            return (
              <article key={a.h.cnes}>
                <button className="hd" onClick={() => nav.go("hospitais", a.h.cnes)}><b>{a.h.name}</b><small>{facts([a.h.city, a.h.uf].filter(Boolean).join("/"), a.why)}</small></button>
                <span className="wv">{v ? <Wave values={v.reduce<number[]>((o, x, i) => { if (i % 3 === 2) o.push(v[i - 2] + v[i - 1] + x); return o; }, [])} w={112} h={34} tone={(a.h.growth ?? 0) >= 0 ? "agua" : "laranja"} /> : null}</span>
                <span className="vl"><b {...carimbo("hosp_vol", a.h.cnes)}>{f(a.h.q12)}</b><small>{a.h.q12 === 1 ? "procedimento" : "procedimentos"} em 12 meses{a.h.growth != null ? <i className={!a.h.growth ? "" : a.h.growth > 0 ? "a" : "l"} {...carimbo("hosp_varia", a.h.cnes)}>{pct(a.h.growth)} em um ano</i> : null}</small></span>
                <span className="fx">
                  {tm ? <i className="r">{s1(tm, "médico já deu aula", "médicos já deram aula")}{nx ? (`; ${short(nx.c.name)} ${nx.status === "acontecendo" ? "acontece agora" : `volta em ${nx.daysTo} dias`}`) : ""}</i> : null}
                  {F.open.length ? <i className="l">{s1(F.open.length, "edital aberto", "editais abertos")}</i> : F.buys.length ? <i>{s1(F.buys.length, "edital em 2 anos", "editais em 2 anos")}</i> : null}
                  {q && Math.abs(q.g) >= 0.1 ? <i className={q.g > 0 ? "a" : "l"}>{pct(q.g)} nos 3 meses recentes</i> : null}
                  {fl?.part || fl?.plano ? <i>atende {listE([fl.part ? "particular" : "", fl.plano ? "plano" : ""].filter(Boolean))}</i> : null}
                  {F.trials.length ? <i>{s1(F.trials.length, "estudo clínico ativo", "estudos clínicos ativos")}</i> : null}
                </span>
                <SaveBtn kind="hospital" refId={a.h.cnes} label={a.h.name} />
                {who.length || F.open.length || F.trials.length ? <div className="det">
                  {who.length ? <section><h4>Quem já deu aula</h4>{cel ? <p className="ps-q"><Nomes list={who.map((w) => ({ id: w.id, name: w.name, theme: !!w.theme }))} max={3} go={perfil} /></p> : <Gente list={who} go={perfil} />}</section> : null}
                  {F.open.slice(0, 2).map((b) => <section key={b.id}><h4>Edital aberto até {new Date(b.closes_at!).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}{itemsValue(b) ? `, ${brl(itemsValue(b))}` : ""}</h4><Edital b={b} max={1} /></section>)}
                  {F.trials.length ? <section><h4>{F.trials.length === 1 ? "Estudo clínico ativo" : "Estudos clínicos ativos"}</h4><div className="qm"><ul>{F.trials.slice(0, 2).map((x) => <li key={x.id}><b>{x.title}</b>{safeHref(x.url || "") ? <span><a href={safeHref(x.url || "")} target="_blank" rel="noreferrer">Registro {x.nct} ↗</a></span> : null}</li>)}</ul></div></section> : null}
                </div> : null}
              </article>
            );
          })}
        </div> : null}
        {!mais && accs.length > curta + 1 ? <button className="ps-mais" onClick={() => setMais(true)}>Ver os outros {accs.length - curta} hospitais</button> : null}
      </Sec> : null}
      </div>

      <div className="ps-fl" style={{ order: andar(p.perfil, "palco") }}>
      {ligs.length ? <Sec className="ps-gr" resumo={`${s1(ligs.length, "hospital com médico", "hospitais com médicos")} no palco dos congressos`} t={<><Encontro size={26} /> Onde o palco encontra <em className="gc">{own ? "as suas contas" : "os hospitais"}</em></>} s={`Cada fio liga um hospital ao congresso onde a equipe dele deu ou vai dar aula. Fio roxo: a aula foi ${theme}.`} more={{ l: "Hospitais no palco", go: () => nav.go("palco") }}>
        <Encontros contas={ligs} palcos={D.cols.filter((x) => ligs.some((l) => l.em.some((e) => e.id === x.c.id))).map((x) => ({ id: x.c.id, nome: short(x.c.name), dito: `${short(x.c.name).replace(/\s*[-–]?\s*20\d\d\s*$/, "")} (${x.status === "realizada" ? `edição de ${edYear(x)}` : "programação desta edição"})`, quando: x.status === "realizada" ? `realizado em ${new Date(x.c.start_date + "T12:00").toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}` : x.status === "acontecendo" ? "acontecendo agora" : `${x.predicted ? "previsto para daqui a" : "em"} ${s1(x.daysTo ?? 0, "dia", "dias")}`, ed: x.status === "realizada" ? `edição de ${edYear(x)}` : "programação desta edição" }))} goConta={(id) => nav.go("hospitais", id)} goPalco={(id) => nav.go("eventos", id)} perfil={perfil} />
      </Sec> : null}
      </div>

      </div>
      <div className="ps-two">
        {done < setup.length ? <div className="ps-set"><span><b>Deixe a página mais sua</b>{done} de {setup.length} prontos</span>{setup.filter((x) => !x.ok).slice(0, 2).map((x) => <button key={x.l} onClick={x.go}>{x.l}<Go /></button>)}</div> : null}
      </div>

      <Sec className="ps-gr ps-end" resumo="A página do dia em uma folha, para copiar ou enviar" t={<>Pronto <em className="gc">para levar</em></>} s="A página do dia em uma folha. Vai para o e-mail ou para a reunião com um toque; cada número tem fonte.">
        <div className="ps-folha">
          <header><span><Marca h={28} /></span><small>{day.charAt(0).toUpperCase() + day.slice(1)}</small></header>
          <h3>{fam?.label}<small>{facts(me?.org?.name, AREA_META[ls.area].label, scope)}</small></h3>
          <div>
            <section>{lead.map((l) => <p key={l.k}>{l.x.trim()}</p>)}</section>
            {top.length ? <section><h4>O que pede atenção</h4><ul>{top.map((x) => <li key={x.id} className={`t-${x.tone}`}><b>{x.n}{x.u ? <small> {x.u}</small> : null}</b><span>{x.t}<small>{x.k}</small></span></li>)}</ul></section> : null}
          </div>
          <footer><small>Fontes: {months.length ? `SUS até ${compLabel(months[months.length - 1])}, ` : ""}CNES, PNCP e programações públicas. Conteúdo informativo, não é recomendação comercial.</small>
            <span><button className="lo-btn" onClick={copy}>{copied ? "Copiado" : "Copiar"}</button><a href={`mailto:?subject=${encodeURIComponent(`Lonora · ${AREA_META[ls.area].label} · ${day}`)}&body=${encodeURIComponent(brief)}`}>Enviar por e-mail</a><button onClick={() => window.print()}>Salvar em PDF</button></span></footer>
        </div>
      </Sec>

      <Vivo ls={ls} />
      <Src>Produção: SIH/SUS, mês de processamento. Especialistas e hospitais: CNES. Editais e preços: PNCP. Planos: ANS. Particular: CIHA (só o que o hospital informou). Aulas: programações públicas; o especialista só é ligado ao hospital quando há um único candidato no país. O que você mais abre fica guardado só neste navegador.</Src>
    </div>
  );
}
const famSel = (lo: LO) => (lo.fam?.members ? lo.fam.members.length : 1);
