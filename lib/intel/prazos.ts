/** Faixas de prazo dos editais abertos: uma regra só para a régua da Personal e para a lista de Compras (31/12/2026). */
export const FAIXAS_PRAZO: [number, number, string][] = [[-1, 7, "até 7 dias"], [8, 15, "8 a 15 dias"], [16, 30, "16 a 30 dias"], [31, Infinity, "mais de 30 dias"]];
/** dias inteiros do dia `t` (AAAA-MM-DD) até o encerramento */
export const diasAte = (iso: string, t: string) => Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(t)) / 864e5);
export const naFaixa = (d: number, i: number) => { const f = FAIXAS_PRAZO[i]; return !!f && d >= f[0] && d <= f[1]; };
