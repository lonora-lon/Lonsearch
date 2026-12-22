"use client";
/** O que a pessoa mais abre (contas e congressos), guardado só no navegador dela: a página Personal aprende a ordem sem mandar nada para o servidor. */
import type { Area } from "./store";
type Hit = [number, string]; // vezes, último dia
export type Usage = { h: Record<string, Hit>; c: Record<string, Hit> };
const key = (a: Area) => `lonora.uso.${a}`;
export const readUsage = (a: Area): Usage => { try { const j = JSON.parse(localStorage.getItem(key(a)) || "null"); return j?.h && j?.c ? j : { h: {}, c: {} }; } catch { return { h: {}, c: {} }; } };
export function trackOpen(a: Area, kind: "h" | "c", id: string, day: string) {
  try {
    const u = readUsage(a), m = u[kind]; m[id] = [(m[id]?.[0] || 0) + 1, day];
    // guarda só os 60 mais recentes
    u[kind] = Object.fromEntries(Object.entries(m).sort((x, y) => y[1][1].localeCompare(x[1][1])).slice(0, 60));
    localStorage.setItem(key(a), JSON.stringify(u));
  } catch {}
}
/** abertos 2+ vezes, do mais aberto para o menos */
export const mostOpened = (m: Record<string, Hit>) => Object.entries(m).filter(([, v]) => v[0] >= 2).sort((a, b) => b[1][0] - a[1][0] || b[1][1].localeCompare(a[1][1])).map(([id]) => id);
