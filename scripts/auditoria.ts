// Portões automáticos do protocolo (docs/PROTOCOLO-QA.md). Uso: npx tsx scripts/auditoria.ts [--local|--prod]
// Sai com código 1 se algum item S0/S1 falhar. Não grava nada em lugar nenhum.
import { defeitoLinha, defeitosDaLeitura, limpo } from "../lib/intel/leituraBoa";
import { mesmoNome } from "../lib/crawler/quemE";
import { naoAula } from "../lib/intel/naoAula";
import { junkEventName } from "../lib/crawler/text";
import { FERRAMENTA } from "../lib/intel/estadoProg";
import { provaEdicao, outraEdicao, aulaBarrada, outroEvento } from "../lib/intel/edicao";
import { spawnSync } from "node:child_process";
import { execSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { FAMILY_IDS } from "../lib/intel/escopo";
import { FAMILIES as FF } from "../components/lonora";
import { join } from "node:path";

type Sev = "S0" | "S1" | "S2" | "S3";
const results: { id: string; sev: Sev; ok: boolean; msg: string; pending?: boolean }[] = [];
const add = (id: string, sev: Sev, ok: boolean, msg: string, pending = false) => results.push({ id, sev, ok, msg, pending });
const sh = (cmd: string) => { try { return { ok: true, out: execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64e6 }) }; } catch (e: any) { return { ok: false, out: String(e.stdout || "") + String(e.stderr || "") }; } };
const mode = process.argv.includes("--prod") ? "prod" : process.argv.includes("--local") ? "local" : "all";
const PROD = process.env.AUDIT_URL || "https://lonora-dun.vercel.app";

function files(dir: string, ext = /\.(ts|tsx)$/): string[] {
  const out: string[] = [];
  for (const f of readdirSync(dir)) {
    if (["node_modules", ".next", ".git"].includes(f)) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...files(p, ext)); else if (ext.test(f)) out.push(p);
  }
  return out;
}
const SRC = process.env.A6_ONLY ? [process.env.A6_ONLY] : [...files("app"), ...files("components"), ...files("lib"), ...files("worker"), ...files("scripts").filter((f) => !/\/_|auditoria\.ts$/.test(f)), "middleware.ts"];
const read = (f: string) => readFileSync(f, "utf8");
const grep = (re: RegExp, list = SRC, skip?: RegExp) => {
  const hits: string[] = [];
  for (const f of list) read(f).split("\n").forEach((l, i) => { if (re.test(l) && !(skip && skip.test(l))) hits.push(`${f}:${i + 1}: ${l.trim().slice(0, 140)}`); });
  return hits;
};

