// Identidade de palestrantes (sem IA): limpa o nome, reconhece variações do mesmo médico
// ("Julio Peclat" = "Julio Cesar Peclat de Oliveira") e separa o que é certo do que precisa de olho humano.
import { norm, notPersonName, stripPersonPrefix } from "./text";

const PART = new Set(["de", "da", "do", "dos", "das", "e", "van", "von", "del", "di", "y", "la", "le", "du"]);
const SUFFIX = new Set(["junior", "jr", "filho", "neto", "sobrinho", "segundo", "terceiro"]);
// sobrenomes muito comuns: sozinhos não bastam para afirmar que é a mesma pessoa
export const COMMON = new Set(("silva santos oliveira souza sousa lima pereira ferreira costa rodrigues almeida nascimento carvalho araujo ribeiro gomes martins rocha alves barbosa melo mello " +
  "cardoso teixeira dias vieira castro moreira mendes nunes soares lopes freitas correa correia machado ramos campos pinto fernandes goncalves marques monteiro moura batista " +
  "cavalcanti cavalcante reis andrade azevedo borges brito cunha farias faria fonseca franco garcia guimaraes leite macedo maia medeiros miranda morais moraes nogueira " +
  "pacheco paiva peixoto pires queiroz rezende resende sales salles sampaio santana siqueira tavares toledo vasconcelos viana xavier").split(" "));
const UF = "AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO";

/** Nome limpo e padronizado: sem Dr./Prof., sem sufixo de estado (-RJ, (SP), – SP), sem CRM, "Sobrenome, Nome" invertido, caixa correta. */
export function normalizePersonName(raw: string): string {
  let s = stripPersonPrefix(String(raw || "").replace(/\s+/g, " ").trim());
  s = s.replace(/^((prof(\.|ª|a|essora|essor)?|dr(\.|ª|a)?|dra\.?|doutor(a)?|enf\.?)\s+)+/i, "");
  s = s.replace(/\bCRM[\s/-]*[A-Z]{0,2}[\s-]*\d[\d.\s-]*/gi, " ");
  s = s.replace(new RegExp(`\\s*[-–—/]\\s*(${UF})\\b\\.?$`), "").replace(new RegExp(`\\s*\\((${UF})\\)$`), "").replace(new RegExp(`\\s+(${UF})$`), "");
  s = s.replace(/\s*\([^)]*\)\s*/g, " ").replace(/[\s,;:–—-]+$/, "").replace(/^[\s,;:–—-]+/, "").replace(/(?<!\b(Jr|Sr|Jr\.|Sr\.))\.$/, "").replace(/\s+/g, " ").trim();
  const inv = s.match(/^([^,]+),\s*(.+)$/);
  if (inv) s = `${inv[2]} ${inv[1]}`;
  const words = s.split(" ");
  const fix = (w: string) => (PART.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  // só mexe na caixa quando veio TUDO maiúsculo ou tudo minúsculo (De Luccia, La Pastina ficam como estão)
  if (s === s.toUpperCase() || s === s.toLowerCase()) s = words.map(fix).join(" ");
  return s;
}

/** Palavras significativas do nome (sem acento, sem partículas). */
export function nameTokens(name: string): string[] {
  return norm(normalizePersonName(name)).replace(/[^a-z ]/g, " ").split(" ").map((w) => (w === "jr" ? "junior" : w)).filter((w) => w && !PART.has(w)); // "Jr" e "Júnior" são o mesmo sufixo
}

