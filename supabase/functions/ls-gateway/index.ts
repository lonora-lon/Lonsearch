import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";
import { daTela, precoOk } from "./daTela.ts"; // cópia de lib/intel/daTela.ts
import ITENS from "./itens-fora.json" with { type: "json" }; // cópia de lib/intel/itens-fora.json (a auditoria confere se são iguais)

// Gateway da Lonora (ex-LonSearch) (única porta com service role). Versão no repositório = versão publicada.
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ALLOWED = new Set(["ls_sources", "ls_runs", "ls_logs", "ls_congresses", "ls_programs", "ls_signals", "ls_people", "ls_appearances", "ls_sponsors", "ls_sponsorships", "ls_program_files", "ls_investigations", "ls_bench", "ls_people_pairs", "lo_procedures", "lo_sus_production", "lo_establishments", "lo_purchases", "lo_works", "lo_capacity", "lo_staff", "lo_trials", "lo_signals", "lo_pulse", "lo_digests", "lo_motor_runs", "lo_quarantine", "lo_ans_production", "lo_ans_files", "lo_purchase_results", "lo_amb_production", "lo_payer_flags", "lo_ciha_production", "lo_devices", "lo_device_counts", "lo_techvig", "lo_comex", "lo_ans_benef", "lo_purchase_docs", "lo_mantenedoras", "lo_conitec"]);
const ACERVO = "lo-acervo";
// Robôs do GitHub Actions se identificam pelo token OIDC assinado pelo GitHub (sem segredo guardado no repositório)
const GH_JWKS = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks"));
const GH_REPO = "lonora-lon/lonsearch";
// O servidor do site se identifica pelo token que a própria Vercel assina a cada pedido: nem o cliente nem este repositório têm como copiar
const VC = { team: "team_doS3Uv51BNGy78mNyuykZzkt", project: "prj_wra3dBBtI5lsbsDhXZsmDpl3hUzR", iss: ["https://oidc.vercel.com/lonora1", "https://oidc.vercel.com"] };
const VC_JWKS = VC.iss.map((i) => createRemoteJWKSet(new URL(`${i}/.well-known/jwks`)));
async function ehServidor(jwt?: string): Promise<boolean> {
  if (!jwt || typeof jwt !== "string" || jwt.length > 5000) return false;
  for (let i = 0; i < VC.iss.length; i++) try { const { payload } = await jwtVerify(jwt, VC_JWKS[i], { issuer: VC.iss[i] }); return payload.owner_id === VC.team && payload.project_id === VC.project && ["production", "preview"].includes(String(payload.environment)); } catch { /* tenta o outro emissor */ }
  return false;
}
const FAM_AREA: Record<string, string> = { aorta: "vascular", dap: "vascular", varizes: "vascular", coronaria: "cardiologia", valvas: "cardiologia", ritmo: "cardiologia", litiase: "urologia", prostata: "urologia", quadril: "ortopedia", joelho: "ortopedia", coluna: "ortopedia",
  acesso: "vascular", trombose: "vascular", venoso: "vascular", carotidas: "vascular", malformacoes: "vascular", embolizacao: "vascular", visceral: "vascular", trauma_vasc: "vascular", linfedema: "vascular", lipedema: "vascular", feridas: "vascular", diag_vasc: "vascular",
  congenitas: "cardiologia", ic: "cardiologia", diag_cardio: "cardiologia", uroonco: "urologia", incontinencia: "urologia", andrologia: "urologia", reconstrucao: "urologia", ombro: "ortopedia", esporte: "ortopedia", trauma_orto: "ortopedia", pe: "ortopedia" };
/** Mesma peneira do motor de editais e das telas (itemOk em components/lonora.ts): item fora da linha não entra na participação. */
const RX = { nunca: new RegExp(ITENS.nunca), salvo: new RegExp(ITENS.salvo), todas: new RegExp(ITENS.todas) };
const LINHA = ITENS.linha as Record<string, { fora?: string; tem?: string }>;
function itemOk(fam: string, desc?: string | null) {
  const d = (desc || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim()
    .replace(/^((BR ?\d+|CATMAT \d+|CODIGO GHC: ?\d+|ESPECIFICACAO:|ITEM \d*|COTA \w+|[\d.\-–:() /])+)/, "");
  const h = d.slice(0, 90), f = LINHA[fam] || {};
  if (!d || RX.nunca.test(h) || (f.fora && new RegExp(f.fora).test(h))) return false;
  if (RX.salvo.test(d)) return true;
  return !RX.todas.test(h) && (!f.tem || new RegExp(f.tem).test(d));
}
const SHARE_CACHE = new Map<string, { t: number; v: unknown }>();
const AREAS = new Set(["vascular", "urologia", "cardiologia", "oncologia", "endocrinologia", "ortopedia", "hematologia"]);
const BUCKET = "ls-programas";
let cache: { secret: string; password: string; brave: string; readKey: string; leituraCliente: boolean; at: number } | null = null;

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json" } });
const b64u = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function conf() {
  if (!cache || Date.now() - cache.at > 60_000) {
    const { data } = await db.from("ls_private").select("k,v");
    const m = new Map((data ?? []).map((r: any) => [r.k, r.v]));
    cache = { secret: m.get("secret") ?? "", password: m.get("app_password") ?? "", brave: m.get("brave_key") ?? "", readKey: m.get("read_key") ?? "", leituraCliente: m.get("leitura_cliente") === "1", at: Date.now() };
  }
  return cache;
}

async function hmac(secret: string, msg: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg)));
}

