import { get } from "./http";
import { htmlToLines, norm, links, hostOf, vascularScore, metaContent, titleOf } from "./text";
import { detectGeo, regionOf, UF } from "./geo";

export type Check = { ok: boolean; label: string; w: number };
export type Verdict = { score: number; checks: Check[]; status: "confirmado" | "a_confirmar" | "descartado"; geo?: { city?: string; state?: string; region?: string; venue?: string }; neighbors: string[]; pages: number };

// Estado pelo nome do congresso (corrige cidade errada vinda de agenda de outra regional)
const NAME_UF: [RegExp, string, string?][] = [
  [/foz vascular|foz do iguacu/, "PR", "Foz do Iguaçu"], [/bahia vascular/, "BA", "Salvador"],
  [/mineir|minas gerais|belo horizonte/, "MG"], [/carioca|rio de janeiro/, "RJ", "Rio de Janeiro"], [/paulista|sao paulo/, "SP", "São Paulo"],
  [/gauch|rio grande do sul/, "RS"], [/baian|\bbahia\b/, "BA"], [/paranaense|\bparana\b/, "PR"], [/catarinense|santa catarina/, "SC"],
  [/pernambuc/, "PE"], [/goian|\bgoias\b/, "GO"], [/cearense|\bceara\b/, "CE"], [/capixaba|espirito santo/, "ES"], [/brasiliense|brasilia|distrito federal/, "DF", "Brasília"],
  [/potiguar|rio grande do norte/, "RN"], [/paraiban|paraiba/, "PB"], [/alagoan|maceio/, "AL", undefined], [/sergipan|sergipe/, "SE"], [/piauiense|piaui/, "PI"],
  [/maranhense|maranhao/, "MA"], [/paraense/, "PA"], [/amazonense|manaus/, "AM"], [/tocantin/, "TO"], [/sul.mato.grossense|mato grosso do sul/, "MS"], [/mato.grossense|mato grosso/, "MT"],
];
export function geoFromName(name: string): { state?: string; city?: string } {
  const t = norm(name);
  if (/norte e nordeste|norte.nordeste|conesul|cone sul|brasil central|sul.brasileir/.test(t)) return {};
  for (const [re, uf, city] of NAME_UF) if (re.test(t)) return { state: uf, city };
  return {};
}

const POS: [RegExp, string, number][] = [
  [/programa(c|ç)(a|ã)o( cient[ií]fica)?|grade cient[ií]fica/i, "Tem programação científica", 14],
  [/inscri(c|ç)(o|õ)es|inscreva|valores de inscri|lotes?\b/i, "Tem inscrições", 10],
  [/comiss(a|ã)o (cient[ií]fica|organizadora|executiva)|presidente do (congresso|evento|encontro)/i, "Tem comissão científica/organizadora", 12],
  [/temas? livres?|submiss(a|ã)o de (trabalhos|resumos)|e-?p[oó]ster|abstracts?/i, "Recebe trabalhos científicos", 10],
  [/patrocin|expositor|exposi(c|ç)(a|ã)o comercial|cotas? de patroc/i, "Tem patrocinadores/expositores", 8],
  [/palestrantes|convidados (internacionais|nacionais)|faculty|speakers/i, "Tem palestrantes convidados", 8],
  [/hotel|centro de conven(c|ç)(o|õ)es|local do evento|endere(c|ç)o/i, "Informa local", 6],
  [/sbacv|sociedade brasileira de angiologia|regional/i, "Ligado a sociedade médica", 8],
];
const NEG: [RegExp, string, number][] = [
  [/\b(webinar|live|aula on.?line|transmiss(a|ã)o ao vivo)\b/i, "Parece aula/live online", -12],
  [/\bliga acad[eê]mica\b/i, "Parece evento de liga acadêmica", -20],
  [/\b(mutir(a|ã)o|campanha|a(c|ç)(a|ã)o (social|solid[aá]ria)|caminhada)\b/i, "Parece ação de saúde/campanha", -20],
  [/\bcurso (pr[aá]tico|te[oó]rico|de capacita)|hands.?on\b/i, "Parece curso/treinamento", -10],
];

const CONGRESS_HOST = /congress|simposio|encontro|jornada|forum|summit|meeting|vascular|endo|angio|flebo|cisp|cbev|cbacv|uro|cardio|socesp|socerj|20\d\d/i;
const BAD = /sympla|eventbrite|facebook|instagram|youtube|linkedin|twitter|x\.com|tiktok|whatsapp|wa\.me|google|apple|spotify|wikipedia|gov\.br|amb\.org|cfm\.org|uol|globo|bit\.ly|linktr|vimeo|zoom/i;

