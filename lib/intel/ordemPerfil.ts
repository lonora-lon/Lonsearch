/** A Personal na ordem do trabalho de quem lê (Thiago, 29/12/2026). Nada sai: só muda o que vem primeiro.
 *  Chaves do bloco escuro: m = mercado no SUS (ou n, linha sem código no SUS) · c = os hospitais (contas) ·
 *  p = palco (médico dos hospitais que dá aula, próximo congresso) · e = editais abertos.
 *  - Marketing e produto decide agenda científica: abre pelo palco.
 *  - Vendas e relacionamento visita hospital: abre pelos hospitais, depois quem deles está no palco e o que eles compram.
 *  - Inteligência de mercado mede o mercado: abre pelo volume, depois a concentração e o palco.
 *  - Direção comercial cuida de crescimento e cobertura: volume, concentração e editais (onde há dinheiro público) antes do palco. */
export type Trabalho = "vendas" | "marketing" | "inteligencia" | "direcao" | "licitacoes";
/*  - Licitações e distribuição (31/12/2026, avaliação do Osvaldo): abre pelos prazos dos editais, depois as contas com motivo. */
export const ORDEM: Record<Trabalho, string[]> = {
  marketing: ["p", "m", "c", "e"],
  vendas: ["c", "p", "e", "m"],
  inteligencia: ["m", "c", "p", "e"],
  direcao: ["m", "c", "e", "p"],
  licitacoes: ["e", "c", "m", "p"],
};
/** anéis: uf = parte do Brasil · contas = concentração · palco = hospitais com médico no palco · cong = próximos congressos */
export const ANEIS: Record<Trabalho, string[]> = {
  marketing: ["cong", "palco", "uf", "contas"],
  vendas: ["contas", "palco", "uf", "cong"],
  inteligencia: ["uf", "contas", "cong", "palco"],
  direcao: ["uf", "contas", "palco", "cong"],
  licitacoes: ["contas", "uf", "palco", "cong"],
};
/** quem ainda não respondeu "O seu trabalho" vê a ordem de marketing: congresso primeiro, o que só a Lonora cruza */
export function ordena<T>(t: Trabalho | undefined, l: T[], k: (x: T) => string, tab: Record<Trabalho, string[]> = ORDEM): T[] {
  const o = tab[t || "marketing"], i = (x: T) => { const c = k(x) === "n" ? "m" : k(x), j = o.indexOf(c); return j < 0 ? 99 : j; };
  return l.map((x, n) => [x, n] as const).sort((a, b) => i(a[0]) - i(b[0]) || a[1] - b[1]).map((x) => x[0]);
}
/** os andares da Personal abaixo do bloco de cima, na mesma lógica: agora (prazos e ligação) · cong (próximos congressos) · palco (palco × hospitais) · contas · ent (para entender: quem puxou, quem paga, preços) */
export const ANDARES: Record<Trabalho, string[]> = {
  marketing: ["agora", "cong", "palco", "contas", "ent"],
  vendas: ["agora", "contas", "palco", "cong", "ent"],
  inteligencia: ["ent", "agora", "contas", "palco", "cong"],
  direcao: ["agora", "ent", "contas", "cong", "palco"],
  licitacoes: ["agora", "contas", "ent", "cong", "palco"],
};
/** `urgente` = edital fechando em até 7 dias: o andar "Agora" passa na frente de tudo, em qualquer trabalho (31/12/2026) */
export const andar = (t: Trabalho | undefined, k: string, urgente = false) => { if (urgente && k === "agora") return -1; const i = ANDARES[t || "marketing"].indexOf(k); return i < 0 ? 9 : i; };
