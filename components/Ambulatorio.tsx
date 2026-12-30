"use client";
/** Linhas feitas só no ambulatório (acesso de diálise, diagnóstico): não existe internação para contar, então a leitura vem do SIA/SUS. Um mês de cada vez: o mais recente que o motor já leu, sempre com o mês na frase. */

import { useEffect, useMemo, useState } from "react";
import { ambLista, nomeU } from "../lib/intel/ambLista";
import { readAll } from "@/lib/supa";
import { parte, type LO, nomeHosp, compLabel, brl } from "./lonora";
import type { LS } from "./store";
import type { Nav } from "./App";
import { Capa, fatos } from "./Folha";
import { Waiting, Instead } from "./Live";
import { useMore, MoreBtn } from "./More";
import { UF_NAMES, emUF, nomeLugar, ufsDe } from "@/lib/intel/themes";
import { exportCsv } from "./pages/Talks";
import { Head, Src, Xls, UfSelect, useUfScope } from "./pages/Lonora";
import { NF } from "../lib/intel/nf";

type A = { cnes: string; uf: string; q: number; v: number; nome: string; cidade: string };
export type Amb = { comp: string; l: A[]; q: number; v: number; ufs: number };
const f = (n: number) => NF.format(Math.round(n));
/** enquanto o motor não leu os 27 estados, o total nunca é chamado de Brasil */
export const ondeLeu = (d: Amb) => (d.ufs < 27 ? `nos ${d.ufs} estados já lidos` : "no Brasil");
const memo = new Map<string, Promise<Amb>>();
export function useAmb(lo: LO, on: boolean) {
  const codes = useMemo(() => lo.procs.filter((p) => p.include).map((p) => p.code).sort(), [lo.procs]), key = codes.join();
  const [r, setR] = useState<{ key: string; v: Amb | null } | null>(null), [tent, setTent] = useState(0);
  useEffect(() => {
    if (!on || !codes.length) return; let viva = true;
    if (!memo.has(key)) memo.set(key, (async () => {
      const x = await readAll<{ cnes: string; comp: string; uf: string; qty: number; value: number }>("lo_amb_production", "cnes,comp,proc,uf,qty,value", (q: any) => q.in("proc", codes)); /* AUDIT-OK: códigos da linha */
      const comp = x.map((y) => y.comp).sort().pop() || "", m = new Map<string, A>();
      for (const y of x) if (y.comp === comp) { const o = m.get(y.cnes) || { cnes: y.cnes, uf: y.uf, q: 0, v: 0, nome: "", cidade: "" }; o.q += y.qty; o.v += Number(y.value || 0); m.set(y.cnes, o); }
      const ids = [...m.keys()], ps: Promise<any[]>[] = []; for (let i = 0; i < ids.length; i += 80) ps.push(readAll<any>("lo_establishments", "cnes,name,legal_name,city,uf", (q: any) => q.in("cnes", ids.slice(i, i + 80))));
      for (const l of await Promise.all(ps)) for (const e of l) { const o = m.get(e.cnes); if (o) { o.nome = nomeHosp(e.name || e.legal_name, e.city); o.cidade = e.city || ""; o.uf = e.uf || o.uf; } }
      const l = [...m.values()].sort((a, b) => b.q - a.q || a.nome.localeCompare(b.nome, "pt-BR"));
      return { comp, l, q: l.reduce((a, y) => a + y.q, 0), v: l.reduce((a, y) => a + y.v, 0), ufs: new Set(l.map((y) => y.uf)).size };
    })().catch((e) => { memo.delete(key); throw e; }));
    memo.get(key)!.then((v) => viva && setR({ key, v })).catch(() => { if (!viva) return; setR({ key, v: null }); setTimeout(() => viva && setTent((x) => x + 1), 8000); });
    return () => { viva = false; };
  }, [key, on, tent]); // eslint-disable-line react-hooks/exhaustive-deps
  return r?.key === key ? r.v : undefined; // undefined = lendo · null = não respondeu
}
export function SoAmb({ ls, lo, nav, title }: { ls: LS; lo: LO; nav: Nav; title: string }) {
  const d = useAmb(lo, true), sc = useUfScope(), [q, setQ] = useState(""), mo = useMore(`${sc.uf}|${q}|${lo.fam?.id}`), nm = (lo.fam?.short || "").toLowerCase(), proc = lo.fam?.proc || "procedimentos";
  // Unidade sem nome no cadastro entra com o CNES; estado sem produção não troca sozinho para o Brasil (lib/intel/ambLista.ts).
  const L = ambLista(d?.l || [], sc.inScope, q), fora = L.fora, dentro = L.dentro, com = L.lista, sem = L.semNome;
  const uf = [...(d?.l || []).reduce((m, x) => m.set(x.uf, (m.get(x.uf) || 0) + x.q), new Map<string, number>())].sort((a, b) => b[1] - a[1]), tot = L.total, mx = com[0]?.q || 1;
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title={title} sub={<>{lo.fam?.short} é feito no ambulatório, sem internação. A leitura vem da produção ambulatorial do SUS.</>} right={<Xls n={com.length} onClick={() => exportCsv(`Ambulatório SUS · ${lo.fam?.short}${sc.uf && sc.uf !== "__br" ? ` · ${sc.uf}` : ""}${q ? ` · busca ${q}` : ""}`, ["Unidade", "CNES", "Cidade", "UF", `Produção aprovada em ${compLabel(d!.comp)}`, "Valor aprovado (R$)"], L.linhas.map((r) => [...r]), { linha: lo.fam?.short, lugar: nomeLugar(ufsDe(sc)), periodo: compLabel(d!.comp), fonte: "SIA/SUS (produção ambulatorial aprovada), DATASUS; cadastro CNES" })} />} />
      {d === undefined || d === null ? <Waiting>Lendo a produção ambulatorial…</Waiting> : !d.l.length ? <Instead act={{ l: "Ver os congressos da linha", go: () => nav.go("eventos") }}>A produção ambulatorial desta linha está sendo lida; os estados entram nos próximos ciclos.</Instead> : <>
        <Capa t={!fora && tot ? <>Em {compLabel(d.comp)}, o SUS aprovou <b className="p">{f(tot)} {proc}</b> {sc.uf && sc.uf !== "__br" ? emUF(sc.uf) : sc.mine.length && !sc.uf ? "nos seus estados" : ondeLeu(d)}, em <b className="a">{f(dentro.length)} {dentro.length === 1 ? "unidade" : "unidades"}</b>.</> : <>Em {compLabel(d.comp)}, {sc.uf && sc.uf !== "__br" ? emUF(sc.uf).toLowerCase() : "nos seus estados"} ainda não há {proc} no que já foi lido. {ondeLeu(d).replace(/^n/, "N")}, foram {f(d.q)}, em {f(d.l.length)} unidades.</>}
          acts={fora ? <button onClick={() => sc.setUf("__br")}>Ver o Brasil inteiro</button> : undefined}
          p={<p>{d.ufs < 27 ? <><b>A leitura desta base ainda está em andamento:</b> entraram {d.ufs} de 27 estados, no mês de {compLabel(d.comp)}. Os outros entram nos próximos ciclos, então este ainda não é o total do país. </> : <>É o mês mais recente já lido. </>}Quando houver 24 meses, a página passa a mostrar crescimento.</p>}
          list={fatos(uf[0] ? { k: "Onde mais se faz", v: UF_NAMES[uf[0][0]] || uf[0][0], s: `${f(uf[0][1])} no mês, ${parte(uf[0][1] / d.q)} do que foi lido` } : null, !fora && dentro[0]?.nome ? { k: "Maior unidade", v: dentro[0].q, s: `${dentro[0].nome}, ${[dentro[0].cidade, dentro[0].uf].filter(Boolean).join("/")}` } : null, !fora && tot ? { k: "Valor aprovado", v: brl(dentro.reduce((a, x) => a + x.v, 0)), s: `produção aprovada pelo SUS em ${compLabel(d.comp)}` } : null, { k: "Já lidos", v: d.ufs, u: d.ufs === 1 ? "estado" : "estados", s: "de 27; os outros entram nos próximos ciclos" })} />
        <div className="lx-bar"><label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar unidade ou cidade" /></label><div className="lx-filters"><UfSelect s={sc} ufs={uf.map((x) => x[0]).sort()} /></div></div>
        <div className="ix-grid2">
          <div className="ix-box"><div className="ix-box-h">Quem faz {nm}<small className="ix-h-s">{compLabel(d.comp)}, do maior para o menor{fora ? ", nos estados já lidos" : ""}</small></div>
            {com.slice(0, mo.n).map((x) => <div key={x.cnes} className="ix-row"><span>{nomeU(x)}<small className="lo-dim" style={{ display: "block" }}>{[x.cidade, x.uf].filter(Boolean).join("/")}</small></span><span className="ix-bar"><i style={{ width: `${Math.max(3, (x.q / mx) * 100)}%` }} /></span><b>{f(x.q)}</b></div>)}
            <MoreBtn total={com.length} m={mo} />
            {!com.length ? <p className="ix-empty">{fora ? "Escolha “Ver o Brasil inteiro” para ver as unidades dos estados já lidos." : "Limpe a busca para ver todas as unidades."}</p> : sem ? <p className="ix-note">{f(sem)} {sem === 1 ? "unidade aparece" : "unidades aparecem"} pelo número do cadastro (CNES): o nome ainda não foi lido no cadastro de hospitais. {sem === 1 ? "Está na lista, na planilha e no total" : "Estão na lista, na planilha e no total"}.</p> : null}
          </div>
          <div className="ix-box"><div className="ix-box-h">Por estado<small className="ix-h-s">{compLabel(d.comp)}</small></div>
            {uf.slice(0, 12).map(([u, n]) => <div key={u} className="ix-row"><span>{UF_NAMES[u] || u}</span><span className="ix-bar"><i style={{ width: `${Math.max(3, (n / uf[0][1]) * 100)}%` }} /></span><b>{f(n)}</b></div>)}
          </div>
        </div></>}
      <Src>SIA/SUS, produção ambulatorial aprovada (mês de processamento), e cadastro CNES. Nunca somada às internações. <a onClick={() => nav.go("eventos")}>Ver os congressos da linha</a></Src>
    </div>
  );
}
