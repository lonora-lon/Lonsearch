/**
 * A LEITURA ESTÁ BOA? (26/12/2026) Regra única para a entrada (porta.ts), a importação e a ronda diária do Guardião.
 * Cada item nasceu de um erro real: nome cortado na quebra de linha, título que era o nome do palestrante, texto de modelo de site,
 * banca de tema livre como palestrante, rótulo de patrocinador preso em todas as aulas, duas pessoas num nome só.
 */
import { FIRST_NAMES } from "../crawler/firstNames";
import { naoAula } from "./naoAula";
export type Linha = { nome: string; talk?: string | null; session?: string | null; role?: string | null };
export const limpo = (s?: string | null) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

const MODELO = /\bUI ?(&|e|and) ?UX\b|lorem ipsum|dolor sit amet|john doe|jane doe|jiko bostagir|sami jebon|sonia butstar|ricardo onex|speaker name|session title|design introduction|unlimitcon/i;
const BANCA = /\b(avaliadores?|banca( examinadora)?|jurados)\s*:|apresenta[cç][aã]o de trabalhos|\btemas? livres? (p[oô]ster|orais?)\b/i;
const PAPEL = /\b(moderador(es|a|as)?|coordenador(es|a|as)?|debatedor(es|a|as)?|participantes|palestrantes?|avaliadores|comentaristas)\s*:/i;
// sobrenomes que não são prenome de ninguém: nome que começa por eles foi cortado ("Souto da Silva")
const SOBRE = new Set("silva souza santos oliveira pereira lima costa rocha souto coelho ferreira alves ribeiro carvalho gomes martins melo mello barbosa cardoso dias moura campos nogueira mendes freitas moreira faria soares vieira monteiro cunha machado pinto teixeira andrade azevedo castro farias borges medeiros cavalcanti correa duarte brandao lopes fernandes goncalves rodrigues almeida barros resende rezende saldanha caldas fontoura tinoco gurgel".split(" "));

/** defeito de UMA linha (a linha não entra) */
export function defeitoLinha(l: Linha, nomes: Set<string>): string | null {
  const n = limpo(l.nome), p = n.split(" "), t = limpo(l.talk);
  if (MODELO.test(`${l.nome} ${l.talk} ${l.session}`)) return "texto de modelo do site";
  if (SOBRE.has(p[0]) && !(p.length === 2 && FIRST_NAMES.has(p[0]) && false)) return "nome cortado: começa pelo sobrenome";
  if (/\s[xX×]\s(Dra?\.|[A-Z])/.test(l.nome) || /\be\b.*\b(Dra?\.)/.test(l.nome)) return "duas pessoas num nome só";
  if (t.split(" ").length >= 2 && nomes.has(t)) return "o título é o nome de uma pessoa";
  if (BANCA.test(l.talk || "")) return "banca ou apresentação de trabalhos, não é aula";
  return null;
}
/** defeitos do CONJUNTO: a programação inteira fica em "A conferir" */
export function defeitosDaLeitura(L: Linha[], texto?: string | null): string[] {
  if (L.length < 8) return [];
  const out: string[] = [], nomes = new Set(L.map((l) => limpo(l.nome))), pessoas = [...new Set(L.map((l) => l.nome))], pct = (x: number, de: number) => Math.round((100 * x) / Math.max(1, de));
  const linhas = L.filter((l) => defeitoLinha(l, nomes)).length;
  if (pct(linhas, L.length) > 5) out.push(`${linhas} de ${L.length} linhas com defeito de leitura`);
  const aulas = [...new Map(L.filter((l) => !/moderador|coordenador|presidente/.test(l.role || "") && !naoAula(l.talk || "")).map((l) => [limpo(l.talk), l])).values()];
  const papel = aulas.filter((l) => PAPEL.test(l.talk || "")).length;
  if (aulas.length > 10 && pct(papel, aulas.length) > 8) out.push(`${papel} títulos trazem o nome da mesa junto`);
  const sat = aulas.filter((l) => /sat[eé]lite|patrocinad/i.test(l.session || "")).length;
  if (aulas.length > 15 && pct(sat, aulas.length) > 50) out.push(`"simpósio satélite" preso em ${sat} de ${aulas.length} aulas`);
  if (texto && texto.length > 400) {
    const t = ` ${limpo(texto)} `, fora = pessoas.filter((n) => !t.includes(` ${limpo(n)} `)).length;
    if (pessoas.length > 10 && pct(fora, pessoas.length) > 25) out.push(`${fora} de ${pessoas.length} nomes não estão escritos assim na fonte`);
  }
  return out;
}
