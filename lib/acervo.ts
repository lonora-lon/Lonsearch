import { unzipSync, strFromU8 } from "fflate";
import { parseProgram, pdfLines, personKey, type Item } from "./crawler/program";
import { decodeHtml, gradeOk } from "./crawler/readFiles";
import { programTakenBy, staleProgram } from "./crawler/run";
import { sniff } from "./crawler/hunt/net";
import { textOf } from "./crawler/hunt/extract";
import { htmlToLines, hash, notPersonName } from "./crawler/text";
import { provaEdicao } from "./intel/edicao";
import { normalizePersonName } from "./crawler/people";
import { cleanTalk } from "./crawler/cleanTalk";
import { readDay } from "./crawler/progDay";
import { readAll } from "./supa";
import { gw, type Op } from "./gateway";

/**
 * Leitor do acervo da equipe, sem IA: transforma o arquivo que a equipe guardou em uma proposta de grade. Nada entra na base
 * sozinho: a proposta é revisada na tela, linha por linha, e só a versão aprovada é gravada. Motores e robôs não passam por aqui.
 */
export type Linha = { dia: string; hora: string; fim: string; sala: string; sessao: string; tema: string; nome: string; papel: string; clinica: string };
export type Leitura = { linhas: Linha[]; formato: string; aviso: string | null; dias: string[]; lidas: number };
const norm = (s: string) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const PAPEL: [RegExp, string][] = [[/moder/, "moderador"], [/coord/, "coordenador"], [/debat/, "debatedor"], [/presid/, "presidente"], [/secret/, "secretario"], [/convid|palest|speaker|confer|apresent|aula/, "palestrante"]];
const papelDe = (s: string) => PAPEL.find(([r]) => r.test(norm(s)))?.[1] || "palestrante";
const HORA = /(\d{1,2})\s*[:hH]\s*(\d{2})?/;
export const horaDe = (s: string) => { const t = String(s ?? "").trim(); if (/^0?\.\d+$|^0,\d+$/.test(t)) { const m = Math.round(Number(t.replace(",", ".")) * 1440); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; } const m = t.match(HORA); if (!m) return ""; const h = Number(m[1]), n = Number(m[2] || 0); return h < 24 && n < 60 ? `${String(h).padStart(2, "0")}:${String(n).padStart(2, "0")}` : ""; };
const diaDe = (s: string) => { const t = String(s ?? "").trim(); return /^4\d{4}(\.0+)?$/.test(t) ? new Date(Math.round((Number(t) - 25569) * 864e5)).toISOString().slice(0, 10) : t; };
const ent = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, "&");
/** clínica ou hospital impresso ao lado do nome: "Dr. X (Clínica Y)" ou "Dr. X – Hospital Z" */
const CLIN = /\b(cl[ií]nica|hospital|instituto|santa casa|faculdade|universidade|centro|ufp\w|ufr\w|usp|unifesp|unicamp|hc|incor)\b/i;
function separa(nome: string): [string, string] {
  const m = nome.match(/^(.{5,60}?)\s*(?:\(([^)]{3,90})\)|\s[–—-]\s(.{3,90}))\s*$/); if (!m) return [nome.trim(), ""];
  const c = (m[2] || m[3] || "").trim(); return CLIN.test(c) ? [m[1].trim(), c] : [m[1].trim(), ""];
}
/** planilha com cabeçalho: a leitura mais confiável, uma linha por pessoa */
function planilha(buf: Uint8Array): Linha[] {
  const z = unzipSync(buf, { filter: (f) => /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/.test(f.name) && f.originalSize < 40_000_000 });
  const txt = (x: string) => ent([...x.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join("")).replace(/\s+/g, " ").trim();
  const ss = z["xl/sharedStrings.xml"] ? [...strFromU8(z["xl/sharedStrings.xml"]).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => txt(m[1])) : [];
  const col = (r: string) => [...r.replace(/\d+/g, "")].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
  const out: Linha[] = [];
  for (const [n, u] of Object.entries(z)) {
    if (!/worksheets/.test(n)) continue;
    const rows = [...strFromU8(u).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((r) => { const a: string[] = []; for (const c of r[1].matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) { const v = (c[3] || "").match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? ""; a[col(c[1])] = /t="s"/.test(c[2]) ? ss[Number(v)] || "" : /t="inlineStr"/.test(c[2]) ? txt(c[3] || "") : ent(v); } return a; });
    const H: Record<keyof Linha, RegExp> = { dia: /^(dia|data)\b/, hora: /^(hora|horario|inicio)/, fim: /^(fim|termino)/, sala: /^(sala|auditorio|local)/, sessao: /^(sessao|mesa|modulo|bloco|painel|simposio)/, tema: /^(tema|titulo|palestra|aula|assunto|atividade)/, nome: /^(nome|palestrante|medico|convidado|participante|speaker)/, papel: /^(papel|funcao|cargo)/, clinica: /^(clinica|instituicao|hospital|afiliacao)/ };
    const hi = rows.slice(0, 30).findIndex((r) => { const t = r.map((x) => norm(x || "")); return t.some((x) => H.tema.test(x)) && t.some((x) => H.nome.test(x)); }); if (hi < 0) continue;
    const head = rows[hi].map((x) => norm(x || "")), at = Object.fromEntries((Object.keys(H) as (keyof Linha)[]).map((k) => [k, head.findIndex((x) => H[k].test(x || ""))])) as Record<keyof Linha, number>;
    let d = "", s = "", sl = ""; // célula mesclada: vale a de cima
    for (const r of rows.slice(hi + 1)) {
      const g = (k: keyof Linha) => (at[k] >= 0 ? String(r[at[k]] || "").trim() : "");
      d = diaDe(g("dia")) || d; s = g("sessao") || s; sl = g("sala") || sl; if (!g("nome") || !g("tema")) continue;
      const hr = g("hora"), par = hr.split(/\s*(?:[–—-]|às|as|a)\s*(?=\d)/);
      for (const nm of g("nome").split(/\s*[;/\n]\s*|\s+e\s+(?=Dr)/).filter(Boolean)) { const [n1, c1] = separa(nm); out.push({ dia: d, hora: horaDe(par[0] || hr), fim: horaDe(g("fim") || par[1] || ""), sala: sl, sessao: s, tema: g("tema"), nome: n1, papel: papelDe(g("papel")), clinica: g("clinica") || c1 }); }
    }
  }
  return out;
}
export async function lerArquivo(buf: Uint8Array, mime: string, nome: string): Promise<Leitura> {
  const kind = sniff(buf, mime, nome) || (/csv|text/.test(mime) ? "csv" : null);
  if (kind === "png" || kind === "jpg" || kind === "webp") return { linhas: [], formato: "imagem", dias: [], lidas: 0, aviso: "Foto não tem texto para ler. Transcreva numa planilha com as colunas Dia, Hora, Sessão, Tema, Nome e Papel e envie de novo." };
  let linhas: Linha[] = [], dias: string[] = [], q = 100;
  if (kind === "xlsx") linhas = planilha(buf);
  if (!linhas.length) {
    const ls = kind === "pdf" ? await pdfLines(buf.slice().buffer as ArrayBuffer) : kind === "html" ? htmlToLines(decodeHtml(buf.slice().buffer as ArrayBuffer)) : kind === "csv" ? decodeHtml(buf.slice().buffer as ArrayBuffer).split(/\r?\n/).map((x) => x.trim()).filter(Boolean) : (await textOf(kind || "", buf)).text.split("\n").filter(Boolean);
    const p = parseProgram(ls); dias = p.days; q = p.quality;
    const ruim = gradeOk(p);
    // a clínica impressa fica na linha original, ao lado do nome
    const clin = (n: string) => { const l = ls.find((x) => x.includes(n)); const [, c] = l ? separa(l.slice(l.indexOf(n))) : ["", ""]; return c; };
    linhas = p.items.filter((i) => !i.pause).flatMap((i: Item) => i.speakers.map((s) => ({ dia: i.day || "", hora: i.start || "", fim: i.end || "", sala: "", sessao: i.session || "", tema: i.title, nome: s.name, papel: papelDe(s.role || ""), clinica: clin(s.name) })));
    return { linhas: linhas.slice(0, 3000), formato: kind || "texto", dias, lidas: ls.length, aviso: ruim ? `Leitura com ressalva: ${ruim}. Confira linha por linha.` : q < 80 ? `Leitura ${q}% segura. Confira os pontos marcados.` : null };
  }
  return { linhas: linhas.slice(0, 3000), formato: "planilha", dias: [...new Set(linhas.map((l) => l.dia).filter(Boolean))], lidas: linhas.length, aviso: null };
}
const cut = (s: unknown, n: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
/** grava a grade já revisada pela equipe; só em congresso sem grade lida (nunca troca o que existe) */
export async function gravarGrade(congressId: string, linhas: Linha[], fonte: string, token?: string): Promise<{ ok: boolean; error?: string; gravadas?: number; pessoas?: number; ignoradas?: number }> {
  const c = (await readAll<any>("ls_congresses", "id,name,start_date,end_date,raw,program_status", (q) => q.eq("id", congressId)))[0];
  if (!c) return { ok: false, error: "Congresso não encontrado." };
  const ja = (await readAll<any>("ls_appearances", "id", (q) => q.eq("congress_id", congressId))).length;
  if (ja >= 20) return { ok: false, error: `${c.name} já tem ${ja} participações lidas. A leitura do acervo só preenche congresso sem grade.` };
  const dias = [...new Set(linhas.map((l) => cut(l.dia, 40)).filter(Boolean))];
  if (staleProgram(dias, c.start_date, c.end_date)) return { ok: false, error: "Os dias do arquivo não batem com a data deste congresso: parece ser a programação de outra edição." };
  // Padrão de verificação: link de quem publicou e prova de que é desta edição, antes de qualquer gravação
  const link = fonte.match(/https?:\/\/\S+/)?.[0] || (/\/ls-programas\//.test(c.program_url || "") ? null : c.program_url) || c.official_url || null;
  if (!link) return { ok: false, error: "Falta o link de onde esta programação veio. Escreva o endereço na fonte e aprove de novo." };
  const semProva = provaEdicao(c, { source_url: link, days: dias, text: dias.join("\n") });
  if (semProva) return { ok: false, error: `Barrada na verificação: ${semProva}.` };
  const ok = linhas.map((l) => ({ ...l, nome: normalizePersonName(cut(l.nome, 120)), tema: cleanTalk(cut(l.tema, 400)) || "", sessao: cleanTalk(cut(l.sessao, 200)) || "" })).filter((l) => l.tema.length >= 4 && personKey(l.nome).includes("-") && !notPersonName(l.nome));
  if (ok.length < 6) return { ok: false, error: "Menos de 6 linhas com tema e nome completos: nada foi gravado." };
  const h = hash(JSON.stringify(ok.map((l) => [l.dia, l.hora, l.tema, l.nome])));
  if (await programTakenBy(h, congressId)) return { ok: false, error: "Esta mesma grade já está em outro congresso." };
  const run = (ops: Op[]) => gw(ops, token);
  const nomes = new Map<string, string>(); for (const l of ok) { const k = personKey(l.nome); if (!nomes.has(k) || l.nome.length > nomes.get(k)!.length) nomes.set(k, l.nome); }
  const keys = [...nomes.keys()], ex: any[] = []; for (let i = 0; i < keys.length; i += 80) ex.push(...(await readAll<any>("ls_people", "id,key,name,opt_out,merged_into", (q) => q.in("key", keys.slice(i, i + 80)))));
  const dst = [...new Set(ex.map((p) => p.merged_into).filter(Boolean))] as string[], fora = new Set(ex.filter((p) => p.opt_out).map((p) => p.key)); // exclusão pedida (LGPD): não volta
  for (let i = 0; i < dst.length; i += 80) for (const d of await readAll<any>("ls_people", "id,opt_out", (q) => q.in("id", dst.slice(i, i + 80)))) if (d.opt_out) for (const p of ex) if (p.merged_into === d.id) fora.add(p.key);
  const id = new Map<string, string>(ex.map((p) => [p.key, p.merged_into || p.id]));
  const novos = [...nomes].filter(([k]) => !id.has(k)).map(([key, name]) => ({ key, name, updated_at: new Date().toISOString() }));
  for (let i = 0; i < novos.length; i += 200) { const [r] = await run([{ action: "upsert", table: "ls_people", onConflict: "key", payload: novos.slice(i, i + 200) }]); if (!Array.isArray(r)) return { ok: false, error: "A base recusou os nomes. Nada foi publicado." }; for (const x of r) id.set(x.key, x.id); }
  const rows = ok.filter((l) => !fora.has(personKey(l.nome))).map((l) => ({ key: hash(`${congressId}|${personKey(l.nome)}|${l.dia}|${l.hora}|${l.tema}|${l.papel}`), person_id: id.get(personKey(l.nome)), congress_id: congressId, role: papelDe(l.papel), talk: l.tema, session: l.sessao || null, day: readDay(l.dia, c.start_date, c.end_date).iso, start_time: horaDe(l.hora) || null, end_time: horaDe(l.fim) || null, origin: "ia", source_url: link, affil: cut(l.clinica, 160) || null })).filter((r) => r.person_id);
  const uniq = [...new Map(rows.map((r) => [r.key, r])).values()], prova = `dias do arquivo: ${dias.slice(0, 4).join(", ") || "no endereço"}`;
  await run([{ action: "update", table: "ls_congresses", payload: { id: congressId, raw: { ...(c.raw || {}), prova_edicao: prova } } }]);
  for (let i = 0; i < uniq.length; i += 300) { const [r] = await run([{ action: "upsert", table: "ls_appearances", onConflict: "key", payload: uniq.slice(i, i + 300) }]); if (r?.error) return { ok: false, error: `A gravação parou na linha ${i + 1}: tente aprovar de novo, o que já entrou não se repete.` }; }
  const pids = [...new Set(uniq.map((r) => r.person_id as string))], ap: any[] = []; for (let i = 0; i < pids.length; i += 80) ap.push(...(await readAll<any>("ls_appearances", "person_id,congress_id", (q) => q.in("person_id", pids.slice(i, i + 80)))));
  const n = new Map<string, { a: number; c: Set<string> }>(); for (const a of ap) { const x = n.get(a.person_id) || { a: 0, c: new Set<string>() }; x.a++; x.c.add(a.congress_id); n.set(a.person_id, x); }
  for (let i = 0; i < pids.length; i += 100) await run(pids.slice(i, i + 100).map((p) => ({ action: "update", table: "ls_people", payload: { id: p, appearance_count: n.get(p)?.a || 0, congress_count: n.get(p)?.c.size || 0 } })));
  const og = Array.isArray(c.raw?.origins) ? c.raw.origins : [], now = new Date().toISOString();
  await run([{ action: "update", table: "ls_congresses", payload: { id: congressId, program_status: "encontrada", program_checked_at: now, raw: { ...(c.raw || {}), prova_edicao: prova, manual_program: true, program_hash: h, origins: [...og, { s: `Acervo da equipe · ${cut(fonte, 120)}`, u: null }] } } }]);
  return { ok: true, gravadas: uniq.length, pessoas: pids.length, ignoradas: linhas.length - uniq.length };
}
