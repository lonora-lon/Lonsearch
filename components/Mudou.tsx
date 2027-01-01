"use client";
/**
 * O que mudou num edital (1/1/2027, a Lonora viva).
 * O histórico é gravado pelo próprio banco quando o robô relê o edital (lo_purchase_changes): só mudança que pesa numa decisão
 * (prazo, abertura, cancelamento ou suspensão, quantidade e unidade do mesmo item, resultado por item). Nada aqui é guardado do cliente:
 * a "última visita" fica só neste navegador, como o brilho de novo.
 */
import { useEffect, useState } from "react";
import { type LO, type Purchase, type PurchaseChange, brt, brl, compLabel } from "./lonora";
import { compras, carimbo } from "./livro";
import { NF } from "@/lib/intel/nf";
const fmtN = (n: number) => NF.format(Math.round(n));

/** o histórico começou a ser gravado neste dia: antes dele, "sem alteração registrada" não quer dizer nada */
export const HIST_DESDE = "2027-01-01";
const PESA = new Set(["prazo", "abertura", "situacao", "qtd", "unidade", "resultado", "resultado_corrigido"]);
const TZ = { timeZone: "America/Sao_Paulo" } as const;
/** 9h, 9h30, 14h02: a hora do jeito da casa */
const hh = (d: Date) => d.toLocaleTimeString("pt-BR", { ...TZ, hour: "numeric", minute: "2-digit" }).replace(/:00$/, "h").replace(":", "h");

/** valor gravado pelo banco ("2027-01-08 09:00:00+00", horário de Brasília sem fuso) → data e hora de Brasília */
const quando = (v?: string | null) => {
  if (!v) return "";
  const d = new Date(brt(v.replace(" ", "T"))!), soDia = /T12:00:00-03:00$/.test(brt(v.replace(" ", "T"))!);
  const dia = d.toLocaleDateString("pt-BR", { ...TZ, weekday: "short", day: "2-digit", month: "2-digit" }).replace(".", "");
  return soDia ? dia : `${dia}, ${hh(d)}`;
};
/** momento em que a Lonora registrou (timestamp de verdade, com fuso) */
export const registrado = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso), hj = new Date().toLocaleDateString("pt-BR", TZ), on = new Date(Date.now() - 864e5).toLocaleDateString("pt-BR", TZ), dd = d.toLocaleDateString("pt-BR", TZ);
  return dd === hj ? `hoje às ${hh(d)}` : dd === on ? `ontem às ${hh(d)}` : `${d.toLocaleDateString("pt-BR", { ...TZ, day: "2-digit", month: "2-digit" })} às ${hh(d)}`;
};
const num = (v?: string | null) => (v == null || v === "" ? "" : fmtN(Number(v)));

/** a frase da mudança: o que era, como ficou. `forte` = pede atenção (prazo antecipado, cancelamento, item mudou, resultado) */
export function fraseMudanca(c: PurchaseChange): { t: string; forte: boolean } {
  const it = c.item_n ? `Item ${c.item_n}` : "Item";
  switch (c.kind) {
    case "prazo": { const ant = Date.parse(c.depois || "") < Date.parse(c.antes || ""); return { t: `Prazo ${ant ? "antecipado" : "adiado"}: de ${quando(c.antes)} para ${quando(c.depois)}`, forte: ant }; }
    case "abertura": return { t: `Abertura das propostas: de ${quando(c.antes)} para ${quando(c.depois)}`, forte: false };
    case "situacao": return { t: `Situação: de “${c.antes || "sem situação"}” para “${c.depois || "sem situação"}”`, forte: true };
    case "qtd": return { t: `${it}: quantidade de ${num(c.antes)} para ${num(c.depois)}`, forte: true };
    case "unidade": return { t: `${it}: unidade de “${c.antes}” para “${c.depois}”`, forte: true };
    case "resultado": return { t: `Saiu o resultado do ${it.toLowerCase()}${c.depois ? `: ${brl(Number(c.depois))} por unidade` : ""}`, forte: true };
    case "resultado_corrigido": return { t: `Resultado do ${it.toLowerCase()} corrigido: de ${brl(Number(c.antes))} para ${brl(Number(c.depois))} por unidade`, forte: true };
    default: return { t: "Edital encontrado pela Lonora", forte: false };
  }
}

