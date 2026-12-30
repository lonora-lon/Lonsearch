/** Áreas ligadas: um interruptor só (ativas.json) para telas, robôs, motores e conferência. Área desligada não aparece em lugar nenhum.
 *  As regras das outras (linhas, códigos, temas, fontes) continuam no código, prontas para quando a área voltar. */
import J from "./ativas.json";
export const ATIVAS: string[] = J.areas;
export const ligada = (a?: string | null): boolean => !!a && ATIVAS.includes(a);
/** "vascular" · "vascular e cardiologia" */
export const NOMES_ATIVAS = ATIVAS.length < 2 ? ATIVAS[0] : `${ATIVAS.slice(0, -1).join(", ")} e ${ATIVAS[ATIVAS.length - 1]}`;
