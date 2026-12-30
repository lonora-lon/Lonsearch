/**
 * SITUAÇÃO DA PROGRAMAÇÃO, num lugar só (26/12/2026). Quem decide é a AULA GRAVADA, nunca o arquivo guardado nem o status do robô:
 * 41 programações lidas apareciam como "não publicada" porque a tela procurava o arquivo. Isso nunca mais pode acontecer (ordem do Thiago).
 * A Lonora também não afirma que um congresso "não publicou": só sabe o que já leu.
 */
export type EstadoProg = "lida" | "parte" | "aguardando" | "pesquisa";
export const estadoProg = (aulas: number, fim: string | null | undefined, hoje: string): EstadoProg =>
  aulas >= 20 ? "lida" : aulas > 0 ? "parte" : (fim || "9") >= hoje ? "aguardando" : "pesquisa";
export const ROTULO: Record<EstadoProg, string> = { lida: "Ver programação", parte: "Ver aulas lidas", aguardando: "Aguardando programação", pesquisa: "Em pesquisa" };
/** frase que nega a publicação ou cita ferramenta: proibida em tela e em registro */
export const NEGA = /programa[çc][ãa]o[^.<>{}"]{0,40}\bn[ãa]o (foi )?publicad|n[ãa]o publicada em aberto|"n[ãa]o publicada"|ainda n[ãa]o publicada|programa[çc][ãa]o ainda n[ãa]o saiu|nenhum (deles )?publicou|ainda n[ãa]o publicar(am|em)|n[ãa]o publicou a programa/i;
export const FERRAMENTA = /\b(chat ?)?gpt\b|chatgpt|pesquisa (por )?ia\b/i;
/** Programação que ainda não está na base: nunca "não encontrada" (Thiago, 29/12/2026). Cada estado diz o que está acontecendo.
 *  buscando = o robô está buscando agora · verificacao = há candidato em revisão · sem_confirmacao = o estado conhecido; volta à fila na próxima busca. */
export type Busca = "buscando" | "verificacao" | "sem_confirmacao";
export const estadoBusca = (rodando: boolean, candidato: boolean): Busca => (rodando ? "buscando" : candidato ? "verificacao" : "sem_confirmacao");
export const ROTULO_BUSCA: Record<Busca, string> = { buscando: "Buscando programação", verificacao: "Em verificação", sem_confirmacao: "Programação ainda sem confirmação" };
export const FRASE_BUSCA: Record<Busca, string> = {
  buscando: "O robô está buscando agora nas fontes deste congresso.",
  verificacao: "Há um documento candidato. A equipe confere se é desta edição antes de ele aparecer.",
  sem_confirmacao: "Nenhum documento provou ainda ser desta edição. O congresso volta à fila na próxima busca.",
};
/** palavra negativa sem saída: proibida nas telas */
export const NEGATIVA = /\b(n[ãa]o encontrad[oa]s?|nenhum resultado|sem resultado|indispon[íi]vel|n[ãa]o h[áa] dados)\b/i;
