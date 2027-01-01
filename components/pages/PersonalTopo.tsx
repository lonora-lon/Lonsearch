"use client";
/**
 * O topo da Personal (aprovado pelo Thiago em 31/12/2026, a partir da prévia):
 *  1. No palco: o bloco escuro com a constelação congresso → hospital (quem atende ali e deu aula)
 *  2. O seu mercado hoje: os cartões de número, no mesmo escuro da casa
 *  3. O que só a Lonora junta: de onde veio o crescimento, quem começou e manteve, duas linhas no mesmo hospital
 * Tudo por regra, sem IA. Nome de médico só na tela, de A a Z; congresso por data, nunca por valor.
 */
import React, { useEffect, useMemo, useState } from "react";
import { Diamante, Check } from "../Selo";
import { type LO, type Hospital, compLabel, nomeHosp } from "../lonora";
import { variacao } from "@/lib/intel/firme";
import { parte, pct } from "@/lib/intel/conta";
import { readAll } from "@/lib/supa";
import { Sheet } from "../Pop";
import { minus } from "@/lib/intel/themes";
import { FAIXAS_PRAZO, naFaixa } from "@/lib/intel/prazos";

const NF = new Intl.NumberFormat("pt-BR"), f = (n: number) => NF.format(Math.round(n));
const sinal = (n: number) => (n > 0 ? `+${f(n)}` : n < 0 ? `−${f(-n)}` : "0");
const nomeDe = (h: Hospital) => (/^Hospital de cadastro/.test(h.name) ? (h.city ? `Unidade em ${h.city}` : "Unidade sem nome no cadastro") : nomeHosp(h.name, h.city));

