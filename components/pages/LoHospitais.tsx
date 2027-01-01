"use client";
/** Telas da Lonora separadas de Lonora.tsx na consolidação de 31/12/2026 (mesmo código, mesmo comportamento). */
import { buscar } from "@/lib/intel/busca";
import { Check, Diamante } from "../Selo";
import { Instead, facts } from "../Live";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Menu } from "../Pop";
import { useQuem, Gente } from "../Quem";
import type { LS } from "../store";
import type { Nav } from "../App";
import { useIntel } from "./Intel";
import { exportCsv } from "./Talks";
import { type LO, type Hospital, type Purchase, compLabel, brl, pct, isOpen, isBid, isCred, equipOf, itemsValue, doBR, parte, arred, p1, moveu, janela12 } from "../lonora";
import { Acompanhar } from "../acompanho";
import { safeHref, today, fmtRange, sameBrand, buildSeries } from "../ui";
import { readAll } from "@/lib/supa";
import { Capa, Partes, fatos } from "../Folha";
import { SoAmb } from "../Ambulatorio";
import { emUF, deUF, doLugar, THEMES, nomeLugar } from "@/lib/intel/themes";
import { AREA_CBO, KEY_EQUIP, talkOf } from "../lonora";
import { usePayerFlags } from "../payers";
import { useMore, MoreBtn } from "../More";
import { lugar, carimbo } from "../livro";
import { type CI } from "../congressIntel";
import { Marca } from "../Brand";
import { Nature } from "../Nature";
import { HospitalPayers, AccountTag } from "./Lonora2";
import { CAMINHO, caminhoOf, etapaOf } from "../jornada";
import { openRecorte } from "../FamPicker";
import { usePrefs } from "../prefs";
import { Bar, BuyLine, Empty, Head, InsightCard, LineChart, NoSus, Src, TrialLine, Wait, When, Xls, brlShort, cap1, capF, fmtN, frase, hospFacts, lugarDe, motivo, natG, nextComps, place, projectOLS, thesisOf, ufName, useCI, useInsights, useSignals } from "./Lonora";
function ExportMenu({ n, items }: { n: number; items: { k: string; d: string; run: () => void }[] }) {
  const [open, setOpen] = useState(false), btn = useRef<HTMLButtonElement>(null);
  return (
    <div className="lo-xm">
      <button ref={btn} className="fo-bt" disabled={!n} aria-expanded={open} onClick={() => setOpen(!open)}>Exportar</button>
      {open ? <Menu anchor={btn} onClose={() => setOpen(false)} className="lo-xm-pop">{items.map((x) => <button key={x.k} role="menuitem" onClick={() => { x.run(); setOpen(false); }}><b>{x.k}</b><small>{x.d}</small></button>)}<p>Só fatos públicos sobre as instituições. Nenhum dado de pessoa vai para o CRM.</p></Menu> : null}
    </div>
  );
}
/** Projeção de UMA conta: só com série de 24 meses, volume que sustente a conta (10+ por mês) e estado sem mês faltando. */
const projH = (v: number[], h: Hospital, lo: LO) => (lo.full && v.length === 24 && v.slice(-12).reduce((a, b) => a + b, 0) >= 120 && !lo.gapUF.has(h.uf || "") ? projectOLS(v, 6) : null);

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


/* ───────────── Cruzamentos estratégicos (congresso × palestrante × hospital × mercado) ───────────── */
type TalkX = { person_id: string; congress_id: string; talk: string; session?: string | null; role?: string; c: any; medico: string };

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
const FATO_DE: Record<string, string> = { "Volume SUS": "Quanto faz", "Crescimento": "Como evoluiu", "Edital público": "Editais", "Agenda científica no estado": "Congressos no estado" };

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
        {/* a primeira dúvida de quem visita (31/12/2026): quem compra de fato, antes dos números */}
        <section className="lo-vs-comp"><em>Quem compra</em><b>{f.buys.length ? `Há ${f.buys.length === 1 ? "um edital" : `${fmtN(f.buys.length)} editais`} da linha com o CNPJ deste hospital ou da mantenedora. Confirme na visita quem conduz a compra: a unidade, a rede ou a mantenedora.` : "Nenhum edital da linha com o CNPJ deste hospital nos últimos 2 anos. Pergunte na visita quem compra: a própria unidade, a rede, a mantenedora ou a secretaria."}</b></section>
        <section className="lo-vs-kpis">
          <span><b>{fmtN(h.q12)}</b>{lo.fam?.proc} no SUS · 12 meses até {compLabel(h.ref_comp)}</span>
          <span><b className={!h.growth ? "" : h.growth > 0 ? "lo-up" : "lo-down"}>{pct(h.growth)}</b>contra os 12 meses anteriores</span>
          <span><b>{brl(h.v12)}</b>pago pelo SUS · 12 meses até {compLabel(h.ref_comp)}</span>
          {h.endo12 > 0 ? <span><b>{parte(h.endo12 / Math.max(1, h.q12))}</b>por via endovascular</span> : <span><b>{parte(pc)}</b>dos hospitais do SUS têm volume menor</span>}
        </section>
        {(() => { const cf = check.slice(0, 3); return cf.length ? <section className="lo-vs-check"><h3>O que confirmar na visita</h3><ol>{cf.map((c, i) => <li key={i}>{c}</li>)}</ol></section> : null; })()}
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
