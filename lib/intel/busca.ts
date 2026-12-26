/**
 * BUSCA ÚNICA DO SISTEMA (26/12/2026: "Júlio Peclat" não achava o Julio Cesar Peclat de Oliveira). Sem IA.
 *  1. cada palavra digitada é procurada sozinha, em qualquer ordem: nome do meio, "de" e "Dr." nunca atrapalham; acento e maiúscula não contam;
 *  2. só quando nada bate por inteiro, aceita o parecido: Peclati = Peclat, Thiago = Tiago, Luis = Luiz, Mello = Melo;
 *  3. quem busca pessoa passa também os outros nomes da ficha (aliases).
 * Tela nenhuma compara texto por conta própria (o Guardião trava).
 */
const plano = (s: string) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const FORA = new Set(["de", "da", "do", "das", "dos", "e", "dr", "dra", "prof", "profa"]);
const palavras = (s: string) => plano(s).split(/[^a-z0-9]+/).filter(Boolean);
/** o som da palavra: grafias que se confundem ficam iguais */
const som = (w: string) => w.replace(/ph/g, "f").replace(/th/g, "t").replace(/y/g, "i").replace(/w/g, "v").replace(/k/g, "c").replace(/z/g, "s").replace(/(.)\1+/g, "$1").replace(/^h/, "").replace(/n(?=[pb])/g, "m");
/** no máximo k letras trocadas, a mais, a menos ou invertidas */
function perto(a: string, b: string, k: number): boolean {
  if (Math.abs(a.length - b.length) > k) return false; let p2: number[] = [], p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const c = [i]; let m = i; for (let j = 1; j <= b.length; j++) { let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1); c.push(v); if (v < m) m = v; } if (m > k) return false; p2 = p; p = c; }
  return p[b.length] <= k;
}
const parecida = (q: string, t: string) => {
  if (/\d/.test(q)) return t.startsWith(q); const a = som(q), b = som(t); if (b.startsWith(a)) return a.length > 1; if (q.length < 5 || a[0] !== b[0]) return false;
  const k = q.length >= 9 ? 2 : 1; return perto(q, t, k) || perto(a, b, k) || (b.length > a.length && a.length >= 5 && perto(a, b.slice(0, a.length), 1));
};
const termos = (q: string) => { const l = palavras(q), u = l.filter((w) => !FORA.has(w)); return u.length ? u : l; };
/** só quem bate com a busca; busca vazia devolve a lista inteira, na mesma ordem */
/** quando txt devolve uma lista, as palavras têm de bater todas no MESMO texto (Julio de um médico com Peclat de outro não vale) */
export function buscar<T>(lista: T[], q: string, txt: (x: T) => string | string[]): T[] {
  const cada = (x: T) => { const t = txt(x); return Array.isArray(t) ? t : [t]; };
  const w = termos(q); if (!w.length) return lista;
  const exato = lista.filter((x) => cada(x).some((s) => { const n = plano(s); return w.every((p) => n.includes(p)); })); if (exato.length) return exato;
  return lista.filter((x) => cada(x).some((s) => { const n = palavras(s); return w.every((p) => n.some((t) => parecida(p, t))); }));
}
export const bate = (q: string, t: string) => buscar([t], q, (x) => x).length > 0;
/** nome da pessoa com as outras grafias da ficha */
export const nomesDe = (p?: { name?: string; aliases?: string[] | null } | null) => (p ? [p.name, ...(p.aliases || [])].filter(Boolean).join(" · ") : "");
