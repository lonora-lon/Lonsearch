import { get } from "./http";
import { decode, links, hostOf, norm } from "./text";

// Dicionário de empresas do mercado vascular/endovascular/flebologia (precisão alta). Nome canônico → padrões.
export const COMPANIES: [string, RegExp][] = [
  // Urologia
  ["Astellas", /astellas/], ["Ipsen", /\bipsen\b/], ["Janssen", /janssen/], ["Karl Storz", /karl ?storz|\bstorz\b/], ["Olympus", /olympus/],
  ["Coloplast", /coloplast/], ["Richard Wolf", /richard ?wolf/], ["Intuitive (da Vinci)", /intuitive|da ?vinci/], ["Lumenis", /lumenis/],
  ["AbbVie", /abbvie/], ["Ferring", /ferring/],
  ["MSD", /\bmsd\b/], ["Eli Lilly", /\blilly\b/], ["Apsen", /apsen/], ["Besins", /besins/], ["Myovant", /myovant/], ["Accord", /accord ?health/],
  ["Uroplasty", /uroplasty/], ["Rocamed", /rocamed/], ["Dornier", /dornier/], ["Quanta System", /quanta ?system/], ["Promedon", /promedon/],
  // Cardiologia
  ["Edwards Lifesciences", /edwards/], ["Boehringer Ingelheim", /boehringer/],
  ["Novo Nordisk", /novo ?nordisk/], ["Amgen", /amgen/], ["Biosensors", /biosensors/], ["Meril", /\bmeril\b/],
  ["MicroPort", /microport/], ["Scitech", /scitech/], ["Braile Biomédica", /braile/], ["Lepu Medical", /lepu/], ["Siemens Healthineers", /siemens/],
  ["GE HealthCare", /\bge ?health|gehealthcare/], ["Canon Medical", /canon ?medical/], ["Torrent", /torrent/],
  ["Biolab", /biolab/], ["Zoll", /\bzoll\b/], ["Getinge", /getinge|maquet/], ["Abiomed", /abiomed|impella/],

  ["Medtronic", /medtronic/], ["Abbott", /\babbott\b/], ["Boston Scientific", /boston ?scientific|bsci/], ["Cook Medical", /\bcook ?medical|\bcookmedical/],
  ["W. L. Gore", /\bgore\b|goremedical|w\.? ?l\.? ?gore/], ["BD (Bard)", /\bbd\b|becton|\bbard\b|bdbrasil/], ["Terumo", /terumo/], ["Philips", /philips/],
  ["Biotronik", /biotronik/], ["Cordis", /cordis/], ["Penumbra", /penumbra/], ["Shockwave Medical", /shockwave/], ["iVascular", /ivascular/],
  ["Endologix", /endologix/], ["Artivion (Jotec)", /artivion|jotec/], ["Lombard Medical", /lombard/], ["Cardinal Health", /cardinal ?health/],
  ["Bayer", /\bbayer\b/], ["Sanofi", /sanofi/], ["Servier", /servier/], ["Aché", /\bache\b|ache\.com/], ["EMS", /\bems\b|ems\.com\.br/],
  ["Eurofarma", /eurofarma/], ["Libbs", /libbs/], ["Daiichi Sankyo", /daiichi/], ["Pfizer", /pfizer/], ["Bristol-Myers Squibb", /bristol|\bbms\b/],
  ["Sigvaris", /sigvaris/], ["Medi", /\bmedi\b|medibrasil|medi\.de/], ["Venosan", /venosan/], ["Juzo", /\bjuzo\b/], ["Kendall", /kendall/],
  ["Scitech", /scitech/], ["Braile Biomédica", /braile/], ["Nipro", /\bnipro\b/], ["Lifemed", /lifemed/], ["Optimed", /optimed/], ["Bentley", /bentley/],
  ["B. Braun", /b\.? ?braun|bbraun/], ["Siemens Healthineers", /siemens/], ["GE HealthCare", /\bge ?health|gehealthcare/], ["Samsung Medison", /samsung/],
  ["Mindray", /mindray/], ["Esaote", /esaote/], ["Canon Medical", /canon ?medical/], ["Fujifilm", /fujifilm/], ["Biolitec", /biolitec/],
  ["Apsen", /\bapsen\b/], ["Dobeven", /dobeven/], ["Hypera", /hypera/], ["Zambon", /zambon/], ["Mylan/Viatris", /viatris|mylan/],
  ["Aspen Pharma", /aspen ?pharma/], ["Cristália", /crist[aá]lia/], ["Takeda", /takeda/], ["Novartis", /novartis/], ["AstraZeneca", /astrazeneca/],
  ["Boehringer Ingelheim", /boehringer/], ["Merit Medical", /merit ?medical/], ["AngioDynamics", /angiodynamics/], ["Teleflex", /teleflex/],
  ["Vascular Solutions", /vascular ?solutions/], ["Getinge (Maquet)", /getinge|maquet/], ["Inspire MD", /inspire ?md/], ["Microport", /microport/],
  ["Lepu Medical", /lepu/], ["Biosensors", /biosensors/], ["Silk Road Medical", /silk ?road/], ["Endospan", /endospan/], ["Gore & Associates", /gore ?&/],
];
const SECTION = /patroc[ií]n|patrocinadores|apoio|apoiadores|expositor|parceir|sponsor|exhibitor|cotas?\b/i;
const TIER: [RegExp, string][] = [[/diamante|diamond/i, "Diamante"], [/platin/i, "Platina"], [/master|premium/i, "Master"], [/ouro|gold/i, "Ouro"], [/prata|silver/i, "Prata"], [/bronze/i, "Bronze"], [/apoio|apoiador|support/i, "Apoio"], [/expositor|exhibitor/i, "Expositor"]];

