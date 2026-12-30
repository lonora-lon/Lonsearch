/**
 * Cada edição só mostra o que é dela (ordem do Thiago, 26/12/2026: programação de 2026 em congresso de 2027 é inadmissível).
 * Regra única para robô, telas e Guardião. Sem IA: lê os anos escritos no endereço, no título e nos dias da programação.
 */
type Cg = { start_date?: string | null; end_date?: string | null; name?: string | null };
type Arq = { source_url?: string | null; found_on?: string | null; title?: string | null };

const limpa = (s?: string | null) => { try { return decodeURIComponent(s || ""); } catch { return s || ""; } };
/** anos escritos por inteiro no texto; data do servidor (/uploads/2026/04/) e números longos não contam */
export const anosDe = (s?: string | null): number[] => [...new Set([...limpa(s).replace(/\/uploads\/20\d\d\/\d\d\//g, "/").replace(/\/web\/\d{8,14}[a-z_]*\//g, "/").matchAll(/(?<!\d)(20[0-3]\d)(?!\d)/g)].map((m) => Number(m[1])))];
/** ano de um dia da programação: "13 de junho de 2025" · "21/11/07" · "2026-04-09" */
export const anosDosDias = (days?: (string | null)[] | null): number[] => [...new Set((days || []).flatMap((d) => { const m = String(d || "").match(/(?<!\d)\d{1,2}[/.]\d{1,2}[/.](\d\d)(?!\d)/); return m ? [2000 + Number(m[1])] : anosDe(d); }))];
const ANEXO = /pr[eé][-_ ]?congresso|p[oó]s[-_ ]?congresso|\bcursos?\b|[-_/]curso[-_.]|\bcourse\b|[-_/]course[-_.]|hands?[-_ ]?on|comercial|commercial|patroc|sponsor|orienta[cç]|guidelines?|diretriz|regras|regulamento|temas?[-_ ]?livres?|abstracts?|anais\b|visao[-_ ]geral|vis[aã]o geral|e-?book|manual|tur[ií]stic/i;

const sem = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const ROM: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100 };
const rom = (r: string) => { let n = 0; for (let i = 0; i < r.length; i++) { const v = ROM[r[i]], w = ROM[r[i + 1]] || 0; n += v < w ? -v : v; } return n; };
/** edição e sigla escritas no nome do congresso ("46º … (CBACV 2026)", "XXV Encontro …") */
export function marcaDoNome(nome?: string | null): { ed?: number; eds: number[]; sigla?: string } {
  // evento conjunto ("23ª Jornada + 8º Simpósio") tem mais de uma edição no nome: todas valem
  const n = nome || "", ar = [...n.matchAll(/(\d{1,3})\s*[ºª°]/g)].map((m) => Number(m[1])), ro = [...sem(n).matchAll(/(?:^|\s)([ivxlc]{2,7})\s+(?:congresso|simposio|encontro|jornada|forum)/g)].map((m) => rom(m[1]));
  const eds = [...new Set([...ar, ...ro])], sig = (n.match(/\b([A-Z]{4,8})\b/g) || []).map((x) => x.toLowerCase()).find((x) => !/^(?=[ivxlc]+$)/.test(x));
  return { ed: eds[0], eds, sigla: sig };
}
/** o endereço ou o título do arquivo anuncia OUTRO evento: outra edição numerada ("28º", "45º CBACV") ou outra sigla de congresso ("CBCENF").
 *  Caso real, 29/12/2026: PDF do 28º Congresso de Enfermagem (CBCENF) ligado ao I Simpósio Vascular Entre Nós. */
export function outroEvento(a: Arq, c: Cg): string | null {
  const t = sem(`${limpa(a.source_url)} ${limpa(a.found_on)} ${a.title || ""}`), { eds, sigla } = marcaDoNome(c.name);
  for (const m of t.matchAll(/(?:^|[^0-9])(\d{1,3})\s*(?:º|ª|°|o)\s*[-_ ]?\s*(congresso|simposio|encontro|jornada|forum|summit|meeting|(?:cb|sb|ab)[a-z]{2,6})(?![a-z])/g)) {
    const n = Number(m[1]), w = m[2];
    if (eds.length && !eds.includes(n)) return `é a ${n}ª edição, não a ${eds.join("ª ou ")}ª`;
    if (!eds.length && /^(cb|sb|ab)/.test(w) && w !== sigla) return `é de outro evento (${w.toUpperCase()})`;
  }
  return null;
}
/** motivo para um arquivo NÃO ser a programação desta edição; null = é dela */
export function outraEdicao(a: Arq, c: Cg): string | null {
  const y = Number((c.start_date || "").slice(0, 4)); if (!y) return null;
  const outro = c.name ? outroEvento(a, c) : null; if (outro) return outro;
  const txt = `${limpa(a.source_url).replace(/^https?:\/\/[^/]+/, "")} ${a.title || ""}`;
  if (ANEXO.test(txt)) return "não é a programação do congresso";
  const ys = anosDe(`${txt} ${limpa(a.source_url).match(/^https?:\/\/([^/]+)/)?.[1] || ""}`), fim = Number((c.end_date || c.start_date || "").slice(0, 4));
  if (ys.length && !ys.includes(y) && !ys.includes(fim)) return `é da edição de ${ys.join(" ou ")}`;
  // arquivo publicado mais de 14 meses antes do congresso é da edição anterior
  const up = limpa(a.source_url).match(/\/uploads\/(20\d\d)\/(\d\d)\//);
  if (up && (y - Number(up[1])) * 12 + Number((c.start_date || "").slice(5, 7)) - Number(up[2]) > 14) return `publicado em ${up[2]}/${up[1]}, antes desta edição`;
  return null;
}
/** os dias escritos na programação são de outro ano? */
export const diasDeOutroAno = (days: (string | null)[] | null | undefined, c: Cg): boolean => { const y = Number((c.start_date || "").slice(0, 4)), fim = Number((c.end_date || c.start_date || "").slice(0, 4)), ys = anosDosDias(days); return !!y && ys.length > 0 && !ys.includes(y) && !ys.includes(fim); };

const semAc = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const MESES = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"], SEM = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
/** "15 de outubro, quinta-feira": a data escrita cai nesse dia da semana no ano do congresso? */
export function semanaBate(texto: string | null | undefined, ini: string, fim?: string | null): boolean {
  const s = semAc((texto || "").slice(0, 60000)), a = Date.parse(ini), z = Math.max(a, Date.parse(fim || ini));
  for (let t = a; t <= z; t += 864e5) {
    const d = new Date(t), n = `0?${d.getUTCDate()}`, m = MESES[d.getUTCMonth()].slice(0, 3), mm = `0?${d.getUTCMonth() + 1}`, w = SEM[d.getUTCDay()];
    if ([`(?:^|\\D)${n}[oº°]?\\s*(?:de\\s+)?${m}[a-z]*[\\s\\S]{0,24}${w}`, `${w}[\\s\\S]{0,24}\\D${n}[oº°]?\\s*(?:de\\s+)?${m}`, `${w}[\\s\\S]{0,14}\\D${n}\\s*[/.]\\s*${mm}(?:\\D|$)`, `(?:^|\\D)${n}\\s*[/.]\\s*${mm}\\D[\\s\\S]{0,14}${w}`].some((r) => new RegExp(r).test(s))) return true;
  }
  return false;
}
/**
 * PROVA DE EDIÇÃO: null = a fonte prova que é deste ano; senão, o motivo para barrar. Sem prova não entra no banco.
 * Vale o ano escrito nos dias, no endereço ou no texto; a data que cai no dia da semana certo; ou o arquivo publicado perto do congresso.
 */
export function provaEdicao(c: Cg, a: Arq & { days?: (string | null)[] | null; text?: string | null }): string | null {
  const ini = c.start_date, y = Number((ini || "").slice(0, 4)), y2 = Number((c.end_date || ini || "").slice(0, 4)); if (!ini || !y) return "congresso sem data: não dá para provar a edição";
  const tem = (l: number[]) => l.includes(y) || l.includes(y2), url = /\/ls-programas\//.test(a.source_url || "") ? "" : a.source_url || "";
  const anexo = url && outraEdicao({ source_url: url, title: a.title }, c); if (anexo) return anexo;
  const d = anosDosDias(a.days); if (d.length) return tem(d) ? null : `os dias da programação são de ${d.join(", ")}`;
  if (tem(anosDe(url))) return null;
  const txt = (a.text || "").slice(0, 60000), t = anosDe(txt); if (tem(t)) return null;
  for (const m of txt.matchAll(/(?<!\d)(\d{1,2})[/.](\d{1,2})[/.](\d\d)(?!\d)/g)) { const iso = `20${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`; if (iso >= ini && iso <= (c.end_date || ini)) return null; }
  if (semanaBate(txt, ini, c.end_date)) return null;
  const up = url.match(/\/uploads\/(20\d\d)\/(\d\d)\//); if (up) { const k = (y - Number(up[1])) * 12 + Number(ini.slice(5, 7)) - Number(up[2]); if (k >= -10 && k <= 4) return null; }
  return t.length ? `o texto só cita ${t.join(", ")}, nunca ${y}` : `nada na fonte prova que é da edição de ${y}`;
}
/** aula fora dos dias do congresso, sem link ou com link de outra edição: motivo para não gravar */
export function aulaBarrada(l: { day?: string | null; source_url?: string | null }, c: Cg): string | null {
  if (!c.start_date) return "congresso sem data";
  if (l.day && (l.day < c.start_date || l.day > (c.end_date || c.start_date))) return `aula em ${l.day}, fora dos dias do congresso`;
  const ys = anosDe(l.source_url), y = Number(c.start_date.slice(0, 4)), y2 = Number((c.end_date || c.start_date).slice(0, 4));
  return ys.length && !ys.includes(y) && !ys.includes(y2) ? `o link da aula é da edição de ${ys.join(", ")}` : null;
}
