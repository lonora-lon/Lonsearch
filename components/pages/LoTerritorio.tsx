"use client";
/** Telas da Lonora separadas de Lonora.tsx na consolidação de 31/12/2026 (mesmo código, mesmo comportamento). */
import { useMemo, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { type LO, compLabel, pct, isBid, doBR, parte, pagos, moveu } from "../lonora";
import { today, normTxt } from "../ui";
import { Capa } from "../Folha";
import { SoAmb } from "../Ambulatorio";
import { UF_NAMES, emUF, oUF, OUF, noLugar } from "@/lib/intel/themes";
import dynamic from "next/dynamic";
import { SRC_COLOR, SRC_HINT, type Src as SrcK } from "../insights";
import { usePayerFlags, useBenef, useCiha } from "../payers";
import { variaUF, carimbo } from "../livro";
import { usePrefs } from "../prefs";
import { Bar, Head, InsightCard, NoSus, Pulse, ShareRing, Src, Wait, fmtN, natG, place, ufName, useInsights, useSignals } from "./Lonora";
/** o contorno dos estados é pesado: só chega ao abrir o Território */
const BrazilMap = dynamic(() => import("./BrazilMap"), { ssr: false, loading: () => <div className="lo-br" style={{ minHeight: 420 }} /> });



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
    return layer === "vol" ? v.vol : layer === "cresc" ? variaUF(lo, u) : layer === "pncp" ? v.pncp : layer === "spec" ? v.spec : layer === "cong" ? v.famT : layer === "trial" ? v.trial : layer === "priv" ? (lo.ans?.ready ? lo.ans.byUf.get(u)?.events ?? null : null) : v.ins;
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
  const unit: Record<LayerK, string> = { vol: `${lo.fam?.proc} ${pagos(lo.fam?.proc)} pelo SUS em 12 meses`, cresc: "variação de 12 meses contra os 12 anteriores", spec: "especialistas da área (pessoas distintas) no cadastro de estabelecimentos", pncp: `editais de ${lo.fam?.device} nos últimos 2 anos`, cong: `aulas sobre ${lo.fam?.short.toLowerCase()} nos congressos do estado (programações lidas)`, trial: "estudos clínicos com centro no estado", ins: "sinais de mercado ativos", part: `registros particulares informados pelos hospitais (CIHA${ciha ? `, ${compLabel(ciha.from)} a ${compLabel(ciha.to)}` : ""}; é o mínimo observado)`, benef: `pessoas com plano de assistência médica (ANS${ben ? `, ${ben.period}` : ""})`, priv: `internações pagas por planos (ANS, ${compLabel(lo.ans?.from)} a ${compLabel(lo.ans?.to)})` };
  const curta: Record<LayerK, string> = { vol: `${lo.fam?.proc} pelo SUS em 12 meses`, cresc: "em 12 meses", spec: "especialistas da área", pncp: "editais em 2 anos", cong: "aulas sobre o tema", trial: "estudos clínicos", ins: "sinais ativos", part: "registros particulares", benef: "pessoas com plano", priv: "internações pagas por planos" };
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
  const answer = !ranked.length ? (layer === "cresc" && !lo.full ? "A comparação de crescimento precisa de 24 meses de série, ainda em carga." : "Nenhum estado tem registro desta pergunta para a linha escolhida.")
    : layer === "cresc" ? (() => { const up = ranked.filter((x) => x.v > 0), dn = ranked.filter((x) => x.v < 0), est = ranked.length - up.length - dn.length, u = dn[dn.length - 1];
      return <>{up.length ? <><b>{OUF(up[0].u)}</b> foi quem mais cresceu, <b>{pct(up[0].v)}</b> em um ano: de {fmtN(data.get(up[0].u)?.prev || 0)} para <span {...carimbo("vol", up[0].u)}>{fmtN(data.get(up[0].u)?.vol || 0)}</span> {lo.fam?.proc}. {(() => { const q = [...up].sort((a, b) => ((data.get(b.u)?.vol || 0) - (data.get(b.u)?.prev || 0)) - ((data.get(a.u)?.vol || 0) - (data.get(a.u)?.prev || 0)))[0], n = (data.get(q.u)?.vol || 0) - (data.get(q.u)?.prev || 0); return q.u !== up[0].u && n > 0 ? <>Em quantidade, foi <b>{oUF(q.u)}</b>, com {fmtN(n)} a mais. </> : null; })()}</> : "Nenhum estado cresceu além da oscilação normal. "}{u ? <>{up.length ? "A maior queda foi" : "A maior queda"} {emUF(u.u)}, <b>{pct(u.v)}</b>. </> : null}{est ? `${est === 1 ? "Um estado ficou estável" : `${est} estados ficaram estáveis`}.` : ""}</>; })()
    : <>{nomeReg ? <>{nomeReg}, </> : null}<b>{nomeReg ? oUF(ranked[0].u) : OUF(ranked[0].u)}</b> tem mais: <b>{show(ranked[0].v)}</b> {curta[layer]}{total ? `, ${parte(ranked[0].v / total)} do Brasil` : ""}{ranked[1] ? <>. Depois vêm <b>{oUF(ranked[1].u)}</b>, com {show(ranked[1].v)}{ranked[2] ? <>, e <b>{oUF(ranked[2].u)}</b>, com {show(ranked[2].v)}</> : null}</> : null}.</>;
  const sel = nav.sel && UF_NAMES[nav.sel] ? nav.sel : undefined;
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
      <Head ls={ls} lo={lo} title="Território" sub="Escolha a pergunta. A resposta vem escrita e o mapa muda junto." />
      <div className="lo-lens" role="tablist">{LENSES.filter((x) => (x.k !== "priv" || lo.ans?.ready) && (x.k !== "benef" || ben) && (x.k !== "part" || ciha?.part) && (moreL || x.k === layer || (["vol", "cresc", "priv", "pncp"] as string[]).includes(x.k)) && !(x.k === "pncp" && lo.ans?.ready && !moreL && layer !== "pncp")).map((x) => <button key={x.k} role="tab" aria-selected={layer === x.k} className={layer === x.k ? "on" : ""} onClick={() => setLayer(x.k)}>{x.ask}</button>)}<button className="lo-lens-more" onClick={() => setMoreL(!moreL)}>{moreL ? "Menos perguntas" : "Mais perguntas"}</button></div>
      <div className="br2-reg" role="tablist" aria-label="Região">{Object.entries(REG).map(([k, [l]]) => <button key={k} role="tab" aria-selected={reg === k} className={reg === k ? "on" : ""} onClick={() => { setReg(k); if (sel) nav.go("mapa"); }}>{l}</button>)}</div>
      <Capa pg="mapa" t={answer} p={<p>Quanto mais {layer === "cresc" ? "intensa a cor (água é alta, laranja é queda), maior a variação de 12 meses contra os 12 anteriores" : `escuro o estado, maior o número de ${unit[layer]}`}.</p>} />
      <div className="lo-map">
        <BrazilMap lo={lo} val={val} color={color} show={show} sel={sel} foco={foco} periodo={periodo} ficha={ficha} layer={curta[layer].charAt(0).toUpperCase() + curta[layer].slice(1)} max={max} diverging={layer === "cresc"} onPick={pick} onHosp={(c) => nav.go("hospitais", c)} />
        <div className="lo-map-side">
          {!sel || !d ? (
            <>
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
        </div>
      </div>
      <Src>Contornos: IBGE. Volume: SIH/SUS{lo.ans?.ready ? " · Saúde suplementar: ANS D-TISS (12 meses fechados; os meses mais recentes ficam de fora porque os prestadores enviam com atraso)" : ""} · Especialistas: CNES · Editais: PNCP · Congressos: base Lonora · Estudos: ClinicalTrials.gov. Pontos = hospitais, do tamanho do volume no SUS.</Src>
    </div>
  );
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
