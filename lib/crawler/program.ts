import { get } from "./http";
import { links, htmlToLines, norm, hostOf, strip } from "./text";

export type Speaker = { name: string; role: string; title?: string };
export type Item = { day?: string; start?: string; end?: string; title: string; session?: string; speakers: Speaker[]; pause?: boolean };
export type Program = { url: string; format: "html" | "pdf"; items: Item[]; days: string[]; quality: number; text: string };

const MONTHS = "janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|january|february|march|april|may|june|july|august|september|october|november|december";
const WEEK = "segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo|monday|tuesday|wednesday|thursday|friday|saturday|sunday";

const DAY_RE = [
  new RegExp(`^(?:${WEEK})(?:-feira)?\\b[^\\n]{0,45}$`, "i"),
  new RegExp(`^(?:dia|day)\\s+\\d{1,2}\\b[^\\n]{0,45}$`, "i"),
  new RegExp(`^\\d{1,2}\\s*(?:de\\s+)?(?:${MONTHS})\\b[^\\n]{0,35}$`, "i"),
  new RegExp(`^(?:${MONTHS})\\s+\\d{1,2}\\b[^\\n]{0,35}$`, "i"),
  new RegExp(`^\\d{1,2}[\\/.]\\d{1,2}(?:[\\/.]\\d{2,4})?\\s*(?:[-–|(]\\s*(?:${WEEK})[^\\n]{0,20})?$`, "i"),
];
const TIME_RE = /^(\d{1,2})(?:[:.](\d{2})|[hH](\d{2})?)\s*(?:h\b)?\s*(?:(?:-|–|—|às|as|a|to|até|ate)\s*(\d{1,2})(?:[:.](\d{2})|[hH](\d{2})?)\s*(?:h\b)?)?\s*(?:[-–—|:•·]\s*)?(.*)$/;
const ROLE_RE = /^((?:palestrantes?|speakers?|faculty|moderador(?:a|es|as)?|moderators?|coordena(?:dor(?:a|es|as)?|ção|cao)|chairs?|chairm[ae]n|chairpersons?|presidentes?(?: de mesa)?|presidents?|debatedor(?:a|es|as)?|panelists?|painelistas?|secret[aá]ri[oa]s?|relator(?:a|es|as)?|comentador(?:a|es|as)?|discussants?|convidad[oa]s?|apresentador(?:a|es)?|expositor(?:a|es)?|mentor(?:a|es)?)(?:\s+(?:[ivx]{1,4}|\d{1,2}))?)\s*[:\-–]\s*(.+)$/i;
const PREFIX_RE = /^(?:(?:prof(?:a|ª|essora|essor)?\.?|dr(?:a|ª)?\.?|enf(?:a|ª)?\.?|me\.?|msc\.?|phd\.?)\s+)+/i;
const INLINE_ROLE = /\s*(?:[-–—|·]\s*)?\b(modera[cç][aã]o|moderador(?:a|es|as)?|coordena[cç][aã]o|coordenador(?:a|es|as)?|presid[eê]ncia|presidente(?:s)?|debatedor(?:a|es|as)?|moderators?|chairs?)\s*:\s*(.+)$/i;
// (MD_ONE é a mesma regra sem /g, para .test)
const MD_RE = /([A-ZÀ-Ý][\wÀ-ÿ'’.-]+(?:\s+(?:de|da|do|dos|das|van|von|del|di)?\s*[A-ZÀ-Ý][\wÀ-ÿ'’.-]+){1,4}),\s*(?:MD|M\.D\.|PhD|MBBS|DO|FACS|RPVI|MSc|FRCS)\b/g;
const MD_ONE = new RegExp(MD_RE.source);
const EN_STOP = new Set(["the","of","for","from","with","in","on","to","which","what","how","why","when","need","needs","it","is","are","be","and","or","new","our","vs","versus","after","before","about","into","than","lessons","learned","update","outcomes","results","data","trial","study","model","models","platform","access","care","disease","diseases","therapy","treatment","approach","role","future","current","case","cases","management"]);
const PAUSE = /^(intervalo|coffee|caf[eé]|almo[cç]o|lunch|break|visita (aos|à) (expositores|exposi)|credenciamento|registration|encerramento|abertura oficial|cerim[oô]nia)/i;
const NOT_NAME = /\b(sess[aã]o|mesa|intervalo|coffee|almo[cç]o|abertura|encerramento|palestra|aula|discuss[aã]o|perguntas|apresenta[cç][aã]o|casos?|tema|sala|audit[oó]rio|hall|credenciamento|simp[oó]sio|congresso|workshop|hands|tratamento|doen[cç]a|cirurgia|vascular|venos|arterial|terapia|t[eé]cnica|abordagem|manejo|atualiza|diagn[oó]stico|programa|inscri|patroc|resultados|estudo|novas?|como|quando|qual|por que|update|management|treatment|session|lecture|panel|debate|live|keynote|introdu|conclus|pr[eê]mio|premia|tempo|minutos|sorteio|lan[cç]amento|stand|exposi|feira)\b/i;
const PARTICLES = new Set(["de", "da", "do", "dos", "das", "e", "van", "von", "del", "di", "y", "la", "le", "du"]);

