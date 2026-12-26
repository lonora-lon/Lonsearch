// Utilitários de texto, HTML e classificação — 100% regras, sem IA.

export const strip = (s: string) =>
  (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "");

export const norm = (s: string) =>
  strip(s).toLowerCase().replace(/\s+/g, " ").trim();

const ENT: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ordm: "º", ordf: "ª",
  ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", atilde: "ã", otilde: "õ",
  ccedil: "ç", acirc: "â", ecirc: "ê", ocirc: "ô", agrave: "à", Aacute: "Á", Eacute: "É",
  Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Atilde: "Ã", Otilde: "Õ", Ccedil: "Ç", Acirc: "Â",
  Ecirc: "Ê", Ocirc: "Ô", deg: "°", middot: "·", bull: "•",
};

export function decode(s: string): string {
  return (s || "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? m);
}

export function htmlToLines(html: string): string[] {
  let t = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|head)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(br|\/p|\/div|\/li|\/tr|\/h[1-6]|\/section|\/article|\/ul|\/ol|\/table|\/header|\/footer)[^>]*>/gi, "\n")
    .replace(/<(p|div|li|tr|h[1-6]|section|article)[^>]*>/gi, "\n")
    .replace(/<\/t[dh]>/gi, " | ")
    .replace(/<[^>]+>/g, " ");
  t = decode(t);
  return t
    .split("\n")
    .map((l) => l.replace(/[ \t ]+/g, " ").replace(/(\s*\|\s*)+$/g, "").replace(/^(\s*\|\s*)+/g, "").trim())
    .filter((l) => l.length > 0);
}

export function htmlText(html: string): string {
  return htmlToLines(html).join("\n");
}