/** edital → mudanças (o mesmo edital em duas linhas é um só: casa pelo número de controle) */
export const controle = (id: string) => id.split(":").slice(1).join(":") || id;
export function mudancasDe(lo: LO, b: Purchase) { return lo.chgOf(b).filter((c) => PESA.has(c.kind)); }
export function detectadoEm(lo: LO, b: Purchase) { return lo.chgOf(b).find((c) => c.kind === "novo")?.detected_at || null; }

/** última leitura do portal de compras: quando terminou e se todos os órgãos responderam */
export function conferidoCompras(lo: LO) {
  const r = [...lo.runs].filter((x) => /^M05 /.test(x.motor || "") && x.finished_at && /^(ok|parcial)$/.test(x.status)).sort((a, b) => b.id - a.id)[0];
  return r ? { em: r.finished_at!, parcial: r.status === "parcial" } : null;
}

/** "Desde sua última visita": só neste navegador; a visita conta como nova depois de 30 minutos longe */
const K = "lonora.visita";
export function useUltimaVisita(chave: string) {
  const [v, setV] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let m: Record<string, { prev: string | null; cur: string }> = {};
    try { m = JSON.parse(localStorage.getItem(K) || "{}"); } catch {}
    const agora = new Date().toISOString(), o = m[chave];
    const n = !o ? { prev: null, cur: agora } : Date.now() - Date.parse(o.cur) > 30 * 60e3 ? { prev: o.cur, cur: agora } : { prev: o.prev, cur: agora };
    m[chave] = n; try { localStorage.setItem(K, JSON.stringify(m)); } catch {}
    setV(n.prev);
  }, [chave]);
  return v;
}

/** ficha do edital: os três horários e o histórico, um processo por vez */
export function Historico({ lo, b }: { lo: LO; b: Purchase }) {
  const l = mudancasDe(lo, b).slice().sort((x, y) => y.detected_at.localeCompare(x.detected_at)), det = detectadoEm(lo, b), conf = b.updated_at;
  return (
    <div className="mu-h">
      <p className="mu-t">
        {b.published_at ? <span>Publicado pela fonte <b>{new Date(b.published_at).toLocaleDateString("pt-BR", TZ)}</b></span> : null}
        {det ? <span>Encontrado pela Lonora <b>{registrado(det)}</b></span> : null}
        {conf ? <span>Última conferência deste edital <b>{registrado(conf)}</b></span> : null}
      </p>
      {l.length ? <ul>{l.map((c) => { const x = fraseMudanca(c); return <li key={c.id} className={x.forte ? "f" : ""}><span>{x.t}</span><small>registrado {registrado(c.detected_at)}</small></li>; })}</ul>
        : <p className="mu-0">Sem alteração registrada {det ? "desde que a Lonora encontrou este edital" : `desde ${new Date(HIST_DESDE + "T12:00:00-03:00").toLocaleDateString("pt-BR", TZ)}, quando o histórico começou`}.</p>}
    </div>
  );
}