type Claims = { s: string; e: number; u?: string; o?: string };
async function sign(scope: string, ttlMs: number, extra: { u?: string; o?: string } = {}) {
  const { secret } = await conf();
  const body = b64u(new TextEncoder().encode(JSON.stringify({ s: scope, e: Date.now() + ttlMs, ...extra })));
  return `${body}.${await hmac(secret, body)}`;
}

/** Valida assinatura e validade; para clientes, confere também se usuário e empresa continuam ativos. */
async function verify(token?: string): Promise<Claims | null> {
  if (!token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  const { secret } = await conf();
  if (!sig || (await hmac(secret, body)) !== sig) return null;
  let p: Claims;
  try { p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(body.replace(/-/g, "+").replace(/_/g, "/")), (ch) => ch.charCodeAt(0)))); } catch { return null; }
  if (!(p.e > Date.now())) return null;
  if (p.s === "client" || p.s === "staff") {
    if (!p.u || !(await userActive(p.u, p.o, p.e - 30 * 86400_000))) return null;
  }
  return p;
}

// ---------- usuários (Lonora) ----------
const activeCache = new Map<string, number>();
async function userActive(u: string, o?: string, desde = Infinity) {
  const k = `${u}|${o ?? ""}|${desde}`;
  const hit = activeCache.get(k);
  if (hit && hit > Date.now()) return true;
  const { data } = await db.from("lo_users").select("id,active,org_id,pass_changed_at,lo_orgs(active)").eq("id", u).maybeSingle();
  const ok = !!data && data.active && (o ? data.org_id === o && (data as any).lo_orgs?.active !== false : true) && !(data.pass_changed_at && Date.parse(data.pass_changed_at) > desde + 5000); // trocou a senha: os acessos antigos caem
  if (ok) activeCache.set(k, Date.now() + 60_000);
  return ok;
}
async function pbkdf2(password: string, salt: Uint8Array, iter: number) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return b64u(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, key, 256));
}
async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$150000$${b64u(salt)}$${await pbkdf2(password, salt, 150000)}`;
}
async function checkPassword(password: string, stored?: string | null) {
  const [alg, it, saltB, hash] = String(stored || "").split("$");
  if (alg !== "pbkdf2" || !hash) return false;
  const salt = Uint8Array.from(atob(saltB.replace(/-/g, "+").replace(/_/g, "/")), (ch) => ch.charCodeAt(0));
  const got = await pbkdf2(password, salt, Number(it));
  if (got.length !== hash.length) return false;
  let diff = 0; for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}
// freio de senha no próprio gateway: 8 erros em 15 min por e-mail ou por endereço bloqueiam por 15 min
async function tooMany(keys: string[]) {
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  for (const k of keys) {
    const { count } = await db.from("lo_login_attempts").select("id", { count: "exact", head: true }).eq("who", k).gte("at", since);
    // senha mestra: freio global (30 erros) — não depende de IP, que pode ser forjado por quem chama o gateway direto
    if ((count ?? 0) >= (k === "master" ? 30 : 8)) return true;
  }
  return false;
}
async function fail(keys: string[]) {
  await db.from("lo_login_attempts").insert(keys.map((who) => ({ who })));
  await new Promise((r) => setTimeout(r, 700));
}
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/;

function roleOf(c: Claims): "dono" | "cliente" | "robo" {
  if (c.s === "client") return "cliente";
  if (c.s === "user" || c.s === "staff" || c.s === "secret") return "dono";
  return "robo"; // worker (GitHub Actions) e crawl (busca automática)
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "json" }, 400); }
  const { secret, token, ops, action } = body ?? {};
  const c = await conf();

  if (action === "login") {
    // IP do usuário final vem do /api/login (o gateway só enxerga o servidor da Vercel)
    const ip = String((body.client_ip && await ehServidor(body.vercel) ? body.client_ip : "") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "?").slice(0, 64);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (password.length > 200 || email.length > 254) return json({ error: "senha" }, 401);
    const keys = [`ip:${ip}`, email ? `email:${email}` : "master"];
    if (await tooMany(keys)) return json({ error: "Muitas tentativas. Tente de novo em alguns minutos." }, 429);
    if (!email) {
      // senha mestra do dono (painel antigo / Thiago)
      if (!c.password || password !== c.password) { await fail(keys); return json({ error: "senha" }, 401); }
      return json({ token: await sign("user", 30 * 86400_000), role: "dono" });
    }
    if (!EMAIL.test(email)) { await fail(keys); return json({ error: "senha" }, 401); }
    const { data: u } = await db.from("lo_users").select("id,org_id,role,pass_hash,active,lo_orgs(active)").eq("email", email).maybeSingle();
    const ok = !!u && u.active && (u.role === "dono" || (u as any).lo_orgs?.active !== false) && (await checkPassword(password, u.pass_hash));
    if (!ok) { await fail(keys); return json({ error: "senha" }, 401); }
    await db.from("lo_users").update({ last_login_at: new Date().toISOString() }).eq("id", u!.id);
    const tk = u!.role === "dono" ? await sign("staff", 30 * 86400_000, { u: u!.id }) : await sign("client", 30 * 86400_000, { u: u!.id, o: u!.org_id });
    return json({ token: tk, role: u!.role === "dono" ? "dono" : "cliente" });
  }
  if (action === "verify") { const v = await verify(token); return json({ ok: !!v, role: v ? roleOf(v) : null }); }
  if (action === "oidc_ticket") {
    try {
      const { payload } = await jwtVerify(String(body.jwt || ""), GH_JWKS, { issuer: "https://token.actions.githubusercontent.com", audience: "lonsearch" });
      if (String(payload.repository || "").toLowerCase() !== GH_REPO || payload.ref !== "refs/heads/main") return json({ error: "repositório não autorizado" }, 403);
      return json({ token: await sign("worker", 3 * 3600_000) });
    } catch (e) { return json({ error: "oidc inválido" }, 401); }
  }
  // (cron_ticket removido: a busca automática é disparada pelo pg_cron com token assinado no banco)

  // chave do dia (UTC): HMAC-SHA256(read_key, AAAAMMDD) em hexa; o banco aceita a de hoje e a de ontem. Só o servidor, o dono e os robôs recebem:
  // com ela na mão, um cliente leria o banco inteiro por fora do contrato (achado da revisão independente, 26/12/2026)
  const chave = async () => {
    if (!c.readKey) return json({ key: null });
    const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(c.readKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const hex = [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(day)))].map((b) => b.toString(16).padStart(2, "0")).join("");
    return json({ key: hex, day });
  };
  if (action === "read_key" && body.vercel && await ehServidor(body.vercel)) return chave();

  const claims: Claims | null = secret && secret === c.secret ? { s: "secret", e: Infinity } : await verify(token);
  if (!claims) return json({ error: "unauthorized" }, 401);
  const role = roleOf(claims);

  // ---------- ações de qualquer usuário logado ----------
  if (action === "read_key") return role === "cliente" && !c.leituraCliente ? json({ error: "sem permissão" }, 403) : chave();
  if (action === "me") {
    if (!claims.u) return json({ role, user: { name: "Thiago", email: null }, org: null });
    const { data: u } = await db.from("lo_users").select("name,email,org_id").eq("id", claims.u).maybeSingle();
    const org = u?.org_id ? (await db.from("lo_orgs").select("name,plan,areas,family").eq("id", u.org_id).maybeSingle()).data : null;
    return json({ role, user: { name: u?.name ?? null, email: u?.email ?? null }, org });
  }
  if (action === "change_password") {
    if (!claims.u) return json({ error: "sem usuário" }, 400);
    const np = String(body.new_password || "");
    if (np.length < 10 || np.length > 200) return json({ error: "A senha precisa ter de 10 a 200 caracteres." }, 400);
    const { data: u } = await db.from("lo_users").select("pass_hash").eq("id", claims.u).maybeSingle();
    if (!(await checkPassword(String(body.password || ""), u?.pass_hash))) return json({ error: "Senha atual incorreta." }, 401);
    await db.from("lo_users").update({ pass_hash: await hashPassword(np), pass_changed_at: new Date().toISOString() }).eq("id", claims.u);
    activeCache.clear();
    // quem trocou continua dentro, com um acesso novo; os outros aparelhos saem
    await new Promise((r) => setTimeout(r, 20));
    return json({ ok: true, token: await sign(claims.s, 30 * 86400_000, { u: claims.u, ...(claims.o ? { o: claims.o } : {}) }) });
  }
  // participação de mercado do PRÓPRIO cliente nos resultados homologados (fornecedor = CNPJ da empresa dele, pela raiz de 8 dígitos).
  // Nunca devolve nome, CNPJ ou fatia de outra empresa: só "a sua" contra "o resto do mercado".
  if (action === "my_share") {
    // Participação da PRÓPRIA empresa nos resultados homologados. Proteções (todas aqui, não na tela):
    // família só do plano da empresa; meses fechados (janela fixa no mês, sem ataque por diferença diária);
    // base mínima de 3 outras empresas e nenhuma com mais da metade do resto; valores arredondados; cache de 1 h.
    const fam = String(body.family || "");
    const area = FAM_AREA[fam];
    if (!area) return json({ error: "família inválida" }, 400);
    const orgId = role === "cliente" ? claims.o : role === "dono" ? String(body.org_id || "") : "";
    if (!orgId) return json({ configured: false });
    const { data: org } = await db.from("lo_orgs").select("cnpjs,areas,families").eq("id", orgId).maybeSingle();
    if (role === "cliente" && !((org?.areas as string[]) || []).includes(area)) return json({ error: "família fora do plano" }, 403);
    if (role === "cliente" && ((org?.families as string[]) || []).length && !(org!.families as string[]).includes(fam)) return json({ error: "linha fora do contrato" }, 403);
    const roots = new Set(((org?.cnpjs as string[]) || []).map((x) => String(x).replace(/\D/g, "").slice(0, 8)).filter((x) => x.length === 8));
    if (!roots.size) return json({ configured: false });
    const now = new Date(), end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 24, 1));
    const since = start.toISOString().slice(0, 10), until = end.toISOString().slice(0, 10);
    const ck = `${orgId}:${fam}:${until}:${[...roots].sort().join(",")}`;
    const hit = SHARE_CACHE.get(ck);
    if (hit && Date.now() - hit.t < 3600e3) return json(hit.v);
    // itens que são mesmo da linha (pela descrição) e com preço de verdade: o resto do edital não entra na conta
    const good = new Set<string>();
    for (let off = 0; off < 50000; off += 500) {
      const { data, error } = await db.from("lo_purchases").select("id,prices").eq("family", fam).not("prices", "is", null).order("id").range(off, off + 499);
      if (error) return json({ error: "falha na leitura" }, 400);
      for (const p of data || []) for (const x of (p.prices as { n?: number; unit?: number; descricao?: string }[]) || []) if (precoOk(x.unit) && itemOk(fam, x.descricao) && daTela(fam, x.descricao)) good.add(`${p.id}|${x.n}`);
      if (!data || data.length < 500) break;
    }
    let tv = 0, mv = 0; const ed = new Set<string>(), edm = new Set<string>(), other = new Map<string, number>();
    for (let off = 0; off < 200000; off += 1000) {
      const { data, error } = await db.from("lo_purchase_results").select("id,purchase_id,n,supplier_cnpj,qty,unit").eq("family", fam).gte("at", since).lt("at", until).order("id").range(off, off + 999);
      if (error) return json({ error: "falha na leitura" }, 400);
      for (const r of data || []) {
        const v = (Number(r.qty) > 0 ? Number(r.qty) : 1) * (Number(r.unit) || 0);
        if (!(v > 0) || !precoOk(r.unit) || !good.has(`${r.purchase_id}|${r.n}`)) continue;
        const root = String(r.supplier_cnpj || "").slice(0, 8);
        tv += v; ed.add(r.purchase_id);
        if (roots.has(root)) { mv += v; edm.add(r.purchase_id); } else other.set(root, (other.get(root) || 0) + v);
      }
      if (!data || data.length < 1000) break;
    }
    const rest = tv - mv, biggest = Math.max(0, ...other.values());
    const base = { configured: true, family: fam, since, until, total_bids: ed.size };
    const v = other.size < 3 || !rest || biggest > rest * 0.5
      ? { ...base, small: true }
      : { ...base, small: false, share_pct: Math.round(((mv / tv) * 100) * 2) / 2, total_value_k: Math.round(tv / 1000), mine_value_k: Math.round(mv / 1000), mine_bids: edm.size };
    SHARE_CACHE.set(ck, { t: Date.now(), v });
    return json(v);
  }
  // ---------- área privada da empresa (Fase B). Empresa = SEMPRE a do token (cliente) ou org_id informado pelo dono ----------
  const orgOf = () => role === "cliente" ? claims.o || "" : role === "dono" ? String(body.org_id || "") : "";
  if (action === "my_devices") {
    // registros Anvisa da PRÓPRIA empresa (raiz do CNPJ cadastrado pelo dono). Nunca devolve registro de outra empresa.
    const orgId = orgOf();
    const counts = (await db.from("lo_device_counts").select("family,risk,n_reg,n_valid,n_holders,n_countries").order("family")).data ?? [];
    if (!orgId) return json({ configured: false, counts });
    const { data: org } = await db.from("lo_orgs").select("cnpjs").eq("id", orgId).maybeSingle();
    const roots = [...new Set(((org?.cnpjs as string[]) || []).map((x) => String(x).replace(/\D/g, "").slice(0, 8)).filter((x) => x.length === 8))];
    if (!roots.length) return json({ configured: false, counts });
    const rows: any[] = [];
    for (const r of roots) {
      const { data } = await db.from("lo_devices").select("reg,family,tech_name,risk,trade_name,holder_cnpj,maker,country,published,valid").like("holder_cnpj", `${r}%`).order("reg").limit(5000);
      rows.push(...(data ?? []));
    }
    return json({ configured: true, devices: rows.map(({ holder_cnpj, ...x }) => x), counts });
  }
  if (action === "portfolio_list" || action === "portfolio_add" || action === "portfolio_remove") {
    const orgId = orgOf();
    if (!orgId) return json({ results: [] });
    if (action === "portfolio_list") return json({ results: (await db.from("lo_portfolio").select("id,family,product,reg,note,created_at").eq("org_id", orgId).order("family").order("product")).data ?? [] });
    if (action === "portfolio_add") {
      const fam = String(body.family || ""), product = String(body.product || "").trim().slice(0, 200);
      if (!FAM_AREA[fam] || !product) return json({ error: "Informe família e produto." }, 400);
      const { data, error } = await db.from("lo_portfolio").insert({ org_id: orgId, family: fam, product, reg: String(body.reg || "").replace(/\D/g, "").slice(0, 20) || null, note: String(body.note || "").slice(0, 1000) || null }).select("id,family,product,reg,note,created_at").single();
      if (error) return json({ error: error.message }, 400);
      return json({ result: data });
    }
    await db.from("lo_portfolio").delete().eq("id", String(body.id || "")).eq("org_id", orgId);
    return json({ ok: true });
  }
  if (action === "accounts_list" || action === "accounts_set" || action === "accounts_remove") {
    // carteira da empresa: hospitais que ela acompanha (status e nota). Nunca entra na base comum.
    const orgId = orgOf();
    if (!orgId) return json({ results: [] });
    if (action === "accounts_list") return json({ results: (await db.from("lo_accounts").select("id,cnes,status,label,note,updated_at").eq("org_id", orgId).order("updated_at", { ascending: false }).limit(5000)).data ?? [] });
    if (action === "accounts_set") {
      const cnes = String(body.cnes || "").replace(/\D/g, "").padStart(7, "0");
      const status = ["alvo", "ativa", "negociacao", "perdida", "inativa"].includes(String(body.status)) ? String(body.status) : "alvo";
      if (cnes.length !== 7) return json({ error: "CNES inválido" }, 400);
      const { data, error } = await db.from("lo_accounts").upsert({ org_id: orgId, cnes, status, label: String(body.label || "").slice(0, 200) || null, note: String(body.note || "").slice(0, 2000) || null, updated_at: new Date().toISOString() }, { onConflict: "org_id,cnes" }).select("id,cnes,status,label,note,updated_at").single();
      if (error) return json({ error: error.message }, 400);
      return json({ result: data });
    }
    await db.from("lo_accounts").delete().eq("id", String(body.id || "")).eq("org_id", orgId);
    return json({ ok: true });
  }
  if (action === "lines_list" || action === "lines_save" || action === "lines_remove" || action === "line_decide") {
    // M20/M21: linhas de produto da empresa e as decisões dela sobre cada aula. Empresa = token (cliente) ou org_id (dono).
    const orgId = orgOf();
    if (!orgId) return json({ lines: [], decisions: [] });
    if (action === "lines_list") {
      const [{ data: lines }, { data: dec }] = await Promise.all([
        db.from("lo_lines").select("id,area,family,name,terms,apps,excl,mode,version,updated_at").eq("org_id", orgId).order("name"),
        db.from("lo_line_decisions").select("line_id,talk_key,decision,version,decided_at").eq("org_id", orgId).limit(20000),
      ]);
      return json({ lines: lines ?? [], decisions: dec ?? [] });
    }
    if (action === "lines_save") {
      const l = body.line || {};
      const clean = (a: unknown, n = 40) => [...new Set((Array.isArray(a) ? a : []).map((x) => String(x).trim().toLowerCase().slice(0, 60)).filter((x) => x.length >= 2))].slice(0, n);
      const row: any = { org_id: orgId, area: AREAS.has(l.area) ? l.area : null, family: l.family && FAM_AREA[l.family] ? l.family : null, name: String(l.name || "").trim().slice(0, 120),
        terms: clean(l.terms), apps: clean(l.apps), excl: clean(l.excl), mode: l.mode === "ampliada" ? "ampliada" : "direta", updated_at: new Date().toISOString() };
      if (!row.area || !row.name || !row.terms.length) return json({ error: "Informe área, nome da linha e pelo menos um termo." }, 400);
      if (l.id) {
        const { data: cur } = await db.from("lo_lines").select("version,terms,apps,excl").eq("id", l.id).eq("org_id", orgId).maybeSingle();
        if (!cur) return json({ error: "linha não encontrada" }, 404);
        // mudou o dicionário → nova versão (permite repetir um relatório anterior com o critério daquela época)
        row.version = (cur.version || 1) + (JSON.stringify([cur.terms, cur.apps, cur.excl]) !== JSON.stringify([row.terms, row.apps, row.excl]) ? 1 : 0);
        const { data, error } = await db.from("lo_lines").update(row).eq("id", l.id).eq("org_id", orgId).select().single();
        if (error) return json({ error: error.message }, 400);
        return json({ result: data });
      }
      const { count } = await db.from("lo_lines").select("id", { count: "exact", head: true }).eq("org_id", orgId);
      if ((count ?? 0) >= 40) return json({ error: "Limite de 40 linhas por empresa." }, 400);
      const { data, error } = await db.from("lo_lines").insert(row).select().single();
      if (error) return json({ error: error.message }, 400);
      return json({ result: data });
    }
    if (action === "lines_remove") {
      await db.from("lo_lines").delete().eq("id", String(body.id || "")).eq("org_id", orgId);
      return json({ ok: true });
    }
    const lineId = String(body.line_id || ""), key = String(body.talk_key || "").slice(0, 400), dec = String(body.decision || "");
    const { data: ln } = await db.from("lo_lines").select("id,version").eq("id", lineId).eq("org_id", orgId).maybeSingle();
    if (!ln || !key) return json({ error: "linha ou aula inválida" }, 400);
    if (!dec) { await db.from("lo_line_decisions").delete().eq("line_id", lineId).eq("talk_key", key).eq("org_id", orgId); return json({ ok: true }); }
    if (dec !== "aprovado" && dec !== "recusado") return json({ error: "decisão inválida" }, 400);
    const { error } = await db.from("lo_line_decisions").upsert({ org_id: orgId, line_id: lineId, talk_key: key, decision: dec, version: ln.version, decided_at: new Date().toISOString() }, { onConflict: "line_id,talk_key" });
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }
  // itens salvos: SEMPRE da empresa do token (nunca do corpo do pedido) — uma empresa não enxerga a outra
  if (action === "saved_list" || action === "saved_add" || action === "saved_remove") {
    if (role !== "cliente" || !claims.o) return json({ results: [] });
    if (action === "saved_list") {
      const { data } = await db.from("lo_saved").select("id,kind,ref,label,note,created_at").eq("org_id", claims.o).order("created_at", { ascending: false }).limit(2000);
      return json({ results: data ?? [] });
    }
    if (action === "saved_add") {
      const kind = String(body.kind || ""), ref = String(body.ref || "").slice(0, 300);
      if (!["hospital", "compra", "congresso", "publicacao"].includes(kind) || !ref) return json({ error: "item inválido" }, 400);
      const { data, error } = await db.from("lo_saved").upsert({ org_id: claims.o, user_id: claims.u, kind, ref, label: String(body.label || "").slice(0, 300) || null, note: String(body.note || "").slice(0, 2000) || null }, { onConflict: "org_id,kind,ref" }).select("id,kind,ref,label,note,created_at").single();
      if (error) return json({ error: error.message }, 400);
      return json({ result: data });
    }
    const id = String(body.id || "");
    await db.from("lo_saved").delete().eq("id", id).eq("org_id", claims.o);
    return json({ ok: true });
  }
  // daqui para baixo: só dono e robô. Cliente não grava nada nas bases.
  if (role === "cliente") return json({ error: "sem permissão" }, 403);

  // ---------- administração de clientes (só o dono) ----------
  if (action === "admin_list") {
    if (role !== "dono") return json({ error: "sem permissão" }, 403);
    const [{ data: orgs }, { data: users }] = await Promise.all([
      db.from("lo_orgs").select("id,name,plan,areas,family,active,notes,cnpjs,created_at").order("name"),
      db.from("lo_users").select("id,org_id,email,name,role,active,created_at,last_login_at").order("email"),
    ]);
    return json({ orgs: orgs ?? [], users: users ?? [] });
  }
  if (action === "admin_leads" || action === "admin_lead_status") {
    // pedidos de Raio-X da página pública: dado pessoal com consentimento, só o dono vê
    if (role !== "dono") return json({ error: "sem permissão" }, 403);
    if (action === "admin_lead_status") {
      const st = String(body.status || "");
      if (!["novo", "em_contato", "enviado", "descartado"].includes(st)) return json({ error: "situação inválida" }, 400);
      const { error } = await db.from("lo_leads").update({ status: st }).eq("id", String(body.id || ""));
      return error ? json({ error: error.message }, 400) : json({ ok: true });
    }
    const { data, error } = await db.from("lo_leads").select("id,created_at,nome,email,empresa,cargo,telefone,segmento,interesse,area,linha,uf,origem,status").order("created_at", { ascending: false }).limit(500);
    return error ? json({ error: error.message }, 400) : json({ leads: data ?? [] });
  }
  if (action === "admin_system") {
    // Sala de Controle: estado vivo do sistema (só o dono)
    if (role !== "dono") return json({ error: "sem permissão" }, 403);
    const { data, error } = await db.rpc("lo_system_status");
    if (error) return json({ error: error.message }, 400);
    return json({ status: data });
  }
  if (action === "cnpj_lookup") {
    // conferência do dono antes de gravar o CNPJ de um cliente: razão social na base pública da Receita (BrasilAPI)
    if (role !== "dono") return json({ error: "sem permissão" }, 403);
    const list = (Array.isArray(body.cnpjs) ? body.cnpjs : []).map((x: string) => String(x).replace(/\D/g, "")).filter((x: string) => x.length === 14).slice(0, 20);
    const out = await Promise.all(list.map(async (c: string) => {
      try {
        const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${c}`, { signal: AbortSignal.timeout(8000) });
        if (!r.ok) return { cnpj: c, name: null, status: r.status };
        const j = await r.json();
        return { cnpj: c, name: j.razao_social || null, fantasia: j.nome_fantasia || null, situacao: j.descricao_situacao_cadastral || null };
      } catch { return { cnpj: c, name: null }; }
    }));
    return json({ results: out });
  }
  if (action === "admin_org") {
    if (role !== "dono") return json({ error: "sem permissão" }, 403);
    const o = body.org || {};
    const row: any = { name: String(o.name || "").trim().slice(0, 120), plan: o.plan, areas: Array.isArray(o.areas) ? o.areas.filter((a: string) => AREAS.has(a)) : ["vascular"], family: o.family ? String(o.family).slice(0, 120) : null, active: o.active !== false, notes: o.notes ? String(o.notes).slice(0, 2000) : null };
    if (Array.isArray(o.cnpjs)) row.cnpjs = [...new Set(o.cnpjs.map((x: string) => String(x).replace(/\D/g, "")).filter((x: string) => x.length === 14))].slice(0, 20);
    if (!row.name) return json({ error: "Informe o nome da empresa." }, 400);
    const q = o.id ? db.from("lo_orgs").update(row).eq("id", o.id) : db.from("lo_orgs").insert(row);
    const { data, error } = await q.select().single();
    if (error) return json({ error: error.message }, 400);
    return json({ result: data });
  }
  if (action === "admin_user") {
    if (role !== "dono") return json({ error: "sem permissão" }, 403);
    const u = body.user || {};
    const email = String(u.email || "").trim().toLowerCase();
    if (!u.id && !EMAIL.test(email)) return json({ error: "E-mail inválido." }, 400);
    const row: any = { name: u.name ? String(u.name).slice(0, 120) : null, active: u.active !== false };
    if (!u.id) { row.email = email; row.role = u.role === "dono" ? "dono" : "cliente"; row.org_id = row.role === "dono" ? null : u.org_id; }
    let tempPass: string | null = null;
    if (!u.id || u.reset) {
      tempPass = b64u(crypto.getRandomValues(new Uint8Array(12)));
      row.pass_hash = await hashPassword(tempPass);
      if (u.id) row.pass_changed_at = new Date().toISOString();
    }
    const q = u.id ? db.from("lo_users").update(row).eq("id", u.id) : db.from("lo_users").insert(row);
    const { data, error } = await q.select("id,org_id,email,name,role,active,created_at,last_login_at").single();
    if (error) return json({ error: error.message.includes("duplicate") ? "Esse e-mail já tem acesso." : error.message }, 400);
    activeCache.clear();
    return json({ result: data, temp_password: tempPass });
  }
  // ---------- Central de acervo (só o dono): envio → prévia privada → revisão humana → publicação, sem duplicar ----------
  if (String(action || "").startsWith("acervo_")) {
    if (role !== "dono") return json({ error: "sem permissão" }, 403);
    if (action === "acervo_list") return json({ results: (await db.from("lo_acervo").select("id,kind,title,file_path,area,status,method,parsed,ai,note,published_ref,reviewed_at,created_at").order("created_at", { ascending: false }).limit(1000)).data ?? [] });
    if (action === "acervo_upload") {
      const hash = String(body.hash || "").toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(hash)) return json({ error: "hash inválido" }, 400);
      const { data: dup } = await db.from("lo_acervo").select("id,title,status").eq("parsed->>hash", hash).limit(1);
      if (dup && dup.length) return json({ duplicate: dup[0] });
      const ext = String(body.ext || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
      const path = `${new Date().toISOString().slice(0, 7)}/${hash.slice(0, 24)}.${ext}`;
      const kind = ["programacao", "foto", "pdf", "planilha", "outro"].includes(String(body.kind)) ? String(body.kind) : "outro";
      const { data: row, error } = await db.from("lo_acervo").insert({ kind, title: String(body.title || "Sem título").slice(0, 300), file_path: path, area: AREAS.has(body.area) ? body.area : null, status: "previa", method: "manual", parsed: { hash, size: Number(body.size) || null, mime: String(body.mime || "").slice(0, 100) } }).select().single();
      if (error) return json({ error: error.message }, 400);
      const { data: up, error: e2 } = await db.storage.from(ACERVO).createSignedUploadUrl(path, { upsert: true });
      if (e2) return json({ error: e2.message }, 400);
      return json({ result: row, signedUrl: up.signedUrl });
    }
    const id = String(body.id || "");
    if (!/^[0-9a-f-]{36}$/.test(id)) return json({ error: "id inválido" }, 400);
    if (action === "acervo_preview") {
      const { data: r } = await db.from("lo_acervo").select("file_path").eq("id", id).maybeSingle();
      if (!r?.file_path) return json({ error: "sem arquivo" }, 404);
      const { data, error } = await db.storage.from(ACERVO).createSignedUrl(r.file_path, 600);
      if (error) return json({ error: error.message }, 400);
      return json({ url: data.signedUrl });
    }
    if (action === "acervo_update") {
      const st = String(body.status || "");
      const row: any = {};
      if (["previa", "revisar", "publicado", "descartado"].includes(st)) { row.status = st; row.reviewed_at = new Date().toISOString(); }
      if (body.note !== undefined) row.note = String(body.note || "").slice(0, 2000) || null;
      if (body.title) row.title = String(body.title).slice(0, 300);
      if (body.published_ref !== undefined) row.published_ref = String(body.published_ref || "").slice(0, 300) || null;
      if (st === "publicado" && !row.published_ref) {
        const { data: cur } = await db.from("lo_acervo").select("published_ref").eq("id", id).maybeSingle();
        if (!cur?.published_ref) return json({ error: "Informe onde o item foi publicado (congresso ou ficha) antes de publicar." }, 400);
      }
      const { data, error } = await db.from("lo_acervo").update(row).eq("id", id).select().single();
      if (error) return json({ error: error.message }, 400);
      return json({ result: data });
    }
    return json({ error: "ação desconhecida" }, 400);
  }
  // configuração do robô (chaves de serviços externos), só para dono e robô
  if (action === "conf") return json({ brave_key: c.brave || null });
  const list = Array.isArray(ops) ? ops : [body];
  const results: unknown[] = [];
  for (const op of list) {
    const { action: act, table, payload, match = "id", onConflict } = op;
    try {
      if (act === "start_run") {
        const area = AREAS.has(payload?.area) ? payload.area : "vascular";
        const cutoff = new Date(Date.now() - 8 * 60 * 1000).toISOString();
        await db.from("ls_runs").update({ status: "error", finished_at: new Date().toISOString() }).eq("status", "running").eq("area", area).lt("started_at", cutoff);
        const { data: running } = await db.from("ls_runs").select("id").eq("status", "running").eq("area", area).limit(1);
        if (running && running.length) { results.push({ busy: true, id: running[0].id }); continue; }
        const { data, error } = await db.from("ls_runs").insert({ trigger: payload?.trigger ?? "manual", area }).select().single();
        if (error) throw error;
        results.push(data); continue;
      }
      if (act === "upload_url") {
        const path = String(payload?.path || "");
        if (!/^[a-z]+\/[A-Za-z0-9._\/-]+$/.test(path) || path.includes("..")) throw new Error("bad path");
        const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path, { upsert: true });
        if (error) throw error;
        const pub = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
        results.push({ signedUrl: data.signedUrl, path, publicUrl: pub }); continue;
      }
      if (act === "file_url") {
        // cópia de trabalho das programações: armazenamento fechado; endereço temporário só para o dono e os robôs
        const path = String(payload?.path || "");
        if (!/^[a-z]+\/[A-Za-z0-9._\/-]+$/.test(path) || path.includes("..")) throw new Error("bad path");
        const { data, error } = await db.storage.from(BUCKET).createSignedUrl(path, 300, payload?.download ? { download: String(payload.download).slice(0, 160) } : undefined);
        if (error) throw error;
        results.push({ url: data.signedUrl }); continue;
      }
      if (act === "merge_people") {
        // une duas fichas do mesmo médico (aparições, apelidos, nome mais completo) — função no banco
        const src = String(payload?.src || ""), dst = String(payload?.dst || "");
        if (!/^[0-9a-f-]{36}$/.test(src) || !/^[0-9a-f-]{36}$/.test(dst)) throw new Error("bad id");
        const { data, error } = await db.rpc("ls_merge_people", { src, dst });
        if (error) throw error;
        results.push({ ok: true, id: data }); continue;
      }
      if (act === "refresh_aggregates") {
        // agregados pré-calculados (lo_mv_*) — chamado pelos motores e pelo motor de sinais depois de gravar
        const { error } = await db.rpc("lo_refresh_aggregates");
        if (error) throw error;
        results.push({ ok: true }); continue;
      }
      if (act === "remove_file") {
        const path = String(payload?.path || "");
        if (!/^[a-z]+\/[A-Za-z0-9._\/-]+$/.test(path) || path.includes("..")) throw new Error("bad path");
        const { error } = await db.storage.from(BUCKET).remove([path]);
        if (error) throw error;
        results.push({ ok: true }); continue;
      }
      if (!ALLOWED.has(table)) throw new Error("table not allowed");
      let q: any;
      if (act === "insert") q = db.from(table).insert(payload).select();
      else if (act === "upsert") q = db.from(table).upsert(payload, { onConflict: onConflict ?? match }).select();
      else if (act === "update") { const { [match]: key, ...rest } = payload; q = db.from(table).update(rest).eq(match, key).select(); }
      else if (act === "remove") q = db.from(table).delete().eq(match, payload[match]);
      else throw new Error("bad action");
      const { data, error } = await q;
      if (error) throw error;
      results.push(Array.isArray(data) && !Array.isArray(payload) ? data[0] ?? null : data ?? { ok: true });
    } catch (e) {
      results.push({ error: (e as Error).message ?? String(e) });
    }
  }
  return json({ results });
});