async function local() {
  if (!process.argv.includes("--so-regras")) await heavy();
  rules();
}
async function heavy() {
  // A1 tipos
  const t1 = sh("npx tsc --noEmit -p .");
  add("A1 tipos", "S1", t1.ok, t1.ok ? "sem erro" : t1.out.split("\n").slice(0, 8).join(" | "));
  const t2 = sh("npx tsc --noEmit -p . --strictNullChecks");
  const nErr = (t2.out.match(/error TS/g) || []).length;
  add("A1 tipos (nulos)", "S2", nErr === 0, nErr ? `${nErr} possíveis nulos: ${t2.out.split("\n").filter((l) => /error TS/.test(l)).slice(0, 5).join(" | ")}` : "sem erro");
  // A2 sobras
  const t3 = sh("npx tsc --noEmit -p . --noUnusedLocals");
  const unused = t3.out.split("\n").filter((l) => /TS6133|TS6192/.test(l));
  add("A2 código sobrando", "S3", unused.length === 0, unused.length ? `${unused.length}: ${unused.slice(0, 4).join(" | ")}` : "nada");
  // A3 build
  if (!process.argv.includes("--sem-build")) {
    const b = sh("npx next build");
    add("A3 build", "S0", b.ok && !/Failed to compile/.test(b.out), b.ok ? "ok" : b.out.split("\n").filter((l) => /error|Error/.test(l)).slice(0, 6).join(" | "));
  }
  // A4 dependências
  const au = sh("npm audit --omit=dev --json");
  try {
    const j = JSON.parse(au.out);
    const ALLOW = new Set(["postcss", "next"]); // postcss dentro do next: só usado na compilação, sem CSS de terceiros
    const bad = Object.entries<any>(j.vulnerabilities || {}).filter(([n, v]) => ["high", "critical"].includes(v.severity) && !ALLOW.has(n)).map(([n, v]) => `${n} (${v.severity})`);
    add("A4 dependências", "S1", bad.length === 0, bad.length ? bad.join(", ") : "sem alto/crítico fora das exceções");
  } catch { add("A4 dependências", "S1", false, "npm audit não respondeu"); }
  /* A5 */ secrets();
}
function secrets() {
  // A5 segredos
  const tracked = sh("git ls-files").out.split("\n").filter(Boolean).filter((f) => !/package-lock|\.png$|\.jpg$|\.pdf$/.test(f));
  const SECRET = /(service_role"?\s*[:=]|eyJ[\w-]{10,}\.eyJ[\w-]*cm9sZSI6InNlcnZpY2Vfcm9sZS[\w-]*|\bsk-[A-Za-z0-9]{20,}|safena-aorta-\d+|BEGIN (RSA|PRIVATE) KEY|LS_SECRET=\S{8,})/;
  const sec: string[] = [];
  for (const f of tracked) { try { read(f).split("\n").forEach((l, i) => { if (SECRET.test(l) && !/auditoria\.ts|PROTOCOLO/.test(f)) sec.push(`${f}:${i + 1}`); }); } catch {} }
  const hist = sh("git log -p --all").out;
  // o próprio auditoria.ts contém os padrões procurados: ignora os trechos de diff desse arquivo
  const histClean = hist.split(/^diff --git /m).filter((ch) => !/^a\/scripts\/auditoria\.ts /.test(ch)).join("\n");
  const histHit = /safena-aorta-\d{3,}|cm9sZSI6InNlcnZpY2Vfcm9sZS|\bsk-[A-Za-z0-9]{20,}/.test(histClean);
  add("A5 segredos", "S0", !sec.length && !histHit, sec.length || histHit ? `encontrados: ${sec.slice(0, 5).join(", ")}${histHit ? " · no histórico do git" : ""}` : "nenhum");
}
function rules() {
  // A6 regex /g em .test: para cada `x.test(`, acha a declaração mais próxima de `x` acima; se for regex com g → erro
  const gHits: string[] = [];
  const exported = new Set<string>();
  for (const f of SRC) for (const m of read(f).matchAll(/export\s+const\s+([A-Za-z_]\w*)\s*=\s*\/(?:\\.|[^/\n])+\/([a-z]*)/g)) if (m[2].includes("g")) exported.add(m[1]);
  const isG = (l: string, n: string) => new RegExp(`(?:const|let|var)\\s+${n}\\s*=\\s*(\\/(?:\\\\.|[^/\\n])+\\/[a-z]*g|new RegExp\\([^;]*,\\s*["'\`][a-z]*g)`).test(l);
  const declares = (l: string, n: string) => new RegExp(`(?:const|let|var)\\s+${n}\\b|[\\[(,{]\\s*${n}\\s*[,\\]):}=]|\\(\\s*${n}\\s*\\)\\s*=>|import[^;]*\\b${n}\\b`).test(l);
  for (const f of SRC) {
    const lines = read(f).split("\n");
    lines.forEach((l, i) => {
      for (const m of l.matchAll(/(?:^|[^.\w])([A-Za-z_]\w*)\.test\(/g)) {
        const n = m[1];
        let hit = false;
        for (let k = i; k >= 0; k--) {
          const src = k === i ? l.slice(0, m.index) : lines[k];
          if (isG(src, n)) { hit = true; break; }
          if (declares(src, n)) { hit = exported.has(n) && /import/.test(src); break; }
        }
        if (hit) gHits.push(`${f}:${i + 1}: ${l.trim().slice(0, 120)}`);
      }
    });
  }
  add("A6 regex /g em .test", "S1", gHits.length === 0, gHits.length ? gHits.slice(0, 5).join(" | ") : "ok");
  // A7 hoje em UTC
  const utc = grep(/new Date\(\)\.toISOString\(\)\.slice\(0, ?10\)/, SRC, /worker\/|AUDIT-OK/);
  add("A7 hoje em UTC", "S2", utc.length === 0, utc.length ? utc.slice(0, 5).join(" | ") : "ok");
  // A8 links
  const hrefs = grep(/href=\{(?!safeHref\(|`#|"#|downloadUrl\(|`\/|"\/|`mailto)/, files("components"));
  add("A8 links sem safeHref", "S1", hrefs.length === 0, hrefs.length ? hrefs.slice(0, 6).join(" | ") : "ok");
  // A9 injeção
  const inj = grep(/dangerouslySetInnerHTML|\beval\(|new Function\(/);
  add("A9 HTML/código injetado", "S0", inj.length === 0, inj.length ? inj.join(" | ") : "ok");
  // A10 rede
  const ALLOWED_FETCH = /safeFetch|signedUrl|commoncrawl|GATEWAY|\/api\/|fetch\(url, \{ \.\.\.init|location\.|supabase|getJson|ACTIONS_ID_TOKEN|archive\.org/;
  const fetches = grep(/\bfetch\(/, [...files("lib/crawler"), ...files("worker")], ALLOWED_FETCH);
  const follow = grep(/redirect:\s*"follow"/, files("lib"));
  add("A10 rede sem proteção", "S1", !fetches.length && !follow.length, [...fetches, ...follow].slice(0, 6).join(" | ") || "ok");
  // A19 Guardião: contas com resposta conhecida, relações que valem para qualquer dado e nenhuma conta refeita fora do lugar
  { const g = spawnSync("npx", ["tsx", "scripts/guardiao/regras.ts"], { encoding: "utf8" }); add("A19 Guardião · regras", "S0", g.status === 0, (g.stdout || g.stderr || "").trim().split("\n").slice(-1)[0].slice(0, 300)); }
  // A11 .in sem lote
  const ins = grep(/\.in\("[a-z_]+",\s*(?![^)]*slice\()/, SRC, /AUDIT-OK|pairs\.map|ids\)|TARGET/);
  add("A11 .in() sem lote", "S2", ins.length === 0, ins.length ? ins.slice(0, 5).join(" | ") : "ok");
  // A12 rotas
  const mw = read("middleware.ts");
  const openLine = mw.split("\n").find((l) => /NextResponse\.next\(\)/.test(l) && /startsWith/.test(l)) || "";
  const publicRoutes = [...openLine.matchAll(/startsWith\("(\/[^"]+)"\)/g)].map((m) => m[1]);
  const apiRoutes = readdirSync("app/api").map((d) => `/api/${d}`);
  const exposed = apiRoutes.filter((r) => publicRoutes.some((p) => r.startsWith(p)));
  const expected = new Set(["/api/login", "/api/cron", "/api/titular"]);
  const unexpected = exposed.filter((r) => !expected.has(r));
  add("A12 rotas públicas", "S0", unexpected.length === 0, `públicas: ${exposed.join(", ")}${unexpected.length ? ` · INESPERADAS: ${unexpected.join(", ")}` : ""}`);
  // A13 CSV
  const csv = grep(/text\/csv|\.csv["`]/, files("components"), /exportCsv|function exportCsv|a\.download|createObjectURL/);
  add("A13 CSV fora do exportCsv", "S1", csv.length === 0, csv.length ? csv.join(" | ") : "ok");
  // A15 peneira de itens de edital: motor, telas e gateway usam o MESMO arquivo
  const same = read("lib/intel/itens-fora.json") === read("supabase/functions/ls-gateway/itens-fora.json") && read("lib/intel/daTela.ts") === read("supabase/functions/ls-gateway/daTela.ts");
  add("A15 peneira de itens igual no gateway", "S1", same, same ? "ok" : "lib/intel/itens-fora.json ou daTela.ts mudou: copie para supabase/functions/ls-gateway e publique o gateway");
  // A17 escopo do contrato igual às linhas das telas · A18 navegador nunca recebe a chave nem fala direto com o banco
  const dif = [...new Set([...Object.keys(FAMILY_IDS), ...Object.keys(FF)])].filter((a) => [...(FAMILY_IDS[a] || [])].sort().join() !== ((FF as any)[a] || []).map((f: any) => f.id).sort().join());
  add("A17 escopo do contrato = linhas das telas", "S0", !dif.length, dif.length ? `diferente em ${dif.join(", ")}` : "ok");
  add("A18 chave do banco fora do navegador", "S0", !existsSync("app/api/readkey") && /if \(BROWSER\)/.test(read("lib/supa.ts")), "a leitura das telas passa por /api/dados");
  // A16 código interno de motor na tela
  const codes = grep(/>[^<{]*\bM\d\d[a-z]?\b[^<{]*</, files("components"));
  add("A16 código interno de motor na tela", "S2", codes.length === 0, codes.length ? codes.slice(0, 4).join(" | ") : "ok");
  // A14 promessas soltas mais comuns
  const loose = grep(/forEach\(async/);
  add("A14 forEach(async)", "S1", loose.length === 0, loose.length ? loose.join(" | ") : "ok");
}

async function prod() {
  const get = (p: string, init: RequestInit = {}) => fetch(PROD + p, { redirect: "manual", ...init });
  try {
    const r = await get("/");
    add("P1 painel exige login", "S0", r.status === 307 || r.status === 302, `GET / → ${r.status} ${r.headers.get("location") || ""}`);
    for (const p of ["/api/admin", "/api/run", "/api/clients", "/api/saved"]) {
      const x = await get(p, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      add(`P2 ${p} exige login`, "S0", x.status === 401, `→ ${x.status}`);
    }
    const cr = await get("/api/cron", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ area: "vascular", token: "x.y" }) });
    add("P2 /api/cron exige token assinado", "S0", cr.status === 401, `→ ${cr.status}`);
    const cs = await get("/api/admin", { method: "POST", headers: { "content-type": "application/json", origin: "https://ataque.exemplo.com" }, body: "{}" });
    add("P2 CSRF bloqueado", "S1", cs.status === 403, `POST de outro site → ${cs.status}`);
    const lg = await get("/login");
    const h = lg.headers;
    const need: [string, (v: string | null) => boolean][] = [
      ["strict-transport-security", (v) => !!v && /max-age=\d{7,}/.test(v)],
      ["x-frame-options", (v) => !!v && /deny|sameorigin/i.test(v)],
      ["x-content-type-options", (v) => v === "nosniff"],
      ["referrer-policy", (v) => !!v],
      ["permissions-policy", (v) => !!v],
      ["content-security-policy", (v) => !!v && /frame-ancestors/.test(v)],
    ];
    const miss = need.filter(([k, ok]) => !ok(h.get(k))).map(([k]) => k);
    add("P3 cabeçalhos de segurança", "S1", miss.length === 0, miss.length ? `faltando: ${miss.join(", ")}` : "todos presentes");
    const pv = await get("/privacidade");
    add("P4 /privacidade pública", "S1", pv.status === 200, `→ ${pv.status}`);
  } catch (e: any) { add("P produção", "S0", false, `site não respondeu: ${e?.message || e}`); }
  // banco com a chave pública
  const { SUPABASE_URL, SUPABASE_ANON } = await import("../lib/supa");
  const q = async (t: string, sel = "*") => { const r = await fetch(`${SUPABASE_URL}/rest/v1/${t}?select=${sel}&limit=1`, { headers: { apikey: SUPABASE_ANON, authorization: `Bearer ${SUPABASE_ANON}` } }); return r.ok ? ((await r.json()) as any[]) : []; };
  add("P5 ls_private fechado", "S0", (await q("ls_private")).length === 0, "leitura pública devolve vazio");
  const leak: string[] = [];
  for (const t of ["ls_people", "ls_appearances", "ls_programs", "ls_people_pairs", "ls_congresses", "lo_sus_production", "lo_purchases", "lo_works", "lo_capacity", "lo_staff", "lo_trials", "lo_signals", "lo_pulse", "lo_digests", "lo_orgs", "lo_users", "lo_saved"]) if ((await q(t, "*")).length) leak.push(t);
  add("P6 dados pessoais fechados", "S0", leak.length === 0, leak.length ? `legíveis sem login: ${leak.join(", ")}` : "fechados", leak.length > 0);
  const gw = read("supabase/functions/ls-gateway/index.ts");
  const openTicket = /action === "cron_ticket"/.test(gw) && !/cron_issued|pg_net|x-ls-cron/.test(gw);
  add("P7 token de robô público", "S0", !openTicket, openTicket ? "cron_ticket emite token de escrita para qualquer um" : "fechado", openTicket);
}

async function data() {
  const { readAll } = await import("../lib/supa");
  const cs = await readAll<any>("ls_congresses", "id,area,name,start_date,end_date,state,country,status");
  if (!cs.length) { add("D0 leitura dos dados", "S1", false, "nenhum congresso lido — rode com LS_SECRET (.env.local) para a auditoria ter a chave de leitura"); return; }
  const live = cs.filter((c) => c.status !== "descartado");
  const UF = /^(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/;
  const days = (c: any) => (Date.parse(c.end_date || c.start_date) - Date.parse(c.start_date)) / 864e5;
  const chk = (id: string, sev: Sev, list: any[], label: string) => add(id, sev, list.length === 0, list.length ? `${list.length}: ${list.slice(0, 4).map((c) => `${c.area}/${c.name?.slice(0, 50)}`).join(" · ")}` : label);
  chk("D1 fim ≥ início", "S1", live.filter((c) => c.end_date && c.end_date < c.start_date), "ok");
  chk("D2 desde 2021", "S2", live.filter((c) => c.start_date && c.start_date < "2021-01-01"), "ok");
  chk("D3 duração > 10 dias", "S2", live.filter((c) => c.start_date && days(c) > 10), "ok");
  chk("D4 UF válida", "S2", live.filter((c) => c.state && !UF.test(c.state)), "ok");
  chk("D5 só Brasil", "S1", live.filter((c) => c.country && !/^(brasil|brazil)$/i.test(c.country)), "ok");
  chk("D6 sem cursos", "S2", live.filter((c) => /capacita|aperfei|especializa[cç][aã]o|p[oó]s.?gradua|\bcurso\b|webinar|\blive\b|ciclo (remoto )?de palestras/i.test(c.name) && !/congress|simp[oó]sio|jornada|encontro/i.test(c.name)), "ok");
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\d+|[ºª°]|\b[ivxlc]+\b/g, " ").replace(/\s+/g, " ").trim();
  const dup: any[] = [];
  const byArea = new Map<string, any[]>(); for (const c of live) { const l = byArea.get(c.area) || []; l.push(c); byArea.set(c.area, l); }
  for (const l of byArea.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i], b = l[j];
    if (!a.start_date || !b.start_date || Math.abs(Date.parse(a.start_date) - Date.parse(b.start_date)) > 2 * 864e5) continue;
    if (norm(a.name) === norm(b.name)) dup.push(a);
  }
  chk("D7 duplicatas", "S1", dup, "ok");
  // D13 a mesma programação gravada em dois congressos (já aconteceu: Brasil Central 2024 × 2025 e Niterói × UROONCO)
  const vivos = new Map(live.map((c) => [c.id, c])), grade = new Map<string, Set<string>>();
  for (const a of await readAll<any>("ls_appearances", "congress_id,person_id,talk")) if ((a.talk || "").length > 17 && vivos.has(a.congress_id)) { const s = grade.get(a.congress_id) || new Set<string>(); s.add(`${a.person_id}|${a.talk.toLowerCase().replace(/[^a-z0-9]/g, "")}`); grade.set(a.congress_id, s); }
  const mesma: any[] = [], gs = [...grade]; for (let i = 0; i < gs.length; i++) for (let j = i + 1; j < gs.length; j++) { const [m, M] = gs[i][1].size < gs[j][1].size ? [gs[i][1], gs[j][1]] : [gs[j][1], gs[i][1]]; if (m.size < 5) continue; let n = 0; for (const k of m) if (M.has(k)) n++; if (n / m.size > 0.3) mesma.push(vivos.get(gs[i][0]), vivos.get(gs[j][0])); }
  chk("D13 mesma programação em dois congressos", "S0", mesma, "ok");
  // D14 todo congresso com link de quem publicou · D15 link da programação com o ano de outra edição
  const lk = await readAll<any>("ls_congresses", "id,program_url,official_url,ticket_url,raw"), pub = (u: any) => typeof u === "string" && /^https?:/.test(u) && !/supabase\.co/.test(u);
  chk("D14 todo congresso com link da fonte", "S1", lk.filter((c) => vivos.has(c.id) && ![c.program_url, c.official_url, c.ticket_url, ...(c.raw?.origins || []).map((o: any) => o.u)].some(pub)).map((c) => vivos.get(c.id)), "ok");
  chk("D15 programação com link de outra edição", "S1", lk.filter((c) => { const v = vivos.get(c.id), y = [...String(c.program_url || "").matchAll(/(?<!\d)(20[12]\d)(?!\d)/g)].map((m) => m[1]); return v?.start_date && grade.has(c.id) && y.length && !y.includes(v.start_date.slice(0, 4)); }).map((c) => vivos.get(c.id)), "ok");
  // D18 endereço relativo colado em web.archive.org (link que não abre)
  chk("D18 link malformado do arquivo", "S1", lk.filter((c) => vivos.has(c.id) && [c.program_url, c.official_url, c.ticket_url, ...(c.raw?.origins || []).map((o: any) => o.u)].some((u: any) => /^https?:\/\/web\.archive\.org\/(?!web\/)/.test(u || ""))).map((c) => vivos.get(c.id)), "ok");
  // D16 aula em dia fora do congresso · D17 duas pessoas numa ficha só
  const fora = new Map<string, any>(); for (const a of await readAll<any>("ls_appearances", "congress_id,day")) { const v = vivos.get(a.congress_id); if (v?.start_date && a.day && (a.day < v.start_date || a.day > (v.end_date || v.start_date))) fora.set(v.id, v); }
  chk("D16 aula em dia fora do congresso", "S1", [...fora.values()], "ok");
  // D19 a D21 (26/12/2026): programação de um ano em congresso de outro é o erro mais grave do sistema (S0)
  const arqs = await readAll<any>("ls_program_files", "congress_id,source_url,public_url,title,status"), srcDe = new Map(arqs.map((f) => [f.public_url, f.source_url]));
  chk("D19 programação sem prova de que é da edição", "S0", (await readAll<any>("ls_programs", "congress_id,url,days,raw_text")).filter((x) => { const v = vivos.get(x.congress_id); return v && provaEdicao(v, { source_url: srcDe.get(x.url) || x.url, days: x.days, text: x.raw_text }); }).map((x) => vivos.get(x.congress_id)), "ok");
  chk("D20 arquivo aprovado de outra edição", "S0", arqs.filter((f) => f.status === "aprovado" && vivos.has(f.congress_id) && outraEdicao(f, vivos.get(f.congress_id))).map((f) => vivos.get(f.congress_id)), "ok");
  chk("D33 arquivo de outro evento ligado a congresso", "S0", arqs.filter((f) => f.status !== "barrado" && vivos.has(f.congress_id) && outroEvento(f, vivos.get(f.congress_id))).map((f) => ({ ...vivos.get(f.congress_id), name: `${vivos.get(f.congress_id).name} ← ${outroEvento(f, vivos.get(f.congress_id))}` })), "ok");
  const linkRuim = new Map<string, any>(); for (const a of await readAll<any>("ls_appearances", "congress_id,day,source_url")) { const v = vivos.get(a.congress_id); if (v && aulaBarrada(a, v)) linkRuim.set(v.id, v); }
  chk("D21 aula com link ou dia de outra edição", "S0", [...linkRuim.values()], "ok");
  // D22 e D23 (26/12/2026): programação lida marcada como não encontrada, e nome de ferramenta na fonte
  { const n = new Map<string, number>(); for (const a of await readAll<any>("ls_appearances", "congress_id,role")) if (a.role !== "convidado") n.set(a.congress_id, (n.get(a.congress_id) || 0) + 1);
    const st = await readAll<any>("ls_congresses", "id,program_status,sources,raw"); chk("D22 programação lida com situação errada", "S0", st.filter((c) => vivos.has(c.id) && (n.get(c.id) || 0) > 0 && c.program_status !== "encontrada").map((c) => vivos.get(c.id)), "ok");
    chk("D23 nome de ferramenta na fonte", "S0", st.filter((c) => vivos.has(c.id) && FERRAMENTA.test(JSON.stringify([c.sources, c.raw?.origins || []]))).map((c) => vivos.get(c.id)), "ok"); }
  const duas = (await readAll<any>("ls_people", "id,name,merged_into,opt_out")).filter((p) => !p.merged_into && !p.opt_out && ((p.name.match(/^(.+?)\s(?:e|&|\/)\s(.+)$/) || []).slice(1).filter((x: string) => x.trim().split(/\s+/).filter((w) => /^[A-ZÀ-Ú]/.test(w)).length >= 2).length === 2) && !/\se\s(Silva|Souza|Sousa|Castro|Melo|Costa|Lima|Santos|Albuquerque)/i.test(p.name));
  chk("D17 duas pessoas numa ficha", "S1", duas.map((p) => ({ area: "pessoa", name: p.name })), "ok");
  // D24 a D30 (passadão de 26/12/2026): cada um nasceu de um erro real achado na leitura das programações
  { const pes = new Map((await readAll<any>("ls_people", "id,name,aliases,merged_into,opt_out")).map((p) => [p.id, p])), aps = await readAll<any>("ls_appearances", "id,congress_id,person_id,talk,session,role,source_name,source_url,nome_ok");
    const porC = new Map<string, any[]>(); for (const a of aps) { const p = pes.get(a.person_id); if (!p || p.opt_out || !vivos.has(a.congress_id)) continue; porC.set(a.congress_id, [...(porC.get(a.congress_id) || []), { ...a, nome: p.name }]); }
    const lin: any[] = [], conj: any[] = []; for (const [c, L] of porC) { const ns = new Set(L.map((l) => limpo(l.nome))); for (const l of L) { const d = naoAula(l.talk) ? null : defeitoLinha(l, ns); if (d) lin.push({ area: vivos.get(c).area, name: `${vivos.get(c).name.slice(0, 40)}: ${l.nome} · ${d}` }); } for (const d of defeitosDaLeitura(L)) conj.push({ area: vivos.get(c).area, name: `${vivos.get(c).name.slice(0, 40)}: ${d}` }); }
    chk("D24 linha com defeito de leitura", "S0", lin, "ok"); chk("D25 programação mal lida", "S1", conj, "ok");
    chk("D31 aula sem o nome da fonte ou sem link", "S0", aps.filter((a) => vivos.has(a.congress_id) && (!a.source_name || !a.source_url)).map((a) => ({ area: "aula", name: a.talk || a.id })), "ok");
    // a trava do banco (ls_prova_nome) e a regra do código têm de concordar; aula escondida por ela precisa do olho de alguém
    const esc = await readAll<any>("ls_appearances", "id,congress_id,source_name", (q) => q.eq("nome_ok", false)); chk("D32 aula escondida: o nome não bate com a fonte", "S1", esc.filter((a) => vivos.has(a.congress_id)).map((a) => ({ area: vivos.get(a.congress_id).area, name: `${a.source_name || "sem nome"} · ${vivos.get(a.congress_id).name}` })), "ok");
    chk("D26 aula na ficha de outra pessoa", "S0", aps.filter((a) => { const p = pes.get(a.person_id); return p && a.source_name && vivos.has(a.congress_id) && ![p.name, ...(p.aliases || [])].some((n) => mesmoNome(a.source_name, n) || limpo(a.source_name) === limpo(n)); }).map((a) => ({ area: "pessoa", name: `${a.source_name} → ${pes.get(a.person_id).name}` })), "ok");
    // D34 (consolidação, 31/12/2026): a mesma regra mora no código (quemE.ts) e no banco (ls_mesmo_nome → nome_ok); as duas têm de dar a mesma resposta em cada aula
    chk("D34 regra de nome do banco e do código divergem", "S1", aps.filter((a) => { const p = pes.get(a.person_id); if (!p || !a.source_name || a.nome_ok == null) return false; const ts = [p.name, ...(p.aliases || [])].some((n) => mesmoNome(a.source_name, n) || limpo(a.source_name) === limpo(n)); return ts !== !!a.nome_ok; }).map((a) => ({ area: "pessoa", name: `${a.source_name} → ${pes.get(a.person_id)?.name} · banco ${a.nome_ok ? "aceita" : "recusa"}` })), "ok");
    const lig = new Set((await readAll<any>("lo_staff", "pkey,person_id")).map((x) => x.person_id).filter(Boolean)); chk("D27 hospital ligado a ficha antiga", "S1", [...lig].filter((i) => !pes.get(i as string) || pes.get(i as string).merged_into).map((i) => ({ area: "pessoa", name: String(i) })), "ok"); }
  const num = (n: string) => { const m = n.match(/^\s*(\d{1,3})\s*[ºª°o]\s/) || n.match(/^\s*([IVXL]{1,7})\s/); return m ? m[1] : ""; }, serie = new Map<string, any[]>();
  for (const c of live) { const k = `${c.area}|${num(c.name)}|${norm(c.name.replace(/\(.*?\)|[–|-].*$/g, ""))}`; if (num(c.name) && c.start_date) serie.set(k, [...(serie.get(k) || []), c]); }
  chk("D28 mesmo número de edição em dois anos", "S1", [...serie.values()].filter((l) => new Set(l.map((c) => c.start_date.slice(0, 4))).size > 1).flat(), "ok");
  chk("D29 nome que não é de congresso", "S1", live.filter((c) => junkEventName(c.name || "")), "ok");
  chk("D30 link da programação aponta para a nossa cópia", "S0", lk.filter((c) => vivos.has(c.id) && /\/ls-programas\//.test(c.program_url || "")).map((c) => vivos.get(c.id)), "ok");
  const runs = await readAll<any>("ls_runs", "id,area,status,started_at", (q) => q.eq("status", "running"));
  const stuck = runs.filter((r) => Date.now() - Date.parse(r.started_at) > 20 * 60e3);
  add("D12 buscas presas", "S2", stuck.length === 0, stuck.length ? `${stuck.length} buscas "running" há mais de 20 min` : "ok");
  // pessoas (só se legível)
  try {
    const ppl = await readAll<any>("ls_people", "id,name,merged_into,opt_out,appearance_count");
    if (ppl.length) {
      const apps = await readAll<any>("ls_appearances", "person_id,congress_id");
      const cnt = new Map<string, number>(); for (const a of apps) cnt.set(a.person_id, (cnt.get(a.person_id) || 0) + 1);
      const merged = new Set(ppl.filter((p) => p.merged_into).map((p) => p.id));
      add("D8 participação em ficha-ponte", "S1", !apps.some((a) => merged.has(a.person_id)), "ok");
      const wrong = ppl.filter((p) => !p.merged_into && !p.opt_out && (cnt.get(p.id) || 0) !== p.appearance_count);
      add("D9 contagens", "S2", wrong.length === 0, wrong.length ? `${wrong.length} médicos com contagem errada` : "ok");
      const orphan = ppl.filter((p) => !p.merged_into && !p.opt_out && !cnt.has(p.id));
      add("D10 fichas sem participação esperando a limpeza diária", "S2", orphan.length < 500, `${orphan.length} fora das telas, saem na rotina das 6h`);
      const disc = new Set(cs.filter((c) => c.status === "descartado").map((c) => c.id));
      const barra = /new Set\(congresses\.filter\(\(c\) => c\.status !== "descartado"\)/.test(readFileSync("components/store.ts", "utf8")); // guardar pode, aparecer não
      add("D11 aula de congresso descartado na tela", "S1", barra, barra ? `${apps.filter((a) => disc.has(a.congress_id)).length} guardadas, nenhuma aparece` : "a tela deixou de esconder");
    }
  } catch {}
}

(async () => {
  const dados = process.argv.includes("--dados"); // só os dados dos congressos: é o que o Guardião roda todo dia
  if (dados) { await data(); const mau = results.filter((r) => !r.ok); for (const r of mau) console.log(`✗ ${r.id}: ${r.msg}`); console.log(`${results.length - mau.length} conferências certas, ${mau.length} erradas`); process.exit(mau.length ? 1 : 0); }
  if (mode !== "prod") await local();
  if (mode !== "local") { await prod(); await data(); }
  const icon = (r: (typeof results)[0]) => (r.ok ? "✓" : r.pending ? "◌" : "✗");
  for (const r of results) console.log(`${icon(r)} [${r.sev}] ${r.id} — ${r.msg}`);
  const block = results.filter((r) => !r.ok && (r.sev === "S0" || r.sev === "S1"));
  console.log(`\n${results.filter((r) => r.ok).length}/${results.length} ok · ${block.length} bloqueante(s)${block.some((b) => b.pending) ? " (◌ = pendente já conhecido)" : ""}`);
  process.exit(block.length ? 1 : 0);
})();
