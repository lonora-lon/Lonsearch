/**
 * A matemática da Lonora, uma vez só (Guardião, 23/12/2026). Nenhuma tela arredonda por conta própria.
 *  · A conta corre inteira, sem arredondar no meio; só o texto final é arredondado.
 *  · Metade sobe sempre para longe do zero, nos dois sentidos: 80 → 70 é −13% em toda tela (antes, −12% numa e "caiu 13%" em outra).
 *  · Parte de um todo (participação, fatia) = uma casa: 36,8%. Variação = sem casa: +57%.
 *  · Menos que 0,1% de um todo diz "menos de 0,1%", nunca 0%.
 *  · Quem decide se algo subiu ou ficou estável é variacao() em firme.ts. O texto só obedece: 0 é "estável".
 */
export const arred = (x: number, casas = 0) => { const k = 10 ** casas; return (Math.sign(x) * Math.round(Math.abs(x) * k + 1e-9)) / k || 0; };
const br = (x: number, casas: number) => x.toLocaleString("pt-BR", { maximumFractionDigits: casas });
/** número com até uma casa: 11,5 */
export const n1 = (x: number) => br(arred(x, 1), 1);
/** fração → parte por cento, só o número: 0,3681 → "36,8" */
export const p1 = (v: number) => n1(v * 100);
/** fração → "36,8%"; pequena demais → "menos de 0,1%" */
export const parte = (v: number) => (v > 0 && v < 0.0005 ? "menos de 0,1%" : `${p1(v)}%`);
export const doBR = (v: number) => `${parte(v)} do Brasil`;
/** soma dos numeradores sobre a soma dos denominadores: participação consolidada nunca é média de percentuais */
export const razao = (a: number, b: number) => (b ? a / b : 0);
const int = (v: number) => String(Math.abs(arred(v * 100)));
/** a partir de 300%, "18×": ninguém lê +1.689% */
const vezes = (v: number) => `${br(arred(1 + v, v > 9 ? 0 : 1), 1)}`;
/** variação solta: "+57%" · "−13%" · "estável" · "18×" */
export const pct = (v: number | null | undefined) => (v == null ? "sem base anterior" : arred(v * 100) === 0 ? "estável" : v > 3 ? `${vezes(v)}×` : `${v > 0 ? "+" : "−"}${int(v)}%`);
/** dentro da frase: "subiu 57%" · "caiu 13%" · "ficou estável" */
export const moveu = (v: number) => (arred(v * 100) === 0 ? "ficou estável" : v > 3 ? `chegou a ${pct(v)}` : v > 0 ? `subiu ${int(v)}%` : `caiu ${int(v)}%`);
/** "cresceu 57%"; acima de 300%, "fez 4 vezes o volume anterior" */
export const cresceu = (v: number) => (arred(v * 100) === 0 ? "ficou estável" : v > 3 ? `fez ${vezes(v)} vezes o volume anterior` : v > 0 ? `cresceu ${int(v)}%` : `caiu ${int(v)}%`);
/** diferença entre duas fatias, em pontos: "+2,7 pontos" */
export const pontos = (d: number) => { const x = arred(d, 1); return `${x > 0 ? "+" : x < 0 ? "−" : ""}${n1(Math.abs(x))} ponto${Math.abs(x) >= 2 ? "s" : ""}`; };
/** mediana: metade saiu por mais, metade por menos */
export const mediana = (l: number[]) => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
