"use client";
import { useEffect, useMemo, useState } from "react";
import { useMe } from "./me";

/** Recorte do usuário (perfil, estados, canal): um só lugar, compartilhado por todas as telas (evento lonora:prefs). */
export type Perfil = "vendas" | "marketing" | "inteligencia" | "direcao" | "licitacoes";
export const PERFIS: Record<Perfil, { l: string; d: string; order: ("congressos" | "contas" | "territorio")[] }> = {
  // congressos sempre primeiro: é o diferencial da Lonora (o resto segue a ordem do perfil)
  vendas: { l: "Vendas e relacionamento", d: "Os hospitais da minha região", order: ["congressos", "contas", "territorio"] },
  marketing: { l: "Marketing e produto", d: "Agenda científica, temas e território", order: ["congressos", "contas", "territorio"] },
  inteligencia: { l: "Inteligência de mercado", d: "Como o mercado se move, e onde", order: ["congressos", "territorio", "contas"] },
  direcao: { l: "Direção comercial", d: "Crescimento e cobertura do território", order: ["congressos", "territorio", "contas"] },
  licitacoes: { l: "Licitações e distribuição", d: "Prazos, preços e as contas que compram", order: ["congressos", "contas", "territorio"] },
};
/** Roteiro de uso por perfil: três hábitos, cada um levando à tela certa. */
export const USE: Record<Perfil, [string, string, string][]> = {
  vendas: [["Antes do congresso", "Abra Hospitais no palco: quem de cada hospital fala, sobre o quê e em qual congresso.", "palco"], ["Toda segunda", "Veja o que mudou nos hospitais e nos editais da linha.", "alertas"], ["Quem está no palco", "Veja quem dos hospitais dos seus estados fala nos próximos congressos.", "palco"]],
  marketing: [["Planejamento de eventos", "Compare congressos pelos fatos da programação e veja o plano de sessões do tema.", "eventos"], ["Toda segunda", "Veja programações publicadas e congressos anunciados.", "alertas"], ["Mensagem por território", "Use o mapa para ver onde o volume cresce e onde não há agenda científica.", "mapa"]],
  inteligencia: [["Leitura do mercado", "Território: volume, crescimento e capacidade por estado.", "mapa"], ["Toda segunda", "Veja o que nasceu, mudou e se encerrou, com a evidência de cada sinal.", "alertas"], ["Método e limites", "Como cada número é calculado e o que as bases não mostram.", "metodo"]],
  direcao: [["Cobertura do território", "Onde está o volume e onde ele cresce acima do Brasil.", "mapa"], ["Hospitais que puxam o mercado", "Ordene os hospitais por maior acréscimo em 12 meses.", "hospitais"], ["Resumo para a diretoria", "Exporte este briefing em PDF.", "print"]],
  licitacoes: [["Todo dia", "Veja os editais por prazo e abra o que fecha primeiro.", "compras"], ["Antes de cotar", "Consulte o preço típico e a faixa dos editais com resultado.", "compras"], ["Antes da visita", "Leve a ficha do hospital, com a dúvida sobre quem compra.", "hospitais"]],
};
export type Canal = "licitacao" | "distribuidor" | "privado" | "misto";
/** o canal de venda deixou de mudar a ordem dos hospitais (23/12/2026): a ordem é uma só. Fica o tipo para ler escolhas antigas */
const CANAIS: Record<Canal, true> = { licitacao: true, misto: true, distribuidor: true, privado: true };
export type Prefs = { perfil: Perfil; ufs: string[]; tour?: boolean; canal?: Canal };
const prefsKey = (email?: string | null) => `lonora.prefs.${email || "dono"}`;
/** a última chave usada neste navegador: a escolha aparece já no primeiro quadro, sem esperar o servidor dizer quem é (31/12/2026: antes a Personal mostrava "Comece por aqui" por 1 ou 2 segundos e só depois a escolha da pessoa) */
const ULT = "lonora.prefs.ultimo";
const lerPrefs = (key: string): Prefs | null => {
  try { const r = localStorage.getItem(key); const v = r ? JSON.parse(r) : null; return v ? { ...v, perfil: v.perfil in PERFIS ? v.perfil : "marketing", canal: v.canal && !(v.canal in CANAIS) ? undefined : v.canal, ufs: Array.isArray(v.ufs) ? v.ufs : [] } : null /* recorte antigo ou estragado não derruba a tela */; } catch { return null; }
};
const ultima = () => { try { return localStorage.getItem(ULT); } catch { return null; } };
export function usePrefs() {
  const { me } = useMe();
  // enquanto o servidor não respondeu, vale a última chave deste navegador; sem ela, a tela espera (loaded = false) e não mostra escolha nenhuma
  const guess = me ? null : ultima();
  const key = me ? prefsKey(me.user.email) : guess || prefsKey(null);
  const loaded = !!me || guess != null;
  const [tick, setTick] = useState(0);
  const p = useMemo(() => (typeof window === "undefined" ? null : lerPrefs(key)), [key, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (me) try { localStorage.setItem(ULT, key); } catch {} }, [me, key]);
  useEffect(() => { const on = (e: Event) => { if ((e as CustomEvent).detail?.key === key) setTick((t) => t + 1); }; window.addEventListener("lonora:prefs", on); return () => window.removeEventListener("lonora:prefs", on); }, [key]);
  const save = (x: Prefs) => { try { localStorage.setItem(key, JSON.stringify(x)); } catch {} setTick((t) => t + 1); window.dispatchEvent(new CustomEvent("lonora:prefs", { detail: { key, p: x } })); };
  return { prefs: p, loaded, save };
}