export type Sponsor = { name: string; tier?: string; website?: string };

function canon(s: string): string | undefined {
  const t = norm(s);
  for (const [name, re] of COMPANIES) if (re.test(t)) return name;
}

/** Extrai patrocinadores: toda imagem/link da página cujo título, texto alternativo, arquivo ou domínio bate com o dicionário. */
export function extractSponsors(html: string, base: string): Sponsor[] {
  const found = new Map<string, Sponsor>();
  const body = html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ");
  const add = (name: string, idx: number, website?: string) => {
    // cota: texto logo acima do logo (até ~5000 caracteres) com palavra de patrocínio
    const before = decode(body.slice(Math.max(0, idx - 5000), idx).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
    let tier: string | undefined;
    let pos = -1;
    for (const [re, t] of TIER) { const m = [...before.matchAll(new RegExp(re.source, "gi"))].pop(); if (m && m.index! > pos) { pos = m.index!; tier = t; } }
    const prev = found.get(name);
    if (!prev) found.set(name, { name, tier, website });
    else { if (!prev.tier && tier) prev.tier = tier; if (!prev.website && website) prev.website = website; }
  };
  for (const m of body.matchAll(/<img\b[^>]*>/gi)) {
    const im = m[0];
    const attrs = [...im.matchAll(/\b(alt|title|data-alt)=["']([^"']+)["']/gi)].map((x) => decode(x[2])).join(" ");
    const src = im.match(/\b(?:data-src|data-lazy-src|src)=["']([^"']+)["']/i)?.[1] || "";
    const file = decodeURIComponent(src.split("/").pop() || "").replace(/\.(png|jpe?g|svg|webp|gif|avif).*$/i, "").replace(/[-_]+/g, " ").replace(/\d+x\d+/g, "");
    const c = canon(attrs) || canon(file);
    if (c) add(c, m.index!);
  }
  for (const m of body.matchAll(/<a\b[^>]*href=["'](https?:[^"']+)["'][^>]*>/gi)) {
    const h = hostOf(m[1]);
    if (!h || h === hostOf(base)) continue;
    const c = canon(h.split(".").slice(0, -1).join(" "));
    if (c) add(c, m.index!, `https://${h}/`);
  }
  return [...found.values()];
}

/** Busca patrocinadores no site oficial e numa página dedicada (patrocinadores/expositores), se houver. */
export async function fetchSponsors(url: string, homeHtml?: string): Promise<{ sponsors: Sponsor[]; pages: string[] }> {
  let html = homeHtml, base = url;
  if (!html) { const r = await get(url, { timeout: 15000 }); if (!r.ok) return { sponsors: [], pages: [] }; html = r.text; base = r.url; }
  const pages = [base];
  let all = extractSponsors(html, base);
  const extra = links(html, base).filter((l) => SECTION.test(l.text + " " + l.href) && hostOf(l.href) === hostOf(base) && !/\.(pdf|jpg|png)$/i.test(l.href)).map((l) => l.href.split("#")[0]);
  for (const u of [...new Set(extra)].slice(0, 2)) {
    const r = await get(u, { timeout: 15000 });
    if (!r.ok) continue;
    pages.push(r.url);
    for (const s of extractSponsors(r.text, r.url)) if (!all.some((x) => x.name === s.name)) all.push(s); else { const p = all.find((x) => x.name === s.name)!; if (!p.tier && s.tier) p.tier = s.tier; }
  }
  return { sponsors: all, pages };
}
