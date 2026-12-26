// Importação "Pesquisa neural": congresso + programação indicados pela equipe.
// Uso: npx tsx scripts/importar-ia.ts arquivo.json
// Formato do JSON (um objeto ou uma lista):
// { "area": "cardiologia", "ia": "Pesquisa neural", "congresso": { "name": "...", "start_date": "2025-09-18", "end_date": "2025-09-20",
//   "city": "São Paulo", "state": "SP", "official_url": "https://..." },
//   "link_programacao": "https://...", "arquivo_programacao": "/caminho/opcional.pdf",
//   "palestras": [ { "medico": "Nome Sobrenome", "papel": "palestrante", "tema": "...", "sessao": "...", "dia": "18/09", "hora": "08:30" } ] }
import { readDay } from "../lib/crawler/progDay";
import { cleanTalk } from "../lib/crawler/cleanTalk";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { readAll } from "../lib/supa";
import { gw, gw1, type Op } from "../lib/gateway";
import { congressKey } from "../lib/crawler/dedupe";
import { identityOf } from "../lib/crawler/hunt/classify";
import { personKey } from "../lib/crawler/program";
import { chaveDe, mesmoNome, nomeInteiro } from "../lib/crawler/quemE";

import { regionOf } from "../lib/crawler/geo";
import { eventKind, scopeOf, sizeOf, slug, hash, notPersonName } from "../lib/crawler/text";
import { normalizePersonName } from "../lib/crawler/people";
import { fetchDoc, sniff } from "../lib/crawler/hunt/net";

const ROLE: Record<string, string> = { palestrante: "palestrante", speaker: "palestrante", moderador: "moderador", moderadora: "moderador", coordenador: "coordenador", coordenadora: "coordenador", debatedor: "debatedor", debatedora: "debatedor", presidente: "presidente", conferencista: "palestrante", apresentador: "palestrante" };
const KIND: Record<string, [string, string]> = { pdf: ["pdf", "pdf"], docx: ["documento", "docx"], doc: ["documento", "doc"], xlsx: ["planilha", "xlsx"], xls: ["planilha", "xls"], png: ["imagem", "png"], jpg: ["imagem", "jpg"], webp: ["imagem", "webp"], html: ["pagina", "html"], json: ["dados", "json"] };
const host = (u?: string | null) => { try { return u ? new URL(u).hostname.replace(/^www\./, "") : ""; } catch { return ""; } };
const days = (a?: string | null, b?: string | null) => (a && b ? Math.abs(Date.parse(a) - Date.parse(b)) / 864e5 : 999);
// match estrito: mesma área, datas a até 3 dias e (metade dos termos distintivos em comum ou mesmo site oficial)
function strictMatch(cg: any, pool: any[]) {
  const a = identityOf(cg.name, cg.start_date);
  let best: any, bestScore = 0;
  for (const c of pool) {
    const b = identityOf(c.name, c.start_date);
    const sameYear = (cg.start_date || "").slice(0, 4) === (c.start_date || "").slice(0, 4);
    if (days(cg.start_date, c.start_date) > 3) {
      // mesma edição (nº) + mesmo ano + termos distintivos em comum = mesmo congresso com data divergente na fonte
      const common0 = a.tokens.filter((t) => b.tokens.includes(t)).length;
      if (sameYear && a.edition && a.edition === b.edition && common0 >= 1) { if (!best) { best = c; best._dataDiverge = true; } }
      continue;
    }
    const common = a.tokens.filter((t) => b.tokens.includes(t)).length;
    const mn = Math.min(a.tokens.length, b.tokens.length);
    const need = mn <= 2 ? Math.max(1, mn) : Math.ceil(mn / 2);
    const sameHost = !!host(cg.official_url) && host(cg.official_url) === host(c.official_url) && a.tokens.some((t) => b.tokens.includes(t));
    if (a.edition && b.edition && a.edition !== b.edition) continue;
    const sameEd = !!a.edition && a.edition === b.edition;
    if (common >= need || sameHost || sameEd) { const sc = common + (sameHost ? 5 : 0) + (sameEd ? 3 : 0) - days(cg.start_date, c.start_date) / 10; if (sc > bestScore) { bestScore = sc; best = c; } }
  }
  return best;
}
const fixName = (n: string) => normalizePersonName(n);

