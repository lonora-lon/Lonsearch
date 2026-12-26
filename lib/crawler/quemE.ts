/**
 * QUEM É (26/12/2026): um lugar só decide se um nome lido é uma pessoa que já está na base.
 * O erro que criou esta regra: a chave antiga olhava só o primeiro e o último nome, e "José Luiz Gasparini Junior"
 * virava "José Leonidas Alves Junior". Agora o nome inteiro precisa caber no outro; senão é outra pessoa.
 */
import { nameTokens } from "./people";
import { personKey } from "./program";

const SUF = new Set(["junior", "filho", "neto", "sobrinho", "segundo", "terceiro"]);
const suf = (t: string[]) => t.filter((x) => SUF.has(x)).sort().join();
const igual = (a: string, b: string) => a === b || (a.length === 1 && b.startsWith(a)) || (b.length === 1 && a.startsWith(b));
const cabe = (a: string[], b: string[]) => { let j = 0; for (const t of a) { while (j < b.length && !igual(t, b[j])) j++; if (j === b.length) return false; j++; } return true; };

/** os dois nomes podem ser da mesma pessoa? (um cabe no outro, na ordem, com o mesmo Júnior/Filho/Neto) */
export function mesmoNome(x: string, y: string): boolean {
  const a = nameTokens(x), b = nameTokens(y);
  if (a.length < 2 || b.length < 2 || !igual(a[0], b[0]) || suf(a) !== suf(b)) return false;
  const c = a.filter((t) => !SUF.has(t)), d = b.filter((t) => !SUF.has(t));
  if (c.length < 2 || d.length < 2) return a.join() === b.join();
  return cabe(c, d) || cabe(d, c);
}
/** chave da ficha: a de sempre; se ela já é de outra pessoa, a do nome inteiro */
export function chaveDe(nome: string, dona?: { name: string; aliases?: string[] | null } | null): string {
  if (!dona || [dona.name, ...(dona.aliases || [])].some((n) => mesmoNome(nome, n))) return personKey(nome);
  return nomeInteiro(nome);
}
export const nomeInteiro = (nome: string) => nameTokens(nome).join("|");
