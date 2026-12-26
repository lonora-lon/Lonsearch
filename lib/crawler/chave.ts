/** chave da ficha: primeiro e último nome. Sozinha NUNCA prova quem é: quem decide é quemE.ts. Mora aqui, sem depender de rede, porque a porta de gravação também roda no servidor leve. */
import { norm } from "./text";
const PARTICLES = new Set(["de", "da", "do", "dos", "das", "e", "van", "von", "del", "di", "y", "la", "le", "du"]);
export function personKey(name: string): string {
  const toks = norm(name).replace(/[^a-z ]/g, " ").split(" ").filter((w) => w && !PARTICLES.has(w));
  if (toks.length < 2) return toks.join("-");
  return `${toks[0]}-${toks[toks.length - 1]}`;
}
