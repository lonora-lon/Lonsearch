"use client";
import { buscar } from "@/lib/intel/busca";
import { useEffect, useMemo, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { type LO, famIds } from "../lonora";
import { Head, Src, Wait, Xls } from "./Lonora";
import { exportCsv } from "./Talks";
import { useIntel } from "./Intel";
import { fatia, temaPorAno, carimbo, MIN_CONG } from "../livro";
import { Instead, Waiting } from "../Live";
import { Capa, fatos } from "../Folha";
import { useMore, MoreBtn } from "../More";
import { safeHref } from "../ui";
import { todayBR } from "@/lib/crawler/dates";
import type { Fora } from "@/lib/intel/foraDosPalcos";
import { NF } from "../../lib/intel/nf";

const fmtN = (n: number) => NF.format(Math.round(n));
const p1 = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/** Quem publica sobre a linha e não foi localizado nas programações lidas: A a Z, fatos com fonte, sem nota. */
export function LoResearchers({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ids = famIds(lo.fam).join(), [d, setD] = useState<{ k: string; v: Fora } | null>(null), [err, setErr] = useState(false), [tent, setTent] = useState(0);
  const [q, setQ] = useState(""), [cn, setCn] = useState(false), [min, setMin] = useState(2), mo = useMore(`${ids}|${q}|${cn}|${min}`, 24);
  useEffect(() => { if (!ids) return; let on = true; setErr(false); fetch(`/api/pesquisadores?area=${ls.area}&linhas=${ids}`).then(async (r) => { if (!r.ok) throw new Error(); const v = await r.json(); if (on) setD({ k: ids, v }); }).catch(() => { if (!on) return; setErr(true); setTimeout(() => on && setTent((x) => x + 1), 8000); }); return () => { on = false; }; }, [ids, ls.area, tent]);
  if (!lo.ready) return <Wait lo={lo} />;
  const v = d?.k === ids ? d.v : null, list = buscar((v?.lista || []).filter((p) => p.n >= min && (!cn || p.cnes)), q, (p) => [p.nome, `${p.inst.join(" ")} ${p.cnes?.onde.join(" ") || ""}`]);
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Pesquisadores fora dos palcos" sub={<>Quem produz ciência sobre {lo.fam?.sci} e ainda não foi visto como palestrante.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Pesquisa fora dos palcos por instituição · ${lo.fam?.short}`, ["Instituição na publicação", "Pesquisadores fora dos palcos", "Publicações da linha", "Mais recente"], (() => { const m = new Map<string, { p: number; n: number; u: string }>(); for (const p of list) for (const i of p.inst.length ? p.inst : ["Sem instituição informada"]) { const v = m.get(i) || { p: 0, n: 0, u: "" }; v.p++; v.n += p.n; if ((p.ultimo || "") > v.u) v.u = String(p.ultimo || ""); m.set(i, v); } return [...m].sort((a, b) => a[0].localeCompare(b[0], "pt-BR")).map(([i, v]) => [i, v.p, v.n, v.u]); })(), { linha: lo.fam?.short, fonte: "OpenAlex e PubMed (autoria com instituição brasileira); programações lidas pela Lonora", nota: "Por instituição, de A a Z. Os nomes dos pesquisadores ficam só na tela da Lonora, com o link de cada publicação." })} />} />
      {err || !v ? <Waiting>Comparando autores com as programações…</Waiting> : <>
        <Capa pg="pesquisadores" t={v.lista.length ? <><b className="r">{v.lista.length === 1 ? "Um pesquisador" : `${fmtN(v.lista.length)} pesquisadores`}</b> publicam sobre {lo.fam?.sci} no Brasil e ainda não apareceram nos palcos que a Lonora leu.</> : <>Nesta linha, quem publica com frequência já apareceu nos congressos lidos.</>}
          list={fatos({ k: "Fora dos palcos lidos", v: v.lista.length, u: v.lista.length === 1 ? "nome" : "nomes", s: "com duas ou mais publicações" }, { k: "Mais presentes na ciência", v: v.lista.filter((p) => p.n >= 3).length, u: "nomes", s: "com três ou mais publicações da linha" }, { k: "No cadastro de hospitais", v: v.lista.filter((p) => p.cnes).length, u: "nomes", s: "iguais aos de um especialista; homônimo possível, confira a identidade antes de usar" }, { k: "Já no palco", v: v.palco, u: "autores", s: "também aparecem em congressos" })} />
        <div className="lx-bar" style={{ marginTop: 16 }}><label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nome, instituição ou hospital" /></label><div className="lx-filters"><div className="seg">{[2, 3, 5].map((n) => <button key={n} className={min === n ? "on" : ""} onClick={() => setMin(n)}>{n} ou mais</button>)}</div><div className="seg"><button className={!cn ? "on" : ""} onClick={() => setCn(false)}>Todos</button><button className={cn ? "on" : ""} onClick={() => setCn(true)}>Com nome no CNES</button></div></div></div>
        {list.length ? <div className="ix-box"><div className="ix-box-h">{fmtN(list.length)} nomes, de A a Z</div>
          {list.slice(0, mo.n).map((p) => <details key={p.nome} className="em-pq"><summary><span><b>{p.nome}</b>{p.obras[0]?.t ? <q>{p.obras[0].t}</q> : null}<small>{[p.inst.join(" · ") || "instituição brasileira, sem nome na base", p.cnes ? `mesmo nome no CNES: ${p.cnes.esp}` : ""].filter(Boolean).join(" · ")}</small></span><em>{p.n} publicações{p.ultimo ? `, a última em ${p.ultimo}` : ""}</em></summary>
            {p.cnes?.onde.length ? <p>Cadastro CNES: {p.cnes.onde.join("; ")}</p> : null}<ul>{p.obras.map((o, i) => <li key={i}>{safeHref(o.u) ? <a href={safeHref(o.u)} target="_blank" rel="noreferrer">{o.t || "Abrir a publicação"} ↗</a> : o.t}{o.y ? <small> · {o.y}</small> : null}</li>)}</ul></details>)}
          <MoreBtn total={list.length} m={mo} /></div> : <Instead act={{ l: "Limpar os filtros", go: () => { setQ(""); setCn(false); setMin(2); } }}>{v.lista.length ? "Nenhum nome com esses filtros." : "Nesta linha, os autores frequentes já foram localizados em congressos."}</Instead>}
        <p className="ix-legal">“Não localizado” fala da base lida, não da pessoa: ela pode ter palestrado em congresso cuja programação ainda não está aqui. {v.duvida ? `${fmtN(v.duvida)} nomes com dúvida de identidade ficaram fora da lista. ` : ""}O mesmo nome no CNES só aparece quando é único no país; homônimo possível, confira a identidade antes de usar. Pedido de correção ou exclusão em <a href="/privacidade">Privacidade</a>.</p></>}
      <Src>Fontes: OpenAlex (publicações com autor no Brasil desde 2021), programações públicas de congressos e cadastro CNES. Sem nota nem ordem de importância. <a onClick={() => nav.go("ciencia")}>Ver as publicações</a></Src>
    </div>
  );
}

/** O mesmo tema no palco, nas publicações e nos estudos, ano a ano. Três medidas diferentes, cada uma no seu quadro. */
export function TresCurvas({ ls, lo }: { ls: LS; lo: LO }) {
  const I = useIntel(ls), ano = Number(todayBR().slice(0, 4));
  const D = useMemo(() => {
    const ys = Array.from({ length: 6 }, (_, i) => ano - 5 + i);
    const T = temaPorAno(I.talks, lo.fam);
    const est = new Map<number, number>(); for (const t of lo.trials) { const y = Number((t.start_date || "").slice(0, 4)); if (y) est.set(y, (est.get(y) || 0) + 1); }
    const pub = new Map<number, number>(); for (const w of lo.works) if (w.year) pub.set(w.year, (pub.get(w.year) || 0) + 1);
    // ano com menos de 100 aulas lidas não mede fatia: fica sem barra, e a tela diz
    return { ys, palco: ys.map((y) => { const x = (T.get(String(y))?.cong || 0) >= MIN_CONG ? fatia(I.talks, lo.fam, y) : null; return x == null ? null : x * 100; }), n: ys.map((y) => T.get(String(y))?.tema || 0), pub: ys.map((y) => pub.get(y) || 0), est: ys.map((y) => est.get(y) || 0) };
  }, [I.talks, ls.byId, lo.fam?.id, lo.works, lo.trials, ano]);
  const Q = ({ t, s, v, f, c }: { t: string; s: string; v: (number | null)[]; f: (x: number) => string; c: string }) => { const mx = Math.max(0, ...v.map((x) => x || 0)); if (!mx) return null; return (
    <div className="em-cv"><b>{t}</b><small>{s}</small><div role="img" aria-label={`${t}: ${D.ys.map((y, i) => `${y}, ${v[i] == null ? "sem base" : f(v[i]!)}`).join("; ")}`}>{D.ys.map((y, i) => <span key={y} className={y === ano ? "cur" : ""}><em {...(t === "No palco" && v[i] ? carimbo("fatia", String(y)) : {})}>{v[i] == null ? "" : v[i] ? f(v[i]!) : ""}</em><i style={{ height: `${v[i] ? Math.max(3, (v[i]! / mx) * 72) : 1}px`, background: v[i] ? c : undefined }} /><u>{String(y).slice(2)}</u></span>)}</div></div>); };
  const ok = D.palco.map((x, i) => (x == null ? -1 : i)).filter((i) => i >= 0), a = ok[0], b = ok[ok.length - 1];
  const fechado = D.ys.length - 2, frase: string[] = [], pico = [...ok.slice(1, -1)].sort((x, y) => D.palco[y]! - D.palco[x]!).find((i) => D.palco[i]! > Math.max(D.palco[a]!, D.palco[b]!) * 1.2);
  if (ok.length >= 2) frase.push(`No palco, ${lo.fam?.members ? "a fatia dessas linhas" : `a fatia de ${lo.fam?.short.toLowerCase()}`} foi de ${p1(D.palco[a]!)}% das aulas lidas (${D.ys[a]}) para ${p1(D.palco[b]!)}% (${D.ys[b]})${pico != null ? `, com pico de ${p1(D.palco[pico]!)}% em ${D.ys[pico]}` : ""}.`);
  if (D.pub[0] >= 10 && D.pub[fechado] >= 10) frase.push(`Nas publicações, foram ${D.pub[0]} em ${D.ys[0]} e ${D.pub[fechado]} em ${D.ys[fechado]}.`);
  if (!D.pub.some(Boolean) && !ok.length) return null;
  return (
    <div className="ix-box">
      <div className="ix-box-h">{ok.length >= 2 ? "Palco, publicações e estudos" : "Publicações e estudos, ano a ano"}</div>
      {frase.length ? <p className="lo-a">{frase.join(" ")}</p> : null}
      <div className="em-cvs">{ok.length >= 2 ? <Q t="No palco" s="% das aulas lidas em cada ano" v={D.palco} f={(x) => `${p1(x)}%`} c="var(--p-roxo)" /> : null}<Q t="Publicações" s="com autor no Brasil" v={D.pub} f={fmtN} c="var(--p-pisc)" /><Q t="Estudos clínicos" s="iniciados no ano, com centro no Brasil" v={D.est} f={fmtN} c="var(--p-agua)" /></div>
      <p className="ix-note">Cada quadro tem a própria medida: não compare a altura de um com a do outro. {ano} ainda está em andamento.{ok.length >= 2 && D.palco.some((x) => x == null) ? ` Ano sem barra no palco ainda tem poucos congressos lidos para comparar.` : ""} Crescer junto não prova que um causou o outro.</p>
    </div>
  );
}