export async function verifyCongress(c: { name: string; start_date: string | null; end_date: string | null; official_url: string | null; ticket_url: string | null; city: string | null; state: string | null; venue: string | null }, opts: { knownHosts: Set<string> }): Promise<Verdict> {
  const urls = Array.from(new Set([c.official_url, c.ticket_url].filter(Boolean) as string[])).filter((u) => !/instagram|facebook/.test(u)).slice(0, 2);
  let text = "";
  let head = "";
  const neighbors = new Set<string>();
  let pages = 0;
  for (const u of urls) {
    const r = await get(u, { timeout: 15000 });
    if (!r.ok || !r.text) continue;
    pages++;
    const h1 = (r.text.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || "").replace(/<[^>]+>/g, " ");
    head += `\n${titleOf(r.text) || ""}\n${metaContent(r.text, "og:title") || ""}\n${metaContent(r.text, "description") || ""}\n${h1}`;
    text += "\n" + (titleOf(r.text) || "") + "\n" + (metaContent(r.text, "description") || "") + "\n" + htmlToLines(r.text).slice(0, 900).join("\n");
    for (const l of links(r.text, r.url)) {
      const h = hostOf(l.href);
      if (!h || BAD.test(h) || h === hostOf(u) || opts.knownHosts.has(h)) continue;
      if (CONGRESS_HOST.test(h.split(".")[0]) && /\.br$|\.com$|\.org$/.test(h)) neighbors.add(`https://${h}/`);
    }
  }
  const checks: Check[] = [];
  const add = (ok: boolean, label: string, w: number) => checks.push({ ok, label, w });
  add(pages > 0, pages ? `Página do evento verificada (${pages})` : "Nenhuma página do evento acessível", pages ? 10 : 0);
  for (const [re, label, w] of POS) add(re.test(text), label, w);
  // datas batem com a página?
  if (c.start_date && pages) {
    const [y, m, d] = c.start_date.split("-").map(Number);
    const months = ["janeiro", "fevereiro", "mar", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
    const t = norm(text);
    const hit = new RegExp(`\\b0?${d}\\s*(?:a|e|-|–|,|/)`).test(t) && (t.includes(`/${String(m).padStart(2, "0")}`) || t.includes(months[m - 1]) || t.includes(`-${String(m).padStart(2, "0")}-`)) || t.includes(`${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`);
    add(!!hit, hit ? "Datas conferem com a página" : "Datas não encontradas na página", 12);
    add(t.includes(String(y)), `Ano ${y} citado na página`, 4);
  }
  const vs = vascularScore(`${c.name} ${text.slice(0, 6000)}`);
  add(vs >= 6, vs >= 6 ? "Conteúdo claramente da área" : "Pouco conteúdo da área na página", 10);
  if (c.start_date && c.end_date) add(c.end_date > c.start_date, c.end_date > c.start_date ? "Evento de mais de um dia" : "Evento de um dia só", 6);
  let neg = 0;
  // sinais negativos só no que descreve o evento (nome, título, descrição) — não no menu do site
  for (const [re, label, w] of NEG) if (re.test(`${c.name}\n${head}`)) { checks.push({ ok: false, label, w }); neg += w; }
  if (!checks.some((x) => x.w < 0) && /\/(curso|cursos|aula|webinar|live|workshop)[-/]/i.test(urls.join(" "))) { checks.push({ ok: false, label: "Endereço indica curso/aula", w: -15 }); neg -= 15; }

  const max = checks.filter((x) => x.w > 0).reduce((a, x) => a + x.w, 0) || 1;
  const got = checks.filter((x) => x.ok && x.w > 0).reduce((a, x) => a + x.w, 0);
  const score = Math.max(0, Math.min(100, Math.round((got / max) * 100) + neg));
  const strongName = /congress|simp[oó]sio|encontro|jornada|f[oó]rum|summit|meeting/i.test(c.name);
  const status: Verdict["status"] = neg <= -20 ? "descartado" : score >= 55 && strongName ? "confirmado" : "a_confirmar";

  // local: nome do congresso manda no estado; página ajuda a achar cidade/local
  const fromName = geoFromName(c.name);
  let geo: Verdict["geo"];
  const localLines = text.split("\n").filter((l) => /local|endere(c|ç)o|hotel|centro de conven|cidade|realiza(c|ç)(a|ã)o:|acontece em/i.test(l)).slice(0, 12).join(" ");
  const pg = detectGeo(localLines || "");
  if (fromName.state && c.state && fromName.state !== c.state) {
    geo = { state: fromName.state, city: fromName.city ?? (pg.state === fromName.state ? pg.city : undefined), region: regionOf(fromName.state, "Brasil") };
  } else if (!c.city || !c.state) {
    const st = c.state || fromName.state || pg.state;
    const city = c.city || fromName.city || (pg.state === st ? pg.city : undefined);
    if (st && UF[st]) geo = { state: st, city, region: regionOf(st, "Brasil") };
  }
  return { score, checks, status, geo, neighbors: [...neighbors].slice(0, 8), pages };
}
