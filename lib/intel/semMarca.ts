/**
 * Regra da Lonora: nenhuma empresa aparece na tela. O título da aula e da sessão chega como o congresso publicou
 * ("LUNCH MEETING ABBOTT - …", "Simpósio Satélite Cook: …", "Apoio educacional de: …"); aqui o nome da empresa sai e fica
 * o formato ("Simpósio satélite") e o tema. Nome de dispositivo dentro do tema científico continua: é conteúdo, não patrocínio.
 */
const CO = "abbott|abbvie|abiomed|ach[ée]|accord|amgen|angiodynamics|angiomedical|apsen|aptissen|arthimed|arthrex|artivion|aspen|astellas|astra ?zeneca|bard|bayer|besins|biocath|biolab|bio ?meds|biosense(?: webster)?|biosensors|biosource|biotronik|bms|boehringer(?: ingelheim)?|boston(?: scientific)?|bracco|braile(?: biom[ée]dica)?|bristol(?:.myers squibb)?|canon medical|cardinal(?: health)?|cellera|coloplast|convatec|cook(?: medical)?|cordis|covidien|crist[áa]lia|daiichi(?: sankyo)?|dasa|decipher|depuy(?: synthes)?|dinamica hospitalar|edwards(?: lifesciences)?|eli lilly|ems|endolife|endologix|escaladoc|eurofarma|ev3|ferring|fqm|galapagos|gencell|genon|getinge|grunenthal|gsk|hl med|hypera|inasive|invasive|ipsen|janssen|johnson ?& ?johnson|johnson|knight|libbs|lilly|link|lmg|mantecorp|marjan(?: farma)?|medtronic|merck|meril|merit(?: medical)?|microport(?: endovastec.micromedical)?|momenta|msd|multimagem|mundipharma|mylan|nipro|novartis|novo ?nordisk|nutrivisc|oncocl[íi]nicas?|orlight(?: laser)?|p&g|pabexhy|penumbra|pfizer|philips|plenum|recordati(?: rare diseases)?|roche|sankyo|sanofi|scitech|servier|siemens|sigvaris|s[íi]ntegra|smith ?& ?nephew|stryker|takeda|teleflex|terumo|theramex|torrent|venosan|viatris|w\\.? ?l\\.? gore|gore|zambon|zimmer(?: biomet)?|zodiac|be edwards|kite|surgtech|dsbr|dmc(?: \\(biodevice\\))?|biodevice|lohmann(?: ?& ?rauscher)?|rauscher|rede d.or|ge|conmed|enovis|balt|astrazen[êe]ca|merck ?sharp ?& ?dohme|endovastec(?:/micromedical)?|micromedical|ortoteck(?: edge medical)?|edge medical|allent|nano endoluminal|medical site";
const co = (f = "gi") => new RegExp(`(?<![\\p{L}\\d])(?:${CO})(?![\\p{L}\\d])`, `${f}u`);
const SAT = /simp[óo]sio[\s-]+(sat[ée]lite|patrocinad[oa]|corporativo|almo[çc]o)|(aula|palestra|sess[ãa]o) patrocinada|lunch meeting|satellite symposium|caf[ée] com (o )?especialista/iu;
const APOIO = /\s*[—–-]?\s*\(?\s*apoio( educacional)?( irrestrito)?( de)?\s*:?[^)]*\)?\s*$/iu;