async function one(e: any) {
  const area = e.area;
  const progLink = e.link_programacao || e.link_bloqueado || null;
  const origin = { s: "Pesquisa neural", u: progLink || e.congresso.official_url };
  const pool = await readAll<any>("ls_congresses", "id,key,name,start_date,end_date,official_url,ticket_url,program_url,sources,raw,status,area,city,state,venue", (q) => q.eq("area", area));
  const cg = e.congresso;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cg.start_date || "")) { console.log(`pulado (sem data): ${cg.name}`); return; }
  let c = strictMatch(cg, pool) as any;
  if (c) {
    const og = Array.isArray(c.raw?.origins) ? c.raw.origins : [];
    if (!og.some((o: any) => o.s === origin.s)) og.push(origin);
    const raw = { ...(c.raw || {}), origins: og, ia: true, manual_program: !!e.palestras?.length || c.raw?.manual_program, prova_edicao: e.prova || c.raw?.prova_edicao }; // e.prova = frase da fonte que mostra o ano ou as datas desta edição
    const fill: any = {};
    if (!c.city && cg.city) fill.city = cg.city;
    if (!c.state && cg.state) { fill.state = cg.state; fill.region = regionOf(cg.state, "Brasil") || null; }
    if (!c.venue && cg.venue) fill.venue = cg.venue;
    if (c._dataDiverge) raw.data_divergente = { ia: [cg.start_date, cg.end_date] };
    await gw1({ action: "update", table: "ls_congresses", payload: { id: c.id, raw, ...fill, sources: [...new Set([...(c.sources || []), origin.s])], program_url: progLink || c.program_url, official_url: c.official_url || cg.official_url || null } });
    console.log(`já cadastrado → ligado: ${c.name}${c._dataDiverge ? ` (data diverge: base ${c.start_date}, IA ${cg.start_date})` : ""}${Object.keys(fill).length ? " · completou " + Object.keys(fill).join(",") : ""}`);
  } else {
    const kind = eventKind(cg.name);
    const scope = scopeOf(cg.name, "Brasil");
    const row = {
      area, key: (area === "vascular" ? "" : area + ":") + congressKey(cg.name, cg.start_date), name: cg.name, kind, start_date: cg.start_date, end_date: cg.end_date || cg.start_date,
      city: cg.city || null, state: cg.state || null, country: "Brasil", region: regionOf(cg.state, "Brasil") || null, venue: cg.venue || null, scope, size: sizeOf(kind, scope, cg.start_date, cg.end_date),
      official_url: cg.official_url || null, ticket_url: progLink, program_url: progLink, score: 60, status: "a_confirmar",
      sources: [origin.s], source_count: 1, raw: { origins: [origin], ia: true, manual_program: !!e.palestras?.length, prova_edicao: e.prova },
    };
    c = await gw1({ action: "upsert", table: "ls_congresses", onConflict: "key", payload: row });
    console.log(`cadastrado: ${c.name}`);
  }
  // arquivo original da programação
  let buf: Uint8Array | undefined, mime = "", src = e.link_programacao;
  if (e.arquivo_programacao) { buf = new Uint8Array(readFileSync(e.arquivo_programacao)); }
  else if (e.link_programacao) { const d = await fetchDoc(e.link_programacao, { timeout: 60000 }); if (d.ok && d.buf) { buf = d.buf; mime = d.mime; src = d.url; } }
  if (buf) {
    const sn = sniff(buf, mime, src || "") || "pdf";
    const [kind, ext] = KIND[sn] || ["pdf", "pdf"];
    const h = createHash("sha256").update(buf).digest("hex");
    const files = await readAll<any>("ls_program_files", "hash", (q) => q.eq("hash", h));
    if (!files.length) {
      const path = `${area}/${slug(c.name).slice(0, 70)}-${c.id.slice(0, 8)}/${(c.start_date || "sem-data").slice(0, 10)}-${h.slice(0, 10)}.${ext}`;
      const up = await gw1({ action: "upload_url", payload: { path } });
      const put = await fetch(up.signedUrl, { method: "PUT", headers: { "content-type": mime || "application/octet-stream", "x-upsert": "true" }, body: buf as any });
      if (put.ok) await gw1({ action: "insert", table: "ls_program_files", payload: { congress_id: c.id, area, source_url: src || "enviado manualmente", found_on: e.link_programacao || null, storage_path: path, public_url: up.publicUrl, kind, mime: mime || null, bytes: buf.byteLength, hash: h, title: `Programação científica · ${c.name}`, status: "aprovado", method: "Pesquisa neural", doc_type: "programacao" } });
      console.log(`  programação guardada (${kind}, ${Math.round(buf.byteLength / 1000)} KB)`);
    }
  }
  // tabela de palestras
  const pal = (e.palestras || []).filter((p: any) => p.medico && p.medico.trim().split(/\s+/).length >= 2 && !notPersonName(p.medico));
  if (pal.length) {
    const people = new Map<string, string>();
    const bases = [...new Set(pal.map((p: any) => personKey(fixName(p.medico))))] as string[], donas = new Map<string, any>();
    for (let i = 0; i < bases.length; i += 80) for (const p of await readAll<any>("ls_people", "id,key,name,aliases,merged_into", (q) => q.in("key", bases.slice(i, i + 80)))) donas.set(p.key, p);
    for (const p of donas.values()) if (p.merged_into) { const [d] = await readAll<any>("ls_people", "name,aliases", (q) => q.eq("id", p.merged_into)); if (d) p.aliases = [...(p.aliases || []), d.name, ...(d.aliases || [])]; }
    const nomesK = new Map<string, string>();
    const chave = (n: string) => { let k = chaveDe(n, donas.get(personKey(n))); if (nomesK.has(k) && !mesmoNome(nomesK.get(k)!, n)) k = nomeInteiro(n); if (!nomesK.has(k)) nomesK.set(k, n); return k; }; // QUEM É: o nome inteiro decide
    for (const p of pal) { const n = fixName(p.medico); const k = chave(n); if (!people.has(k) || n.length > people.get(k)!.length) people.set(k, n); }
    const keysAll = [...people.keys()]; const existing: any[] = [];
    for (let i = 0; i < keysAll.length; i += 80) existing.push(...(await readAll<any>("ls_people", "id,key,name,opt_out,merged_into", (q) => q.in("key", keysAll.slice(i, i + 80)))));
    const byKey = new Map(existing.map((p: any) => [p.key, p.merged_into ? { ...p, id: p.merged_into, merged: true } : p]));
    const blocked = new Set(existing.filter((p: any) => p.opt_out).map((p: any) => p.key)); // LGPD: exclusão pedida
    const dstIds = [...new Set(existing.filter((p: any) => p.merged_into).map((p: any) => p.merged_into))];
    if (dstIds.length) { const dst: any[] = []; for (let i = 0; i < dstIds.length; i += 80) dst.push(...(await readAll<any>("ls_people", "id,opt_out", (q) => q.in("id", dstIds.slice(i, i + 80))))); const out = new Set(dst.filter((d: any) => d.opt_out).map((d: any) => d.id)); for (const p of existing) if (p.merged_into && out.has(p.merged_into)) blocked.add(p.key); }
    const toSave = [...people].filter(([k]) => !blocked.has(k)).filter(([k]) => !byKey.get(k)?.merged).filter(([k, n]) => !byKey.has(k) || n.length > byKey.get(k).name.length).map(([key, name]) => ({ key, name, updated_at: new Date().toISOString() }));
    for (let i = 0; i < toSave.length; i += 200) { const [res] = await gw([{ action: "upsert", table: "ls_people", onConflict: "key", payload: toSave.slice(i, i + 200) } as Op]); for (const r of Array.isArray(res) ? res : []) byKey.set(r.key, r); }
    const rows = pal.map((p: any) => {
      const n = fixName(p.medico), k = chave(n);
      const role = ROLE[String(p.papel || "palestrante").toLowerCase()] || String(p.papel || "palestrante").toLowerCase();
      return { key: hash(`${c.id}|${k}|${p.dia || ""}|${p.hora || ""}|${p.tema || ""}|${role}`), person_id: byKey.get(k)?.id, congress_id: c.id, role, talk: (cleanTalk(String(p.tema || "")) || "").slice(0, 400), session: p.sessao ? (cleanTalk(String(p.sessao)) || "").slice(0, 200) : null, day: readDay(p.dia, c.start_date, c.end_date).iso, start_time: p.hora || null, end_time: p.fim || null, source_url: e.link_programacao || null, source_name: n, origin: "ia" };
    }).filter((r: any, i: number) => r.person_id && !blocked.has(chave(fixName(pal[i].medico))));
    const uniq = [...new Map(rows.map((r: any) => [r.key, r])).values()];
    for (let i = 0; i < uniq.length; i += 300) await gw([{ action: "upsert", table: "ls_appearances", onConflict: "key", payload: uniq.slice(i, i + 300) } as Op]);
    // recontagem dos médicos tocados
    const ids = [...new Set(uniq.map((r: any) => r.person_id))];
    const apps: any[] = [];
    for (let i = 0; i < ids.length; i += 80) apps.push(...(await readAll<any>("ls_appearances", "person_id,congress_id", (q) => q.in("person_id", ids.slice(i, i + 80)))));
    const cnt = new Map<string, { a: number; c: Set<string> }>();
    for (const a of apps) { const x = cnt.get(a.person_id) || { a: 0, c: new Set() }; x.a++; x.c.add(a.congress_id); cnt.set(a.person_id, x); }
    for (let i = 0; i < ids.length; i += 100) await gw(ids.slice(i, i + 100).map((id) => ({ action: "update", table: "ls_people", payload: { id, appearance_count: cnt.get(id)?.a || 0, congress_count: cnt.get(id)?.c.size || 0 } } as Op)));
    console.log(`  ${uniq.length} participações de ${people.size} médicos`);
  }
}

(async () => {
  const data = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const only = process.argv[3] ? new Set(process.argv[3].split(",").map(Number)) : null;
  const list = (Array.isArray(data) ? data : [data]).filter((_: any, i: number) => !only || only.has(i));
  if (process.env.DRY) { for (const e of list) { const pool = await readAll<any>("ls_congresses", "id,name,start_date,official_url", (q) => q.eq("area", e.area)); const m = strictMatch(e.congresso, pool); console.log(e.congresso.name, "→", m ? m.name + " " + m.start_date : "NOVO"); } return; }
  for (const e of list) await one(e).catch((err) => console.log("erro:", e?.congresso?.name, err?.message || err));
})();
