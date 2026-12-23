/**
 * Mudou de verdade ou só oscilou? (Guardião, 23/12/2026)
 * Hospital que foi de 45 para 56 cirurgias pode não ter mudado nada: todo volume sobe e desce sozinho. Aqui a variação só vale quando passa do que é
 * oscilação normal, com 95% de confiança. O tamanho dessa oscilação foi MEDIDO na própria base, linha por linha: quanto o volume mensal de um mesmo
 * hospital se espalha em torno da média dele (24 meses, hospitais com 60 ou mais procedimentos). 1 = acaso puro; acima disso, o hospital é mais irregular.
 * Usado em TODA variação de volume do sistema: hospital, estado, território e Brasil. Dentro da oscilação normal, a variação é zero e a tela diz "estável".
 */
export const OSCILA: Record<string, number> = {
  andrologia: 3.29, aorta: 1.15, carotidas: 1.37, coluna: 1.43, congenitas: 1.4, coronaria: 3.3, dap: 1.8, embolizacao: 1.3, esporte: 2.82, feridas: 1.89, ic: 1.46, incontinencia: 1.93,
  joelho: 2.52, litiase: 2.43, malformacoes: 1.34, ombro: 2.13, pe: 1.89, prostata: 1.64, quadril: 1.76, reconstrucao: 1.31, ritmo: 1.86, trauma_orto: 2.82, trauma_vasc: 1.5, trombose: 1.27,
  uroonco: 1.45, valvas: 1.25, varizes: 2.61, visceral: 1.27,
};
/** linha sem hospitais suficientes para medir */
const PADRAO = 2;
/** menos que isso no período anterior não permite falar em variação */
export const MIN_PREV = 30;
type F = { id: string; members?: string[] } | null | undefined;
/** com várias linhas escolhidas vale a mais irregular: na dúvida, não se afirma mudança */
export const oscila = (fam?: F) => (fam?.members?.length ? Math.max(...fam.members.map((i) => OSCILA[i] ?? PADRAO)) : OSCILA[fam?.id || ""] ?? PADRAO);
export const passou = (q: number, p: number, fam?: F) => Math.abs(q - p) >= 1.96 * Math.sqrt(oscila(fam) * (q + p));
/** a ÚNICA conta de variação do sistema: null = sem base para comparar; 0 = estável (dentro da oscilação normal); senão, a variação */
export function variacao(q: number, p: number, fam?: F): number | null {
  if (!(p >= MIN_PREV)) return null;
  return passou(q, p, fam) ? (q - p) / p : 0;
}
