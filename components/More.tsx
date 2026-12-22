"use client";
/** Lista longa em porções: 80 de cada vez (páginas de 100 mil pixels derrubavam o navegador do celular). */
import { useEffect, useState } from "react";
const STEP = 80;
export function useMore(resetKey: string) {
  const [n, setN] = useState(STEP);
  useEffect(() => setN(STEP), [resetKey]);
  return { n, more: () => setN((x) => x + STEP * 2) };
}
export function MoreBtn({ total, m }: { total: number; m: { n: number; more: () => void } }) {
  return total > m.n ? <button className="lx-more lx-more-l" onClick={m.more}>Mostrar mais · {(total - m.n).toLocaleString("pt-BR")} na lista</button> : null;
}