/* ───────── 1. No palco ───────── */
export type NoPalco = {
  big: number; de: number; frase: React.ReactNode; nomes?: React.ReactNode;
  /** universo da fração, por extenso ("dos 6 maiores hospitais em São Paulo e no Paraná"): o número nunca fica sozinho (31/12/2026) */
  universo: React.ReactNode; linha?: string;
  prox?: { d: string; u: string; t: React.ReactNode } | null;
  cgs: { id: string; nome: string; ano: string }[];
  hs: { id: string; nome: string; vol: number; ligado: boolean }[];
  fios: { c: string; h: string; tema: boolean }[];
  datas?: { on: number; tot: number; t: React.ReactNode } | null;
  go: { cg: (id: string) => void; h: (id: string) => void };
};
export function PalcoHero(P: NoPalco) {
  const H = 46, top = 24, n = Math.max(P.cgs.length, P.hs.length), alt = top * 2 + (n - 1) * H;
  const yC = (i: number) => top + (i + (n - P.cgs.length) / 2) * H, yH = (i: number) => top + (i + (n - P.hs.length) / 2) * H;
  const iC = new Map(P.cgs.map((c, i) => [c.id, i])), iH = new Map(P.hs.map((h, i) => [h.id, i]));
  const vmax = Math.max(1, ...P.hs.map((h) => h.vol)), r = (v: number) => 5 + 7 * Math.sqrt(v / vmax);
  const xC = 206, xH = 370, curva = (a: number, b: number) => `M${xC} ${a} C ${xC + 130} ${a}, ${xH - 130} ${b}, ${xH} ${b}`;
  const fios = P.fios.filter((x) => iC.has(x.c) && iH.has(x.h));
  // o movimento só existe no que a pessoa escolheu (antes, alguns fios piscavam pela posição na lista e pareciam mais importantes)
  const [sel, setSel] = useState<{ t: "c" | "h"; id: string } | null>(null);
  const luz = sel ? fios.filter((x) => (sel.t === "c" ? x.c : x.h) === sel.id) : [];
  const nTema = new Set(fios.filter((x) => x.tema).map((x) => x.h)).size;
  const cgN = (id: string) => { const c = P.cgs[iC.get(id)!]; return c ? `${c.nome} ${c.ano}` : ""; }, hN = (id: string) => P.hs[iH.get(id)!]?.nome || "";
  const frase = !sel ? null : sel.t === "h"
    ? (() => { const l = luz; return l.length ? <>Quem atende no <b>{hN(sel.id)}</b> deu aula em {l.map((x, i) => <React.Fragment key={x.c}>{i ? (i === l.length - 1 ? " e " : ", ") : ""}<b>{cgN(x.c)}</b>{x.tema ? " (aula da sua linha)" : ""}</React.Fragment>)}.</> : <>No <b>{hN(sel.id)}</b>, a Lonora ainda não leu aula de médico que atende ali.</>; })()
    : <>Deram aula no <b>{cgN(sel.id)}</b> médicos que atendem em {luz.map((x, i) => <React.Fragment key={x.h}>{i ? (i === luz.length - 1 ? " e " : ", ") : ""}<b>{hN(x.h)}</b>{x.tema ? " (aula da sua linha)" : ""}</React.Fragment>)}.</>;
  const esc = (t: "c" | "h", id: string) => setSel((o) => (o && o.t === t && o.id === id ? null : { t, id }));
  return (
    <section className="ph" aria-label="No palco">
      <div className="ph-tx">
        <span className="ph-rot"><Diamante size={14} />No palco · cruza programações de congresso, cadastro de hospitais e SUS</span>
        <p className="ph-big"><b>{P.big}</b><span>{P.universo}</span></p>
        <h2>{P.frase}{nTema && P.linha ? <> {nTema === P.big ? (P.big === 1 ? "Com aula sobre" : "Todos com aula sobre") : <>{nTema} deles com aula sobre</>} {minus(P.linha)}.</> : null}</h2>
        {P.nomes ? <div className="ph-nomes">{P.nomes}</div> : null}
        {P.prox ? <div className="ph-prox"><div className="d">{P.prox.d}<small>{P.prox.u}</small></div><p>{P.prox.t}</p></div> : null}
      </div>
      {P.cgs.length && P.hs.length ? <div className="ph-mapa">
        <svg className="ph-const" viewBox={`0 0 600 ${alt}`} role="img" aria-label="Congressos ligados aos hospitais onde atende quem deu aula">
          <defs><linearGradient id="phg" x1="0" x2="1"><stop offset="0" stopColor="#8B6CF0" /><stop offset="1" stopColor="#1EA8E0" /></linearGradient></defs>
          {fios.map((x, i) => <path key={i} className={`fio ${x.tema ? "t" : ""}`} d={curva(yC(iC.get(x.c)!), yH(iH.get(x.h)!))} />)}
          {luz.map((x, i) => <path key={`l${i}`} className="luz" style={{ animationDelay: `${-i * 1.1}s` }} d={curva(yC(iC.get(x.c)!), yH(iH.get(x.h)!))} />)}
          {P.cgs.map((c, i) => <g key={c.id} className={`cg ${sel?.t === "c" && sel.id === c.id ? "on" : ""}`} onClick={() => esc("c", c.id)}><circle cx={xC} cy={yC(i)} r="4.5" /><text x={xC - 12} y={yC(i) + 4} textAnchor="end">{corta(c.nome, 27)} {c.ano}</text></g>)}
          {P.hs.map((h, i) => <g key={h.id} className={`h ${h.ligado ? "" : "off"} ${sel?.t === "h" && sel.id === h.id ? "on" : ""}`} onClick={() => esc("h", h.id)}>
            <circle cx={xH} cy={yH(i)} r={r(h.vol)} className="b" />
            <text x={xH + 20} y={yH(i) - 1}>{corta(h.nome, 30)}</text>
            <text className="vol" x={xH + 20} y={yH(i) + 13}>{f(h.vol)} procedimentos{h.ligado ? "" : " · sem aula lida"}</text>
          </g>)}
        </svg>
        <ul className="ph-lista">{P.hs.map((h) => { const cs = fios.filter((x) => x.h === h.id).map((x) => P.cgs[iC.get(x.c)!]); return <li key={h.id} className={h.ligado ? "" : "off"}><button onClick={() => P.go.h(h.id)}><i /><span><b>{h.nome}</b><small>{f(h.vol)} procedimentos{cs.length ? ` · ${cs.map((c) => `${c.nome} ${c.ano}`).join(", ")}` : " · sem aula lida"}</small></span></button></li>; })}</ul>
        {sel ? <div className="ph-sel"><p>{frase}</p><button type="button" onClick={() => (sel.t === "c" ? P.go.cg(sel.id) : P.go.h(sel.id))}>{sel.t === "c" ? "Abrir o congresso" : "Abrir o hospital"} →</button></div> : <p className="ph-dica">Toque num congresso ou num hospital para ver a ligação.</p>}
        <p className="ph-leg"><span><i className="c" />congresso</span><span><i className="h" />hospital com médico no palco</span><span><i className="o" />sem aula lida</span><span><i className="t" />aula da sua linha</span><span>tamanho do círculo = procedimentos no SUS em 12 meses</span></p>
      </div> : null}
      {P.datas && P.datas.tot ? <div className="ph-datas"><span className="dots" aria-hidden="true">{Array.from({ length: Math.min(30, P.datas.tot) }, (_, i) => <i key={i} className={i < P.datas!.on ? "on" : ""} />)}</span><span>{P.datas.t}</span></div> : null}
    </section>
  );
}

