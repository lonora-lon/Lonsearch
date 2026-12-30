"use client";
/** Lista longa em porções: 80 de cada vez (páginas de 100 mil pixels derrubavam o navegador do celular). */
import { useEffect, useState } from "react";
import { NF } from "../lib/intel/nf";
const STEP = 80;
/** no celular a porção é menor: a pessoa rola com o dedo e a página não pode pesar */
export function useMore(resetKey: string, step = STEP) {
  const st = typeof window !== "undefined" && window.innerWidth <= 640 ? Math.min(step, 24) : step;
  const [n, setN] = useState(st);
  useEffect(() => setN(st), [resetKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return { n, more: () => setN((x) => x + st * 2) };
}
export function MoreBtn({ total, m }: { total: number; m: { n: number; more: () => void } }) {
  return total > m.n ? <button className="lx-more lx-more-l" onClick={m.more}>Mostrar mais · {NF.format(total - m.n)} na lista</button> : null;
}
