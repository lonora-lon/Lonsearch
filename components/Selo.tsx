"use client";
/**
 * Os três sinais da Lonora (aprovados pelo Thiago em 23/12/2026). Cada um diz UMA coisa, sempre a mesma:
 *  · diamante = descoberta: só existe porque duas ou mais bases foram cruzadas. Sempre com o nome das bases ao lado.
 *  · check    = dado que vem de fonte oficial.
 *  · brilho   = novo desde a última visita; some depois de visto.
 * Coroa, estrela e medalha não entram: parecem nota de médico ou indicação de congresso. Nenhum dos três vai ao lado do nome de uma pessoa.
 */
import { useEffect, useState } from "react";

export function Diamante({ size = 15 }: { size?: number }) {
  return (
    <svg className="sl-d" width={size} height={size} viewBox="0 0 24 24" fill="none" strokeWidth="1.35" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path className="f" d="M4 9 8 4h8l4 5-8 11Z" /><path d="M4 9 8 4h8l4 5-8 11Z" /><path d="M4 9h16M8 4l2 5 2-5 2 5 2-5M10 9l2 11 2-11" opacity=".6" /><path className="g" d="M7 6.5 10.2 9 12 20" />
    </svg>
  );
}
export function Check({ size = 14 }: { size?: number }) {
  return <svg className="sl-c" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.2" strokeWidth="1.3" opacity=".5" /><path d="m7.8 12.4 2.9 2.9 5.6-6.2" /></svg>;
}
export function Brilho({ size = 13 }: { size?: number }) {
  return <svg className="sl-b" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c.7 5.6 3.2 8.6 9.5 9.5-6.3.9-8.8 3.9-9.5 9.5-.7-5.6-3.2-8.6-9.5-9.5 6.3-.9 8.8-3.9 9.5-9.5Z" fill="currentColor" /></svg>;
}
/** nome de cada base como a pessoa fala */
export const BASE_N: Record<string, string> = { SUS: "produção do SUS", CNES: "cadastro de hospitais", PNCP: "compras públicas", Congressos: "programações de congresso", Ciência: "publicações", Estudos: "estudos clínicos" };
const junta = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
/** "Descoberta: SUS, hospitais e programações, cruzados." Com uma base só, não é descoberta e o selo vira o check da fonte. */
export function Descoberta({ de }: { de: string[] }) {
  const l = [...new Set(de.filter(Boolean))]; if (!l.length) return null; if (l.length < 2) return <Oficial fonte={l[0]} />;
  return <span className="sl"><Diamante /><span><b>Descoberta:</b> cruza {junta(l)}</span></span>;
}
export function Oficial({ fonte }: { fonte: string }) { return <span className="sl of"><Check /><span>{fonte === BASE_N.Congressos || fonte === BASE_N["Ciência"] ? "Fonte pública" : "Fonte oficial"}: {fonte}</span></span>; }

/* novo desde a última visita: guarda só neste navegador quando cada aviso apareceu pela primeira vez */
const K = "lonora.brilho", INICIO = Date.now(); let mem: Record<string, number> | null = null;
const le = () => { if (!mem) { try { mem = JSON.parse(localStorage.getItem(K) || "{}") as Record<string, number>; } catch { mem = {}; } } return mem; };
export function useNovo(id: string, desde?: string | null) {
  const [novo, setNovo] = useState(false);
  useEffect(() => {
    if (!desde || Date.now() - Date.parse(desde) > 14 * 864e5) { setNovo(false); return; }
    const m = le(), t = m[id]; setNovo(!t || t >= INICIO);
    if (!t) { m[id] = Date.now(); const l = Object.entries(m); if (l.length > 500) mem = Object.fromEntries(l.sort((a, b) => b[1] - a[1]).slice(0, 400)); try { localStorage.setItem(K, JSON.stringify(mem)); } catch {} }
  }, [id, desde]);
  return novo;
}
export function Novo() { return <span className="sl-n"><Brilho />Novo</span>; }
