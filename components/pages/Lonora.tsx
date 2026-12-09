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
import { UF_NAMES, THEMES } from "@/lib/intel/themes";

/* ───────────── peças ───────────── */
const fmtN = (n: number) => n.toLocaleString("pt-BR");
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
  <span className="ix-bar"><i style={{ width: `${Math.max(3, (v / (max || 1)) * 100)}%`, background: color || "#5b6bff" }} /></span>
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

/* ───────────── 1. Visão (as 5 perguntas) ───────────── */
export function LoOverview({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const S = useSignals(ls, lo);
  if (!lo.ready) return <Wait lo={lo} />;
  const H = lo.hospitals.filter((h) => h.q12 > 0);
  const q12 = H.reduce((a, h) => a + h.q12, 0), qprev = lo.hospitals.reduce((a, h) => a + h.qprev, 0);
  const ref = lo.hospitals[0]?.ref_comp;
  const byUf = new Map<string, { q: number; p: number }>();
  for (const h of lo.hospitals) { if (!h.uf) continue; const v = byUf.get(h.uf) || { q: 0, p: 0 }; v.q += h.q12; v.p += h.qprev; byUf.set(h.uf, v); }
  const ufMoves = !lo.full ? [] : [...byUf.entries()].filter(([, v]) => v.p >= 10).map(([uf, v]) => ({ uf, ...v, d: (v.q - v.p) / v.p })).sort((a, b) => b.d - a.d);
  const openBuys = lo.buys.filter(isOpen);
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
      <Head ls={ls} lo={lo} title={`Radar ${lo.fam?.short || ""}`} sub="As cinco perguntas que a indústria faz, respondidas com dados públicos cruzados: SUS, hospitais, compras públicas, congressos e ciência. Cada número abre a sua fonte." />
      <div className="lo-kpis">
        <button onClick={() => nav.go("hospitais")}><b>{fmtN(H.length)}</b><span>hospitais com {lo.fam?.proc} no SUS</span></button>
        <button onClick={() => nav.go("hospitais")}><b>{fmtN(q12)}</b><span>procedimentos em 12 meses {lo.full && qprev ? <em className={q12 >= qprev ? "up" : "down"}>{pct((q12 - qprev) / qprev)}</em> : null}</span></button>
        <button onClick={() => nav.go("compras")}><b>{fmtN(openBuys.length)}</b><span>editais abertos de {lo.fam?.device}</span></button>
        <button onClick={() => nav.go(THEMES[ls.area] ? "temas" : "congressos")}><b>{fmtN(aortaC.length)}</b><span>congressos com sessões sobre {lo.fam?.short.toLowerCase()}</span></button>
        <button onClick={() => nav.go("ciencia")}><b>{fmtN(lo.works.length)}</b><span>publicações com autor no Brasil desde 2021</span></button>
      </div>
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
          a={<>{fmtN(spk.length)} médicos palestraram sobre {lo.fam?.short.toLowerCase()} nas programações públicas e {fmtN(brAuthors.size)} autores com vínculo no Brasil publicaram sobre o tema desde 2021. Lista em ordem alfabética, só com fatos.</>}>
          <div className="lo-names">{spk.slice(0, 18).map(([id, v]) => <a key={id} onClick={() => nav.go(THEMES[ls.area] ? "perfis" : "medicos", id)}>{v.name}<small>{v.congs.size}</small></a>)}</div>
        </Q>
        <Q n={5} q="Quais contas têm vários sinais e merecem investigação comercial?" go={() => nav.go("oportunidades")} goL="Todas as oportunidades"
          a={S.ranked.length ? <>Cruzando volume, crescimento, compra pública e agenda científica do estado, <b>{S.ranked[0].h.name}</b> lidera com {S.ranked[0].total}/100. A nota é da instituição, com o motivo de cada ponto.</> : "Os sinais aparecem quando a produção do SUS estiver carregada."}>
          {S.ranked.slice(0, 6).map((x) => <a key={x.h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("oportunidades", x.h.cnes)}><span><b>{x.h.name}</b><small>{x.h.city || "Cidade não informada"} · {x.h.uf}</small></span><Bar v={x.total} max={100} color="#7c6cff" /><b>{x.total}</b></a>)}
        </Q>
      </div>
      <Src>Fontes: SIH/SUS (DATASUS), CNES, PNCP, OpenAlex e programações públicas de congressos. Produção = AIH aprovadas por mês de processamento; não inclui saúde suplementar nem particular.</Src>
    </div>
  );
}

