// Segunda prova da identidade (sem IA): quando a regra do nome fica em dúvida, confere no cadastro oficial (CNES) quantos médicos da especialidade
// no Brasil cabem naquele nome. Só junta quando existe UM só, e quando os dois nomes têm outro ponto em comum (mesmo congresso em outro ano ou mesmo estado).
// Pai e filho (Filho, Júnior, Neto) e nomes que aparecem no mesmo horário ou na mesma sessão nunca são juntados sozinhos: juntar duas pessoas é pior que deixar repetido.
import { nameTokens } from "./people";

export const SUF = new Set(["junior", "filho", "neto", "sobrinho", "segundo", "terceiro"]);
const ini = (t: string) => t.length === 1;
/** a cabe em b na mesma ordem, começando pelo primeiro nome. Inicial só vale com `solto`. */
export function cabe(a: string[], b: string[], solto = false): boolean {
  if (!a.length || !b.length || (a[0] !== b[0] && !(solto && ini(a[0]) && b[0].startsWith(a[0])))) return false;
  let j = 0; for (const t of a) { while (j < b.length && !(t === b[j] || (solto && ini(t) && b[j].startsWith(t)))) j++; if (j === b.length) return false; j++; } return true;
}
export const sufixo = (t: string[]) => t.filter((x) => SUF.has(x)).join(",");
export type Ficha = { id: string; t: string[]; areas: Set<string>; marcas: Set<string>; edicoes: Set<string>; ufs: Set<string>; /** congresso|dia|hora e congresso|dia|sessão de cada participação: ninguém está em dois lugares ao mesmo tempo */ vez: Set<string> };
export type Cadastro = { t: string[]; pkey: string };
/** uma letra trocada, sobrando ou faltando na mesma palavra (palavra de 4+ letras) */
export function quaseIgual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false; let dif = 0;
  for (let i = 0; i < a.length; i++) { if (a[i] === b[i]) continue; if (++dif > 1 || Math.min(a[i].length, b[i].length) < 4 || !umaLetra(a[i], b[i])) return false; } return dif === 1;
}
function umaLetra(x: string, y: string): boolean {
  if (Math.abs(x.length - y.length) > 1) return false; let i = 0; while (i < x.length && x[i] === y[i]) i++;
  return x.slice(i + 1) === y.slice(i + 1) || x.slice(i) === y.slice(i + 1) || x.slice(i + 1) === y.slice(i);
}
export type Veredito = { ok: boolean; por: string };
/**
 * A = nome mais curto, B = mais completo. `cad` = médicos da especialidade no CNES, sem repetir pessoa. `vivos` = fichas da mesma especialidade na base.
 */
export function prova(A: Ficha, B: Ficha, cad: Cadastro[], vivos: Ficha[]): Veredito {
  const nao = (por: string) => ({ ok: false, por });
  if (sufixo(A.t) !== sufixo(B.t)) return nao("um é Filho, Júnior ou Neto e o outro não");
  if (![...A.areas].some((x) => B.areas.has(x))) return nao("especialidades diferentes");
  if ([...A.vez].some((x) => B.vez.has(x))) return nao("os dois nomes estão no mesmo horário ou na mesma sessão");
  const junto = [...A.edicoes].some((x) => B.edicoes.has(x));
  const marca = [...A.marcas].some((x) => B.marcas.has(x)), uf = [...A.ufs].some((x) => B.ufs.has(x));
  if (!marca && !uf) return nao("nenhum congresso nem estado em comum");
  const temInicial = A.t.some(ini) || B.t.some(ini);
  if (cabe(A.t, B.t, true)) {
    // na base, ninguém mais pode caber no nome curto (fora quem cabe no completo ou é ele escrito por extenso)
    const outros = vivos.filter((x) => x.id !== A.id && x.id !== B.id && cabe(A.t, x.t, true) && !cabe(x.t, B.t, true) && !cabe(B.t, x.t, true));
    if (outros.length) return nao("mais de um palestrante cabe no nome curto");
    const c = cad.filter((x) => cabe(A.t, x.t, true));
    if (c.length !== 1) return nao(c.length ? `${c.length} médicos da especialidade cabem no nome curto` : "nome curto fora do cadastro oficial");
    if (!cabe(B.t, c[0].t, true) && !cabe(c[0].t, B.t, true)) return nao("o médico do cadastro é outro");
    if (temInicial && !marca) return nao("nome com inicial, sem congresso em comum");
    return { ok: true, por: `único médico da especialidade no cadastro oficial com esse nome, e ${junto ? "mesma programação, sem choque de horário" : marca ? "mesmo congresso em outro ano" : "mesmo estado"}` };
  }
  if (quaseIgual(A.t, B.t) && !temInicial) {
    const ca = cad.filter((x) => cabe(A.t, x.t)), cb = cad.filter((x) => cabe(B.t, x.t));
    // uma grafia existe no cadastro, uma vez só, e a outra não existe
    if (ca.length + cb.length !== 1) return nao(ca.length && cb.length ? "as duas grafias existem no cadastro" : "grafia sem confirmação no cadastro");
    return { ok: true, por: `só uma das grafias existe no cadastro oficial, e ${junto ? "mesma programação, sem choque de horário" : marca ? "mesmo congresso em outro ano" : "mesmo estado"}` };
  }
  return nao("primeiro nome diferente");
}
export const tks = (n: string) => nameTokens(n);
