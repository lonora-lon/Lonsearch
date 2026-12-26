"use client";
import { useMemo, useState } from "react";
import type { LS } from "./store";
import { famIds, type LO } from "./lonora";
import type { CI } from "./congressIntel";
import { useIntel } from "./pages/Intel";
import { Sec, s1, short } from "./pages/Personal";
import { Gente, Nomes, tituloAula, useQuem, type Pessoa } from "./Quem";
import { ASSUNTOS, assuntosDe } from "@/lib/intel/assuntos";
import { porAssunto, porVolume, aulas, carimbo } from "./livro";
import { talkOf } from "./lonora";
import type { Nav } from "./App";
import "./assuntos.css";

/** linhas da escolha que têm assuntos definidos; com muitas linhas ao mesmo tempo a parte não aparece */
const comAssunto = (lo: LO) => { const ids = famIds(lo.fam); return ids.length <= 3 ? lo.fams.filter((f) => ids.includes(f.id) && ASSUNTOS[f.id]) : []; };

/**
 * A linha, assunto por assunto. Tudo respondido: quantas aulas, quem ensinou e em que hospital atende.
 * Nada para configurar; a única ação é abrir os nomes, ali mesmo.
 */
export function Assuntos({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const I = useIntel(ls), Q = useQuem(ls, lo, I.talks as any), [ab, setAb] = useState(""), [mais, setMais] = useState(false);
  const L = useMemo(() => comAssunto(lo).map((f) => ({ f, l: porAssunto(I.talks as any, f) })).filter((x) => x.l.length), [I.talks, lo]);
  if (!L.length) return null;
  const nome = new Map((I.talks as any[]).map((t) => [t.person_id, t.medico as string]));
  return <>{L.map(({ f, l }) => {
    const v = mais ? l : l.slice(0, 6), hs = porVolume(lo);
    return (
      <Sec key={f.id} sl="d" className="ps-gr as" t={<>{f.short}, <em className="gc">assunto por assunto</em></>} s="O que se ensina, quem ensina e onde atende, somando todos os congressos lidos. Uma aula pode tocar em dois assuntos.">
        <div className="as-l">{v.map((s) => {
          const on = ab === `${f.id}.${s.id}`, da = new Set(s.pessoas.flatMap((p) => [...(lo.linksBy.byPerson.get(p) || [])])), h = hs.filter((x) => da.has(x.cnes)), P: Pessoa[] = on ? s.pessoas.filter((p) => nome.get(p)).map((p) => { const a = s.aulas.filter((x) => x.people.includes(p)).sort((x, y) => (y.c?.start_date || "").localeCompare(x.c?.start_date || ""))[0]; return { ...(Q.pick([p], a.cid)[0] || { id: p, name: nome.get(p)!, cid: a.cid, cong: short(a.c?.name || ""), year: a.ano, n: 1 }), talk: tituloAula(a.talk, a.session), theme: false } as Pessoa; }).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) : [];
          return (
            <article key={s.id} className={on ? "on" : ""}>
              <h3>{s.n}</h3><p className="d">{s.d}</p>
              <p className="q">{s.pessoas.length > s.aulas.length ? <>{s1(s.pessoas.length, "médico", "médicos")} em <span {...carimbo("assunto", `${f.id}.${s.id}`)}>{s1(s.aulas.length, "aula", "aulas")}</span></> : <><span {...carimbo("assunto", `${f.id}.${s.id}`)}>{s1(s.aulas.length, "aula", "aulas")}</span>, com {s1(s.pessoas.length, "médico", "médicos")}</>}, em {s1(s.congs.length, "congresso", "congressos")}</p>
              {h.length ? <p className="o"><small>Quem ensina atende em</small><Nomes list={h.map((x) => ({ id: x.cnes, name: x.name }))} max={2} go={(id) => nav.go("hospitais", id)} /></p> : null}
              <button className="as-b" aria-expanded={on} onClick={() => setAb(on ? "" : `${f.id}.${s.id}`)}>{on ? "Fechar" : "Ver quem ensinou"}</button>
              {on ? <Gente list={P} go={(id) => nav.go("perfis", id)} max={8} /> : null}
            </article>
          );
        })}</div>
        {l.length > 6 ? <button className="ps-mais" onClick={() => setMais(!mais)}>{mais ? "Mostrar menos" : `Ver os outros ${l.length - 6} assuntos`}</button> : null}
      </Sec>
    );
  })}</>;
}