function roleOf(raw: string): string {
  const r = norm(raw);
  if (/modera/.test(r)) return "Moderador";
  if (/coorden|chair/.test(r)) return "Coordenador";
  if (/presid/.test(r)) return "Presidente";
  if (/debat|discuss|comenta/.test(r)) return "Debatedor";
  if (/painel|panel/.test(r)) return "Painelista";
  if (/secret|relator/.test(r)) return "Secretário";
  return "Palestrante";
}

export function cleanPerson(raw: string, strict = false): { name: string; title?: string } | null {
  let s = raw.replace(/\s+/g, " ").trim();
  const pm = s.match(PREFIX_RE);
  if (strict && !pm && !/,\s*(MD|M\.D\.|PhD|MBBS|DO|FACS|RPVI|MSc|FRCS)\b/.test(s)) return null;
  s = s.replace(/,\s*(MD|M\.D\.|PhD|MBBS|DO|FACS|RPVI|MSc|FRCS)\b.*$/, "");
  let title: string | undefined;
  if (pm) {
    const p = norm(pm[0]);
    title = /prof/.test(p) ? "Prof." : /dra|drª/.test(p) ? "Dra." : /dr/.test(p) ? "Dr." : /enf/.test(p) ? "Enf." : undefined;
    s = s.slice(pm[0].length);
  }
  s = s.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+[-–|\/]\s+.*$/, "").replace(/[,.;:]+$/, "").replace(/\s+[A-Z]{2}$/, "").trim();
  if (!s || /\d/.test(s) || s.length < 5 || s.length > 60) return null;
  const words = s.split(" ");
  if (words.length < 2 || words.length > 7) return null;
  if (NOT_NAME.test(s)) return null;
  if (words.some((w) => EN_STOP.has(w.toLowerCase()))) return null;
  for (const w of words) {
    if (PARTICLES.has(w.toLowerCase())) continue;
    if (!/^[A-ZÀ-Ý][A-Za-zÀ-ÿ'’.-]*$/.test(w)) return null;
  }
  // nomes todos em caixa alta → Title Case
  if (s === s.toUpperCase()) s = words.map((w) => (PARTICLES.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0) + w.slice(1).toLowerCase())).join(" ");
  return { name: s, title };
}

function splitNames(s: string): string[] {
  return s.split(/\s*(?:;|,|\s\/\s|\s&\s|\se\s(?=(?:prof|dr)\.?\s|[A-ZÀ-Ý])|\sand\s)\s*/i).map((x) => x.trim()).filter(Boolean);
}

const hhmm = (h?: string, m1?: string, m2?: string) => (h ? `${h.padStart(2, "0")}:${(m1 || m2 || "00").padStart(2, "0")}` : undefined);

