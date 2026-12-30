// Classificação determinística: identidade da edição, nota de programação, tipo e completude.
import { norm } from "../text";

export const GENERIC = new Set("congresso congressos simposio encontro jornada forum summit meeting internacional international nacional brasileiro brasileira regional de da do das dos e em para com vascular vasculares cirurgia angiologia endovascular ecografia cardiologia cardiovascular urologia oncologia endocrinologia metabologia ortopedia traumatologia hematologia hemoterapia sociedade edicao anual medicina medicos atualizacao online presencial hibrido the of and on".split(" "));
const ROMAN_RE = /^(?=[ivxlc]+$)c{0,3}(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/;
const STOP = /^(de|da|do|das|dos|e|em|para|com|the|of|and|a|o)$/;
/** Palavras que NÃO provam qual é o congresso: lugar, instituição comum, ligação. "São Paulo" ou "Santa Casa" aparecem em centenas
 *  de documentos de outros eventos (caso de 29/12/2026: o PDF do 28º Congresso de Enfermagem passou por ter "São Paulo"). */
export const NAO_PROVA = new Set(("sao paulo rio janeiro minas gerais grande sul norte nordeste centro oeste sudeste brasil brasilia bahia salvador recife fortaleza curitiba porto alegre belo horizonte goiania florianopolis " +
  "vitoria natal joao pessoa maceio aracaju teresina belem manaus campinas santos niteroi londrina maringa joinville uberlandia ribeirao preto santa catarina parana pernambuco ceara goias espirito santo " +
  "casa hospital hospitais instituto universidade universitario faculdade clinica clinicas centro escola nacional estadual municipal federal entre nos nosso nossa novo nova sobre ano anos edicao edicoes " +
  "interdisciplinar multidisciplinar atualizacao avancado avancos novidades tendencias saude medica medico medicos cientifico cientifica online").split(" "));

export function romanToInt(s: string): number {
  const v: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100 };
  let n = 0;
  for (let i = 0; i < s.length; i++) { const a = v[s[i]], b = v[s[i + 1]] || 0; n += a < b ? -a : a; }
  return n;
}

/** Identidade de uma edição: palavras distintivas, sigla, número da edição, ano. */
export type Identity = { tokens: string[]; proprios?: string[]; acronym?: string; explicita?: boolean; edition?: number; year: number; short: string };
const tem = (t: string, w: string) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(t);
/** Prova forte de que o documento é DESTE congresso: a sigla do nome, ou duas palavras próprias do nome (lugar e instituição
 *  não contam), ou o nome curto inteiro. Cidade, tema ou ano sozinhos nunca provam. Texto já normalizado. */
