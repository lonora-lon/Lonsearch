"use client";
/** O encontro à vista: cada hospital ligado por um fio ao congresso onde a equipe dele já deu aula, com o nome de quem falou. No celular, a mesma informação em texto. */
import { Tm } from "./Tempo";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Nomes, type Pessoa } from "./Quem";

export type Ligado = { id: string; nome: string; lugar?: string; quem: Pessoa[]; em: { id: string; tema: boolean }[] };
export type Palco = { id: string; nome: string; quando: string; ed: string; /** a edição em que a equipe falou de fato: nunca o nome da edição que ainda vai acontecer */ dito: string };
export function Encontros({ contas, palcos, goConta, goPalco, perfil }: { contas: Ligado[]; palcos: Palco[]; goConta: (id: string) => void; goPalco: (id: string) => void; perfil: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null), L = useRef(new Map<string, HTMLElement>()), R = useRef(new Map<string, HTMLElement>());
  const [ps, setPs] = useState<{ k: string; a: string; z: string; d: string; t: boolean }[]>([]), [hot, setHot] = useState<string | null>(null);
  const sig = contas.map((c) => c.id + c.em.map((e) => e.id).join()).join("|");
  useLayoutEffect(() => {
    const calc = () => {
      const b = box.current?.getBoundingClientRect(); if (!b) return; const o: typeof ps = [];
      for (const c of contas) c.em.forEach((e, i) => {
        const A = L.current.get(c.id)?.getBoundingClientRect(), Z = R.current.get(e.id)?.getBoundingClientRect(); if (!A || !Z) return;
        // cada fio sai um pouco abaixo do outro: dá para seguir com o olho
        const de = contas.filter((x) => x.em.some((y) => y.id === e.id)), j = de.indexOf(c), y1 = A.top - b.top + A.height / 2 + (i - (c.em.length - 1) / 2) * 7, y2 = Z.top - b.top + Z.height / 2 + (j - (de.length - 1) / 2) * 6, x1 = A.right - b.left + 10, x2 = Z.left - b.left - 14, m = (x2 - x1) * 0.5;
        o.push({ k: `${c.id}>${e.id}`, a: c.id, z: e.id, t: e.tema, d: `M${x1} ${y1}C${x1 + m} ${y1} ${x2 - m} ${y2} ${x2} ${y2}` });
      });
      setPs(o);
    };
    calc(); const ro = new ResizeObserver(calc); if (box.current) ro.observe(box.current); return () => ro.disconnect();
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setHot(null); }, [sig]);
  const on = (id: string) => !hot || hot === id || ps.some((p) => (p.a === hot && p.z === id) || (p.z === hot && p.a === id));
  return (
    <div className="enc" ref={box} onMouseLeave={() => setHot(null)}>
      <svg aria-hidden="true">{ps.map((p) => <g key={p.k} className={`${p.t ? "t" : ""} ${hot ? (p.a === hot || p.z === hot ? "on" : "off") : ""}`}><path d={p.d} /><path d={p.d} className="lz" pathLength={100} style={{ animationDelay: `${-(p.d.length * 37) % 6000}ms` }} /></g>)}</svg>
      <div className="enc-l">{contas.map((c) => <article key={c.id} ref={(e) => { if (e) L.current.set(c.id, e); else L.current.delete(c.id); }} className={on(c.id) ? "" : "off"} onMouseEnter={() => setHot(c.id)}>
        <button onClick={() => goConta(c.id)}>{c.nome}</button>{c.lugar ? <small>{c.lugar}</small> : null}
        <p><Nomes list={c.quem.map((q) => ({ id: q.id, name: q.name }))} max={3} go={perfil} /></p>
        <p className="so"><Tm>No palco de {c.em.map((e) => palcos.find((x) => x.id === e.id)?.dito).filter(Boolean).join(", ").replace(/, ([^,]*)$/, " e $1")}</Tm></p>
      </article>)}</div>
      <div className="enc-r">{palcos.map((x) => <button key={x.id} ref={(e) => { if (e) R.current.set(x.id, e); else R.current.delete(x.id); }} className={on(x.id) ? "" : "off"} onMouseEnter={() => setHot(x.id)} onFocus={() => setHot(x.id)} onClick={() => goPalco(x.id)}><i /><span><b>{x.nome}</b><small>{x.quando}</small><small><Tm>{x.ed}</Tm></small></span></button>)}</div>
    </div>
  );
}