/* ───────── 2. cartões no escuro da casa ───────── */
export type Tile = { k: string; rot: string; tom: "p" | "a" | "r" | "l"; selo?: "c" | "d"; big?: React.ReactNode; chip?: React.ReactNode; cap: React.ReactNode; viz?: React.ReactNode; det?: React.ReactNode; /** abre a lista inteira */ mais?: { t: string; on: () => void } };
export function Tiles({ l, cls = "" }: { l: Tile[]; cls?: string }) {
  return <div className={`ct-g n${Math.min(3, l.length)} ${cls}`}>{l.map((c) => (
    <article key={c.k} className={`ct t-${c.tom}`}>
      <h3>{c.rot}{c.selo === "c" ? <span className="sl c"><Check size={13} />Fonte oficial</span> : c.selo === "d" ? <span className="sl d"><Diamante size={13} />Cruzamento</span> : null}</h3>
      {c.big != null ? <p className="ct-big"><b>{c.big}</b>{c.chip ? <em>{c.chip}</em> : null}</p> : null}
      <div className="ct-cap">{c.cap}</div>
      {c.viz ? <div className="ct-viz">{c.viz}</div> : null}
      {c.det ? <p className="ct-det">{c.det}</p> : null}
      {c.mais ? <button type="button" className="ct-mais" onClick={c.mais.on}>{c.mais.t} →</button> : null}
    </article>))}</div>;
}
/** linha de 24 meses, luminosa, que se desenha ao abrir */
export function Linha24({ v, m }: { v: number[]; m?: string[] }) {
  const [on, setOn] = useState<number | null>(null);
  if (v.filter((x) => x > 0).length < 3) return null;
  const mx = Math.max(...v), mn = Math.min(...v.filter((x) => x > 0)), W = 300, Hh = 64, y = (x: number) => Hh - 6 - ((x - mn) / Math.max(1, mx - mn)) * (Hh - 14);
  const X = (i: number) => (i / (v.length - 1)) * W;
  const pts = v.map((x, i) => `${X(i).toFixed(1)} ${y(x).toFixed(1)}`), d = `M${pts.join(" L")}`;
  const k = on ?? v.length - 1, rot = (i: number) => (m?.[i] ? compLabel(m[i]) : "");
  // a curva diz o que é (24 meses, mês a mês) e o valor do ponto: numa captura de tela não se confunde com o total de 12 meses
  return <div className="ct-l24">
    <small className="ct-l24-t">Produção por mês · últimos {v.length} meses</small>
    <svg className="ct-ln" viewBox={`0 0 ${W} ${Hh}`} preserveAspectRatio="none" role="img" aria-label={`Produção por mês nos últimos ${v.length} meses`} onMouseLeave={() => setOn(null)}>
      <path className="ar" d={`${d} L${W} ${Hh} L0 ${Hh}Z`} /><path className="ln" d={d} pathLength={1} />
      {on != null ? <line className="gd" x1={X(on)} x2={X(on)} y1="0" y2={Hh} /> : null}
      <circle className={on == null ? "pul" : "pto"} cx={X(k)} cy={y(v[k])} r="3" />
      {v.map((_, i) => <rect key={i} className="hit" x={X(i) - W / v.length / 2} y="0" width={W / v.length} height={Hh} onMouseEnter={() => setOn(i)} onClick={() => setOn(i)} />)}
    </svg>
    <p className="ct-l24-e"><span>{rot(0)}</span><b>{rot(k)}: {f(v[k])} {v[k] === 1 ? "procedimento" : "procedimentos"}</b><span>{rot(v.length - 1)}</span></p>
  </div>;
}
export function Fatias({ l }: { l: { n: string; v: number }[] }) {
  const tot = l.reduce((a, x) => a + x.v, 0) || 1;
  return <div className="ct-fat" aria-hidden="true"><span>{l.map((x, i) => <i key={i} className={`c${i % 6}`} style={{ width: `${(x.v / tot) * 100}%`, animationDelay: `${i * 0.08}s` }} />)}</span></div>;
}
/* corta na palavra, nunca no meio ("Congresso Brasileiro d…" saía assim) */
const corta = (t: string, n: number) => (t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, "").replace(/[\s,·/–-]+(de|da|do|e)?$/i, "").trim() + "…");
/* editais por prazo em quatro faixas fixas: soma = total aberto, nada se sobrepõe, faixa vazia fica sem número (nunca zero) */
/* editais por prazo em quatro faixas fixas (FAIXAS_PRAZO): soma = total aberto; faixa vazia diz "nenhum" (informação de urgência); tocar abre aqueles editais */
export function Regua({ dias, go }: { dias: number[]; go?: (i: number) => void }) {
  if (!dias.length) return null;
  const c = FAIXAS_PRAZO.map((_, i) => dias.filter((n) => naFaixa(n, i)).length), mx = Math.max(1, ...c);
  return <div className="ct-reg2" aria-label="Editais abertos por prazo">{FAIXAS_PRAZO.map(([, , t], i) => {
    const ok = c[i] > 0 && !!go, inner = <><b>{c[i] ? <>{c[i]}<small>{c[i] === 1 ? " edital" : " editais"}</small></> : <small>nenhum</small>}</b><span className="br"><i style={{ opacity: c[i] ? 0.35 + 0.65 * (c[i] / mx) : 0 }} /></span><small>{t}</small></>;
    return ok ? <button type="button" key={t} className="on" onClick={() => go!(i)} aria-label={`Ver os editais que fecham em ${t}`}>{inner}</button> : <div key={t} className={c[i] ? "on" : "vz"}>{inner}</div>;
  })}</div>;
}

