import { acentos } from "./acentos";
/**
 * Item de edital como gente fala. O portal escreve "Endoprótese De Aorta aplicação: abdominal, corpo principal, formato: bifurcada, tipo: stent
 * recoberto, material plataforma: liga metálica, sistema entrega: …, esterilidade: estéril". Aqui vira "Endoprótese de aorta: abdominal, corpo
 * principal, bifurcada, stent recoberto". Só tira rótulo, código e o que todo item tem (esterilidade, embalagem, material); não muda valor nem
 * inventa palavra. O texto completo continua a um toque, no edital oficial.
 */
const VALOR = /^(aplica[çc][ãa]o|formato|tipo|modelo|componentes?( i{1,2})?|indica[çc][ãa]o|fixa[çc][ãa]o|tipo fixa[çc][ãa]o|encaixe|haste|acesso cir[úu]rgico|tipo curva|tipo ponta|estru[tr]ura|uso|marcador|tipo cirurgia|caracter[íi]stica fixa[çc][ãa]o)$/i;
const MEDIDA = /^(di[âa]metro.*|comprimento.*|tamanho.*|quantidade furos|dimens(ão|ao|ões|oes)|medida)$/i;
const SIGLA = /\b(PTFE|CDI|TAVI|DDD|VVI|SSI|LCP|LCA|PEEK|NPH|JL|JR|AV|OPM|II|III|IV|XI?|T|L|TLIF|PLIF|ALIF|LLIF|DF|IS|RF|CR|PS|SUS|PICC)\b/g;
export const frase = (s: string) => {
  const M = (s.match(/[A-ZÀ-Ý]/g) || []).length, m = (s.match(/[a-zà-ý]/g) || []).length, pal = s.split(/\s+/).filter((x) => /^[A-Za-zÀ-ý]{2,}/.test(x)), cap = pal.filter((x) => /^[A-ZÀ-Ý]/.test(x)).length;
  if (M > m || (pal.length > 1 && cap > pal.length * 0.6)) { const sig = M > m ? s.replace(SIGLA, (x) => `¤${x}¤`) : s.replace(/\b[A-ZÀ-Ý]{2,5}\b/g, (x) => `¤${x}¤`); const seg = sig.split(/(¤[^¤]+¤)/).map((x) => (x.startsWith("¤") ? x.slice(1, -1) : x.toLowerCase())).join(""); return seg.charAt(0).toUpperCase() + seg.slice(1); }
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const memo = new Map<string, string>();
export function itemClaro(desc?: string | null, max = 130): string {
  const k = `${max}|${desc || ""}`, ja = memo.get(k); if (ja != null) return ja;
  let t = String(desc || "").replace(/\s+/g, " ").replace(/\(\s*\)/g, "").trim()
    .replace(/^\(?\s*id[\s-]*\d+\s*\)?\s*[-–]?\s*/i, "").replace(/^\(L\d+\)\s*[\d.]+\s*[-–]\s*/i, "").replace(/^(cota (principal|reservada|exclusiva)|lote|item)\s*\d+\s*[-–:]?\s*/i, "").replace(/(\d+ ?UN)(?=[a-zà-ý])/g, "$1, ").replace(/\s*\*(?=:)/g, "")
    .replace(/^\(?[\d.\-/]{5,}\)?\s*[-–]?\s*/, "").replace(/^(c[óo]digo ghc:?\s*\d+\s*)?(especifica[çc][ãa]o:\s*)?/i, "").replace(/\bP\/(?=\s|[a-zà-ý])/gi, "para ").replace(/\bC\/(?=\s|[a-zà-ý])/gi, "com ").replace(/\s\?\s/g, " ").replace(/^(.{8,60}?)[\s,]+\1(?=[\s,])/i, "$1").replace(/^lote \d+\s*[-–]\s*/i, "").replace(/\s{2,}/g, " ");
  // sem nome na frente ("MATERIAL: TITANIO, APLICACAO: REVISAO DE JOELHO"): a aplicação vira o nome
  { const ap = t.match(/^(?:material|tipo|modelo):.*?aplica[çc][ãa]o:\s*([^,;]+)[,;]\s*(.*)$/i); if (ap) t = `Para ${ap[1].trim().toLowerCase()}, ${ap[2]}`; }
  // rótulo colado no nome: "Endoprótese De Aorta aplicação: abdominal" → nome + pares
  const m = t.match(/^(.{4,80}?)[\s,;-]+(?=(aplica[çc][ãa]o|formato|tipo|modelo|componente|material|di[âa]metro|comprimento|tamanho|indica[çc][ãa]o|estrurura|estrutura|apresenta[çc][ãa]o)[^:,;]{0,20}:)/i);
  let out = t;
  if (m) {
    const nome = m[1].replace(/[\s,;:-]+$/, ""), l: string[] = []; let ok = true;
    for (const p of t.slice(m[0].length).split(/[,;]\s*(?=[^\d])/)) {
      const kv = p.match(/^([A-Za-zÀ-ú /]{3,34}):\s*(.*)$/);
      if (kv) { const r = kv[1].trim().split(" ").slice(-2).join(" "); ok = VALOR.test(kv[1].trim()) || VALOR.test(r); const v = kv[2].trim().replace(/\.$/, ""); if (ok && v && !/^est[ée]ril|uso [úu]nico|descart[áa]vel/i.test(v)) l.push(v); else if (MEDIDA.test(kv[1].trim()) && v && v.length < 34) { l.push(`${kv[1].trim().toLowerCase()} ${v}`); ok = false; } else ok = false; }
      else if (ok && p.trim() && !/^est[ée]ril|uso [úu]nico|descart[áa]vel/i.test(p.trim())) l.push(p.trim().replace(/\.$/, ""));
    }
    const vis = l.map((x) => frase(x)).map((x) => (/^[A-ZÀ-Ý]{2}/.test(x) ? x : x.charAt(0).toLowerCase() + x.slice(1))).filter((x, i, a) => a.indexOf(x) === i);
    out = vis.length ? `${frase(nome)}: ${vis.join(", ")}` : frase(nome);
  } else out = frase(t);
  out = out.replace(/[A-ZÀ-Ý]{4,}(?![A-Za-zÀ-ý])/g, (x) => (/^(PTFE|TAVI|PEEK|TLIF|PLIF|ALIF|LLIF|PICC)$/.test(x) ? x : x.toLowerCase())).replace(/(?<=\S )(De|DE|Do|Da|A|E|Até|ATÉ|Para|Com|Cerca|Acima|MM|CM)(?= |,|$)/g, (x) => x.toLowerCase()).replace(/\b(lcp|lca|nph|ptfe|peek|tavi|cdi)\b/gi, (x) => x.toUpperCase()).replace(/\bduplo j\b/gi, "duplo J"); out = out.charAt(0).toUpperCase() + out.slice(1);
  out = acentos(out).replace(/\s+([,.;:])/g, "$1").replace(/:(?=[^\s\d/])/g, ": ").replace(/[\s,;:.-]+$/, "");
  if (out.length > max) out = `${out.slice(0, max - 2).replace(/[\s,;:]+\S*$/, "")}…`;
  memo.set(k, out); return out;
}
/** só o nome do que se pede, para uma linha curta */
export const itemNome = (desc?: string | null) => itemClaro(desc, 300).split(/: |, |; |\. | - | – |\s+especifica[çc][õoãa]|\s+descri[çc][ãa]o/i)[0].replace(/^(.{0,68}\S)(?=\s).{3,}$/s, (t, a) => (t.length > 72 ? `${a.replace(/(\s(ou|e|de|da|do|para|com|em))+$/i, "")}…` : t));
/** rótulo que chegou no lugar do nome ("Tipo", "Aplicação", "Kit", "Cota principal 1"): não diz o que é, então não aparece sozinho */
export const itemMudo = (t: string) => t.length < 3 || /^(tipo|aplica[çc][ãa]o|dimens[õo]es|apresenta[çc][ãa]o|composi[çc][ãa]o|especialidade|descri[çc][ãa]o( geral)?|comp|componente|conjunto|material|kit|lote|mandado judicial|pe[çc]as?|sistema|equipamento|cateter|dispositivo|especifica.*|\(?id.*|\d+)$/i.test(t.trim());