const toRoman = (n: number) => { let r = ""; for (const [v, l] of [[100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]] as [number, string][]) while (n >= v) { r += l; n -= v; } return r; };
export function identidadeForte(id: Identity, all: string): boolean {
  if (id.acronym && id.explicita && tem(all, id.acronym)) return true;
  const p = id.proprios || [], achou = p.filter((w) => tem(all, w)).length;
  if (p.length >= 2 && achou >= 2) return true;
  // a edição (14º ou XIV) junto do tipo de evento, mais uma palavra do nome (aqui lugar vale, porque vem colado na edição)
  const rom = id.edition ? toRoman(id.edition) : "";
  const ed = !!id.edition && new RegExp(`(^|[^0-9a-z])(${id.edition}\\s*[ºª°o]?|${rom})\\s+(congresso|simposio|encontro|jornada|forum|edicao)`).test(all);
  if (ed && (achou >= 1 || id.tokens.some((w) => w.length >= 4 && tem(all, w)))) return true;
  const curto = norm(id.short).replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  return curto.split(" ").length >= 3 && all.replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").includes(curto);
}
/** O endereço ou o título do documento anuncia OUTRO evento: outra edição numerada ou outra sigla de congresso. */
export function outroEvento(id: Identity, ctx: string): string | null {
  const c = norm(ctx);
  for (const m of c.matchAll(/(?:^|[^0-9])(\d{1,3})\s*(?:º|ª|°|o)\s*[-_ ]?\s*(congresso|simposio|encontro|jornada|forum|summit|meeting|(?:cb|sb|ab)[a-z]{2,6})(?![a-z])/g)) {
    const n = Number(m[1]), w = m[2], nosso = (!!id.acronym && w === id.acronym) || (id.proprios || []).some((p) => c.includes(p));
    if (id.edition && n !== id.edition) return `documento da ${n}ª edição (${w}), não da ${id.edition}ª`;
    if (!id.edition && /^(cb|sb|ab)/.test(w) && w !== id.acronym && !nosso) return `documento de outro evento (${w.toUpperCase()})`;
  }
  return null;
}
export function identityOf(name: string, start?: string | null): Identity {
  const n = norm(name).replace(/[^a-z0-9º° ]+/g, " ");
  const words = n.split(/\s+/).filter(Boolean);
  const year = Number((start || "").slice(0, 4)) || Number((name.match(/20\d\d/) || [])[0]) || new Date().getFullYear();
  let edition: number | undefined;
  const ord = name.match(/(\d{1,3})\s*[ºª°o]?\s*(?=congresso|simp|encontro|jornada|f[oó]rum|cbu|cbc|edi)/i) || name.match(/^\s*(\d{1,3})\s*[ºª°]/);
  if (ord) edition = Number(ord[1]);
  else { const r = words.find((w) => ROMAN_RE.test(w) && w.length >= 2); if (r) edition = romanToInt(r); }
  const content = words.filter((w) => !STOP.test(w) && !ROMAN_RE.test(w) && !/^\d/.test(w));
  const acr = content.map((w) => w[0]).join("");
  const explicitAcr = (name.match(/\b([A-Z]{3,8})\b/g) || []).map((s) => s.toLowerCase()).filter((s) => !ROMAN_RE.test(s));
  const tokens = [...new Set([...explicitAcr, ...words.filter((t) => t.length >= 3 && !GENERIC.has(t) && !ROMAN_RE.test(t) && !/^\d/.test(t))])];
  const short = name.replace(/\s*[–|—-]\s*.*$/, "").replace(/^\s*[\dIVXLC]+\s*[ºª°]?\s*/i, "").replace(/\b20\d\d\b/, "").replace(/\s+/g, " ").trim().split(" ").slice(0, 9).join(" ");
  const proprios = tokens.filter((t) => t.length >= 4 && !NAO_PROVA.has(t) && !explicitAcr.includes(t));
  return { tokens, proprios, acronym: explicitAcr[0] || (acr.length >= 3 && acr.length <= 6 ? acr : undefined), explicita: !!explicitAcr[0], edition, year, short };
}

export const PROG_TERMS = /programa(c|ç)(a|ã)o (cientifica|completa|preliminar|final|oficial|geral)|programa (cientifico|preliminar|final|oficial|completo)|grade (cientifica|de programacao|do evento)|scientific (program|programme)|programme at a glance|agenda cientifica|program ?book|cronograma (cientifico|do evento)/;
export const PROG_WORD = /programac|programa (cientific|preliminar|final|oficial|complet|do evento|do congresso)|grade (cientific|de programac|do evento|do congresso)|cronograma|scientific.?program|programme|program.?book|schedule|agenda/;
// documentos que usam "programa" mas não são programação de congresso
export const NOT_PROG = /comercial|patrocin|opciones|sponsor|exhibitor|expositor|media.?kit|\bcourse\b|\bcurso\b|workshop|hands.?on|visao.?geral|overview|sympla|residenc|credenciad|reconhecid|matriz|curricul|edital|regulament|estatuto|\bata\b|resoluc|norma|titulo de especialista|prova|bolsa|estagio|fellow|ementa|pos.?gradua|especializac|mba|instrucoes|template|modelo de|ficha de inscric|termo de|declaracao|certificado|politica de privacidade/;

