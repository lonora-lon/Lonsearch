/**
 * VIGIA DE PROGRAMAÇÕES (23/12/2026), sem IA. Programação conferida pela equipe não é tocada pelos robôs; o Vigia é quem percebe quando o congresso muda.
 * Aqui fica só a comparação entre a versão guardada e a de hoje (pura, testável). Quem abre os sites é worker/vigia.ts.
 * Ele avisa, nunca troca sozinho: página em manutenção ou pela metade parece mudança e apagaria um nome certo.
 */
import { programLinks } from "./program";
import { type Mudou } from "../intel/vigiaTexto";
export { frase, type Mudou } from "../intel/vigiaTexto";
export type Foto = { url: string; tipo: string; linhas: string[]; arquivos: string[]; marca: string };
const nz = (s: string) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const HORA = /\b(\d{1,2})\s*[:hH]\s*(\d{2})\b/g;
const semHora = (s: string) => nz(s.replace(HORA, " ").replace(/\b\d{1,2}\s*h\b/gi, " "));
const horas = (s: string) => [...s.matchAll(HORA)].map((m) => `${m[1].padStart(2, "0")}:${m[2]}`).join(" às ");
/** o que muda todo dia num site e não é programação */
const RUIDO = /faltam \d|\b\d+ (dias|horas|minutos|segundos)\b|copyright|©|todos os direitos|cookies?\b|newsletter|vagas restantes|visualiza|seguidores|lote\b|r\$ ?\d|inscri[cç]/i;
export const limpaLinhas = (l: string[]) => [...new Set(l.map((x) => x.replace(/\s+/g, " ").trim()).filter((x) => x.length >= 3 && x.length <= 400 && !RUIDO.test(x)))];
export const linksDe = (html: string, base: string) => { try { return programLinks(html, base).filter((u) => /^https?:/.test(u)).sort(); } catch { return []; } };
const PESSOA = /\b(?:[Dd][Rr][Aa]?|DR|[Pp]rofa?)\b\.?|^(?:[A-ZÀ-Ý][a-zà-ÿ'’]+\s+){1,4}(?:(?:de|da|do|dos|das|e)\s+)?[A-ZÀ-Ý][a-zà-ÿ'’]+$/;

/** metade = a página veio com menos da metade do texto ou dos nomes: provavelmente fora do ar, não é mudança */
export function compara(antes: Foto, hoje: Foto, nomes: string[]): { metade: boolean; mudou: Mudou[] } {
  const A = nz(antes.linhas.join(" \n ")), B = nz(hoje.linhas.join(" \n ")), ta = ` ${A} `, tb = ` ${B} `;
  const tinha = nomes.filter((n) => ta.includes(` ${nz(n)} `)), falta = tinha.filter((n) => !tb.includes(` ${nz(n)} `));
  if (antes.linhas.length > 8 && (B.length < A.length * 0.5 || (tinha.length >= 6 && falta.length > tinha.length * 0.6))) return { metade: true, mudou: [] };
  const out: Mudou[] = falta.map((n) => ({ t: "saiu" as const, de: n }));
  const sa = new Set(antes.linhas.map(nz)), sb = new Set(hoje.linhas.map(nz)), fora = antes.linhas.filter((l) => !sb.has(nz(l))), novas = hoje.linhas.filter((l) => !sa.has(nz(l)));
  const usada = new Set<string>();
  for (const f of fora) { // mesma linha, hora diferente
    const n = semHora(f).length >= 8 && horas(f) ? novas.find((x) => !usada.has(x) && semHora(x) === semHora(f) && horas(x) && horas(x) !== horas(f)) : null;
    if (n) { usada.add(n); usada.add(f); out.push({ t: "horario", aula: f.replace(HORA, "").replace(/^[\s–—:.às-]+(?=\S)/, "").trim(), de: horas(f), para: horas(n) }); }
  }
  for (const f of fora) { if (usada.has(f) || f.length < 12) continue; // mesma linha com uma parte trocada
    const w = new Set(nz(f).split(" ").filter((x) => x.length > 2)), n = novas.filter((x) => !usada.has(x) && x.length >= 12).map((x) => { const y = nz(x).split(" ").filter((k) => k.length > 2), c = y.filter((k) => w.has(k)).length; return { x, k: c / Math.max(w.size, y.length, 1) }; }).sort((a, b) => b.k - a.k)[0];
    if (n && n.k >= 0.6) { usada.add(f); usada.add(n.x); out.push({ t: "texto", de: f, para: n.x }); } }
  for (const n of novas) if (!usada.has(n) && (horas(n) || PESSOA.test(n)) && n.length >= 8) out.push({ t: "entrou", para: n });
  for (const f of fora) if (!usada.has(f) && horas(f) && f.length >= 12) out.push({ t: "texto", de: f });
  for (const u of hoje.arquivos) if (!antes.arquivos.includes(u)) out.push({ t: "arquivo", para: u });
  if (!hoje.linhas.length && hoje.marca !== antes.marca) out.push({ t: "arquivo", para: hoje.url });
  return { metade: false, mudou: out.slice(0, 80) };
}