/** os assuntos de UM congresso, do mais falado para o menos: nome e quantidade */
export function assuntosDoCongresso(lo: LO, talks: any[], cid: string): { id: string; n: string; q: number }[] {
  const fs = comAssunto(lo); if (!fs.length) return [];
  const a = aulas(talks).filter((l) => l.cid === cid);
  return fs.flatMap((f) => { const m = new Map<string, number>(); for (const l of a) if (talkOf(f, l.talk, l.session)) for (const x of assuntosDe(f.id, l.talk, l.session)) m.set(x, (m.get(x) || 0) + 1); return ASSUNTOS[f.id].filter((s) => m.has(s.id)).map((s) => ({ id: s.id, n: s.n, q: m.get(s.id)! })); }).sort((x, y) => y.q - x.q || x.n.localeCompare(y.n, "pt-BR"));
}

/** Comparação já concluída: o que só existe em um deles e o que se repete, com nomes */
export function SoAqui({ ls, lo, comp, nav }: { ls: LS; lo: LO; comp: CI[]; nav: Nav }) {
  const I = useIntel(ls), A = comp.map((x) => (x.base ? assuntosDoCongresso(lo, I.talks as any, x.c.id) : [])), nome = new Map((I.talks as any[]).map((t) => [t.person_id, t.medico as string])), lidos = comp.filter((x) => x.base).length;
  const G = (i: number) => new Set(comp.flatMap((x, k) => (k === i ? [] : x.famPeople))), S = (i: number) => new Set(A.flatMap((x, k) => (k === i ? [] : x.map((s) => s.id))));
  const gente = (ids: string[]) => ids.filter((p) => nome.get(p)).map((p) => ({ id: p, name: nome.get(p)! })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const vazio = (x: CI) => <b className="na">{x.future ? "aguardando programação" : "programação em pesquisa"}</b>;
  return <>
    {A.some((x) => x.length) ? <><span className="lo-cmp-k">Assuntos</span>{comp.map((x, i) => { const so = A[i].filter((s) => !S(i).has(s.id)), re = A[i].filter((s) => S(i).has(s.id)); return <span key={x.c.id + "as"} className="lo-cmp-v">{!x.base ? vazio(x) : !A[i].length ? <b className="na">nenhum assunto da linha</b> : <>{so.length && lidos > 1 ? <><b><small>Só neste</small></b>{so.map((s) => s.n).join(", ")}</> : null}{re.length || lidos < 2 ? <><b><small>{lidos < 2 ? "O que traz" : "Também no outro"}</small></b>{(lidos < 2 ? A[i] : re).map((s) => s.n).join(", ")}</> : null}</>}</span>; })}</> : null}
    <span className="lo-cmp-k">Quem se repete</span>{comp.map((x, i) => { const g = G(i), re = gente(x.famPeople.filter((p) => g.has(p))), so = gente(x.famPeople.filter((p) => !g.has(p))); return <span key={x.c.id + "rp"} className="lo-cmp-v">{!x.base ? vazio(x) : <>{re.length ? <><b><small>Falam em mais de um</small></b><Nomes list={re} max={3} go={(id) => nav.go("perfis", id)} /></> : lidos > 1 ? <b className="na">ninguém do tema se repete</b> : null}{so.length ? <><b><small>Só neste</small></b><Nomes list={so} max={3} go={(id) => nav.go("perfis", id)} /></> : null}</>}</span>; })}
  </>;
}
