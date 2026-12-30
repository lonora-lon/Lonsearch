/** Lista do ambulatório: a tela e a planilha usam esta mesma conta (auditoria 28/12/2026).
 *  Unidade sem nome no cadastro entra pelo CNES; estado sem produção nunca troca sozinho para o Brasil; a busca vale para as duas. */
export type AmbU = { cnes: string; uf: string; q: number; v: number; nome: string; cidade: string };
export const nomeU = (x: AmbU) => x.nome || `Unidade CNES ${x.cnes} (nome ainda não lido no cadastro)`;
const sem = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function ambLista(l: AmbU[], noEscopo: (uf: string) => boolean, busca = "") {
  const dentro = l.filter((x) => noEscopo(x.uf)), fora = l.length > 0 && !dentro.length, t = sem(busca.trim());
  const lista = t ? dentro.filter((x) => t.split(/\s+/).every((p) => sem(`${nomeU(x)} ${x.cidade} ${x.cnes}`).includes(p))) : dentro;
  return { dentro, fora, lista, semNome: dentro.filter((x) => !x.nome).length, total: dentro.reduce((a, x) => a + x.q, 0), linhas: lista.map((x) => [nomeU(x), x.cnes, x.cidade, x.uf, x.q, Math.round(x.v)] as const) };
}