export function parseProgram(lines: string[]): { items: Item[]; days: string[]; quality: number } {
  const sample = " " + lines.slice(0, 400).join(" ").toLowerCase() + " ";
  const strict = (sample.match(/ the | and | of /g) || []).length > (sample.match(/ de | da | do | e /g) || []).length;
  const items: Item[] = [];
  const days: string[] = [];
  let bar: string[] = [], barAt = 0;
  const dayNum = (s: string) => s.match(/(?<!\d)(\d{1,2})(?!\d)/)?.[1]?.replace(/^0/, "") ?? null;
  let day: string | undefined, session: string | undefined, cur: Item | null = null, role = "Palestrante";

  const pushSpeakers = (text: string, r: string) => {
    if (!cur) return;
    for (const part of splitNames(text)) {
      const p = cleanPerson(part, strict);
      if (p && !cur.speakers.some((x) => norm(x.name) === norm(p.name))) cur.speakers.push({ ...p, role: r });
    }
  };

  for (let raw of lines) {
    const line = raw
      .replace(/\b(\d{1,2}):(\d{2})\s*([AaPp])\.?\s?[Mm]\.?(?=\W|$)/g, (_, h, m, ap) => {
        let H = Number(h) % 12; if (/p/i.test(ap)) H += 12; return `${String(H).padStart(2, "0")}:${m}`;
      })
      .replace(/\s*\|\s*/g, " | ").trim();
    if (!line || line.length > 400) continue;
    if (line.length <= 60 && DAY_RE.some((re) => re.test(line))) {
      const d = line.replace(/\s*\|\s*/g, " ").trim(), num = dayNum(d);
      if (!days.includes(d)) days.push(d);
      if (bar.length && items.length === barAt) {
        // títulos de dia em sequência, sem atividade entre eles: ou é o mesmo dia em duas linhas ("Quinta-feira" / "13/06"),
        // ou é uma barra de abas — e aí ninguém sabe de que dia é o que vem depois, a não ser que um dia da barra se repita
        const prev = bar[bar.length - 1];
        const samePair = bar.length === 1 && (num == null) !== (dayNum(prev) == null);
        const repeated = num != null && bar.some((x) => dayNum(x) === num);
        day = samePair ? `${prev} ${d}` : repeated ? d : undefined;
        bar.push(d);
      } else { day = d; bar = [d]; barAt = items.length; }
      continue;
    }
    const t = line.match(TIME_RE);
    if (t && Number(t[1]) <= 23) {
      const rest = (t[7] || "").replace(/^\|\s*/, "").trim();
      cur = { day, start: hhmm(t[1], t[2], t[3]), end: t[4] ? hhmm(t[4], t[5], t[6]) : undefined, title: "", session, speakers: [] };
      items.push(cur);
      role = "Palestrante";
      if (rest) {
        let restT = rest;
        const ir = restT.match(INLINE_ROLE);
        if (ir && ir.index! > 0) { restT = restT.slice(0, ir.index).trim(); }
        const mds = [...restT.matchAll(MD_RE)];
        if (mds.length) { restT = restT.replace(MD_RE, "").replace(/[\s—–,-]+$/, "").trim(); }
        const rm = restT.match(ROLE_RE) || (ir && ir.index === 0 ? ir : null);
        if (rm) { cur.title = rm[1]; pushSpeakers(rm[2], roleOf(rm[1])); }
        else {
          const parts = restT.split(/\s+(?:[-–—|]|:)\s+(?=(?:prof(?:a|ª)?|dr(?:a|ª)?)\.?\s)/i);
          cur.title = parts[0].replace(/\s*\|\s*/g, " · ").trim();
          if (parts[1]) pushSpeakers(parts.slice(1).join(", "), role);
          // "Título | Nome Sobrenome" (tabelas)
          const cells = restT.split(" | ");
          if (cells.length > 1 && !parts[1]) {
            cur.title = cells[0];
            for (const c of cells.slice(1)) pushSpeakers(c, role);
          }
        }
        if (ir && ir.index! > 0) pushSpeakers(ir[2], roleOf(ir[1]));
        if (!cur.speakers.length && / [–—-] /.test(cur.title)) {
          const segs = cur.title.split(/\s+[–—-]\s+/);
          const keep: string[] = [];
          for (const sg of segs) {
            const p = sg.replace(/\(([A-Z]{2,4}|USA|EUA)\)/, "").trim();
            const person = keep.length ? cleanPerson(p, strict) : null;
            if (person) { if (!cur.speakers.some((x) => x.name === person.name)) cur.speakers.push({ ...person, role }); }
            else if (!/^\(?[A-Z]{2,4}\)?$/.test(p)) keep.push(sg);
          }
          if (cur.speakers.length) cur.title = keep.join(" — ");
        }
        for (const m of mds) { const p = cleanPerson(m[0]); if (p && !cur.speakers.some((x) => x.name === p.name)) cur.speakers.push({ ...p, role }); }
        if (PAUSE.test(cur.title)) cur.pause = true;
      }
      continue;
    }
    const rm = line.match(ROLE_RE) || (line.match(INLINE_ROLE)?.index === 0 ? line.match(INLINE_ROLE) : null);
    if (rm) {
      role = roleOf(rm[1]);
      if (cur) pushSpeakers(rm[2], role);
      else session = session ?? undefined;
      continue;
    }
    if (/^(?:prof(?:a|ª|essora|essor)?|dr(?:a|ª)?)\.?\s/i.test(line)) {
      if (cur) pushSpeakers(line, role);
      continue;
    }
    const letters = line.replace(/[^A-Za-zÀ-ÿ]/g, "");
    const isUpper = letters.length > 6 && letters === letters.toUpperCase();
    if (/^(sess[aã]o|mesa|m[oó]dulo|painel|simp[oó]sio sat|session|symposium|hall|sala|audit[oó]rio|track|trilha|bloco)\b/i.test(line) || (isUpper && line.length < 110 && (!cur || cur.title))) {
      session = line.replace(/\s*\|\s*/g, " · ");
      if (!cur || cur.title) cur = null;
      continue;
    }
    if (cur && MD_ONE.test(line)) { // sem /g: .test com /g guarda posição e falha em linhas alternadas
      MD_RE.lastIndex = 0;
      for (const m of line.matchAll(MD_RE)) { const p = cleanPerson(m[0]); if (p && !cur.speakers.some((x) => x.name === p.name)) cur.speakers.push({ ...p, role }); }
      const restLine = line.replace(MD_RE, "").replace(/[\s—–,-]+$/, "").trim();
      if (!cur.title && restLine) cur.title = restLine;
      continue;
    }
    MD_RE.lastIndex = 0;
    if (cur) {
      if (!cur.title) { cur.title = line.replace(/\s*\|\s*/g, " · "); if (PAUSE.test(cur.title)) cur.pause = true; continue; }
      const p = cleanPerson(line, strict);
      if (p && line.length < 70) { pushSpeakers(line, role); continue; }
      if (!cur.speakers.length && cur.title.length < 90 && line.length < 140) cur.title += " — " + line;
    }
  }
  const real = items.filter((i) => i.title && !i.pause);
  const withSp = real.filter((i) => i.speakers.length).length;
  let quality = 0;
  if (real.length >= 6) {
    quality = 40 + Math.round((withSp / Math.max(1, real.length)) * 35) + (days.length ? 15 : 0) + (real.length >= 30 ? 10 : 0);
  }
  // a grade anuncia vários dias, mas tudo caiu num só: o dia não foi lido de verdade → fica sem dia (nunca o último da lista)
  const nums = new Set(days.map(dayNum).filter(Boolean)), used = new Set(items.map((i) => i.day));
  if (nums.size > 1 && items.length >= 15 && used.size === 1) for (const i of items) i.day = undefined;
  return { items: items.filter((i) => i.title), days, quality: Math.min(100, quality) };
}