const isInit = (t: string) => t.length === 1;
const tokEq = (a: string, b: string) => a === b || (isInit(a) && b.startsWith(a)) || (isInit(b) && a.startsWith(b));
/** a cabe dentro de b, na mesma ordem (iniciais casam com o nome completo). */
function subseq(a: string[], b: string[], strict = false): boolean {
  let j = 0;
  const eq = strict ? (x: string, y: string) => x === y : tokEq;
  for (const t of a) { while (j < b.length && !eq(t, b[j])) j++; if (j === b.length) return false; j++; }
  return true;
}
/** "Paulo Sassaki e Felipe Luduvice": duas pessoas na mesma linha — não é um nome. */
const twoPeople = (name: string) => { const m = name.split(/\s+(?:e|and|&)\s+/); return m.length > 1 && m.every((x) => x.trim().split(/\s+/).length >= 2); };
function lev(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const suffixes = (t: string[]) => t.filter((x) => SUFFIX.has(x)).sort().join(",");

export type PersonLite = { id: string; name: string; merged_into?: string | null };
export type Dup = { src: string; dst: string; reason: string };
export type Review = { a: string; b: string; reason: string };
export const pairKey = (x: string, y: string) => (x < y ? `${x}|${y}` : `${y}|${x}`);

/**
 * auto  = certeza por regra (mesmo nome limpo; ou nome curto contido no completo, sem ambiguidade e com sobrenome raro ou 3+ palavras).
 * review = parecido demais para ignorar e incerto demais para unir (vários candidatos, só sobrenome comum, iniciais, Filho/Júnior, erro de digitação).
 * decided = pares já decididos por alguém (mesma pessoa ou pessoas diferentes): nunca voltam.
 */
export function findDuplicates(people: PersonLite[], decided: Set<string>): { auto: Dup[]; review: Review[] } {
  const live = people.filter((p) => !p.merged_into && !notPersonName(p.name) && !twoPeople(p.name)).map((p) => ({ ...p, t: nameTokens(p.name) })).filter((p) => p.t.length >= 2);
  // palavras que são primeiro nome de alguém na base ("Jorge", "Guilherme"): sozinhas não identificam sobrenome
  const given = new Map<string, number>(); for (const p of live) given.set(p.t[0], (given.get(p.t[0]) || 0) + 1);
  const isGiven = (x: string) => (given.get(x) || 0) >= 2;
  const byFirst = new Map<string, typeof live>();
  for (const p of live) { const k = p.t[0][0]; const l = byFirst.get(k) || []; l.push(p); byFirst.set(k, l); }
  const auto: Dup[] = [], review: Review[] = [];
  const seenRev = new Set<string>(), mergedSrc = new Set<string>();
  const addRev = (a: string, b: string, reason: string) => { const k = pairKey(a, b); if (decided.has(k) || seenRev.has(k)) return; seenRev.add(k); review.push({ a, b, reason }); };
  const score = (p: (typeof live)[0]) => p.t.filter((x) => !isInit(x)).length * 100 + p.name.length;

  for (const A of live) {
    if (mergedSrc.has(A.id)) continue;
    const bucket = byFirst.get(A.t[0][0]) || [];
    // 1) mesmo nome depois de limpo
    const same = bucket.filter((B) => B.id !== A.id && B.t.join(" ") === A.t.join(" ") && !mergedSrc.has(B.id));
    for (const B of same) {
      if (decided.has(pairKey(A.id, B.id))) continue;
      const [src, dst] = score(A) >= score(B) ? [B, A] : [A, B];
      auto.push({ src: src.id, dst: dst.id, reason: "mesmo nome" }); mergedSrc.add(src.id);
    }
    if (mergedSrc.has(A.id)) continue;
    // 2) nome curto contido em nome mais completo
    const sup = bucket.filter((B) => B.id !== A.id && !mergedSrc.has(B.id) && B.t.length > A.t.length && tokEq(A.t[0], B.t[0]) && subseq(A.t, B.t) && !decided.has(pairKey(A.id, B.id)));
    if (sup.length) {
      const chain = sup.every((x) => sup.every((y) => x === y || subseq(x.t, y.t) || subseq(y.t, x.t)));
      const target = sup.slice().sort((x, y) => score(y) - score(x))[0];
      // sobrenome raro = não é comum, não é Filho/Júnior e não é primeiro nome de outra pessoa
      const rare = A.t.slice(1).some((x) => !isInit(x) && !COMMON.has(x) && !SUFFIX.has(x) && !isGiven(x));
      const exact = subseq(A.t, target.t, true); // sem casar palavra inteira com inicial ("Simkin" ≠ "S.")
      const safe = chain && exact && suffixes(A.t) === suffixes(target.t) && !A.t.some(isInit) && (rare || (A.t.length >= 3 && A.t.slice(1).some((x) => !COMMON.has(x) && !isGiven(x))));
      if (safe) { auto.push({ src: A.id, dst: target.id, reason: `"${A.name}" está contido em "${target.name}"` }); mergedSrc.add(A.id); continue; }
      const why = !chain ? "vários médicos com nome parecido" : !exact || A.t.some(isInit) ? "nome abreviado" : suffixes(A.t) !== suffixes(target.t) ? "Filho/Júnior/Neto diferente" : "sobrenome comum ou que também é primeiro nome";
      for (const B of sup.slice(0, 4)) addRev(A.id, B.id, `"${A.name}" pode ser "${B.name}" (${why})`);
    }
    // 3) nome composto citado pela metade: "Paula Peclat" × "Ana Paula Peclat"
    for (const B of live) {
      if (B.id === A.id || B.t.length <= A.t.length || B.t[0] === A.t[0]) continue;
      if (B.t[1] === A.t[0] && subseq(A.t, B.t.slice(1)) && A.t.slice(1).some((x) => !COMMON.has(x))) addRev(A.id, B.id, `"${A.name}" pode ser "${B.name}" (primeiro nome composto)`);
    }
    // 4) erro de digitação em uma palavra
    for (const B of bucket) {
      if (B.id <= A.id || B.t.length !== A.t.length) continue;
      const diff = A.t.map((x, i) => [x, B.t[i]] as const).filter(([x, y]) => x !== y);
      if (diff.length !== 1) continue;
      const [x, y] = diff[0];
      if (Math.min(x.length, y.length) < 5) continue;
      const d = lev(x, y);
      if (d <= (Math.min(x.length, y.length) >= 8 ? 2 : 1)) addRev(A.id, B.id, `"${A.name}" × "${B.name}" (diferença de grafia)`);
    }
  }
  return { auto, review };
}
