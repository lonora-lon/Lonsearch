"use client";
/**
 * Acompanhar (aprovado pelo Thiago em 23/12/2026): um toque em um hospital ou congresso e ele passa a abrir a Personal e a encabeçar "O que mudou".
 * Fica SÓ neste navegador, por pessoa: nada vai para o banco da Lonora. Sem etapa, nota, anotação ou responsável: isso seria um CRM.
 */
import { useCallback, useEffect, useState } from "react";
import { useMe } from "./me";

export type Item = { k: "hospital" | "congresso"; id: string; l: string; area: string; em: string };
const EV = "lonora:acompanho", MAX = 40;
const le = (key: string): Item[] => { try { const j = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(j) ? j.filter((x) => x && x.id && (x.k === "hospital" || x.k === "congresso")) : []; } catch { return []; } };
export function useAcompanho(area: string) {
  const { me } = useMe(), key = `lonora.acompanho.${me?.user?.email || "dono"}`;
  const [all, setAll] = useState<Item[]>([]);
  useEffect(() => {
    if (!me) return; const ler = () => setAll(le(key)); ler();
    const on = (e: StorageEvent | Event) => { if (!(e instanceof StorageEvent) || e.key === key) ler(); };
    window.addEventListener(EV, on); window.addEventListener("storage", on); return () => { window.removeEventListener(EV, on); window.removeEventListener("storage", on); };
  }, [me, key]);
  /** "saiu" · "entrou" · "cheio" (no limite nada some calado: a pessoa escolhe o que tirar — 30/12/2026) */
  const toggle = useCallback((k: Item["k"], id: string, l: string): "saiu" | "entrou" | "cheio" => {
    const a = le(key), ja = a.some((x) => x.k === k && x.id === id);
    if (!ja && a.length >= MAX) return "cheio";
    const n = ja ? a.filter((x) => !(x.k === k && x.id === id)) : [{ k, id, l, area, em: new Date().toISOString() }, ...a];
    try { localStorage.setItem(key, JSON.stringify(n)); } catch {} window.dispatchEvent(new Event(EV));
    return ja ? "saiu" : "entrou";
  }, [key, area]);
  const list = all.filter((x) => x.area === area);
  return { list, tem: (k: Item["k"], id: string) => list.some((x) => x.k === k && x.id === id), toggle };
}
export const MAX_ACOMPANHO = MAX;
const AVISO = { entrou: "Vai aparecer na sua Personal e em O que mudou, neste navegador.", saiu: "Deixou de acompanhar.", cheio: `Você já acompanha ${MAX} itens. Deixe de acompanhar um para incluir este.` };
export function Acompanhar({ k, id, l, area }: { k: Item["k"]; id: string; l: string; area: string }) {
  const { tem, toggle } = useAcompanho(area), on = tem(k, id), [av, setAv] = useState<keyof typeof AVISO | null>(null);
  useEffect(() => { if (!av) return; const t = setTimeout(() => setAv(null), av === "cheio" ? 7000 : 4500); return () => clearTimeout(t); }, [av]);
  return (
    <span className="acp-w"><button className={`acp ${on ? "on" : ""}`} aria-pressed={on} title={on ? "Deixar de acompanhar" : "Aparece na sua Personal e em O que mudou. Fica guardado só neste navegador"} onClick={(e) => { e.stopPropagation(); setAv(toggle(k, id, l)); }}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.200" /><path className="mais" d="M10 6.800v6.400M6.800 10h6.400" /><path className="ok" d="m6.800 10.300 2.200 2.200 4.300-4.800" /></svg>{on ? "Acompanhando" : "Acompanhar"}
    </button>{av ? <small className={`acp-av ${av}`} role="status">{AVISO[av]}</small> : null}</span>
  );
}
