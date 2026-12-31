"use client";
import { Capa, fatos } from "../Folha";
import { useEffect, useMemo, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { type LO, compLabel, nomeHosp } from "../lonora";
import { readAll, supa } from "@/lib/supa";
import { Head, Src, Wait, useUfScope, UfSelect, Xls } from "./Lonora";
import { exportCsv } from "./Talks";
import { Instead, Waiting } from "../Live";
import { Nature } from "../Nature";
import { useMore, MoreBtn } from "../More";
import { usePayerFlags } from "../payers";
import { NF } from "../../lib/intel/nf";
import { nomeLugar, ufsDe } from "@/lib/intel/themes";

const fmtN = (n: number) => NF.format(Math.round(n));
const back = (c: string, k: number) => { const d = new Date(Date.UTC(Number(c.slice(0, 4)), Number(c.slice(4)) - 1 - k, 1)); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
type R = { cnes: string; part: number; plano: number; uf: string };
type E = { cnes: string; name: string | null; legal_name: string | null; city: string | null; uf: string | null; cnpj: string | null; owner_cnpj: string | null };
/** contagem pequena em cidade pequena pode apontar para um paciente: abaixo de 5, a tela diz só "menos de 5" */
const mask = (n: number) => (n && n < 5 ? "menos de 5" : fmtN(n));
/** se um dos dois é pequeno, a tela não separa: o total entregaria o número escondido por subtração */
const junto = (r: { part: number; plano: number }) => (r.part > 0 && r.part < 5) || (r.plano > 0 && r.plano < 5);

/** Hospitais que atendem particular e planos na linha, e quais deles não aparecem em edital público. Só instituição, só o piso informado. */
export function LoPrivate({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const codes = useMemo(() => lo.procs.filter((p) => p.include && !p.code.startsWith("0702")).map((p) => p.code).sort(), [lo.procs]);
  const key = codes.join(), [d, setD] = useState<{ key: string; rows: R[]; est: Map<string, E>; from: string; to: string } | null>(null), [err, setErr] = useState(false);
  const [tent, setTry] = useState(0), [quem, setQuem] = useState<"tudo" | "part" | "plano">("tudo"), [fora, setFora] = useState(false), sc = useUfScope(), mo = useMore(`${key}|${quem}|${fora}|${sc.uf}`), flags = usePayerFlags();
  useEffect(() => {
    if (!codes.length) return; let on = true; setErr(false);
    (async () => {
      const { data } = await supa().from("lo_ciha_production").select("comp").in("proc", codes) /* AUDIT-OK: códigos das linhas do recorte */.order("comp", { ascending: false }).limit(1), to = data?.[0]?.comp as string | undefined;
      if (!to) { if (on) setD({ key, rows: [], est: new Map(), from: "", to: "" }); return; }
      const from = back(to, 11), raw = await readAll<any>("lo_ciha_production", "cnes,payer,qty,uf", (q: any) => q.in("proc", codes) /* AUDIT-OK: códigos das linhas do recorte */.in("payer", ["particular", "plano"]).gte("comp", from));
      const m = new Map<string, R>(); for (const x of raw) { const o = m.get(x.cnes) || { cnes: x.cnes, part: 0, plano: 0, uf: x.uf }; if (x.payer === "particular") o.part += x.qty; else o.plano += x.qty; m.set(x.cnes, o); }
      const est = new Map<string, E>(), ids = [...m.keys()], ps: Promise<E[]>[] = [];
      for (let i = 0; i < ids.length; i += 80) ps.push(readAll<E>("lo_establishments", "cnes,name,legal_name,city,uf,cnpj,owner_cnpj", (q: any) => q.in("cnes", ids.slice(i, i + 80))));
      for (const l of await Promise.all(ps)) for (const e of l) est.set(e.cnes, e);
      if (on) setD({ key, rows: [...m.values()], est, from, to });
    })().catch(() => { if (!on) return; setErr(true); setTimeout(() => on && setTry((x) => x + 1), 8000); });
    return () => { on = false; };
  }, [key, tent]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!lo.ready) return <Wait lo={lo} />;
  const org = new Set(lo.buys.flatMap((b) => [b.orgao_cnpj]).filter(Boolean) as string[]), sus = new Map(lo.hospitals.map((h) => [h.cnes, h.q12]));
  const V = (r: R) => (quem === "part" ? r.part : quem === "plano" ? r.plano : r.part + r.plano);
  const vis = (r: R) => (quem === "tudo" ? mask(r.part + r.plano) : fmtN(V(r)));
  const full = (d?.key === key ? d.rows : []).map((r) => { const e = d!.est.get(r.cnes); return { ...r, name: nomeHosp(e?.name || e?.legal_name || `Hospital de cadastro ${r.cnes} (nome ainda não localizado)`, e?.city), city: e?.city, uf: e?.uf || r.uf, edital: !!((e?.cnpj && org.has(e.cnpj)) || (e?.owner_cnpj && org.has(e.owner_cnpj))), sus: sus.get(r.cnes) || 0 }; });
  const sco = full.filter((r) => sc.inScope(r.uf) && V(r) > 0 && (quem === "tudo" || !junto(r))), list = sco.filter((r) => !fora || !r.edital).sort((a, b) => Number(/^Hospital de cadastro/.test(a.name)) - Number(/^Hospital de cadastro/.test(b.name)) || V(b) - V(a) || a.name.localeCompare(b.name, "pt-BR"));
  const tot = sco.reduce((a, r) => a + V(r), 0), sem = sco.filter((r) => !r.edital), semSus = sco.filter((r) => !r.sus);
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Particular e planos" sub={<>Hospitais que informaram {lo.fam?.proc || "procedimentos"} fora do SUS, e quais não aparecem em edital público da linha. É o mínimo observado: só entra o que o hospital comunicou.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Particular e planos · ${lo.fam?.short}`, ["Hospital", "CNES", "Cidade", "UF", "Particular (piso)", "Planos (piso)", "Total (piso)", "Edital público da linha"], list.map((r) => [r.name, r.cnes, r.city, r.uf, junto(r) ? "não separado" : fmtN(r.part), junto(r) ? "não separado" : fmtN(r.plano), mask(r.part + r.plano), r.edital ? "sim" : "não localizado"]), { linha: lo.fam?.short, lugar: nomeLugar(ufsDe(sc)), fonte: "CIHA (Comunicação de Informação Hospitalar e Ambulatorial), DATASUS", nota: "Mínimo comunicado fora do SUS, não o total do mercado privado." })} />} />
      {err ? <Waiting>Buscando de novo o que os hospitais informaram…</Waiting> : d?.key !== key && codes.length ? <Waiting>Lendo o que os hospitais informaram…</Waiting> : !full.length ? <Capa t={<>Nenhum hospital informou {lo.fam?.proc || "esta linha"} fora do SUS nos últimos 12 meses publicados.</>} p={<p>Isso não quer dizer que não aconteça no particular: o hospital é que comunica, e muitos não comunicam. Por isso a Lonora não estima esse número.</p>} acts={<button onClick={() => nav.go("hospitais")}>Ver hospitais do SUS</button>} /> : <>
        <Capa pg="particular" t={sco.length ? <><b className="p">{sco.length === 1 ? "Um hospital" : `${fmtN(sco.length)} hospitais`}</b> {sco.length === 1 ? "informou" : "informaram"} atendimento particular ou por plano nesta linha.{sem.length ? <> <b className="r">{sem.length === sco.length ? (sem.length === 1 ? "Ele não aparece" : "Nenhum deles aparece") : `${fmtN(sem.length)} não ${sem.length === 1 ? "aparece" : "aparecem"}`}</b> em edital público.</> : null}</> : <>Nestes estados, nenhum hospital informou atendimento fora do SUS nesta linha.</>}
          list={fatos({ k: "Fora do SUS", v: sco.length, u: sco.length === 1 ? "hospital" : "hospitais", s: "que comunicaram ao Ministério da Saúde" }, { k: "Sem edital da linha", v: sem.length, u: sem.length === 1 ? "hospital" : "hospitais", s: "a compra pode ser direta ou por outro CNPJ" }, { k: "No mínimo", v: tot, u: tot === 1 ? "procedimento" : "procedimentos", s: `de ${compLabel(d!.from)} a ${compLabel(d!.to)}; só o que foi informado` }, { k: "Só fora do SUS", v: semSus.length, u: semSus.length === 1 ? "hospital" : "hospitais", s: "sem produção da linha pelo SUS" })} />
        <div className="lx-bar" style={{ marginTop: 16 }}><div className="lx-filters"><div className="seg">{([["tudo", "Particular e planos"], ["part", "Particular"], ["plano", "Planos"]] as const).map(([k, l]) => <button key={k} className={quem === k ? "on" : ""} onClick={() => setQuem(k)}>{l}</button>)}</div><div className="seg"><button className={!fora ? "on" : ""} onClick={() => setFora(false)}>Todos</button><button className={fora ? "on" : ""} onClick={() => setFora(true)}>Sem edital público</button></div><UfSelect s={sc} ufs={[...new Set(full.map((r) => r.uf).filter(Boolean))].sort()} /></div></div>
        <div className="ix-box">
          <div className="ix-box-h">{fmtN(list.length)} hospitais por volume informado <Nature k="estimativa">piso</Nature></div>
          {list.slice(0, mo.n).map((r) => { const f = flags?.get(r.cnes); return (
            <div key={r.cnes} className={`ix-row em-pv ${sus.has(r.cnes) ? "lo-click" : ""}`} onClick={() => sus.has(r.cnes) && nav.go("hospitais", r.cnes)}>
              <span><b>{r.name}</b><small className="lo-dim">{[r.city && `${r.city}/${r.uf}`, quem === "tudo" && !junto(r) ? [r.part ? `${fmtN(r.part)} particular` : "", r.plano ? `${fmtN(r.plano)} por planos` : ""].filter(Boolean).join(" e ") : "", f?.part && f?.plano ? "cadastro: particular e planos" : f?.part ? "cadastro: particular" : f?.plano ? "cadastro: planos" : "", r.sus ? `${fmtN(r.sus)} no SUS` : "sem produção da linha no SUS"].filter(Boolean).join(" · ")}</small></span>
              <span className={`lo-pill ${r.edital ? "" : "ok"}`}>{r.edital ? "Com edital da linha" : "Sem edital localizado"}</span><b>{vis(r)}<small className="lo-un"> procedimentos</small></b>
            </div>); })}
          <MoreBtn total={list.length} m={mo} />
          {!list.length ? <Instead act={{ l: "Ver o Brasil inteiro", go: () => { sc.setUf(sc.mine.length ? "__br" : ""); setFora(false); } }}>Nestes estados, todos os hospitais ficaram fora do filtro. Amplie para ver os outros estados.</Instead> : null}
          <p className="ix-note">O dado aberto não mostra como cada hospital compra: a falta de edital localizado pode ser outro CNPJ da mesma rede. Volumes abaixo de 5 aparecem como “menos de 5” e, nesses casos, particular e planos não são separados, para proteger pacientes.</p>
        </div></>}
      <Src>Fonte: comunicação de internação e atendimento por fonte pagadora (CIHA/DATASUS), cadastro CNES e PNCP. Piso observado: nunca somado à ANS nem ao SUS.</Src>
    </div>
  );
}