const RE_TIME = /\b([01]?\d|2[0-3])\s*(?:[:h]\s*([0-5]\d)|h)\b/g;
const RE_SESSION = /mesa.?redonda|conferencia|palestra|sessao|aula|simposio|tema livre|temas livres|debate|abertura|coffee|intervalo|hands.?on|workshop|apresentacao oral|e.?poster|case|caso clinico/g;
const RE_ROOM = /\bsala\b|auditorio|plenaria|\bhall\b|anfiteatro|room|arena/g;
const RE_ROLE = /moderador|palestrante|coordenador|debatedor|presidente de mesa|\bdr\.|\bdra\.|chair|speaker|convidado/g;
const RE_COMMERCIAL = /cota (diamante|ouro|prata|bronze)|plano de patrocinio|book comercial|investimento|valor da cota|m2|metro quadrado|stand de|contrapartida|media kit/g;
const RE_REGUL = /regulamento|normas para submissao|instrucoes aos autores|edital|regras de submissao/g;
const RE_CERT = /certificamos que|certificado de participacao|participou do evento/g;

export type Verdict = { score: number; type: "final" | "preliminar" | "pre_congresso" | "anais" | "programacao"; completeness: "completa" | "parcial" | "desconhecida"; evidence: string[]; identity: boolean; fraca?: boolean; yearOk: boolean; reject?: string };

const count = (t: string, re: RegExp) => (t.match(re) || []).length;

/**
 * Nota de programação (0–100) — regras explícitas, sem IA.
 * text: texto do documento (vazio para imagem); ctx: texto do link, título da página, endereço.
 */
export function judge(text: string, ctx: string, id: Identity, o: { official?: boolean; days?: number; isStale?: boolean; kind?: string } = {}): Verdict {
  const t = norm(text || "").slice(0, 400_000);
  const c = norm(ctx || "");
  const all = `${c} ${t}`;
  const ev: string[] = [];
  let s = 0;
  const hasTok = id.tokens.some((k) => new RegExp(`(^|[^a-z0-9])${k}([^a-z0-9]|$)`).test(all)) || (!!id.acronym && new RegExp(`(^|[^a-z0-9])${id.acronym}([^a-z0-9]|$)`).test(all));
  const edHit = id.edition ? new RegExp(`(^|[^0-9])${id.edition}\\s*[ºª°o]?\\s*(congresso|simposio|encontro|jornada|forum|edicao)`).test(all) : false;
  if (hasTok || edHit) { s += 25; ev.push("nome/sigla do congresso"); }
  const years = [...all.matchAll(/(?<!\d)(20[12]\d)(?!\d)/g)].map((m) => Number(m[1]));
  const yearOk = years.includes(id.year) || edHit;
  if (yearOk) { s += 20; ev.push(`edição/ano ${id.year}`); }
  const times = new Set([...t.matchAll(RE_TIME)].map((m) => m[0].replace(/\s/g, ""))).size;
  if (times >= 6) { s += 15; ev.push(`${times} horários`); }
  if (PROG_TERMS.test(all) || (PROG_WORD.test(c) && times >= 6)) { s += 15; ev.push("termo de programação"); }
  const sess = count(t, RE_SESSION);
  if (sess >= 3) { s += 10; ev.push(`${sess} sessões/palestras`); }
  if (count(t, RE_ROOM) >= 2) { s += 5; ev.push("salas/auditórios"); }
  if (count(t, RE_ROLE) >= 3) { s += 5; ev.push("palestrantes/moderadores"); }
  if (o.official) { s += 5; ev.push("fonte oficial"); }
  // documento sem texto (imagem): só contexto pode sustentar
  if (!t && o.kind === "imagem") { if (PROG_WORD.test(c)) { s += 15; ev.push("imagem em página de programação"); } }
  const com = count(t, RE_COMMERCIAL), reg = count(t, RE_REGUL), cert = count(t, RE_CERT);
  if (com >= 3 && com > times / 3) { s -= 40; ev.push("conteúdo comercial"); }
  if (reg >= 2 && times < 6) { s -= 40; ev.push("regulamento"); }
  if (cert >= 1 && times < 3) { s -= 50; ev.push("certificado"); }
  s = Math.max(0, Math.min(100, s));
  // Programação de verdade tem grade: horários E sessões ou papéis. Sem isso, nunca passa de "a conferir" (60):
  // página de apresentação, pré-congresso, curso ou caderno comercial com nome e ano do evento não é programação.
  const grid = times >= 6 && (sess >= 3 || count(t, RE_ROLE) >= 3);
  if (!grid && !(o.kind === "imagem" && !t)) s = Math.min(s, 60);
  let type: Verdict["type"] = "programacao";
  if (/anais|abstract book|livro de resumos|resumos aprovados/.test(all) && times < 10) type = "anais";
  else if (/preliminar|sujeita a alterac|provisori|draft/.test(all)) type = "preliminar";
  else if (/programa(c|ç)(a|ã)o (final|definitiva|oficial)|final program/.test(all)) type = "final";
  else if (/pre.?congresso|hands.?on|curso pre/.test(c) && sess < 6) type = "pre_congresso";
  const dayLabels = new Set([...t.matchAll(/\b(\d{1,2})\s*(?:de\s+)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\b|\b(segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:-feira)?\b|\bdia\s+[1-5]\b/g)].map((m) => m[0])).size;
  const completeness: Verdict["completeness"] = !o.days || !dayLabels ? "desconhecida" : dayLabels >= o.days ? "completa" : "parcial";
  if (type === "pre_congresso") s = Math.min(s, 60); // pré-congresso não é a programação do congresso
  const outro = outroEvento(id, ctx || "");
  const reject = o.isStale ? "programação de outra edição" : outro ? outro : NOT_PROG.test(c) ? "documento que não é programação do congresso (comercial, curso, apresentação, regulamento, certificado…)" : undefined;
  return { score: reject ? 0 : s, type, completeness, evidence: ev, identity: identidadeForte(id, all), fraca: hasTok || edHit, yearOk, reject };
}