/** letra acentuada perdida na página de origem ("crian\uFFFDa"): a palavra volta só quando há uma única grafia possível nesta lista */
const PAL = "continuação alterações básicos básico cardio-oncológicas criança crianças células câncer diagnóstica diagnóstico documentário elegível inelegível emergências emergência estratégia estratégias exibição infância inicial interpretação introdução módulo neurológicas oncológicas palpável país pediátrica pediátrico precisão prevenção regulatório sebastião sedação situações situação tênis urgências vômitos óssea ósseo avaliação ação atenção intervenção clínica clínico não são é à saúde médico médica sessão simpósio técnica técnicas evidências cirúrgico cirúrgica hipertensão insuficiência cardíaca arterial coronária válvula próstata lesão lesões função pós após também além até já há".split(" ");
export function conserta(t: string): string {
  if (!t.includes("\uFFFD")) return t;
  return t.replace(/[\p{L}\uFFFD-]+/gu, (w) => {
    if (!w.includes("\uFFFD")) return w; const core = w.replace(/^-+|-+$/g, "");
    const re = new RegExp(`^${core.toLowerCase().replace(/\uFFFD/g, "[à-ý]")}$`, "u"), c = PAL.filter((x) => re.test(x));
    if (c.length !== 1) return w.replace(/\uFFFD+$/, "") || w; const up = w.replace(/[\uFFFD-]/g, "");
    return up.length > 1 && up === up.toUpperCase() ? c[0].toUpperCase() : /^[A-ZÀ-Ý]/.test(w) ? c[0][0].toUpperCase() + c[0].slice(1) : c[0];
  }).replace(/\uFFFD/g, "");
}
export function semMarca(s?: string | null): string {
  let t = conserta(s || "").normalize("NFC").replace(/\uFE0F/g, ""); if (SAT.test(t)) t = t.replace(/[:,–—-]?\s*[\p{L}\d-]+\s*[®™](\s+[A-Z][\p{L}]+)?/gu, ""); // nome registrado em simpósio patrocinado é anúncio, não tema
  t = t.replace(/[\u3164\u200b®™]/g, " ").replace(/\s+/g, " ").trim();
  t = t.replace(/^\W*\d{1,2}\s*[:h]\s*\d{2}(\s*\(\d+\s*min\))?\s*([—–-]\s*|$)/i, ""); // horário grudado no título
  t = t.replace(/&(ensp|emsp|nbsp|thinsp);/g, " ").replace(/&amp;/g, "&").replace(/^\W*(às\s+)?\d{1,2}[h:]\d{2}\s*(min)?\s*[—–-]?\s*/iu, "").replace(/\s*[·•|(—–-]\s*\d{1,2}[h:]\d{2}\s*(às|a|[—–-])\s*\d{1,2}[h:]\d{2}\)?\s*$/iu, "").replace(/\s*[—–•·|-]*\s*\b(cirurgi[ãa]o|avaliador(es|as?)?|comentador(es|as?)?|comentaristas?)\s*:\s*.*$/iu, (m, a, b, c, i) => (i > 8 ? "" : m)).trim();
  // linha quebrada na programação de origem: "O peso — impacta nos resultados do controle do — ritmo?" é uma frase só
  t = t.replace(/(\S+)\s—\s(?=(\S+))/gu, (m, a, b) => (/^(a|o|as|os|e|ou|de|da|do|das|dos|em|na|no|nas|nos|com|para|por|pela|pelo|ao|à|um|uma)$/i.test(a) || (/^[a-zà-ý]/.test(b) && !/^(a|o|as|os|e|ou|um|uma|que|qual|quais|quando|como|onde|quem|por|porque|é|de|da|do|em|na|no|com|sem|para|uso|the|what|when|how)$/i.test(b)) ? `${a} ` : m));
  // quem patrocina e quem conduz a mesa não fazem parte do tema ("— Patrocínio: Fulana", "Mediador: Dr. Fulano", "· 14h30 – 16h00")
  t = t.replace(/\s*[—–•·|-]*\s*(patroc[íi]nio|sponsored by)\b.*$/iu, "").replace(/(?<=.{12,}?)\s*[•·—–|-]*\s*\b(mediador|moderador|coordenador|palestrante|apresentador)(a|es|as)?( e debatedor[ae]?)?\s*:.*$/iu, "").replace(/(?<=.{8,}?)\s*[·,|–—-]*\s*\d{1,2}h\d{0,2}\s*[–—-]\s*\d{1,2}h\d{0,2}\s*$/iu, "").replace(/\b(simp[óo]sio) (?=simp[óo]sio\b)/giu, "").replace(/(?<=.{12,}?)\s*[—–:|-]*\s*\blunch (session|meeting|symposium)\b.*$/iu, "");
  t = t.replace(/^(simp[óo]sio|lunch session)\s+(nano|alian[çc]a)\b\s*(?=[—–:-]|$)/iu, "Simpósio satélite ").trim();
  t = t.replace(/:\s*[—–]\s*/g, ": ");
  if (!t) return "";
  if (/apoio( educacional| irrestrito|\s*:|\s*—|\s*\))/i.test(t)) t = t.replace(/\(\s*apoio\s*[:—–-]?[^)]*\)?:?/giu, " ").replace(APOIO, "");
  const m = t.match(SAT);
  // "Simpósio Satélite <Empresa>: tema" · "Aula patrocinada — <Empresa> — tema" · "Simpósio Satélite <Empresa>" sozinho
  if (m) {
    const head = t.slice(0, m.index).replace(co(), "").trim(), kind = /corporativo|patrocinad|lunch|almo|satell|sat[ée]/i.test(m[0]) ? "Simpósio satélite" : m[0];
    let rest = t.slice(m.index! + m[0].length).replace(/^\s*(ouro|prata|bronze|premium|diamante)\b(\s*-\s*[A-Z]\b)?/iu, "");
    if (!/[:—–-]/.test(rest) && rest.trim().split(/\s+/).length <= 3) rest = ""; // só o nome de quem patrocina
    else rest = rest.replace(new RegExp(`^[\\s:—–.-]*(?:(?:${CO})(?![\\p{L}\\d])[\\s/&,+:—–.-]*)+`, "iu"), "");
    rest = rest.replace(/^[\s:—–.\-/]*(tema\s*:)?\s*/iu, "").replace(co(), "").trim();
    t = `${head ? `${head} ` : ""}${kind}${rest ? `: ${rest}` : ""}`;
  } else if (new RegExp(`(simp[óo]sio|arena|f[óo]rum|debate|aula|sess[ãa]o|meeting)\\s+(?:${CO})(?![\\p{L}\\d])`, "iu").test(t)) {
    t = t.replace(new RegExp(`(?:debate\\s+)?(simp[óo]sio|arena|f[óo]rum|aula|sess[ãa]o|meeting)[\\s—–-]+(?:(?:${CO})(?![\\p{L}\\d])[\\s/&,+:—–.-]*)+`, "iu"), "Simpósio satélite: ");
  } else if (new RegExp(`^\\W*(?:\\d+\\.\\s*)?[^—]{0,40}simp[óo]sio\\s*[—–-]\\s*(?:${CO})(?![\\p{L}\\d])`, "iu").test(t)) {
    t = t.replace(new RegExp(`simp[óo]sio\\s*[—–-]\\s*(?:${CO})[\\s—–:-]*`, "iu"), "Simpósio satélite: ");
  } else if (new RegExp(`^\\W*(?:${CO})\\s*[—–:-]\\s*`, "iu").test(t)) t = t.replace(new RegExp(`^\\W*(?:${CO})\\s*[—–:-]\\s*`, "iu"), "Simpósio satélite: ");
  // empresa solta no meio do título ("CASOS COMPLEXOS – GORE 3", "Dispositivos endovasculares Gore", "portfólio da LMG")
  t = t.replace(/(lan[çc]amento d[eo] portf[óo]lio)( d[aoe] \S+)?/iu, "$1").replace(co(), (x) => (/^[a-zà-ú&]/.test(x) || (!SAT.test(s || "") && /^(link|ge|aspen|boston|invasive|inasive|bard|roche|braile|edwards|knight|ems|bms|accord|torrent|cook|johnson|dasa|genon|cardinal|plenum|momenta|biolab|zodiac)$/i.test(x)) ? x : ""));
  return t.replace(/\(\s*[/,&\s]*\)/g, "").replace(/[—–-]\s*(?=[—–-])/g, "").replace(/\s+([.,;:])/g, "$1").replace(/[—–:/&,-]\s*$/g, "").replace(/^\s*[—–:/&,-]+\s*/g, "").replace(/\s{2,}/g, " ").trim() || "Simpósio satélite";
}
const memo = new Map<string, string>();
/** com memória: a mesma aula aparece uma vez por palestrante */
export const limpo = (s?: string | null) => { if (!s) return ""; let v = memo.get(s); if (v === undefined) { v = semMarca(s); memo.set(s, v); } return v; };
