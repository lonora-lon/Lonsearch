"use client";
import { useState } from "react";
/** as linhas da resposta: 8 à vista, o resto a um toque, em porções (página gigante derruba o celular) */
export function More({ list }: { list: { id: string; t: React.ReactNode; s?: React.ReactNode; v?: React.ReactNode; go?: () => void }[] }) {
  const [n, setN] = useState(8);
  return <><div className="pa-l">{list.slice(0, n).map((x, i) => <button key={`${x.id}${i}`} type="button" onClick={x.go}><span><b>{x.t}</b>{x.s ? <small>{x.s}</small> : null}</span>{x.v ? <em>{x.v}</em> : null}</button>)}</div>
    {list.length > n ? <button className="ps-mais" onClick={() => setN(n + 40)}>Ver mais ({list.length - n})</button> : null}</>;
}