/** Prioridade de um link na fila (0–100): onde é mais provável estar a programação desta edição. */
export function linkPriority(href: string, text: string, id: Identity, depth: number): number {
  const h = norm(decodeURIComponent(href)), x = norm(text || "");
  const both = `${x} ${h}`;
  if (NOT_PROG.test(both)) return 0;
  let p = 0;
  if (/programacao.?cientifica|programa.?cientifico|scientific.?program|grade.?cientifica/.test(both)) p = 100;
  else if (/\.pdf($|\?)/.test(h) && PROG_WORD.test(both)) p = 95;
  else if (/programac|programa\b|programme|grade|cronograma/.test(both)) p = 88;
  else if (/agenda|schedule|atividades/.test(both)) p = 80;
  else if (/download|arquivo|materia|documento|biblioteca|acervo/.test(both)) p = 70;
  else if (/edicoes.?anteriores|edicao|anteriores|historico|memoria|\b20[12]\d\b/.test(both)) p = 62;
  else if (/evento|congresso|simposio|jornada|encontro/.test(both)) p = 50;
  else if (/palestrante|convidado|faculty|speaker/.test(both)) p = 40;
  else if (/\.pdf($|\?)/.test(h)) p = 45;
  else if (/patrocin|sponsor|expositor|contato|contact|login|cadastro|carrinho|politica|privacidade|instagram|facebook/.test(both)) p = 5;
  else p = 20;
  if (id.tokens.some((k) => both.includes(k)) || (id.acronym && both.includes(id.acronym))) p += 8;
  if (both.includes(String(id.year))) p += 8;
  const otherYear = [...both.matchAll(/(?<!\d)(20[12]\d)(?!\d)/g)].map((m) => Number(m[1])).filter((y) => y !== id.year);
  if (otherYear.length && !both.includes(String(id.year))) p -= 30;
  return Math.max(0, Math.min(100, p - depth * 6));
}
