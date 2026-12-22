"use client";
/** Mapa de ligações: cada peça e cada caminho do dado, com o estado real. Passe o dedo ou clique para acender o caminho inteiro. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { COLS, EDGES, NODES, STATE_L, type Live, type State } from "./nodes";

export default function WireMap({ live, stateOf, sel, setSel }: { live: Map<string, Live>; stateOf: (id: string) => State; sel: string; setSel: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null), refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [paths, setPaths] = useState<{ k: string; d: string; a: string; z: string }[]>([]);
  useLayoutEffect(() => {
    const calc = () => {
      const b = box.current?.getBoundingClientRect(); if (!b) return;
      const out: { k: string; d: string; a: string; z: string }[] = [];
      for (const [a, z] of EDGES) {
        const A = refs.current[a]?.getBoundingClientRect(), Z = refs.current[z]?.getBoundingClientRect(); if (!A || !Z) continue;
        const x1 = A.right - b.left, y1 = A.top + A.height / 2 - b.top, x2 = Z.left - b.left, y2 = Z.top + Z.height / 2 - b.top, dx = Math.max(30, (x2 - x1) / 2);
        out.push({ k: `${a}>${z}`, a, z, d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}` });
      }
      setPaths(out);
    };
    calc(); const ro = new ResizeObserver(calc); if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  // caminho inteiro da peça escolhida: tudo o que vem antes e tudo o que vem depois
  const chain = useMemo(() => {
    const s = new Set<string>([sel]);
    const walk = (dir: 0 | 1) => { let f = [sel]; while (f.length) { const nx: string[] = []; for (const e of EDGES) if (f.includes(e[dir]) && !s.has(e[1 - dir])) { s.add(e[1 - dir]); nx.push(e[1 - dir]); } f = nx; } };
    walk(0); walk(1); return s;
  }, [sel]);
  const node = NODES.find((x) => x.id === sel)!, nl = live.get(sel);
  const boxTop = useRef<HTMLDivElement>(null);
  useEffect(() => { boxTop.current?.scrollIntoView?.({ block: "nearest" }); }, [sel]);
  return (
    <div className="sys-board">
      <aside className="sys-side" ref={boxTop}>
        <div className="sys-side-l">
          <span className={`sys-st ${stateOf(sel)}`}><i />{STATE_L[stateOf(sel)]}</span>
          <h2>{node.label}</h2><p className="sys-sub">{node.sub}</p>
          {nl ? <div className="sys-now">{nl.lines.map((l, i) => <span key={i}>{l}</span>)}</div> : null}
        </div>
        <dl>
          <div><dt>O que faz</dt><dd>{node.what}</dd></div>
          <div><dt>De onde vem → para onde vai</dt><dd>{node.from}<br />→ {node.to}</dd></div>
          {node.rule || node.when ? <div>{node.rule ? <><dt>Regra</dt><dd>{node.rule}</dd></> : null}{node.when ? <><dt>Quando roda</dt><dd>{node.when}</dd></> : null}</div> : null}
        </dl>
        <div className="sys-links">
          <span>Liga-se a</span>
          {EDGES.filter(([a, z]) => a === sel || z === sel).map(([a, z]) => { const o = a === sel ? z : a; return <button key={a + z} onClick={() => setSel(o)}>{a === sel ? "→" : "←"} {NODES.find((x) => x.id === o)?.label}</button>; })}
        </div>
      </aside>
      <div className="sys-map" ref={box}>
        <svg className="sys-wires" aria-hidden="true">{paths.map((p) => { const on = chain.has(p.a) && chain.has(p.z); return <path key={p.k} d={p.d} className={`w ${stateOf(p.a)} ${on ? "on" : "off"}`} />; })}</svg>
        {COLS.map((c, ci) => (
          <div key={c} className="sys-col">
            <div className="sys-col-h">{c}</div>
            {NODES.filter((x) => x.col === ci).map((x) => { const st = stateOf(x.id), lv = live.get(x.id); return (
              <button key={x.id} ref={(el) => { refs.current[x.id] = el; }} className={`sys-n ${st} ${sel === x.id ? "sel" : ""} ${chain.has(x.id) ? "" : "dim"}`} onClick={() => setSel(x.id)}>
                <span className="sys-n-top"><i className={`dot ${st}`} /><b>{x.label}</b></span><small>{x.sub}</small>{lv?.lines[0] ? <em>{lv.lines[0]}</em> : null}
              </button>); })}
          </div>
        ))}
      </div>
    </div>
  );
}
