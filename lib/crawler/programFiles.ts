import { todayBR } from "./dates";
import { createHash } from "node:crypto";
import { get } from "./http";
import { links, hostOf, norm, strip, htmlToLines, slug, titleOf } from "./text";
import { programLinks, parseProgram, pdfLines, waybackSnapshot } from "./program";
import { gw1 } from "../gateway";
import { supa } from "../supa";

/**
 * Programação no formato original (PDF, imagem, planilha, documento ou a própria página).
 * O robô só acha e guarda — não interpreta. A leitura/padronização é feita depois, à parte.
 */
export type FileKind = "pdf" | "imagem" | "planilha" | "documento" | "pagina";
type Found = { url: string; foundOn: string; kind: FileKind; mime: string; ext: string; buf: Uint8Array; title: string };
type Cong = { id: string; name: string; start_date?: string | null; end_date?: string | null; official_url?: string | null; ticket_url?: string | null; program_url?: string | null; area?: string };

const MAX_BYTES = 40_000_000;
const PROG_WORD = /programac|programa (cientific|preliminar|final|oficial|complet|do evento|do congresso)|grade (cientific|de programac|do evento|do congresso)|cronograma|scientific program|programme|program ?book|schedule/;
// documentos que usam a palavra "programa" mas não são programação de congresso
const NOT_PROG = /residenc|credenciad|reconhecid|matriz|curricul|edital|regulament|estatuto|\bata\b|resoluc|norma|titulo de especialista|prova|bolsa|estagio|fellow|ementa|pos.?gradua|especializac|cursos? de|mba|inscricao de trabalho|instrucoes|template|modelo de/;
const GENERIC = new Set("congresso congressos simposio encontro jornada forum summit meeting internacional international nacional brasileiro brasileira regional de da do das dos e em para com vascular vasculares cirurgia angiologia endovascular ecografia cardiologia cardiovascular urologia oncologia endocrinologia metabologia ortopedia traumatologia hematologia hemoterapia sociedade edicao anual medicina medicos atualizacao online presencial hibrido the of and on".split(" "));
const ROMAN = /^(?=[ivxlc]+$)c{0,3}(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/;

/** Palavras que identificam ESTE congresso (sigla, cidade, tema) — usadas para não pegar arquivo de outro evento. */
export function nameTokens(name: string): string[] {
  const words = norm(name).replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w && !/^(de|da|do|das|dos|e|em|para|com|the|of|and)$/.test(w) && !ROMAN.test(w) && !/^\d/.test(w));
  const acr = words.map((w) => w[0]).join("");
  const extra = acr.length >= 3 && acr.length <= 6 ? [acr] : [];
  return [...new Set([...extra, ...norm(name).replace(/[^a-z0-9 ]+/g, " ").split(/\s+/)
    .filter((t) => t.length >= 3 && !GENERIC.has(t) && !ROMAN.test(t) && !/^\d+(o|a|º)?$/.test(t) && !/^20\d\d$/.test(t))])];
}
const FILE_EXT = /\.(pdf|xlsx?|csv|docx?|pptx?|png|jpe?g|webp)($|\?)/i;
const BAD_IMG = /logo|icon|favicon|banner|patrocin|sponsor|apoio|avatar|whatsapp|instagram|facebook|selo|bandeira|flag|qr/i;