const BAD_HOST = /instagram|facebook|youtube|wa\.me|whatsapp|linkedin|twitter|x\.com|tiktok|google|apple\.com|spotify|sympla|eventbrite/;

export function programLinks(html: string, base: string): string[] {
  const scored: { href: string; s: number }[] = [];
  const baseHost = hostOf(base);
  for (const l of links(html, base)) {
    const tx = norm(l.text), hr = norm(strip(decodeURIComponent(l.href)));
    if (BAD_HOST.test(hostOf(l.href))) continue;
    let s = 0;
    if (/programa(cao)? cientific|scientific program|grade cientific/.test(tx)) s += 12;
    else if (/^(programacao|programa|programa completo|grade|cronograma|program|agenda|schedule|programme)\b/.test(tx) || /programacao|grade cientifica|cronograma/.test(tx)) s += 8;
    else if (/\bprogram|agenda\b|schedule/.test(tx)) s += 4;
    if (/programac|programa|\/program|grade|agenda|schedule|cronograma/.test(hr)) s += 4;
    if (/\.pdf($|\?)/.test(hr)) s += 2;
    if (/afiliad|patrocin|parceir|sponsor|social|cultural|acompanhante|turis/.test(tx + hr)) s -= 8;
    if (hostOf(l.href) !== baseHost && !/\.pdf/.test(hr)) s -= 3;
    if (s >= 6) scored.push({ href: l.href.split("#")[0] || l.href, s: s + (l.href.includes("#") ? -2 : 0) });
  }
  const seen = new Set<string>();
  return scored.sort((a, b) => b.s - a.s).map((x) => x.href).filter((h) => (seen.has(h) ? false : (seen.add(h), true))).slice(0, 4);
}