/** Personal: o que mudou desde a última visita, o que vence hoje e até quando a Lonora conferiu. Mudança e prazo respondem perguntas diferentes: nunca na mesma lista. */
export function Desde({ lo, ufs, go, lugar }: { lo: LO; ufs: string[]; go: (id?: string) => void; lugar: string }) {
  const prev = useUltimaVisita(`${lo.area}`);
  if (!lo.done || prev === undefined) return null;
  const inT = (u?: string | null) => !ufs.length || (!!u && ufs.includes(u));
  const desde = prev || new Date(Date.now() - 864e5).toISOString(), hojeBR = new Date().toLocaleDateString("sv-SE", TZ);
  const grupos = lo.buys.filter((b) => inT(b.uf)).map((b) => ({ b, l: mudancasDe(lo, b).filter((c) => c.detected_at > desde).sort((x, y) => y.detected_at.localeCompare(x.detected_at)) })).filter((g) => g.l.length)
    .map((g) => ({ ...g, forte: g.l.some((c) => fraseMudanca(c).forte) })).sort((x, y) => Number(y.forte) - Number(x.forte) || y.l[0].detected_at.localeCompare(x.l[0].detected_at));
  const abertos = compras(lo, ufs).abertos.filter((b) => !!b.closes_at), vence = abertos.filter((b) => (b.closes_at || "").slice(0, 10) === hojeBR);
  const conf = conferidoCompras(lo), ult = lo.hospitals.map((h) => h.ref_comp || "").sort().pop();
  const hora = (iso: string) => hh(new Date(iso));
  return (
    <section className="mu-d" aria-label="Desde sua última visita">
      <div className="mu-c">
        <h3>{grupos.length ? <i className="mu-vivo" aria-hidden="true" /> : null}{prev ? "Desde sua última visita" : "Nas últimas 24 horas"}<small>{prev ? registrado(prev) : "primeira visita neste navegador"}</small></h3>
        {grupos.length ? <ul>{grupos.slice(0, 4).map(({ b, l }) => { const x = fraseMudanca(l[0]); return <li key={b.id}><button type="button" onClick={() => go(b.id)}><b>{b.orgao_name || b.unit_name || "Órgão público"}{b.uf ? `, ${b.uf}` : ""}</b><span className={x.forte ? "f" : ""}>{x.t}{l.length > 1 ? ` · e mais ${l.length - 1} ${l.length === 2 ? "mudança" : "mudanças"}` : ""}</span><small>registrado {registrado(l[0].detected_at)}</small></button></li>; })}</ul>
          : <p className="mu-0">{abertos.length === 1 ? <>O único edital aberto da sua linha {lugar} continua igual.</> : abertos.length ? <>Os <span {...carimbo("abertos", ufs)}>{abertos.length} editais abertos</span> da sua linha {lugar} continuam iguais.</> : <>Sem edital aberto da sua linha {lugar} agora.</>}{conf ? ` Conferidos ${registrado(conf.em)}.` : ""}</p>}
        {grupos.length > 4 ? <button type="button" className="mu-mais" onClick={() => go()}>Ver as {grupos.length} mudanças em Compras públicas →</button> : null}
      </div>
      <div className="mu-c">
        <h3>Vence hoje</h3>
        {vence.length ? <ul>{vence.slice(0, 3).map((b) => <li key={b.id}><button type="button" onClick={() => go(b.id)}><b>{b.orgao_name || b.unit_name || "Órgão público"}{b.uf ? `, ${b.uf}` : ""}</b><span className="f">{/T12:00:00-03:00$/.test(b.closes_at || "") ? "fecha hoje" : `fecha hoje às ${hora(b.closes_at!)}`}</span></button></li>)}</ul>
          : <p className="mu-0">{(() => { const p = abertos.map((b) => b.closes_at || "").filter((d) => d.slice(0, 10) > hojeBR).sort()[0]; if (!p) return "Sem edital da sua linha vencendo hoje."; const d = Math.round((Date.parse(p.slice(0, 10)) - Date.parse(hojeBR)) / 864e5); return `Nenhum edital da sua linha vence hoje; o próximo fecha ${d === 1 ? "amanhã" : `em ${d} dias`}.`; })()}</p>}
      </div>
      <div className="mu-c">
        <h3>Você está em dia até</h3>
        <ul className="mu-e">
          {conf ? <li><b>Compras públicas</b><span>conferidas {registrado(conf.em)}</span>{conf.parcial ? <small className="p">parte dos órgãos não respondeu; a próxima leitura tenta de novo</small> : null}</li> : <li><b>Compras públicas</b><span>aguardando a primeira leitura do dia</span></li>}
          {ult ? <li><b>Produção do SUS</b><span>até {compLabel(ult)}, último mês publicado</span></li> : null}
        </ul>
      </div>
    </section>
  );
}