function kindOf(mime: string, url: string): { kind: FileKind; ext: string } | null {
  const u = url.toLowerCase().split("?")[0];
  if (/pdf/.test(mime) || u.endsWith(".pdf")) return { kind: "pdf", ext: "pdf" };
  if (/spreadsheet|excel|csv/.test(mime) || /\.(xlsx?|csv)$/.test(u)) return { kind: "planilha", ext: (u.match(/\.(xlsx?|csv)$/) || [, "xlsx"])[1]! };
  if (/word|presentation|powerpoint/.test(mime) || /\.(docx?|pptx?)$/.test(u)) return { kind: "documento", ext: (u.match(/\.(docx?|pptx?)$/) || [, "docx"])[1]! };
  if (/^image\//.test(mime) || /\.(png|jpe?g|webp)$/.test(u)) return { kind: "imagem", ext: (u.match(/\.(png|jpe?g|webp)$/) || [, mime.split("/")[1] || "jpg"])[1]!.replace("jpeg", "jpg") };
  if (/html/.test(mime)) return { kind: "pagina", ext: "html" };
  return null;
}

/** Ano da edição presente no endereço/nome do arquivo (ou nenhum ano) — senão é de outra edição. */
const noUploadPath = (u: string) => u.replace(/\/(uploads|files|media)\/20\d\d\/\d{1,2}\//gi, "/");
function yearOk(url: string, year: number): boolean {
  const ys = [...noUploadPath(decodeURIComponent(url)).matchAll(/(?<!\d)(20[12]\d)(?!\d)/g)].map((m) => Number(m[1]));
  return !ys.length || ys.includes(year);
}

async function fetchBin(url: string) {
  const r = await get(url, { binary: true, timeout: 40000 });
  if (!r.ok || !r.buf) return null;
  if (r.buf.byteLength > MAX_BYTES || r.buf.byteLength < 800) return null;
  return { buf: new Uint8Array(r.buf), mime: (r.type || "").split(";")[0].trim().toLowerCase(), url: r.url };
}

/** Procura arquivos de programação a partir de uma página (site oficial, página do evento ou cópia no Internet Archive). */
export async function huntProgramFiles(
  pageUrl: string,
  c: Cong,
  isStale: (days: string[]) => boolean,
  log: (msg: string) => void = () => {},
  strictYear = false,
): Promise<Found[]> {
  const year = Number((c.start_date || "").slice(0, 4)) || new Date().getFullYear();
  if (FILE_EXT.test(pageUrl)) {
    // link direto para o arquivo (ex.: programação já apontada pelo robô)
    const toks = nameTokens(c.name);
    const u = noUploadPath(decodeURIComponent(pageUrl));
    if (!yearOk(pageUrl, year) || NOT_PROG.test(norm(u)) || !(toks.some((t) => norm(u).includes(t)) || u.includes(String(year)) || PROG_WORD.test(norm(u)))) return [];
    const f = await fetchBin(pageUrl);
    const k = f && kindOf(f.mime, f.url);
    if (!f || !k || k.kind === "pagina") return [];
    if (k.kind === "pdf") { try { const p = parseProgram((await pdfLines(f.buf.buffer.slice(f.buf.byteOffset, f.buf.byteOffset + f.buf.byteLength) as ArrayBuffer)).slice(0, 1500)); if (p.days.length && isStale(p.days)) return []; } catch {} }
    return [{ url: f.url, foundOn: pageUrl, kind: k.kind, mime: f.mime || "application/octet-stream", ext: k.ext, buf: f.buf, title: "Programação científica" }];
  }
  const home = await fetchBin(pageUrl);
  if (!home || !/html/.test(home.mime)) return [];
  const html = new TextDecoder().decode(home.buf);
  const base = home.url;
  const toks = nameTokens(c.name);
  const host = hostOf(base);
  // site exclusivo do congresso (ex.: cbev2027.com.br, bahiavascular2026.com.br) → tudo nele é dele
  const dedicated = toks.some((t) => norm(host).replace(/[^a-z0-9]/g, "").includes(t)) || host.includes(String(year));
  const relevant = (txt: string) => dedicated || toks.some((t) => new RegExp(`(^|[^a-z0-9])${t}`).test(norm(txt))) || norm(txt).includes(String(year));
  const out: Found[] = [];
  const seen = new Set<string>();

  const add = async (url: string, foundOn: string, title: string, ctx = "") => {
    const key = url.split("#")[0];
    if (seen.has(key) || out.length >= 6) return;
    seen.add(key);
    if (!yearOk(url, year)) return;
    const label = norm(`${title} ${strip(decodeURIComponent(url))}`);
    if (NOT_PROG.test(label)) return;
    if (!relevant(`${title} ${noUploadPath(decodeURIComponent(url))} ${ctx}`)) return;
    const f = await fetchBin(url);
    if (!f) return;
    const k = kindOf(f.mime, f.url);
    if (!k || k.kind === "pagina") return;
    const named = noUploadPath(decodeURIComponent(f.url + " " + url + " " + title)).includes(String(year));
    let dated = false;
    if (k.kind === "pdf") {
      // PDF com texto: confere se é desta edição
      try { const lines = await pdfLines(f.buf.buffer.slice(f.buf.byteOffset, f.buf.byteOffset + f.buf.byteLength) as ArrayBuffer); const p = parseProgram(lines.slice(0, 1500)); if (p.days.length && isStale(p.days)) { log(`arquivo de outra edição ignorado: ${url}`); return; } dated = p.days.length > 0 || lines.slice(0, 80).join(" ").includes(String(year)); } catch {}
    }
    // site sem o ano no endereço mostrando edição passada: só aceita o que prova ser desta edição
    if (strictYear && !named && !dated) return;
    if (k.kind === "imagem" && f.buf.byteLength < 60_000) return; // miniaturas e ícones
    out.push({ url: f.url, foundOn, kind: k.kind, mime: f.mime || "application/octet-stream", ext: k.ext, buf: f.buf, title });
  };

  // 1) arquivos citados direto na página com cara de programação
  const fileLinks = (h: string, b: string) =>
    links(h, b).filter((l) => FILE_EXT.test(l.href) && !/\.(png|jpe?g|webp)/i.test(l.href) && PROG_WORD.test(norm(l.text + " " + strip(decodeURIComponent(l.href)))));
  for (const l of fileLinks(html, base)) await add(l.href, base, l.text || "");
  const progPages = programLinks(html, base).filter((u) => !NOT_PROG.test(norm(strip(decodeURIComponent(u)))));

  // 2) páginas de programação
  for (const pu of progPages) {
    if (out.length >= 6) break;
    if (FILE_EXT.test(pu)) { await add(pu, base, ""); continue; }
    if (!yearOk(pu, year)) continue;
    const pg = await fetchBin(pu);
    if (!pg || !/html/.test(pg.mime)) { if (pg) await add(pu, base, ""); continue; }
    const ph = new TextDecoder().decode(pg.buf);
    const lines = htmlToLines(ph);
    const parsed = parseProgram(lines);
    if (parsed.days.length && isStale(parsed.days)) { log(`página de programação de outra edição: ${pu}`); continue; }
    const ptitle = `${titleOf(ph) || ""} ${(ph.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || ""}`.replace(/<[^>]+>/g, " ");
    if (NOT_PROG.test(norm(ptitle))) continue;
    const pageCtx = relevant(ptitle) ? ptitle : "";
    const before = out.length;
    // arquivos dentro da página de programação (qualquer PDF/planilha/documento)
    for (const l of links(ph, pg.url).filter((l) => FILE_EXT.test(l.href) && !/\.(png|jpe?g|webp)/i.test(l.href))) await add(l.href, pg.url, l.text || "", pageCtx);
    // imagens grandes da página de programação (programação publicada como arte)
    if (out.length === before) {
      const imgs = [...ph.matchAll(/<img[^>]+(?:data-src|src)=["']([^"']+)["'][^>]*>/gi)].map((m) => ({ src: m[1], tag: m[0] }))
        .filter((i) => !BAD_IMG.test(i.src + i.tag) && /\.(png|jpe?g|webp)/i.test(i.src));
      const prog = imgs.filter((i) => PROG_WORD.test(norm(i.src + " " + i.tag)));
      for (const i of (prog.length ? prog : parsed.items.length < 3 ? imgs : []).slice(0, 4)) {
        try { await add(new URL(i.src, pg.url).toString(), pg.url, "imagem da programação", pageCtx); } catch {}
      }
    }
    // a própria página é a programação (texto com horários)
    if (out.length === before && parsed.items.length >= 6 && (dedicated || pageCtx) && (!strictYear || (parsed.days.length > 0 && !isStale(parsed.days)))) {
      out.push({ url: pg.url, foundOn: base, kind: "pagina", mime: "text/html", ext: "html", buf: pg.buf, title: titleOf(ph) || "Programação (página do site)" });
    }
  }
  return out;
}

/** Guarda o arquivo na pasta de programações (uma vez por conteúdo) e registra na ficha. */
export async function storeProgramFile(c: Cong, area: string, f: Found, known: Set<string>): Promise<"novo" | "repetido" | "erro"> {
  const h = createHash("sha256").update(f.buf).digest("hex");
  if (known.has(h)) return "repetido";
  // o mesmo arquivo já guardado em outro congresso = é genérico (da sociedade), não desta edição
  const { data: other } = await supa().from("ls_program_files").select("congress_id").eq("hash", h).neq("congress_id", c.id).limit(1);
  if (other && other.length) return "repetido";
  const y = (c.start_date || "sem-data").slice(0, 10);
  const path = `${area}/${slug(c.name).slice(0, 70) || "congresso"}-${c.id.slice(0, 8)}/${y}-${h.slice(0, 10)}.${f.ext}`;
  const up = await gw1({ action: "upload_url", payload: { path } } as any);
  if (!up?.signedUrl) return "erro";
  const put = await fetch(up.signedUrl, { method: "PUT", headers: { "content-type": f.mime, "x-upsert": "true" }, body: f.buf as any });
  if (!put.ok) return "erro";
  const row = await gw1({
    action: "insert", table: "ls_program_files",
    payload: { congress_id: c.id, area, source_url: f.url, found_on: f.foundOn, storage_path: path, public_url: up.publicUrl, kind: f.kind, mime: f.mime, bytes: f.buf.byteLength, hash: h, title: (f.title || "").slice(0, 200) || null, latest: true },
  } as any);
  if (row?.error) return /duplicate/.test(row.error) ? "repetido" : "erro";
  known.add(h);
  return "novo";
}

/** Fluxo completo para um congresso: site oficial → página do evento → Internet Archive (edições passadas). */
export async function archiveProgram(
  c: Cong, area: string, known: Set<string>, isStale: (days: string[]) => boolean,
  opts: { wayback?: () => boolean; log?: (m: string) => void; dryRun?: boolean } = {},
): Promise<{ saved: number; where?: string; found?: { url: string; kind: string }[] }> {
  const today = todayBR();
  const year = Number((c.start_date || "").slice(0, 4));
  const past = !!c.start_date && (c.end_date || c.start_date) < today;
  const pages: string[] = [];
  const pu = c.program_url && !/agenda|eventos\/?(list)?\/?$|\/evento\/?$/.test(c.program_url) && c.program_url !== c.official_url ? c.program_url : null;
  for (const u of [pu, c.official_url, c.ticket_url]) {
    if (!u || /instagram|facebook|wa\.me/.test(u)) continue;
    // edição passada: o site "ao vivo" só vale se o domínio é da própria edição (ex.: cbev2025.com.br)
    if (pages.includes(u)) continue;
    pages.push(u);
  }
  const strictFor = (u: string) => past && !!year && !hostOf(u).includes(String(year)) && !/sympla|even3|doity|direve|bvsalud/.test(u);
  let found: Found[] = [];
  let where: string | undefined;
  for (const p of pages) {
    found = await huntProgramFiles(p, c, isStale, opts.log, strictFor(p)).catch(() => []);
    if (found.length) { where = hostOf(p); break; }
  }
  if (!found.length && past && c.official_url && opts.wayback?.()) {
    const before = new Date(Date.parse(c.start_date!) - 7 * 86400000).toISOString().slice(0, 10);
    const snap = await waybackSnapshot(c.official_url, before).catch(() => null);
    if (snap) { found = await huntProgramFiles(snap, c, isStale, opts.log).catch(() => []); if (found.length) where = "Internet Archive"; }
  }
  if (opts.dryRun) return { saved: found.length, where, found: found.map((f) => ({ url: f.url, kind: f.kind })) };
  let saved = 0;
  for (const f of found) if ((await storeProgramFile(c, area, f, known)) === "novo") saved++;
  return { saved, where };
}
