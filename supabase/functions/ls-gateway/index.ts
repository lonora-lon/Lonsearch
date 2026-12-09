import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";

// Gateway de escrita do LonSearch (única porta com service role). Versão no repositório = versão publicada.
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ALLOWED = new Set(["ls_sources", "ls_runs", "ls_logs", "ls_congresses", "ls_programs", "ls_signals", "ls_people", "ls_appearances", "ls_sponsors", "ls_sponsorships", "ls_program_files", "ls_investigations", "ls_bench", "ls_people_pairs"]);
// Robôs do GitHub Actions se identificam pelo token OIDC assinado pelo GitHub (sem segredo guardado no repositório)
const GH_JWKS = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks"));
const GH_REPO = "lonora-lon/lonsearch";
const AREAS = new Set(["vascular", "urologia", "cardiologia", "oncologia", "endocrinologia", "ortopedia", "hematologia"]);
const BUCKET = "ls-programas";
let cache: { secret: string; password: string; brave: string; readKey: string; at: number } | null = null;

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json" } });
const b64u = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function conf() {
  if (!cache || Date.now() - cache.at > 60_000) {
    const { data } = await db.from("ls_private").select("k,v");
    const m = new Map((data ?? []).map((r: any) => [r.k, r.v]));
    cache = { secret: m.get("secret") ?? "", password: m.get("app_password") ?? "", brave: m.get("brave_key") ?? "", readKey: m.get("read_key") ?? "", at: Date.now() };
  }
  return cache;
}

async function hmac(secret: string, msg: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg)));
}

async function sign(scope: string, ttlMs: number) {
  const { secret } = await conf();
  const body = b64u(new TextEncoder().encode(JSON.stringify({ s: scope, e: Date.now() + ttlMs })));
  return `${body}.${await hmac(secret, body)}`;
}

async function verify(token?: string): Promise<string | null> {
  if (!token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  const { secret } = await conf();
  if ((await hmac(secret, body)) !== sig) return null;
  try {
    const p = JSON.parse(atob(body.replace(/-/g, "+").replace(/_/g, "/")));
    return p.e > Date.now() ? p.s : null;
  } catch { return null; }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "json" }, 400); }
  const { secret, token, ops, action } = body ?? {};
  const c = await conf();

  if (action === "login") {
    if (!c.password || body.password !== c.password) { await new Promise((r) => setTimeout(r, 700)); return json({ error: "senha" }, 401); }
    return json({ token: await sign("user", 60 * 86400_000) });
  }
  if (action === "verify") return json({ ok: !!(await verify(token)) });
  if (action === "oidc_ticket") {
    try {
      const { payload } = await jwtVerify(String(body.jwt || ""), GH_JWKS, { issuer: "https://token.actions.githubusercontent.com", audience: "lonsearch" });
      if (String(payload.repository || "").toLowerCase() !== GH_REPO || payload.ref !== "refs/heads/main") return json({ error: "repositório não autorizado" }, 403);
      return json({ token: await sign("worker", 3 * 3600_000) });
    } catch (e) { return json({ error: "oidc inválido" }, 401); }
  }
  if (action === "cron_ticket") {
    const area = AREAS.has(body.area) ? body.area : "vascular";
    const since = new Date(Date.now() - 12 * 3600_000).toISOString();
    const trig = body.mode === "programas" ? "cron_prog" : "cron";
    const { data } = await db.from("ls_runs").select("id").eq("trigger", trig).eq("area", area).gte("started_at", since).limit(1);
    if (data && data.length) return json({ skip: true });
    return json({ token: await sign("crawl", 15 * 60_000) });
  }

  const authed = (secret && secret === c.secret) || !!(await verify(token));
  if (!authed) return json({ error: "unauthorized" }, 401);
  // configuração do robô (chaves de serviços externos), só para quem já está autenticado
  if (action === "conf") return json({ brave_key: c.brave || null });
  // chave de leitura das tabelas de dados (RLS só libera SELECT com o cabeçalho x-ls-read)
  if (action === "read_key") return json({ key: c.readKey || null });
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
      if (act === "merge_people") {
        // une duas fichas do mesmo médico (aparições, apelidos, nome mais completo) — função no banco
        const src = String(payload?.src || ""), dst = String(payload?.dst || "");
        if (!/^[0-9a-f-]{36}$/.test(src) || !/^[0-9a-f-]{36}$/.test(dst)) throw new Error("bad id");
        const { data, error } = await db.rpc("ls_merge_people", { src, dst });
        if (error) throw error;
        results.push({ ok: true, id: data }); continue;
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
