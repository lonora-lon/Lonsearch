/**
 * Preparo ÚNICO das participações lidas do banco, antes de qualquer conta (Guardião, 23/12/2026): título sem empresa, papel padronizado, repetida unida.
 * Telas, motor de sinais, prova e robô das telas passam por aqui. Antes, a tela limpava o título e o motor contava o título cru: 2022 dava 9,1% de um lado e 8,7% do outro.
 */
import { limpo } from "./semMarca";
import { uniqApps } from "./uniqApps";
type A = { congress_id: string; person_id: string; talk?: string | null; session?: string | null; day?: string | null; start_time?: string | null; end_time?: string | null; role?: string | null };
export const padraoFala = <T extends A>(x: T): T => ({ ...x, talk: limpo(x.talk), session: limpo(x.session) || null, role: (x.role || "palestrante").toLowerCase() });
/** participações prontas para contar; "convidado" (nome na lista oficial, sem aula) fica fora */
export const falas = <T extends A>(l: T[]): T[] => uniqApps(l.map(padraoFala)).filter((a) => a.role !== "convidado");