export async function pdfLines(buf: ArrayBuffer): Promise<string[]> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: false });
  const pages = Array.isArray(text) ? text : [text];
  return pages.join("\n").split(/\n+/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
}

export async function fetchProgram(officialUrl: string, homeHtml?: string): Promise<{ program?: Program; link?: string; note: string }> {
  let html = homeHtml;
  let base = officialUrl;
  if (!html) {
    const r = await get(officialUrl);
    if (!r.ok) return { note: `site indisponível (HTTP ${r.status || r.text})` };
    html = r.text; base = r.url;
  }
  const cands = programLinks(html, base);
  const tries: string[] = [...cands];
  if (!tries.length) tries.push(base);
  let best: Program | undefined, firstLink = cands[0];
  for (const u of tries) {
    const isSelf = u.replace(/\/$/, "") === base.replace(/\/$/, "");
    const r = isSelf ? { ok: true, text: html, type: "text/html", url: base, buf: undefined as ArrayBuffer | undefined, status: 200 } : await get(u, { timeout: 25000 });
    if (!r.ok) continue;
    let lines: string[] = [];
    let format: "html" | "pdf" = "html";
    try {
      if (/pdf/.test(r.type) && r.buf) {
        if (r.buf.byteLength > 15_000_000) continue;
        lines = await pdfLines(r.buf); format = "pdf";
      } else lines = htmlToLines(r.text);
    } catch { continue; }
    // página de programação que só aponta para um PDF
    if (format === "html" && !isSelf) {
      const pdfs = links(r.text, r.url).filter((l) => /\.pdf($|\?)/i.test(l.href) && /program|grade|agenda|cronograma|cientific/i.test(norm(l.text + " " + l.href)));
      if (pdfs[0] && !tries.includes(pdfs[0].href) && tries.length < 6) tries.push(pdfs[0].href);
    }
    const parsed = parseProgram(lines);
    if (parsed.items.length >= 6 && (!best || parsed.quality > best.quality || parsed.items.length > best.items.length * 1.5)) {
      best = { url: r.url, format, ...parsed, text: lines.join("\n").slice(0, 60000) };
    }
  }
  if (best) return { program: best, note: `${best.items.length} atividades · qualidade ${best.quality}%` };
  return { link: firstLink, note: firstLink ? "link de programação encontrado, conteúdo ainda não legível" : "programação ainda não publicada" };
}

export function personKey(name: string): string {
  const toks = norm(name).replace(/[^a-z ]/g, " ").split(" ").filter((w) => w && !PARTICLES.has(w));
  if (toks.length < 2) return toks.join("-");
  return `${toks[0]}-${toks[toks.length - 1]}`;
}

/** Internet Archive: snapshot mais próximo da data do evento (para recuperar programações de edições passadas). */
export async function waybackSnapshot(url: string, date: string): Promise<string | null> {
  const ts = date.replace(/-/g, "");
  const r = await get(`https://archive.org/wayback/available?url=${encodeURIComponent(url)}&timestamp=${ts}`, { timeout: 20000, headers: { "user-agent": "LonSearch/1.0 (+projetos@longecta.com)" } });
  if (!r.ok) return null;
  try {
    const c = JSON.parse(r.text)?.archived_snapshots?.closest;
    if (!c?.available || String(c.status) !== "200" || !c.url) return null;
    const snapTs = String(c.timestamp || "");
    const snapDate = Date.UTC(+snapTs.slice(0, 4), +snapTs.slice(4, 6) - 1, +snapTs.slice(6, 8));
    if (Math.abs(snapDate - Date.parse(date)) > 240 * 86400000) return null; // longe demais da edição
    return String(c.url).replace(/^http:/, "https:");
  } catch { return null; }
}
