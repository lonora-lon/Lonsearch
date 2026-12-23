"use client";
import { GUARDA_CLIENTE } from "@/lib/guarda";
import { Tm } from "../Tempo";
import { useEffect, useMemo, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { type LO, compLabel, brl, pct, isOpen, isCred, famIds } from "../lonora";
import { Head, useCI, useSignals, useInsights, InsightRow, ufName, Xls } from "./Lonora";
import { AREA_META } from "./Home";
import { exportCsv } from "./Talks";
import { useEmpresa, VERD, desfazer, emp, type Verd } from "../empresa";
import { Facts, Instead, Waiting } from "../Live";
import { Capa } from "../Folha";
import { priceGroups } from "../insights";
import { edYear } from "../congressIntel";
import { usePrefs } from "../prefs";
import { useMe } from "../me";
import { REGRAS } from "@/lib/intel/regras";
import { UF_NAMES } from "@/lib/intel/themes";

const fmtN = (n: number) => Math.round(n).toLocaleString("pt-BR"), dia = (d: string) => new Date(d).toLocaleDateString("pt-BR");
const nome = (id: string) => AREA_META[id as keyof typeof AREA_META]?.label || id;

/* ───────────── Decisões: o que a empresa fez com o que viu ───────────── */
export function LoDecisions({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const { prefs } = usePrefs(), ufs = prefs?.ufs || [], { ret, ok } = useEmpresa(), [v, setV] = useState<Verd | "">("");
  const m30 = Date.now() - 30 * 864e5, dec = ret.filter((r) => r.verdict === "decidi"), list = ret.filter((r) => !v || r.verdict === v);
  const ins = useInsights(ls, lo), feitos = new Set(ret.map((r) => r.sig_id)), abertos = lo.done && ok ? ins.filter((x) => !feitos.has(x.id) && (!x.uf || !ufs.length || ufs.includes(x.uf))).slice(0, 6) : [];
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Decisões" sub="O que a sua empresa decidiu sobre cada sinal, e quando. Privado: nenhuma outra empresa vê." right={<Xls n={list.length} onClick={() => exportCsv("Decisões", ["Data", "Resposta", "Sinal", "Decisão", "Área"], list.map((r) => [r.updated_at.slice(0, 10), VERD[r.verdict], r.title, r.decision, nome(r.area)]))} />} />
      <Facts list={[{ v: dec.filter((r) => Date.parse(r.updated_at) >= m30).length, l: "decisões nos últimos 30 dias", tone: "agua" }, { v: ret.filter((r) => r.verdict === "investigar").length, l: "sinais para investigar", tone: "roxo" }, { v: dec.length, l: "decisões registradas ao todo", tone: "piscina" }, { v: ret.filter((r) => r.verdict === "incorreto").length, l: "correções pedidas", tone: "laranja" }]} />
      {ret.length ? <>
        <div className="lx-bar" style={{ marginTop: 16 }}><div className="seg"><button className={!v ? "on" : ""} onClick={() => setV("")}>Todas · {ret.length}</button>{(Object.keys(VERD) as Verd[]).map((k) => { const n = ret.filter((r) => r.verdict === k).length; return n ? <button key={k} className={v === k ? "on" : ""} onClick={() => setV(k)}>{VERD[k]} · {n}</button> : null; })}</div></div>
        <div className="ix-box">{list.map((r) => <div key={r.id} className="ix-li ix-li-row em-dl"><div><b>{r.title}</b>{r.decision ? <p>{r.decision}</p> : null}<small>{VERD[r.verdict]} · {dia(r.updated_at)} · {nome(r.area)}</small></div><div className="em-dl-a">{r.cnes && r.area === ls.area ? <button className="lo-more" onClick={() => nav.go("hospitais", r.cnes!)}>Abrir a conta</button> : null}<button className="lo-more" onClick={() => desfazer(r.id)}>Desfazer</button></div></div>)}</div>
      </> : ok ? <Capa t={<>Cada sinal pode virar uma decisão. A Lonora guarda <b className="r">o que vocês decidiram</b>, <b className="p">quando</b> e <b className="a">por quê</b>.</>} p={<p>Em cada sinal há o botão Decidir. O que a sua equipe marcar aparece aqui, com a data. Nenhuma outra empresa vê.</p>} acts={<button onClick={() => nav.go(lo.fam ? "descobertas" : "congressos")}>{lo.fam ? "Ver os sinais" : "Ver os congressos"}</button>} /> : <Waiting>Abrindo as respostas da sua empresa…</Waiting>}
      {abertos.length ? <div className="ix-box"><div className="ix-box-h">Esperando a sua decisão<small className="ix-h-s">do mais urgente para o menos</small></div><div className="lo-sig-list">{abertos.map((x) => <InsightRow key={x.id} x={x} nav={nav} />)}</div></div> : null}
    </div>
  );
}

/* ───────────── Relatório congelado ───────────── */
type Sec = { h: string; src: string; rows: [string, string, string?][] };
type Snap = { titulo: string; empresa: string | null; secoes: Sec[]; bases: [string, string][] };
type Rel = { id: string; kind: string; title: string; filters: any; rules?: any; snapshot?: Snap; hash: string; created_at: string };

/** Fotografa os números do momento, com filtros, fontes, datas e versão das regras. Depois de guardado, não muda. */
export function useCongelar(ls: LS, lo: LO) {
  const S = useSignals(ls, lo), ci = useCI(ls, lo), { prefs } = usePrefs(), { me } = useMe();
  return async () => {
    const ufs = prefs?.ufs || [], dentro = (u?: string | null) => !ufs.length || (!!u && ufs.includes(u)), H = lo.hospitals.filter((h) => dentro(h.uf));
    const q = H.reduce((a, h) => a + h.q12, 0), v = H.reduce((a, h) => a + Number(h.v12 || 0), 0), cmp = H.filter((h) => !lo.gapUF.has(h.uf || "")), a = cmp.reduce((x, h) => x + h.q12, 0), b = cmp.reduce((x, h) => x + h.qprev, 0);
    const fut = ci.filter((x) => x.future && (x.daysTo ?? 999) <= 365).sort((x, y) => (x.c.start_date || "").localeCompare(y.c.start_date || "")).slice(0, 12);
    const open = lo.buys.filter((x) => isOpen(x) && !isCred(x) && dentro(x.uf)), pg = priceGroups(lo).filter((g) => g.n >= 3 && !g.wide).slice(0, 8), ref = compLabel(lo.hospitals[0]?.ref_comp);
    const secoes: Sec[] = [
      { h: "Mercado no SUS", src: `SIH/SUS, 12 meses até ${ref}`, rows: q ? [[`Procedimentos da linha`, fmtN(q)], ["Valor pago pelo SUS", brl(v)], ["Hospitais com produção", fmtN(H.filter((h) => h.q12).length)], ...(lo.full && b >= 30 ? [["Variação em 12 meses", pct((a - b) / b), lo.gapUF.size ? "só estados com os 24 meses completos" : ""] as [string, string, string]] : [])] : [] },
      { h: "Contas com maior índice", src: "Índice da conta, só fatos da instituição", rows: S.ranked.filter((r) => dentro(r.h.uf)).slice(0, 15).map((r) => [r.h.name, `${r.total} de 100`, [r.h.city && `${r.h.city}/${r.h.uf}`, `${fmtN(r.h.q12)} procedimentos`, r.h.growth != null ? pct(r.h.growth) : "crescimento sem base para comparar", r.cob < r.de ? `índice com ${r.cob} de ${r.de} critérios` : ""].filter(Boolean).join(" · ")]) },
      { h: "Próximos congressos", src: "Programações públicas; ordem por data, sem indicação", rows: fut.map((x) => [x.c.name, x.predicted ? "data prevista" : new Date(x.c.start_date + "T12:00").toLocaleDateString("pt-BR"), x.base ? `${x.famTalks ? `${x.famTalks} aulas do tema` : "tema fora da programação"} ${x.prevBase ? `na edição passada, de ${edYear(x)}` : "na programação desta edição"}` : "aguardando programação"]) },
      { h: "Editais abertos", src: "PNCP", rows: open.slice(0, 30).map((x) => [x.orgao_name || "Órgão público", x.closes_at ? `até ${dia(x.closes_at)}` : "", [x.city && `${x.city}/${x.uf}`, (x.title || "").slice(0, 140)].filter(Boolean).join(" · ")]) },
      { h: "Preço homologado", src: "PNCP, mediana por unidade, um voto por edital", rows: pg.map((g) => [g.label, brl(g.med), `metade dos editais entre ${brl(g.p25)} e ${brl(g.p75)} · ${g.n} editais`]) },
    ].filter((x) => x.rows.length) as Sec[];
    const onde = ufs.length ? ufs.map(ufName).join(", ") : "Brasil", title = `${lo.fam?.label || nome(ls.area)} · ${onde}`;
    const last = (re: RegExp) => { const r = lo.runs.find((x) => re.test(x.motor) && /^(ok|parcial)$/.test(x.status)); return r?.finished_at ? dia(r.finished_at) : ""; };
    const bases = ([["Produção SUS", `mês mais recente ${ref}, lido em ${last(/^M02 /)}`], ["Compras públicas", `lidas em ${last(/^M05 /)}`], ["Publicações", `lidas em ${last(/^M09 /)}`], ["Programações lidas", `${ls.gradeIds.size} edições da área`]] as [string, string][]).filter(([, x]) => !/em $/.test(x));
    const r = await emp("report_save", { kind: "resumo", title: title.slice(0, 200), filters: { area: ls.area, linhas: famIds(lo.fam), estados: ufs, canal: S.canal, perfil: prefs?.perfil || null }, rules: REGRAS, snapshot: { titulo: title, empresa: me?.org?.name || null, secoes, bases } as Snap });
    return r.result ? (r.result.id as string) : (alert(r.error || "Não consegui guardar o relatório."), null);
  };
}
export function Congelar({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const go = useCongelar(ls, lo), [busy, setBusy] = useState(false);
  if (!GUARDA_CLIENTE) return null;
  return <button className="lo-btn-ghost" disabled={busy} title="Guarda estes números com data, filtros e fontes. O relatório guardado não muda mais." onClick={async () => { setBusy(true); const id = await go(); setBusy(false); if (id) nav.go("relatorios", id); }}>{busy ? "Guardando…" : "Guardar relatório"}</button>;
}
export function LoReports({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const [list, setList] = useState<Rel[] | null>(null), [r, setR] = useState<Rel | null>(null), [err, setErr] = useState("");
  const load = () => emp("report_list").then((x) => (x.error ? setErr(x.error) : setList(x.results || [])));
  useEffect(() => { load(); }, []);
  useEffect(() => { setR(null); if (nav.sel) emp("report_get", { id: nav.sel }).then((x) => (x.result ? setR(x.result) : setErr(x.error || "Relatório não encontrado."))); }, [nav.sel]);
  const f = r?.filters, linhas = useMemo(() => (f?.linhas || []).map((id: string) => lo.fams.find((x) => x.id === id)?.short || id).join(", "), [f, lo.fams]);
  if (nav.sel) return (
    <div className="page fade-in em-rel">
      <div className="lo-visit-bar no-print"><button className="lo-btn-ghost" onClick={() => nav.go("relatorios")}>‹ Relatórios guardados</button><span>Números do dia em que foi guardado.</span><button className="lo-btn" disabled={!r} onClick={() => window.print()}>Imprimir ou salvar em PDF</button></div>
      {!r ? <Instead>{err || "Abrindo o relatório…"}</Instead> : <article className="em-folha">
        <header><div className="lx-eyebrow lo-eyebrow">Relatório guardado em {new Date(r.created_at).toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" })}</div><h1>{r.title}</h1><p>{[r.snapshot?.empresa && `Preparado para ${r.snapshot.empresa}`, nome(f?.area || ""), f?.estados?.length ? f.estados.map((u: string) => UF_NAMES[u] || u).join(", ") : "Brasil"].filter(Boolean).join(" · ")}</p></header>
        {(r.snapshot?.secoes || []).map((s) => <section key={s.h}><h2>{s.h}<small>{s.src}</small></h2><table><tbody>{s.rows.map((x, i) => <tr key={i}><th>{x[0]}{x[2] ? <small><Tm>{x[2]}</Tm></small> : null}</th><td><Tm>{x[1]}</Tm></td></tr>)}</tbody></table></section>)}
        <footer><b>Como foi calculado</b><p>{linhas ? `Linhas: ${linhas}. ` : ""}Regras na versão {r.rules?.versao}: índice por {r.rules?.indice}; preço por {r.rules?.preco}; período de {r.rules?.janela}.</p><p>{(r.snapshot?.bases || []).map(([a, b]) => `${a}: ${b}`).join(" · ")}.</p><p>Conteúdo informativo a partir de dados públicos, sem recomendação comercial. Código de conferência: {r.hash.slice(0, 16)}.</p></footer>
      </article>}
    </div>
  );
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Relatórios guardados" sub="Cada relatório guarda os números, os filtros, as fontes e a versão das regras do dia em que foi feito. Se a base mudar depois, ele continua igual." right={lo.fam && lo.done ? <Congelar ls={ls} lo={lo} nav={nav} /> : null} />
      {err ? <Instead tone="laranja">{err}</Instead> : list?.length ? <div className="ix-box">{list.map((x) => <div key={x.id} className="ix-li ix-li-row"><a onClick={() => nav.go("relatorios", x.id)}><b>{x.title}</b><small>{new Date(x.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {nome(x.filters?.area || "")}</small></a><button className="lo-more" onClick={async () => { if (confirm("Apagar este relatório guardado? Não dá para recuperar.")) { await emp("report_remove", { id: x.id }); load(); } }}>Apagar</button></div>)}</div>
        : list ? <Capa t={<>Guarde <b className="p">os números de hoje</b> e volte a eles <b className="a">iguais</b>, mesmo depois que a base mudar.</>} p={<p>O relatório congela mercado, contas, congressos, editais e preços da sua linha e dos seus estados, com fonte, data e código de conferência. Serve para reunião, meta e comparação de um trimestre com o outro.</p>} acts={lo.fam ? <button onClick={() => nav.go("briefing")}>Ver o resumo executivo</button> : null} /> : <Waiting>Abrindo os relatórios…</Waiting>}
    </div>
  );
}