export function metaContent(html: string, prop: string): string | undefined {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*>`, "i");
  const tag = html.match(re)?.[0];
  if (!tag) return undefined;
  const c = tag.match(/content=["']([^"']*)["']/i)?.[1];
  return c ? decode(c).trim() : undefined;
}

export function titleOf(html: string): string | undefined {
  const t = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  return t ? decode(t).replace(/\s+/g, " ").trim() : undefined;
}

export function jsonLd(html: string): any[] {
  const out: any[] = [];
  const re = /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    try {
      const j = JSON.parse(m[1].trim());
      const push = (x: any) => {
        if (!x) return;
        if (Array.isArray(x)) x.forEach(push);
        else {
          out.push(x);
          if (x["@graph"]) push(x["@graph"]);
          if (x.itemListElement) push(x.itemListElement.map((i: any) => i.item ?? i));
        }
      };
      push(j);
    } catch {}
  }
  return out;
}

export function links(html: string, base: string): { href: string; text: string }[] {
  // página lida no Internet Archive: endereço relativo pertence ao site original, nunca a web.archive.org (gerou 85 links quebrados)
  base = base.replace(/^https?:\/\/web\.archive\.org\/web\/\d+[a-z_]*\/(?=https?:)/, "");
  const out: { href: string; text: string }[] = [];
  const re = /<a\b[^>]*href=["']([^"'#][^"']*|#[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const raw = decode(m[1].trim());
    const text = decode(m[2].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    if (/^(mailto|tel|javascript|whatsapp):/i.test(raw)) continue;
    try {
      out.push({ href: new URL(raw, base).toString(), text });
    } catch {}
  }
  return out;
}

export const hostOf = (u?: string | null) => {
  try {
    return u ? new URL(u).hostname.replace(/^www\./, "") : "";
  } catch {
    return "";
  }
};

export function hash(s: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export const slug = (s: string) =>
  norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

// ---------- Área vascular ----------
const STRONG: [RegExp, number][] = [
  [/cirurgia vascular|vascular surg/, 4],
  [/angiolog/, 4],
  [/endovascular/, 4],
  [/angiorradiolog|radiologia intervencionista|interventional radiolog/, 3],
  [/flebolog|phlebolog|venous|venos[oa]s?\b|varizes|varicos/, 3],
  [/linfolog|lymphatic|linfedema|lymphedema/, 3],
  [/ecografia vascular|doppler|duplex|ultrassom vascular|vascular ultrasound/, 3],
  [/\bsbacv|\bsbacvsp|\bsvs\b|\besvs|\bveith|\bcirse|\blinc\b|\bcx symposium|\binovasc|\bcbacv|\bcbev\b|\bcisp\b|\bcivat\b|\bscience\b.*(vascular|endovasc)/, 4],
  [/\baort|aneurism|carotid|carotid|\bcto\b|oclus(ao|oes) total|isquemia critica|chronic limb|limb ischemia|arterial perif|peripheral arter|\bpad\b|claudica/, 3],
  [/pe diabetico|diabetic foot/, 2],
  [/acesso vascular|vascular access|fistula arteriovenosa/, 3],
  [/trombose|thrombosis|tromboembol/, 2],
  [/\bvascular\b|\bvasc\b/, 3],
];
const NEG: [RegExp, number][] = [
  [/cardiovascular|cardiolog|cardiac|coracao|heart/, -3],
  [/veterin|pequenos animais|animal/, -8],
  [/enfermagem|tecnico em|punc(ao|ão) venosa|coleta|terapia injetavel/, -4],
  [/odontolog|fonoaudiolog|fisioterap|estetica facial|harmonizacao/, -6],
  [/ferramentas de ia|inteligencia artificial para/, -2],
];

// ---------- Áreas: cada motor tem seu próprio dicionário ----------
export type AreaId = "vascular" | "urologia" | "cardiologia" | "oncologia" | "endocrinologia" | "ortopedia" | "hematologia";
let areaProvider: () => AreaId = () => "vascular";
export function setAreaProvider(f: () => AreaId) { areaProvider = f; }
export function currentArea(): AreaId { return areaProvider() || "vascular"; }

const URO: [RegExp, number][] = [
  [/(?<!e)urolog/, 4], [/uro.?oncolog/, 4], [/endourolog/, 4], [/androlog/, 3], [/uroginecolog/, 3], [/prostat/, 3],
  [/litiase|nefrolit|calculo renal/, 3], [/incontinencia urinaria|bexiga|vesical/, 3], [/disfuncao eretil|sexualidade masculina/, 2],
  [/\bsbu\b|\bcbu\b|\bauaa?\b|\bcaua\b/, 4], [/\buro\b|uretr|ureter/, 2], [/transplante renal|\brim\b|\brenal\b/, 1], [/cirurgia robotica|robotica/, 1],
];
const URO_NEG: [RegExp, number][] = [
  [/veterin|pequenos animais/, -8], [/enfermagem|tecnico em/, -4], [/odontolog|fonoaudiolog|fisioterap|estetica|harmonizacao|cirurgia intima/, -5],
  [/ginecolog|obstetric/, -2], [/nefrolog/, -2],
];
const CARDIO: [RegExp, number][] = [
  [/cardiolog/, 4], [/cardiovascular/, 3], [/arritmi|eletrofisiolog/, 4], [/hemodinam/, 4], [/insuficiencia cardiaca/, 4], [/ecocardiograf/, 4],
  [/cirurgia cardiaca|cirurgia cardiovascular/, 4], [/coronar|valvula|valvopat|estrutural/, 3], [/marcapass|estimulacao cardiaca|dispositivos cardiacos/, 3],
  [/\bsbc\b|socesp|socerj|socergs|socemg|sbhci|sobrac|sbccv|\bderc\b|\bdeic\b|\bdic\b|\bdcc\b|\bsbcc\b/, 4], [/\bcardio|coracao|cardiac|heart/, 2],
  [/hipertensao arterial|aterosclerose|dislipidemi|cardio.?oncolog|cardiometabolic/, 2], [/intervencionista/, 1],
];
const CARDIO_NEG: [RegExp, number][] = [
  [/veterin|pequenos animais/, -8], [/odontolog|fonoaudiolog|estetica|harmonizacao/, -5], [/enfermagem|tecnico em/, -3],
  [/angiolog|cirurgia vascular|flebolog|linfolog|\bsbacv\b/, -5],
];
const ONCO: [RegExp, number][] = [
  [/oncolog/, 4], [/cancerolog/, 4], [/\bcancer|\bcancro/, 3], [/radioterap|radio.?oncolog|radiocirurgia/, 4], [/hemato.?oncolog|onco.?hematolog/, 4],
  [/mastolog|neoplasias? (da|das) mama/, 3], [/cirurgia oncolog/, 4], [/quimioterap|imunoterap|terapia alvo/, 2], [/tumor|tumores|neoplas|carcinoma|sarcoma|melanoma/, 2],
  [/leucem|linfoma|mieloma|transplante de medula|terapia celular/, 2], [/hematolog/, 2], [/uro.?oncolog/, 2], [/oncobiolog|oncogenetic/, 3],
  [/\bsboc\b|\bsbco\b|\bsbrt\b|sobope|\bsbm\b|gbecam|lacog|concan|\binca\b|\bicesp\b|\babhh\b|\bgraacc\b|oncoclinicas|oncologia d.?or|\bsbtmo\b/, 4],
];
const ONCO_NEG: [RegExp, number][] = [
  [/veterin|pequenos animais/, -8], [/odontolog|fonoaudiolog|estetica|harmonizacao/, -5], [/enfermagem|tecnico em|farmaceutic/, -3],
  [/campanha|outubro rosa|novembro azul|corrida|caminhada/, -4], [/psico.?oncolog/, -2],
  [/farmacia|fononcolog|capacitacao|webconferencia|desconto|associado|programa de educ|educacao continuada/, -6],
];
const ENDO: [RegExp, number][] = [
  [/endocrinolog|metabolog|\bendocrin/, 4], [/diabet/, 3], [/obesidade|sindrome metabolica/, 3], [/tireoide|tiroide|tireoidolog/, 3], [/neuroendocrin/, 4],
  [/osteoporose|osteometabol|doencas osteometabolicas|metabolismo osseo/, 3], [/dislipidemia|lipidolog/, 2], [/endocrinologia pediatrica|endopediatr/, 4],
  [/\bsbem\b|\bcbem\b|\bcbaem\b|\bcopem\b|\bendosul\b|endorecife|endoceara|endoparaiba|congremem|\bcbosm\b|\babeso\b|\babrasso\b|\bbradoo\b|\banad\b|\bflaso\b|\bebep\b|\bebt\b|\bcpdm\b|\bddo\b/, 4],
];
const ENDO_NEG: [RegExp, number][] = [
  [/american society|european|europeia|portugues|jornalismo|treinao|https?:|sbot lab|innovation day|\bmodulo\b/, -8],
  [/veterin|pequenos animais/, -8], [/odontolog|estetica|harmonizacao|nutricao esportiva|personal/, -5], [/enfermagem|tecnico em|farmacia/, -3],
  [/campanha|dia mundial|corrida|caminhada|mutirao/, -4], [/capacitacao|webconferencia|desconto|associado|educacao continuada/, -6],
];
const ORTO: [RegExp, number][] = [
  [/ortoped/, 4], [/traumatolog/, 4], [/trauma ortoped/, 4], [/artroscop/, 4], [/cirurgia da mao|mao e microcirurgia/, 4], [/cirurgia do joelho|\bjoelho\b/, 3],
  [/quadril/, 3], [/ombro e cotovelo|\bombro\b/, 3], [/tornozelo e pe|\btornozelo\b/, 3], [/\bcoluna\b|cirurgia da coluna|coluna vertebral/, 2], [/medicina do esporte|traumatologia do esporte|medicina esportiva/, 3],
  [/osteometabol|oncologia ortoped|ortopedia regenerativa|ortopedia pediatrica/, 3],
  [/\bsbot\b|\bcotesp\b|\bsulbra\b|\bcbrate\b|\babtpe\b|\bsbcj\b|\bsbcoc\b|\bcbop\b|\bcmot\b|\bsbq\b|sbquadril|cirurgiadamao/, 4],
];
const ORTO_NEG: [RegExp, number][] = [
  [/american society|european|europeia|portugues|jornalismo|treinao|https?:|sbot lab|innovation day|\bmodulo\b/, -8],
  [/veterin|pequenos animais|equin/, -8], [/odontolog|quiropraxia|estetica|pilates|personal/, -5], [/fisioterap|enfermagem|tecnico em|educacao fisica/, -3],
  [/campanha|corrida|caminhada|mutirao/, -4], [/capacitacao|webconferencia|desconto|associado|educacao continuada/, -6], [/odontolog|bucomaxilo/, -6],
];
const HEMA: [RegExp, number][] = [
  [/hematolog/, 4], [/hemoterap|medicina transfusional|transfusao/, 4], [/onco.?hematolog|hemato.?oncolog/, 4], [/transplante de medula|celulas.?tronco hematopoet|\btmo\b|\btcth\b/, 4],
  [/terapia celular|car.?t\b/, 3], [/linfoma|leucem|mieloma|mielodisplas|neoplasias mieloides/, 3], [/hemostasia|trombose|coagulopatia|hemofilia/, 3], [/hemoglobinopat|anemia falciforme|talassemia/, 3], [/citometria/, 2],
  [/\babhh\b|\bhemo 20|\bsbtmo\b|\bsbth\b|hemoce|hemopa|hemoam|hemocentro|\bblc\b|lymphoma conference|myeloma|hematoclil|gbcflux/, 4],
];
const HEMA_NEG: [RegExp, number][] = [
  [/american society|european|europeia|portugues|jornalismo|treinao|https?:|sbot lab|innovation day|\bmodulo\b/, -8],
  [/veterin|pequenos animais/, -8], [/odontolog|estetica/, -5], [/campanha|doacao de sangue|doe sangue|corrida|caminhada/, -5],
  [/capacitacao|webconferencia|desconto|associado|educacao continuada/, -6], [/biomedicina|farmacia/, -3],
];
function scoreWith(text: string, pos: [RegExp, number][], neg: [RegExp, number][]): number {
  const t = norm(text);
  let s = 0;
  for (const [re, w] of pos) if (re.test(t)) s += w;
  for (const [re, w] of neg) if (re.test(t)) s += w;
  return s;
}

/** Pontuação de área do motor atual (nome histórico mantido). */
export function vascularScore(text: string): number {
  const a = currentArea();
  if (a === "urologia") {
    const t = norm(text);
    let s = scoreWith(text, URO, URO_NEG);
    if (/nefrolog/.test(t) && /(?<!e)urolog/.test(t)) s += 2;
    return s;
  }
  if (a === "cardiologia") return scoreWith(text, CARDIO, CARDIO_NEG);
  if (a === "oncologia") return scoreWith(text, ONCO, ONCO_NEG);
  if (a === "endocrinologia") return scoreWith(text, ENDO, ENDO_NEG);
  if (a === "ortopedia") return scoreWith(text, ORTO, ORTO_NEG);
  if (a === "hematologia") return scoreWith(text, HEMA, HEMA_NEG);
  return scoreVascular(text);
}

export function scoreVascular(text: string): number {
  const t = norm(text);
  let s = 0;
  for (const [re, w] of STRONG) if (re.test(t)) s += w;
  // "cardiovascular" sozinho não conta como vascular
  if (/cardiovascular/.test(t) && !/cirurgia vascular|angiolog|endovascular/.test(t)) s -= 3;
  for (const [re, w] of NEG) if (re.test(t)) s += w;
  return s;
}

// ---------- Tipo / escopo / porte ----------
export function eventKind(name: string, hint?: string): string {
  const t = norm(name + " " + (hint || ""));
  if (/congress/.test(t)) return "Congresso";
  if (/simposio|symposium/.test(t)) return "Simpósio";
  if (/encontro/.test(t)) return "Encontro";
  if (/jornada/.test(t)) return "Jornada";
  if (/forum/.test(t)) return "Fórum";
  if (/summit|cupula/.test(t)) return "Summit";
  if (/meeting|annual meeting|reuniao anual/.test(t)) return "Meeting";
  if (/seminario/.test(t)) return "Seminário";
  if (/reuniao|assembleia|eleicao|journal club|clube de revista/.test(t)) return "Reunião";
  if (/webinar|\blive\b|aula|online|ciclo (remoto )?de palestras|ciclo remoto/.test(t)) return "Online";
  if (/workshop|hands.?on|imersao|treinamento|formacao|certificacao/.test(t)) return "Workshop";
  if (/curso|course/.test(t)) return "Curso";
  // formação longa não é congresso (ex.: "Capacitação em…", "Aperfeiçoamento em…", pós-graduação)
  if (/capacitacao|aperfeicoamento|especializacao|pos.?graduacao|residencia medica|\bmba\b|programa de treinamento/.test(t)) return "Curso";
  return "Evento";
}

/**
 * Nome que não é de congresso (sem IA): frase de notícia/blog, promoção, evento estrangeiro, título em espanhol,
 * ou "Evento" sem tipo de congresso, sem ano e sem número de edição. Devolve o motivo ou null.
 */
export function junkEventName(name: string): string | null {
  const t = norm(name);
  const kw = /congress|simposio|symposium|encontro|jornada|forum|summit|cupula|meeting|conference|conferencia|seminario/.test(t);
  if (/\bligas? academicas?\b|^ciclo de/.test(t)) return "liga acadêmica / ciclo de aulas (não é congresso)";
  if (/\b(discount|desconto|inscreva.se|acesse aqui|clique aqui|saiba mais)\b/.test(t)) return "promoção / chamada, não é nome de evento";
  if (/\b(congreso|tratamiento|prevencion|inmunologia|experiencias desde|se centra|jornadas paralelas)\b/.test(t)) return "título em espanhol (evento fora do Brasil)";
  if (/\b(asco|esso|esmo|sabcs|ash annual|aua annual|eau congress|esc congress|acc\.?\d)\b|sociedade (americana|europeia|norte.americana)|american society|european society/.test(t)) return "evento internacional fora do Brasil";
  // 26/12/2026: tudo isto já apareceu como se fosse congresso
  if (/\b(participa d[eo]|marca presenca|presente na edicao|com participacao d[ae]|realiza (o )?[ivx\d]+ ?[ºo]? ?(forum|congresso|simposio))\b/.test(t)) return "notícia, não é nome de evento";
  if (/\bboard review\b|\bcurso de (revisao|atualizacao)\b|^(o |a )?curso\b/.test(t)) return "curso de revisão, não é congresso";
  if (/^(\W*[ivxlc\d]+\s*[ºo°]?\s*)?seminario\b/.test(t) && !/congresso|simposio/.test(t)) return "seminário, não é congresso";
  if (/^pre.?congresso\b|^cursos? pre.?congresso/.test(t)) return "curso de pré-congresso";
  if (/^entrega d[oae]s?\b|encontros mensais|sobre a cobertura d|^cobertura d|oficialmente licenciado|pocket highlights|atualizacao digital|licensed by/.test(t)) return "não é congresso (prêmio, reunião, cobertura ou aula)";
  if (/^(abbott?|medtronic|boston scientific|cook medical|terumo|gore|johnson)\b/.test(t)) return "evento de empresa";
  if (/\b(apresenta|traz|conquista|relatam|revelou|exerce|deu inicio|discutiremos|reune|reuniu|destaca|anuncia|comemora)\b/.test(t) && !/^(\d+|[ivxlc]+)\s*[ºª°o]?\s/.test(t)) return "frase de notícia, não é nome de evento";
  if (/^(o|a|os|as|uma|um|no|na|e|como|revisao e discussao|discutir|atualizacoes? (dos|do|da|de))\s/.test(t) && !kw) return "frase, não é nome de evento";
  if (!kw && !/\b(19|20)\d{2}\b/.test(t) && !/(\d+\s*[ºª°o]|\b[ivxlc]+\b)\s/.test(t)) return "sem tipo de congresso, ano ou edição no nome";
  return null;
}

export const CONGRESS_KINDS = new Set(["Congresso", "Simpósio", "Encontro", "Jornada", "Fórum", "Summit", "Meeting", "Seminário", "Evento"]);

const STATE_ADJ = /paulista|carioca|fluminense|mineir|gauch|baian|paranaense|catarinense|pernambucan|goian|cearense|capixaba|potiguar|paraiban|amazonense|maranhense|piauiense|alagoan|sergipan|brasiliense|mato.grossense|tocantinense|paraense|amapaense|roraimense|acreano|rondoniense/;

export function scopeOf(name: string, country?: string | null): string {
  const t = norm(name);
  if ((country && norm(country) !== "brasil" && norm(country) !== "brazil") || /internacional|international|world|mundial|latino|latin|ibero|pan.?americ|global|europe/.test(t)) return "Internacional";
  if (/brasileir|nacional|brazilian|\bbrasil\b|\bbrazil\b|\bmeeting sbacv\b|\bcbacv\b/.test(t)) return "Nacional";
  if (/norte e nordeste|norte.nordeste|sul.brasileir|centro.oeste|sudeste|regional|nordestin|\bsul\b/.test(t)) return "Regional";
  if (STATE_ADJ.test(t) || /encontro (de )?(sao paulo|rio de janeiro|minas|bahia|parana|goias|pernambuco|ceara)/.test(t)) return "Estadual";
  return "Regional";
}

export function sizeOf(kind: string, scope: string, start?: string | null, end?: string | null): string {
  let p = 0;
  if (scope === "Internacional" || scope === "Nacional") p += 3;
  else if (scope === "Regional") p += 2;
  else p += 1;
  if (kind === "Congresso" || kind === "Meeting") p += 1;
  if (kind === "Jornada" || kind === "Seminário" || kind === "Evento") p -= 1;
  if (start && end) {
    const d = (Date.parse(end) - Date.parse(start)) / 86400000 + 1;
    if (d >= 3) p += 1;
    if (d <= 1) p -= 1;
  }
  return p >= 4 ? "Grande" : p >= 2 ? "Médio" : "Pequeno";
}

export const CONGRESS_NAME_RE =
  /((?:\b\d{1,3}\s*[ºª°o]?\s+|\b[IVXLC]{1,7}\s+)?(?:Congresso|Simp[óo]sio|Encontro|Jornada|F[óo]rum|Summit|Meeting|Symposium|Congress)\b(?:[^|–—\-:;,.!?"“”()]|(?<=[A-Za-zÀ-ú])-(?=[A-Za-zÀ-ú])){4,120})/i;

export function titleCase(s: string): string {
  if (s !== s.toUpperCase()) return s.trim();
  const small = new Set(["de", "da", "do", "das", "dos", "e", "em", "a", "o", "na", "no"]);
  return s
    .toLowerCase()
    .split(/\s+/)
    .map((w, i) => {
      if (/^(x{0,3})(ix|iv|v?i{0,3})$/i.test(w) && w.length > 0 && /[ivx]/i.test(w)) return w.toUpperCase();
      if (/^[a-z]{2,6}$/.test(w) && /^(cbev|cisp|civat|sbacv|cbacv|cto|svs|esvs|linc|cirse|veith|siittral|inovasc)$/.test(w)) return w.toUpperCase();
      if (i > 0 && small.has(w)) return w;
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ")
    .trim();
}

export function cleanName(s: string): string {
  return titleCase(
    decode(s)
      .replace(/\s*[|·•]\s*(home|inicio|início|site oficial|official site|inscri[çc][õo]es.*)$/i, "")
      .replace(/\s+-\s+(home|inicio|início)$/i, "")
      .replace(/\s+(em|neste|nesta|a partir de)\s+(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b.*$/i, "")
      .replace(/\s+(acontece|acontecer[áa]|ser[áa] realizad[oa]|ocorre|ocorrer[áa]|come[çc]a|ter[áa]|re[úu]ne|abre|chega|est[áa] chegando)\b.*$/i, "")
      .replace(/\s{2,}/g, " ")
      .trim()
  );
}


/** Siglas e nomes curtos publicados pelas sociedades → nome completo, por área (regra fixa, sem IA). */
const ACRONYMS: Record<AreaId, [RegExp, string][]> = {
  vascular: [],
  urologia: [[/^cbu\b/i, "Congresso Brasileiro de Urologia"], [/^uro[- ]?onco\b/i, "Congresso Internacional de Uro-Oncologia"], [/^jpu\b/i, "Jornada Paulista de Urologia"]],
  hematologia: [[/^hemo\b/i, "Congresso Brasileiro de Hematologia, Hemoterapia e Terapia Celular"], [/^sbtmo\b/i, "Congresso Brasileiro de Terapia Celular e Transplante de Medula Óssea"], [/^blc\b/i, "Brazilian Lymphoma Conference"], [/^sbth\b/i, "Simpósio Internacional da Sociedade Brasileira de Trombose e Hemostasia"]],
  ortopedia: [[/^sbot\b/i, "Congresso Brasileiro de Ortopedia e Traumatologia"], [/^cotesp\b/i, "Congresso de Ortopedia e Traumatologia do Estado de São Paulo"], [/^sulbra\b/i, "Congresso Sul-Brasileiro de Ortopedia e Traumatologia"], [/^cbrate\b/i, "Congresso Brasileiro de Artroscopia e Traumatologia do Esporte"], [/^cbop\b/i, "Congresso Brasileiro de Ortopedia Pediátrica"], [/^cbq\b/i, "Congresso Brasileiro do Quadril"]],
  endocrinologia: [[/^cbem\b/i, "Congresso Brasileiro de Endocrinologia e Metabologia"], [/^cbaem\b/i, "Congresso Brasileiro de Atualização em Endocrinologia e Metabologia"], [/^copem\b/i, "Congresso Paulista de Endocrinologia e Metabologia"], [/^cbosm\b/i, "Congresso Brasileiro de Obesidade e Síndrome Metabólica"], [/^ebt\b/i, "Encontro Brasileiro de Tireoide"], [/^ebep\b/i, "Encontro Brasileiro de Endocrinologia Pediátrica"], [/^bradoo\b/i, "Congresso Brasileiro sobre Osteoporose"]],
  oncologia: [[/^sboc\b/i, "Congresso Brasileiro de Oncologia Clínica"], [/^sbrt\b/i, "Congresso da Sociedade Brasileira de Radioterapia"], [/^sbco\b/i, "Congresso Brasileiro de Cirurgia Oncológica"], [/^concan\b/i, "Congresso Brasileiro de Cancerologia"], [/^hemo\b/i, "Congresso Brasileiro de Hematologia, Hemoterapia e Terapia Celular"]],
  cardiologia: [[/^cbc\b/i, "Congresso Brasileiro de Cardiologia"], [/^socesp\b/i, "Congresso da SOCESP"], [/^socerj\b/i, "Congresso da SOCERJ"], [/^sbhci\b/i, "Congresso da SBHCI"], [/^sobrac\b/i, "Congresso da SOBRAC"]],
};
const AREA_WORD: Record<AreaId, [RegExp, string]> = {
  vascular: [/vascul|angiolog/i, "Vascular"],
  urologia: [/(?<!e)urolog|uro-?onco|androlog|nefrolog/i, "de Urologia"],
  hematologia: [/hematolog|hemoterap|linfoma|leucem|mieloma|hemostasia|trombose|\babhh\b|\bsbtmo\b/i, "de Hematologia e Hemoterapia"],
  ortopedia: [/ortoped|traumatolog|artroscop|joelho|quadril|ombro|tornozelo|coluna|\bsbot\b/i, "de Ortopedia e Traumatologia"],
  endocrinologia: [/endocrin|metabolog|diabet|obesidade|tireoide|osteoporose|\bsbem\b|\bcbem\b|endosul|endorecife/i, "de Endocrinologia e Metabologia"],
  oncologia: [/oncolog|c[aâ]ncer|cancerolog|radioterap|mastolog|hematolog|tumor|neoplas|\bsboc\b|\bsbco\b|\bsbrt\b/i, "de Oncologia"],
  cardiologia: [/card[ií]|arritm|hemodin|hipertens|coronar|valv|ecocardio|\bdeic\b|\bsbhci\b|\bsobrac\b/i, "de Cardiologia"],
};
export function expandName<T extends { name: string; trusted?: boolean }>(c: T): T {
  const a = currentArea();
  let name = c.name;
  for (const [re, full] of ACRONYMS[a] || []) if (re.test(name)) { const yr = name.match(/20\d\d/); name = `${full}${yr ? " " + yr[0] : ""}`; break; }
  const [has, word] = AREA_WORD[a];
  if (c.trusted && CONGRESS_NAME_RE.test(name) && !has.test(name)) name = `${name.replace(/\s+20\d\d$/, "")} ${word}`;
  return { ...c, name };
}

/** Instituições, títulos de aula e rótulos que a leitura confunde com nome de pessoa. */
export const NOT_PERSON = /\b(academia|sociedade|associa[cç][aã]o|hospital|instituto|universidade|faculdade|departamento|comiss[aã]o|diretoria|congresso|simp[oó]sio|informa[cç][oõ]es|palestrante|prospective|single|healing|revasculari[sz]ation|interven[cç][oõ]es|acessos?\s+vasculares|plen[aá]ria|presidente|reservado|insufici[eê]ncia|temas?\s+livres?|melhores|mesa\s+redonda|sbacv|sbu|sboc|sbc|sbot|sbem|cbacv|comit[eê]|intervalo|abertura|encerramento)\b/i;

/* ───────── nome de pessoa × título/rótulo (sem IA) ─────────
 * Programações e sites trazem títulos de aula, rótulos de página e lugares onde o robô espera um nome
 * ("Câncer de Bexiga", "Vagas Esgotadas", "Política de Privacidade", "São Paulo"). Regra:
 *  - palavra de título/rótulo forte em qualquer posição → não é pessoa;
 *  - 1ª palavra é substantivo comum → não é pessoa;
 *  - 1ª palavra não é prenome conhecido (CNES) e há substantivo comum no nome → não é pessoa.
 * Sobrenomes que também são palavras (ex.: "Eduardo Café") passam, porque o prenome é real. */
import { FIRST_NAMES } from "./firstNames";
const foldW = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const W = (s: string) => new Set(s.split(/\s+/).filter(Boolean));
const P_STRONG = W(`privacidade esgotadas esgotado expositores posteres poster certificado compliance anvisa turismo agencia ceremony lunch coffee break
  inscricoes inscricao programacao patrocinio patrocinadores apoiadores apoios realizacao organizacao secretaria executiva hotel hospedagem
  credenciamento cookies termos copyright newsletter whatsapp instagram facebook youtube download clique acesse saiba visitacao visita
  horario atividade atividades intervalo almoco jantar coquetel abertura encerramento plenaria auditorio sala salas moderador moderadores
  debatedor debatedores coordenador coordenadores palestrante palestrantes convidado convidados comissao diretoria diretor diretora tesoureiro
  secretario presidente vice camara deputados vereadores ministerio prefeitura governo`);
const P_NOUN = W(`cancer tumor tumores aneurisma aorta aortica sindrome doenca doencas cirurgia cirurgias prostatectomia nefrectomia litiase urinaria
  bexiga rim rins prostata mama metastatico metastatica coronaria coronariana aguda cronica trombose embolia varizes veias veia arterias arteria
  valvula valvar mitral tricuspide apendice atrial esquerdo direito insuficiencia cardiaca hipertensao diabetes obesidade dor dores lesao lesoes
  disfuncao miccional ejaculacao precoce erecao infertilidade incontinencia infeccao sepse choque arritmia fibrilacao sincope
  tratamento tratamentos manejo diagnostico abordagem abordagens casos caso clinico clinicos clinicas discussao sessao sessoes mesa mesas aula aulas
  debate conferencia mini simposio workshop curso cursos atualizacao atualizacoes novidades desafios desafio atuais atual futuro perspectivas
  evidencias evidencia guideline guidelines controversias controversia prevencao avaliacao estrategias estrategia complicacoes implicacoes
  indicacoes resultados tecnica tecnicas uso papel importancia mecanismo acao acoes sindicais isolamento alem quando como porque qual quais
  inovacoes inovacao tecnologicas tecnologia inteligencia artificial generativa terapia terapias reabilitacao exercicio ergometrico teste testes
  trabalhos cientificos cientifico cientifica saude homem mulher crianca idoso paciente pacientes portador portadores beira leito membros inferiores
  superiores cardiologia urologia oncologia traumatologia ortopedia angiologia endocrinologia hematologia geral esporte liga ligas centro centros
  conjunto hospitalar hospitais clinica risco cardiovascular cardiovasculares cardio intervencao intervencoes complexa complexas complexo
  surgery private practice presentations oral business introduction session panel live relive closing opening welcome keynote award
  estados unidos sao paulo janeiro recife mineiro mineira paulista carioca gaucho baiano medica medico medicos medicas praticas profissionais
  area outros outras forum italo brasileiro brasileira internacional nacional banda labor prova provas premio premiacao concurso
  educacionais educacao ensino residencia residentes academica academico
  aneurismas aneurismas acompanhamento sobreviventes ambulatorial analisando antagonistas antagosnistas analise glosas aplicacao insulina apoio institucional
  aprendendo imagens arena arritmias assembleia legislativa atencao primaria audience questions avancos recentes biopsiar boas vindas cafe manha
  cardiomiopatia miocardiopatia cardiopatia cardiopatias cardiotoxicidade antraciclinas instability cirugia microcirugia cirurgiao plastico classificacao modalidade coloquio comparacao
  compreensao orientacoes corpo docente correcao criacao sites curativos especiais demonstracao robo densitometria desenvolvimento robotica discurso solene
  disparidades demograficas disseccao tronco paises diferentes duvidas cardiogeriatricas arthritis emergencia hipertensiva endoprotese entrega premios
  escola enfermagem estratificacao isquemia estudos iniciativa investigador estetica genital evento presencial expert experts commentators extensao encerrado
  fechamento ferramentas diagnosticas fim submissoes final conclusions fixador flebologia foam esclerotherapy sclerotherapy symposium gerenciamento dados
  transplantation transplante hiperplasia hipertrofica obstrutiva itu repeticao infrainguinais integracao jornadas career limb mavs marcapasso materiais
  endovasculares mensagem metabolismo osseo experiencia campanhas mioartroplastia momento midia conceitos nutricional nutrional oficina parceria parcria
  pediatric congestion perfil epidemiologico lipidico periosteo pesquisa basica plano evolucao politicas publicas populacao populacoes vulnerabilizadas
  preditores pressao prevalencia processo seletivo projeto preceptoria protecao patrimonial petrimonial psiquismo espiritualidade publicacao edital diabetico
  contraindicam tratar radius fractures reconstrucao reitoria rejuvenescimento reparo respostas curtas retalho fibula roda conversa sedacao paliativa paliativos
  sequela especialidades escrutinio guest steakhouse restaurante stents liberadores droga death suporte circulatorio socios temas controversos termo consentimento
  terraco tik tok duvidas tireoidianos suspeitos traducao simultanea transferencia transformacao digital tromboembolismo ultrasound thrombolysis user interface
  requirement using scoring balloon variacao viabilidade reimplantes vicios habitos regional edge medical pharma technics synthes eventos`);
/** rótulos e marcas lidos como nome: comparação do nome inteiro (sem adivinhar por palavra solta) */
const NOT_EXACT = new Set(["ac camargo", "boston scientific", "wl gore", "caxias do sul", "ribeirao preto", "canabidiol nunature", "car t cell", "colflex probium", "escola bahiana", "geistlich pharma", "favoreco duplo", "i t o r v i", "l o h", "ma r c", "mas nao e", "no para", "na midia", "oliveira web", "rikon vivo", "terra cola", "uma analise", "santa casa eventos", "minha experiencia", "jornadas enfermagem", "regional socerj norte", "regional leste", "final conclusions", "flebologia i", "special guest", "sudden death", "lower limb"]);
const TITLE = /^(dr|dra|prof|profa|mestrado|doutorado|posdoutorado|anfitriao|psic|esp|ms|me|msc|phd|enf|ft|fisio|nutr|nut|acad|med|pod|dtnda|biomed|cir|dent|eng|civil|biol|educ|dm|sr|sra)$/i;
/** sempre rótulo de página/evento, mesmo depois de um prenome */
const P_ALWAYS = W(`privacidade esgotadas esgotado expositores posteres poster certificado compliance anvisa turismo agencia ceremony lunch
  cookies newsletter whatsapp instagram facebook youtube download inscricoes inscricao credenciamento hospedagem copyright`);
const PLACES = /\b(s[aã]o paulo|estados unidos|rio de janeiro|belo horizonte|porto alegre|centro de conven[cç][oõ]es)\b/i;
/**
 * Tira prefixos de formação e tratamento coláveis ("Dr.Fabio", "Psic. Ms. Jane", "Acad. Med. Pedro", "e Dr. Inner", "do Dr. Márcio")
 * e devolve o nome limpo, ou o original se não havia prefixo.
 */
export function stripPersonPrefix(name: string): string {
  let t = name.trim().replace(/^(e|do|da|de)\s+(?=(dr|dra|prof)\b)/i, "").replace(/\b(Dra?|Prof[a]?)\.(?=\S)/g, "$1. ");
  const parts = t.split(/\s+/);
  while (parts.length > 2 && (/^[A-Z]\.[A-Z]\.?$/.test(parts[0]) || TITLE.test(foldW(parts[0]).replace(/[^a-z]/g, "")))) parts.shift();
  return parts.join(" ");
}
export function notPersonName(name: string): boolean {
  if (!name) return true;
  if (NOT_PERSON.test(name) || PLACES.test(name)) return true;
  if (NOT_EXACT.has(foldW(name).replace(/[^a-z]+/g, " ").trim()) || /^(\S\s+){1,}\S$/.test(name.trim())) return true; // marcas, rótulos e letras soltas
  const clean = stripPersonPrefix(name);
  if (/^(de|da|do|das|dos|e|em|a|o|para|com)\s/i.test(clean)) return true;
  if (/[:;!?]/.test(clean) || /\.\s+\S+\s/.test(clean.replace(/\b[A-Z]\.\s/g, ""))) return true; // frase com pontuação no meio
  const toks = clean.split(/\s+/).map((t) => foldW(t).replace(/[^a-z]/g, "")).filter((t) => t && !TITLE.test(t));
  if (toks.length < 2) return true;
  if (toks.some((t) => P_ALWAYS.has(t))) return true;
  const first = toks[0], isName = FIRST_NAMES.has(first);
  if (!isName && toks.some((t) => P_STRONG.has(t))) return true;
  if (P_NOUN.has(first) && !isName) return true;
  if (!isName && toks.some((t) => P_NOUN.has(t))) return true;
  return false;
}