/* ───────────── 2. Hospitais ───────────── */
export function LoHospitals({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const [q, setQ] = useState(""), [uf, setUf] = useState(""), [only, setOnly] = useState<"todos" | "compra">("todos");
  const S = useSignals(ls, lo);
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
      <Head ls={ls} lo={lo} title="Hospitais" sub={<>{fmtN(lo.hospitals.filter((x) => x.q12).length)} hospitais com {lo.fam?.proc} no SUS nos 12 meses até {compLabel(lo.hospitals[0]?.ref_comp)}. Ordem: volume.</>}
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
                <div className="ix-box">
                  <div className="ix-box-h">{lo.fam?.proc} por mês · SUS</div>
                  {months.length ? <div className="lo-bars">{months.map((m, i) => <div key={m} title={`${compLabel(m)}: ${perM[i]}`}><i style={{ height: `${Math.max(4, (perM[i] / Math.max(...perM, 1)) * 100)}%` }} /><small>{i % 3 === 0 ? compLabel(m) : ""}</small></div>)}</div> : <p className="ix-empty">Carregando série…</p>}
                </div>
                <div className="ix-grid2">
                  <div className="ix-box">
                    <div className="ix-box-h">Que procedimentos (12 meses)</div>
                    {byProc.map(([code, n]) => <div key={code} className="ix-row"><span title={code}>{procName.get(code)?.name}</span><Bar v={n} max={byProc[0][1]} color={procName.get(code)?.rule === "endovascular" ? "#5b6bff" : "#9aa3b5"} /><b>{n}</b></div>)}
                    {!byProc.length ? <p className="ix-empty">Sem procedimento nos últimos 12 meses.</p> : null}
                  </div>
                  <div className="ix-box">
                    <div className="ix-box-h">Por que olhar este hospital</div>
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
      {b.items?.length ? <ul>{b.items.slice(0, 6).map((it, i) => <li key={i}>{it.qtd ? <b>{fmtN(Number(it.qtd))} {it.unidade || "un"}</b> : null} {it.descricao}{it.valor_unit_est ? <em> · {brl(it.valor_unit_est)} cada (estimado)</em> : null}</li>)}</ul> : null}
      {safeHref(b.url) ? <a className="lo-link" href={safeHref(b.url)} target="_blank" rel="noreferrer">Abrir no PNCP ↗</a> : null}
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
      <Head ls={ls} lo={lo} title="Compras públicas" sub={<>Editais com item de {lo.fam?.device} publicados no PNCP nos últimos 2 anos. {lo.buys.filter(isOpen).length} abertos agora. Mostramos o que foi pedido, o órgão e o valor estimado — nunca quem venceu.</>}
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
          <p className="lo-a" style={{ margin: "0 0 14px" }}>{list.length} edita{list.length === 1 ? "l" : "is"}{total ? <> · valor estimado somado <b>{brl(total)}</b></> : null}</p>
          <div className="lo-buys">{list.map((b) => <BuyLine key={b.id} b={b} />)}</div>
          {!list.length ? <div className="lx-empty">{st === "abertas" ? "Nenhum edital aberto agora. Veja “Todas”." : "Nenhum edital com esses filtros."}</div> : null}
        </>
      )}
      <Src>Fonte: PNCP (Portal Nacional de Contratações Públicas). Edital não é compra realizada; valor estimado não é preço contratado.</Src>
    </div>
  );
}

/* ───────────── 4. Ciência ───────────── */
export function LoScience({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  const [q, setQ] = useState(""), [y, setY] = useState("");
  if (!lo.ready) return <Wait lo={lo} />;
  const years = [...new Set(lo.works.map((w) => w.year).filter(Boolean) as number[])].sort();
  const perY = years.map((yy) => lo.works.filter((w) => w.year === yy).length);
  const inst = new Map<string, number>(); for (const w of lo.works) for (const i of w.institutions || []) if (i.name) inst.set(i.name, (inst.get(i.name) || 0) + 1);
  const insts = [...inst.entries()].sort((a, b) => b[1] - a[1]);
  const s = normTxt(q);
  const list = lo.works.filter((w) => (!y || String(w.year) === y) && (!s || normTxt(`${w.title} ${w.venue} ${(w.authors || []).map((a) => a.name).join(" ")} ${(w.institutions || []).map((i) => i.name).join(" ")}`).includes(s))).sort((a, b) => (b.year || 0) - (a.year || 0) || (a.title || "").localeCompare(b.title || ""));
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Ciência" sub={<>{fmtN(lo.works.length)} publicações sobre {lo.fam?.sci} com pelo menos um autor de instituição brasileira, desde 2021.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Publicações · ${lo.fam?.short}`, ["Ano", "Título", "Periódico", "Instituições no Brasil", "Autores", "DOI", "PMID"], list.map((w) => [w.year, w.title, w.venue, (w.institutions || []).map((i) => i.name).join("; "), (w.authors || []).map((a) => a.name).join("; "), w.doi, w.pmid]))} />} />
      {!lo.works.length ? <Empty lo={lo} what="publicações carregadas" /> : (
        <>
          <div className="ix-grid2" style={{ marginTop: 0 }}>
            <div className="ix-box">
              <div className="ix-box-h">Publicações por ano</div>
              {years.map((yy, i) => <a key={yy} className={`ix-row ix-click ${String(yy) === y ? "cur" : ""}`} onClick={() => setY(String(yy) === y ? "" : String(yy))}><span>{yy}</span><Bar v={perY[i]} max={Math.max(...perY)} /><b>{perY[i]}</b></a>)}
            </div>
            <div className="ix-box">
              <div className="ix-box-h">Instituições brasileiras que mais publicam</div>
              {insts.slice(0, 8).map(([n, c]) => <a key={n} className="ix-row ix-click" onClick={() => setQ(n)}><span>{n}</span><Bar v={c} max={insts[0][1]} color="#7c6cff" /><b>{c}</b></a>)}
            </div>
          </div>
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
  { k: "M05 Compras públicas · PNCP", t: "M05", n: "Compras públicas", src: "PNCP", freq: "diário" },
  { k: "M09 Ciência · OpenAlex", t: "M09", n: "Ciência", src: "OpenAlex", freq: "semanal" },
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
      <Head ls={ls} lo={lo} title="Motores" sub="Como cada dado chega até a tela: fonte oficial → motor → portão de qualidade → banco com origem e data → cruzamento. O que não passa no portão fica retido, com o motivo." />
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
        <div className="lo-flow-col mid"><div className="lo-node intel"><b>Cruzamento</b><small>hospital × compra × congresso × ciência</small></div><div className="lo-node out"><b>Radar {lo.fam?.short}</b><small>{fmtN(lo.hospitals.length)} hospitais · {fmtN(lo.buys.length)} editais · {fmtN(lo.works.length)} publicações</small></div></div>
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
