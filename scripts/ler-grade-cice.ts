/**
 * Leitor da programação do CICE (página de impressão do próprio congresso, guardada na pasta pública ls-programas).
 * Formato fixo: "Sessão N. HH:MM - HH:MM - Título" · "Coordenador/Moderador: NOME, País; …" · "HH:MM - HH:MM - Aula<TAB>NOME,País".
 * Tema livre: a página lista autores, não quem apresenta → fica fora (a Lonora não afirma quem palestrou sem a fonte dizer).
 *   DRY=1 npx tsx scripts/ler-grade-cice.ts <congress_id> <url do arquivo>
 */
import { gw, gw1 } from "../lib/gateway";
import { readAll, SUPABASE_URL } from "../lib/supa";
import { hash } from "../lib/crawler/text";
import { savePeople } from "../lib/crawler/run";
import { writeFileSync } from "node:fs";

const clean = (s: string) => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/[\u2060\u200b]/g, "");
const people = (s: string) => clean(s).split(/;|\s&\s/).map((x) => x.replace(/^\s*\(|\)\s*$/g, "").replace(/,\s*[A-Za-zÀ-ú .]+$/, "").replace(/\s+/g, " ").trim()).filter((x) => /\S+\s+\S+/.test(x)).map(cap);
/** NOME TODO EM MAIÚSCULAS → Nome em caixa certa */
const cap = (n: string) => n.toLocaleLowerCase("pt-BR").split(" ").map((w, i) => (i && /^(de|da|do|das|dos|e|di|del|von|van)$/.test(w) ? w : w.charAt(0).toLocaleUpperCase("pt-BR") + w.slice(1))).join(" ");

async function main() {
  const [cid, url] = process.argv.slice(2);
  if (!url.startsWith(`${SUPABASE_URL}/storage/v1/object/public/ls-programas/`)) throw new Error("só arquivo da pasta pública da Lonora");
  const html = new TextDecoder("windows-1252").decode(await (await fetch(url)).arrayBuffer()); // supabase storage
  const lines = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<br[^>]*>|<\/(p|div|tr|td|li|h\d)>/gi, "\n").replace(/<[^>]+>/g, "").split("\n").map((x) => clean(x).replace(/ +/g, " ").trim()).filter(Boolean);
  let room = "", day = "", sess = "", sStart = "", sEnd = "", free = false; const items: any[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]; let m: RegExpMatchArray | null;
    if ((m = l.match(/^(\d\d)\/(\d\d)\/(20\d\d) - /))) { day = `${m[3]}-${m[2]}-${m[1]}`; room = (lines[i - 1] || "").replace(/\s+/g, " "); sess = ""; continue; }
    if ((m = l.match(/^Sess[aã]o\s+([A-Z]*)\s*\d+\.\s*(\d\d:\d\d) - (\d\d:\d\d) - (.+)$/))) { free = m[1] === "TL"; sStart = m[2]; sEnd = m[3]; sess = m[4].trim(); continue; }
    if (!day || !sess) continue;
    if ((m = l.match(/^(Coordenador(?: Geral)?|Facilitador|Moderador(?:es)?|Painel de Especialistas|Presidente):\s*(.+)$/))) {
      const role = /^Coord|^Presid/.test(m[1]) ? "coordenador" : /^Painel/.test(m[1]) ? "debatedor" : "moderador";
      items.push({ day, start: sStart, end: sEnd, title: sess, session: `${sess} · ${room}`, speakers: people(m[2]).map((name) => ({ name, role })) }); continue;
    }
    if ((m = l.match(/^(\d\d:\d\d) - (\d\d:\d\d) - (.+)$/))) {
      if (free || /^(Discuss|Coffee|Almo|Abertura|Encerramento|Intervalo)/i.test(m[3])) continue;
      let [title, sp] = m[3].split("\t").map((x) => x.trim());
      if (!sp) { const e = title.match(/^(.*?)\s*\(([^()]*,\s*(?:Brasil|[A-ZÀ-Ú][a-zà-ú]+(?: [A-Za-zà-ú]+)*))\)\s*$/); if (e && /[A-ZÀ-Ú]{3,}|&/.test(e[2])) { title = e[1]; sp = e[2]; } }
      const nx = lines[i + 1] || ""; if (!sp && /^\(.+,\s*[A-Za-zÀ-ú ]+\)$/.test(nx)) { sp = nx; i++; }
      if (sp && /, [A-Za-zÀ-ú]+, /.test(sp)) sp = sp.replace(/,\s*(Brasil|Itália|China|EUA|Portugal|Espanha|Alemanha|França),\s*/g, ", $1; ");
      const who = sp ? people(sp) : [];
      items.push({ day, start: m[1], end: m[2], title: title.replace(/\s+/g, " "), session: `${sess} · ${room}`, speakers: who.map((name) => ({ name, role: "palestrante" })) });
    }
  }
  const aulas = items.filter((x) => x.speakers.some((s: any) => s.role === "palestrante"));
  console.log(`${items.length} linhas · ${aulas.length} aulas com palestrante · ${new Set(aulas.flatMap((x) => x.speakers.map((s: any) => s.name))).size} palestrantes · sem nome: ${items.filter((x) => !x.speakers.length).length}`);
  if (process.env.DRY === "1") { for (const x of items.slice(0, 400)) console.log(`${x.day.slice(5)} ${x.start}-${x.end} [${x.speakers[0]?.role || "—"}] ${x.title.slice(0, 80)} » ${x.speakers.map((s: any) => s.name).join(" | ").slice(0, 160)}`); return; }
  const old = await readAll<any>("ls_appearances", "*", (q: any) => q.eq("congress_id", cid));
  writeFileSync(process.env.BACKUP || `/tmp/grade-${cid}.json`, JSON.stringify(old));
  await gw([{ action: "remove", table: "ls_appearances", match: "congress_id", payload: { congress_id: cid } }]);
  const real = items.filter((x) => x.speakers.length), now = new Date().toISOString(), h = hash(JSON.stringify(real));
  await savePeople(cid, real as any);
  await gw1({ action: "upsert", table: "ls_programs", onConflict: "congress_id", payload: { congress_id: cid, url, format: "html", items: real, days: [...new Set(real.map((x) => x.day))], item_count: real.length, raw_text: lines.join("\n").slice(0, 60000), hash: h, quality: 95, fetched_at: now } });
  const c = (await readAll<any>("ls_congresses", "id,raw", (q: any) => q.eq("id", cid)))[0];
  await gw1({ action: "update", table: "ls_congresses", payload: { id: cid, program_status: "encontrada", program_url: url, program_checked_at: now, raw: { ...(c?.raw || {}), files_read_at: now, program_hash: h } } });
  console.log(`gravado (${old.length} linhas antigas guardadas em ${process.env.BACKUP || "/tmp"})`);
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