/* ───────── 3. o que só a Lonora junta ───────── */
type Row = { cnes: string; comp: string; proc?: string; qty: number };
export function useJunta(lo: LO, ufs: string[], top: Hospital[]) {
  const inT = (u?: string | null) => !ufs.length || (!!u && ufs.includes(u));
  const months = lo.comps.slice(-24), ok = lo.full && months.length === 24;
  const mov = useMemo(() => (ok ? lo.hospitals.filter((h) => inT(h.uf) && !lo.gapUF.has(h.uf || "") && (h.q12 || h.qprev)) : []), [lo.hospitals, ok, ufs.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const novos = useMemo(() => mov.filter((h) => !h.qprev && h.q12 > 0), [mov]);
  const membros = lo.fam?.members || [];
    const [serie, setSerie] = useState<Map<string, number[]> | null>(null);
  const [linhas, setLinhas] = useState<{ fams: string[]; by: Map<string, Map<string, [number, number]>> } | null>(null);
  useEffect(() => {
    if (!ok || !novos.length) { setSerie(null); return; } let on = true;
    const codes = lo.procs.filter((x) => x.include).map((x) => x.code), ids = novos.map((h) => h.cnes);
    const lotes = Array.from({ length: Math.ceil(ids.length / 80) }, (_, i) => ids.slice(i * 80, i * 80 + 80));
    Promise.all(lotes.map((l) => readAll<Row>("lo_sus_production", "cnes,comp,qty", (q: any) => q.in("cnes", l) /* AUDIT-OK: lotes de 80 */.in("proc", codes).gte("comp", months[12])))).then((rr) => {
      if (!on) return; const m = new Map<string, number[]>(); const w = months.slice(12);
      for (const r of rr.flat()) { const i = w.indexOf(r.comp); if (i < 0) continue; const a = m.get(r.cnes) || w.map(() => 0); a[i] += Number(r.qty) || 0; m.set(r.cnes, a); }
      setSerie(m);
    }).catch(() => {});
    return () => { on = false; };
  }, [ok, novos.map((h) => h.cnes).join(), months[12], lo.procs.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // as duas linhas de maior volume no lugar, em TODOS os hospitais dele (tabela já agregada por hospital e linha)
    if (!ok || membros.length < 2) { setLinhas(null); return; } let on = true;
    readAll<{ family: string; cnes: string; uf: string | null; q12: number; qprev: number }>("lo_r_hospital", "family,cnes,uf,q12,qprev", (q: any) => (ufs.length ? q.in("family", membros).in("uf", ufs) : q.in("family", membros))).then((rows) => {
      if (!on) return; const by = new Map<string, Map<string, [number, number]>>(), soma = new Map<string, number>();
      for (const r of rows) { if (!inT(r.uf)) continue; const h = by.get(r.cnes) || new Map(); h.set(r.family, [Number(r.q12) || 0, Number(r.qprev) || 0]); by.set(r.cnes, h); soma.set(r.family, (soma.get(r.family) || 0) + (Number(r.q12) || 0)); }
      setLinhas({ fams: [...soma.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k), by });
    }).catch(() => {});
    return () => { on = false; };
  }, [ok, membros.join(), ufs.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ok, mov, novos, serie, linhas, months };
}

export function Junta({ lo, ufs, top, proc, go }: { lo: LO; ufs: string[]; top: Hospital[]; proc: string; go: (cnes: string) => void }) {
  const J = useJunta(lo, ufs, top);
  const [lista, setLista] = useState<{ t: string; sub: string; l: { h: Hospital; d: React.ReactNode }[] } | null>(null);
  const hmap = useMemo(() => new Map(lo.hospitals.map((h) => [h.cnes, h])), [lo.hospitals]);
  const lugar = ufs.length ? (ufs.length === 1 ? "no estado" : "nos seus estados") : "no país";
  const out: Tile[] = [];
  // a) de onde veio o crescimento: o mesmo saldo da página (soma de cada hospital), aberto em quatro grupos
  if (J.mov.length) {
    const g = { sub: [] as Hospital[], novo: [] as Hospital[], cai: [] as Hospital[], par: [] as Hospital[] };
    for (const h of J.mov) { if (!h.qprev && h.q12) g.novo.push(h); else if (!h.q12 && h.qprev) g.par.push(h); else if (h.q12 > h.qprev) g.sub.push(h); else if (h.q12 < h.qprev) g.cai.push(h); }
    const d = (l: Hospital[]) => l.reduce((a, h) => a + h.q12 - h.qprev, 0), net = d(J.mov);
    const L = [{ n: g.sub.length, t: "que já faziam e subiram", v: d(g.sub), c: "a" }, { n: g.novo.length, t: "que entraram na série", v: d(g.novo), c: "p" }, { n: g.cai.length, t: "que fizeram menos", v: d(g.cai), c: "l" }, { n: g.par.length, t: "sem produção registrada no SUS no período", v: d(g.par), c: "l2" }].filter((x) => x.n);
    const mx = Math.max(1, ...L.map((x) => Math.abs(x.v))), subiu = [...g.sub, ...g.novo].sort((a, b) => (b.q12 - b.qprev) - (a.q12 - a.qprev)), tot = d(subiu), t3 = d(subiu.slice(0, 3));
    out.push({ k: "dec", rot: "De onde veio a variação", tom: "p", selo: "d", big: sinal(net), chip: proc,
      cap: subiu.length >= 4 && tot > 0 ? (t3 / tot >= 0.6 ? <>Mais da metade do que subiu veio de 3 hospitais: {subiu.slice(0, 3).map((h, i) => <React.Fragment key={h.cnes}>{i ? (i === 2 ? " e " : ", ") : ""}<button className="ct-a" onClick={() => go(h.cnes)}>{nomeDe(h)}</button></React.Fragment>)}.</> : <>O aumento se espalhou: os 3 hospitais que mais cresceram somam só {parte(t3 / tot)} do que subiu.</>) : <>Saldo de cada hospital, somado, em 12 meses contra os 12 anteriores.</>,
      viz: <div className="ct-wf">{L.map((x) => <div key={x.c}><span>{f(x.n)} {x.t}</span><u className={x.c} style={{ width: `${Math.max(2, (Math.abs(x.v) / mx) * 100)}%` }} /><b className={x.v >= 0 ? "a" : "l"}>{sinal(x.v)}</b></div>)}</div>,
      det: "Hospital por hospital, 12 meses contra os 12 anteriores. Sem produção registrada não quer dizer que o hospital parou: pode ter mudado de unidade ou de quem paga. Estado com mês ainda não publicado fica de fora." });
  }
  // b) começou e manteve: entrou na série nos últimos 12 meses e produziu em todos os meses desde então
  if (J.serie) {
    const w = J.months.slice(12);
    const cand = J.novos.map((h) => { const v = J.serie!.get(h.cnes) || []; const i0 = v.findIndex((x) => x > 0); const k = i0 < 0 ? 0 : v.length - i0; return { h, v, i0, k, ok: i0 >= 0 && k >= 3 && v.slice(i0).every((x) => x > 0), tot: v.reduce((a, x) => a + x, 0) }; }).filter((x) => x.ok).sort((a, b) => b.k - a.k || b.tot - a.tot);
    const x = cand[0];
    if (x) { const mx = Math.max(...x.v);
      out.push({ k: "novo", rot: "Começou e manteve", tom: "a", selo: "d", big: <button className="ct-a big" onClick={() => go(x.h.cnes)}>{nomeDe(x.h)}</button>,
        cap: <>Primeiro registro na série em {compLabel(w[x.i0])} e produção em todos os {x.k} meses desde então: {f(x.tot)} {proc}.</>,
        viz: <div className="ct-mes"><span>{x.v.map((q, i) => <i key={i} className={q ? "" : "z"} style={{ height: q ? `${Math.max(12, (q / mx) * 100)}%` : undefined, animationDelay: `${i * 0.05}s` }} />)}</span><small><b>{compLabel(w[0])}</b><b>{compLabel(w[w.length - 1])}</b></small></div>,
        det: `${[x.h.city, x.h.uf].filter(Boolean).join("/")}${cand.length > 1 ? ` · mais ${cand.length - 1} ${cand.length - 1 === 1 ? "começou" : "começaram"} a produzir e ${cand.length - 1 === 1 ? "manteve" : "mantiveram"} no período` : ""}. "Novo na série observada": a data de abertura do serviço se confirma na visita.`,
        mais: cand.length > 1 ? { t: `Ver os ${f(cand.length)} hospitais`, on: () => setLista({ t: "Começou e manteve", sub: `Hospitais ${lugar} com o primeiro registro de ${proc} nos últimos 12 meses e produção em todos os meses desde então. Do maior para o menor volume.`, l: [...cand].sort((a, b) => b.tot - a.tot).map((c) => ({ h: c.h, d: <>Desde {compLabel(w[c.i0])} · {f(c.tot)} {proc}</> })) }) } : undefined });
    }
  }
  // c) duas linhas no mesmo hospital, lado a lado e nunca somadas
  if (J.linhas && J.linhas.fams.length === 2) {
    const [a, b] = J.linhas.fams, nm = (id: string) => lo.fams.find((x) => x.id === id)?.short || id, F = (id: string) => lo.fams.find((x) => x.id === id);
    const cel = (h: Hospital, fm: string) => { const [q, p] = J.linhas!.by.get(h.cnes)?.get(fm) || [0, 0]; const g = !lo.gapUF.has(h.uf || "") && p >= 30 ? variacao(q, p, F(fm)) : null; if (!q) return <td><small className="z">sem registro</small></td>; return <td>{f(q)}<small className={g == null ? "" : g > 0 ? "a" : g < 0 ? "l" : ""}>{p < 30 ? (p ? `eram ${f(p)}` : q ? "novo" : "") : g == null ? "" : g === 0 ? "estável" : pct(g)}</small></td>; };
    const q = (c: string, fm: string) => J.linhas!.by.get(c)?.get(fm)?.[0] || 0;
    const todos = [...J.linhas.by.keys()].filter((c) => q(c, a) > 0 && q(c, b) > 0 && hmap.has(c)).sort((x, y) => q(y, a) + q(y, b) - q(x, a) - q(x, b)).map((c) => hmap.get(c)!);
    const hs = todos.slice(0, 5);
    if (hs.length >= 2) out.push({ k: "duas", rot: "Duas linhas no mesmo hospital", tom: "r", selo: "d", big: f(todos.length), chip: todos.length === 1 ? "hospital" : "hospitais",
      cap: <>fazem {nm(a).toLowerCase()} e {nm(b).toLowerCase()} {lugar}. Uma visita, dois assuntos. Os de maior volume:</>,
      viz: <table className="ct-dl"><thead><tr><th>Hospital</th><th>{nm(a)}</th><th>{nm(b)}</th></tr></thead><tbody>{hs.map((h) => <tr key={h.cnes} onClick={() => go(h.cnes)}><td>{nomeDe(h)}</td>{cel(h, a)}{cel(h, b)}</tr>)}</tbody></table>,
      det: "12 meses, procedimentos de cada linha, nas duas linhas de maior volume do lugar. Volumes separados, nunca somados.",
      mais: todos.length > hs.length ? { t: `Ver os ${f(todos.length)} hospitais com as duas linhas`, on: () => setLista({ t: "Duas linhas no mesmo hospital", sub: `Hospitais ${lugar} com produção no SUS em ${nm(a).toLowerCase()} e em ${nm(b).toLowerCase()} nos últimos 12 meses. Do maior para o menor volume. Volumes separados, nunca somados.`, l: todos.map((h) => ({ h, d: <>{nm(a)}: {f(q(h.cnes, a))} · {nm(b)}: {f(q(h.cnes, b))}</> })) }) } : undefined });
  }
  if (!out.length) return null;
  return <>{lista ? <Sheet label={lista.t} onClose={() => setLista(null)} width={720} className="ct-lista"><h2>{lista.t}</h2><p className="ct-lista-sub">{lista.sub}</p><ol>{lista.l.map(({ h, d }) => <li key={h.cnes}><button type="button" onClick={() => { setLista(null); go(h.cnes); }}><b>{nomeDe(h)}</b><small>{[h.city, h.uf].filter(Boolean).join("/")}</small><span>{d}</span></button></li>)}</ol></Sheet> : null}<div className="ct-sec" id="lonora-junta"><h2>O que só a Lonora <em className="gc">junta</em></h2><p>Leituras feitas com a produção do SUS mês a mês, hospital por hospital</p></div><Tiles l={out} cls="jt" /></>;
}
