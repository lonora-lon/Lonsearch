"use client";
import { useEffect, useState } from "react";
import { useMe } from "./me";

/** Recorte do usuário (perfil, estados, canal): um só lugar, compartilhado por todas as telas (evento lonora:prefs). */
export type Perfil = "vendas" | "marketing" | "inteligencia" | "direcao";
export const PERFIS: Record<Perfil, { l: string; d: string; order: ("congressos" | "contas" | "territorio")[] }> = {
  // congressos sempre primeiro: é o diferencial da Lonora (o resto segue a ordem do perfil)
  vendas: { l: "Vendas e relacionamento", d: "Os hospitais da minha região", order: ["congressos", "contas", "territorio"] },
  marketing: { l: "Marketing e produto", d: "Agenda científica, temas e território", order: ["congressos", "contas", "territorio"] },
  inteligencia: { l: "Inteligência de mercado", d: "Como o mercado se move, e onde", order: ["congressos", "territorio", "contas"] },
  direcao: { l: "Direção comercial", d: "Crescimento e cobertura do território", order: ["congressos", "territorio", "contas"] },
};
/** Roteiro de uso por perfil: três hábitos, cada um levando à tela certa. */
export const USE: Record<Perfil, [string, string, string][]> = {
  vendas: [["Antes do congresso", "Abra Hospitais no palco: quem de cada hospital fala, sobre o quê e em qual congresso.", "palco"], ["Toda segunda", "Veja o que mudou nos hospitais e nos editais da linha.", "alertas"], ["Quem está no palco", "Veja quem dos hospitais dos seus estados fala nos próximos congressos.", "palco"]],
  marketing: [["Planejamento de eventos", "Compare congressos pelos fatos da programação e veja o plano de sessões do tema.", "eventos"], ["Toda segunda", "Veja programações publicadas e congressos anunciados.", "alertas"], ["Mensagem por território", "Use o mapa para ver onde o volume cresce e onde não há agenda científica.", "mapa"]],
  inteligencia: [["Leitura do mercado", "Território: volume, crescimento e capacidade por estado.", "mapa"], ["Toda segunda", "Veja o que nasceu, mudou e se encerrou, com a evidência de cada sinal.", "alertas"], ["Método e limites", "Como cada número é calculado e o que as bases não mostram.", "metodo"]],
  direcao: [["Cobertura do território", "Onde está o volume e onde ele cresce acima do Brasil.", "mapa"], ["Hospitais que puxam o mercado", "Ordene os hospitais por maior acréscimo em 12 meses.", "hospitais"], ["Resumo para a diretoria", "Exporte este briefing em PDF.", "print"]],
};
export type Canal = "licitacao" | "distribuidor" | "privado" | "misto";
/** o canal de venda deixou de mudar a ordem dos hospitais (23/12/2026): a ordem é uma só. Fica o tipo para ler escolhas antigas */
const CANAIS: Record<Canal, true> = { licitacao: true, misto: true, distribuidor: true, privado: true };
export type Prefs = { perfil: Perfil; ufs: string[]; tour?: boolean; canal?: Canal };
const prefsKey = (email?: string | null) => `lonora.prefs.${email || "dono"}`;
export function usePrefs() {
  const { me } = useMe();
  const key = prefsKey(me?.user.email);
  const [p, setP] = useState<Prefs | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { try { const r = localStorage.getItem(key); const v = r ? JSON.parse(r) : null; setP(v ? { ...v, perfil: v.perfil in PERFIS ? v.perfil : "marketing", canal: v.canal && !(v.canal in CANAIS) ? undefined : v.canal, ufs: Array.isArray(v.ufs) ? v.ufs : [] } : null) /* recorte antigo ou estragado não derruba a tela */; } catch { setP(null); } setLoaded(true); }, [key]);
  useEffect(() => { const on = (e: Event) => { const d = (e as CustomEvent).detail; if (d?.key === key) setP(d.p); }; window.addEventListener("lonora:prefs", on); return () => window.removeEventListener("lonora:prefs", on); }, [key]);
  const save = (x: Prefs) => { setP(x); try { localStorage.setItem(key, JSON.stringify(x)); } catch {} window.dispatchEvent(new CustomEvent("lonora:prefs", { detail: { key, p: x } })); };
  return { prefs: p, loaded, save };
}

