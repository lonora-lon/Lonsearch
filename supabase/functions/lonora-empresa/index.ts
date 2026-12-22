// Área da empresa: retorno sobre sinais, decisões, etapa das contas, relatórios congelados e limites do contrato.
// Separada do ls-gateway de propósito: motores e robôs não passam por aqui. A empresa vem SEMPRE do token já conferido.
import { createClient } from "npm:@supabase/supabase-js@2";
const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const S = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0009\u000b-\u001f<>]/g, " ").replace(/ {2,}/g, " ").trim().slice(0, max) : "");
const UUID = /^[0-9a-f-]{36}$/, DATE = /^\d{4}-\d{2}-\d{2}$/;
const VERD = ["ja_sabia", "irrelevante", "investigar", "incorreto", "decidi"];
const AREAS = ["vascular", "urologia", "cardiologia", "oncologia", "endocrinologia", "ortopedia", "hematologia"];
/** acessos por plano quando o contrato não diz outro número */
const PLAN_USERS: Record<string, number | null> = { piloto: 3, demo: 3, professional: 5, advanced: 10, enterprise: null };

/** preparação de patrocínio: junta o que mudou ao que já estava salvo (dois colegas não apagam o campo um do outro) */
const KEY = /^[a-z0-9_]{1,24}$/, SIT = ["avaliando", "vamos", "nao"];
// deno-lint-ignore no-explicit-any
function juntaPat(cur: any, p: any) {
  const o: any = { ...(cur || {}) }, obj = (v: any) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  if (SIT.includes(p?.status)) o.status = p.status;
  for (const k of ["objetivo", "motivo"]) if (typeof p?.[k] === "string") o[k] = S(p[k], 1500);
  for (const k of ["cota", "quem"]) if (typeof p?.[k] === "string") o[k] = S(p[k], 200);
  for (const g of ["perg", "plano"]) if (p?.[g]) {
    const m = { ...obj(o[g]) };
    for (const [k, v] of Object.entries(obj(p[g])) as [string, any][]) {
      if (!KEY.test(k)) continue;
      if (v === null) { delete m[k]; continue; }
      if (!m[k] && Object.keys(m).length >= 40) continue;
      m[k] = { ...obj(m[k]), ...(typeof v?.ok === "boolean" ? { ok: v.ok } : {}), ...(typeof v?.r === "string" ? { r: S(v.r, 800) } : {}), ...(typeof v?.q === "string" ? { q: S(v.q, 240) } : {}) };
    }
    o[g] = m;
  }
  if (p?.depois) { const d = { ...obj(o.depois) }; for (const k of ["aconteceu", "manter", "mudar"]) if (typeof p.depois[k] === "string") d[k] = S(p.depois[k], 1500); o.depois = d; }
  return o;
}

let priv: { v: string; at: number } | null = null;
async function robotSecret() {
  if (!priv || Date.now() - priv.at > 60_000) priv = { v: (await db.from("ls_private").select("v").eq("k", "secret").maybeSingle()).data?.v ?? "", at: Date.now() };
  return priv.v;
}
async function who(token?: unknown, secret?: unknown): Promise<{ role: string; u: string | null; o: string | null } | null> {
  if (typeof secret === "string" && secret.length > 20 && secret === (await robotSecret())) return { role: "dono", u: null, o: null };
  if (typeof token !== "string" || !token.includes(".")) return null;
  const r = await fetch(`${URL_}/functions/v1/ls-gateway`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "verify", token }) }).then((x) => x.json()).catch(() => null);
  if (!r?.ok) return null;
  try {
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(token.split(".")[0].replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))));
    return { role: r.role, u: UUID.test(p.u || "") ? p.u : null, o: UUID.test(p.o || "") ? p.o : null };
  } catch { return null; }
}
const sha = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const raw = await req.text(); if (raw.length > 400_000) return json({ error: "grande demais" }, 413);
  let b: any; try { b = JSON.parse(raw); } catch { return json({ error: "json" }, 400); }
  const a = String(b?.action || "");
  const me = await who(b.token, b.secret);
  if (!me) return json({ error: "unauthorized" }, 401);
  const org = me.role === "cliente" ? me.o : null;

  // ---------- empresa cliente ----------
  if (a === "plan_get") {
    if (!org) return json({ plan: null });
    const { data, error } = await db.from("lo_orgs").select("families,focus_ufs,ends_at").eq("id", org).maybeSingle();
    return error ? json({ error: "indisponivel" }, 503) : json({ plan: data });
  }
  if (a.startsWith("feedback_") || a.startsWith("stage_") || a.startsWith("report_") || a.startsWith("pat_")) {
    if (me.role !== "cliente" && !(me.role === "dono" && /^(report|pat)_/.test(a))) return json({ results: [] });
    if (me.role === "cliente" && !org) return json({ error: "sem empresa" }, 403);
  }
  if (a === "feedback_list") return json({ results: (await db.from("lo_feedback").select("id,area,family,sig_id,title,cnes,verdict,decision,created_at,updated_at").eq("org_id", org).order("updated_at", { ascending: false }).limit(3000)).data ?? [] });
  if (a === "feedback_set") {
    const verdict = String(b.verdict || ""), sig = S(b.sig_id, 200), title = S(b.title, 400);
    if (!VERD.includes(verdict) || !sig || !title || !AREAS.includes(b.area)) return json({ error: "retorno inválido" }, 400);
    const cnes = /^\d{7}$/.test(String(b.cnes || "")) ? String(b.cnes) : null;
    const { data, error } = await db.from("lo_feedback").upsert({ org_id: org, user_id: me.u, area: b.area, family: S(b.family, 400) || null, sig_id: sig, title, cnes, verdict, decision: S(b.decision, 1500) || null, updated_at: new Date().toISOString() }, { onConflict: "org_id,sig_id" }).select("id,area,family,sig_id,title,cnes,verdict,decision,created_at,updated_at").single();
    return error ? json({ error: "não consegui gravar" }, 400) : json({ result: data });
  }
  if (a === "feedback_remove") { await db.from("lo_feedback").delete().eq("org_id", org).eq("id", String(b.id || "")); return json({ ok: true }); }
  if (a === "stage_list") return json({ results: (await db.from("lo_accounts").select("cnes,status,label,stage,next_action,next_at,owner_name,updated_at").eq("org_id", org).limit(5000)).data ?? [] });
  if (a === "stage_set") {
    const cnes = String(b.cnes || ""), st = Number(b.stage);
    if (!/^\d{7}$/.test(cnes)) return json({ error: "conta inválida" }, 400);
    const row = { stage: Number.isInteger(st) && st >= 1 && st <= 6 ? st : null, next_action: S(b.next_action, 300) || null, next_at: DATE.test(String(b.next_at || "")) ? b.next_at : null, owner_name: S(b.owner_name, 80) || null, updated_at: new Date().toISOString() };
    const { data, error } = await db.from("lo_accounts").update(row).eq("org_id", org).eq("cnes", cnes).select("cnes,status,label,stage,next_action,next_at,owner_name,updated_at").maybeSingle();
    return error || !data ? json({ error: "Coloque a conta na carteira antes de definir a etapa." }, 400) : json({ result: data });
  }
  // relatório congelado: guarda filtros, regras, fontes e números do momento; não muda nem é editado depois
  if (a === "report_list") { let q = db.from("lo_reports").select("id,kind,title,filters,hash,created_at").order("created_at", { ascending: false }).limit(300); q = org ? q.eq("org_id", org) : q.is("org_id", null); return json({ results: (await q).data ?? [] }); }
  if (a === "report_get") { let q = db.from("lo_reports").select("*").eq("id", String(b.id || "")); q = org ? q.eq("org_id", org) : q.is("org_id", null); const { data } = await q.maybeSingle(); return data ? json({ result: { ...data, user_id: undefined } }) : json({ error: "relatório não encontrado" }, 404); }
  if (a === "report_save") {
    if (!b.snapshot || typeof b.snapshot !== "object" || !S(b.title, 200)) return json({ error: "relatório inválido" }, 400);
    let c = db.from("lo_reports").select("id", { count: "exact", head: true }); c = org ? c.eq("org_id", org) : c.is("org_id", null);
    if (((await c).count ?? 0) >= 500) return json({ error: "Limite de 500 relatórios guardados." }, 400);
    const hash = await sha(JSON.stringify([b.filters || {}, b.rules || {}, b.snapshot]));
    const { data, error } = await db.from("lo_reports").insert({ org_id: org, user_id: me.u, kind: S(b.kind, 40) || "resumo", title: S(b.title, 200), filters: b.filters || {}, rules: b.rules || {}, snapshot: b.snapshot, hash }).select("id,kind,title,filters,hash,created_at").single();
    return error ? json({ error: "não consegui congelar" }, 400) : json({ result: data });
  }
  if (a === "report_remove") { let q = db.from("lo_reports").delete().eq("id", String(b.id || "")); q = org ? q.eq("org_id", org) : q.is("org_id", null); await q; return json({ ok: true }); }
  // patrocínios em preparação: uma ficha por congresso e por empresa, os colegas editam a mesma
  const PAT = "id,area,ref,name,start_date,data,facts,created_at,updated_at";
  if (a === "pat_list") { let q = db.from("lo_patrocinios").select(PAT).order("start_date", { ascending: true, nullsFirst: false }).limit(300); q = org ? q.eq("org_id", org) : q.is("org_id", null); const { data, error } = await q; return error ? json({ error: "Não consegui abrir os patrocínios agora." }, 503) : json({ results: data }); }
  if (a === "pat_set") {
    const ref = S(b.ref, 80), name = S(b.name, 300);
    if (!/^(prev:)?[0-9a-f-]{36}$/.test(ref) || !name || !AREAS.includes(b.area)) return json({ error: "congresso inválido" }, 400);
    let q = db.from("lo_patrocinios").select("id,data,facts").eq("area", b.area).eq("ref", ref); q = org ? q.eq("org_id", org) : q.is("org_id", null);
    const { data: cur, error: e0 } = await q.maybeSingle(); if (e0) return json({ error: "Não consegui ler o que já estava salvo." }, 503);
    if (!cur) { let c = db.from("lo_patrocinios").select("id", { count: "exact", head: true }); c = org ? c.eq("org_id", org) : c.is("org_id", null); if (((await c).count ?? 0) >= 300) return json({ error: "Limite de 300 patrocínios guardados." }, 400); }
    const f = b.facts && typeof b.facts === "object" && JSON.stringify(b.facts).length < 20_000 ? b.facts : cur?.facts ?? null;
    const { data, error } = await db.from("lo_patrocinios").upsert({ org_id: org, area: b.area, ref, name, start_date: DATE.test(String(b.start_date || "")) ? b.start_date : null, data: juntaPat(cur?.data, b.patch), facts: f, user_id: me.u, updated_at: new Date().toISOString() }, { onConflict: "org_id,area,ref" }).select(PAT).single();
    return error ? json({ error: "não consegui gravar" }, 400) : json({ result: data });
  }
  if (a === "pat_remove") { let q = db.from("lo_patrocinios").delete().eq("id", String(b.id || "")); q = org ? q.eq("org_id", org) : q.is("org_id", null); const { error } = await q; return error ? json({ error: "não consegui apagar" }, 400) : json({ ok: true }); }

  // ---------- só o dono ----------
  if (me.role !== "dono") return json({ error: "sem permissão" }, 403);
  if (a === "admin_plans") {
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    const [{ data: orgs }, { data: users }, { data: fb }, { data: acc }, { data: pt }] = await Promise.all([
      db.from("lo_orgs").select("id,plan,max_users,families,focus_ufs,ends_at"), db.from("lo_users").select("org_id").eq("active", true).eq("role", "cliente"),
      db.from("lo_feedback").select("org_id,verdict").gte("updated_at", since).limit(5000), db.from("lo_access_log").select("org_id,at").gte("at", since).not("org_id", "is", null).limit(20000),
      // só a contagem: o texto da decisão não sai daqui
      db.from("lo_patrocinios").select("org_id,s:data->>status").not("org_id", "is", null).gte("updated_at", since).limit(5000),
    ]);
    return json({ results: (orgs ?? []).map((o: any) => ({ ...o, limit: o.max_users ?? PLAN_USERS[o.plan] ?? null, users: (users ?? []).filter((u: any) => u.org_id === o.id).length, retornos: (fb ?? []).filter((f: any) => f.org_id === o.id).length, decisoes: (fb ?? []).filter((f: any) => f.org_id === o.id && f.verdict === "decidi").length + (pt ?? []).filter((f: any) => f.org_id === o.id && (f.s === "vamos" || f.s === "nao")).length, dias_de_uso: new Set((acc ?? []).filter((x: any) => x.org_id === o.id).map((x: any) => String(x.at).slice(0, 10))).size })) });
  }
  if (a === "admin_can_add") {
    const { data: o } = await db.from("lo_orgs").select("plan,max_users").eq("id", String(b.org_id || "")).maybeSingle();
    if (!o) return json({ error: "empresa não encontrada" }, 404);
    const { count } = await db.from("lo_users").select("id", { count: "exact", head: true }).eq("org_id", b.org_id).eq("active", true);
    const limit = o.max_users ?? PLAN_USERS[o.plan] ?? null;
    return json({ ok: limit == null || (count ?? 0) < limit, limit, users: count ?? 0 });
  }
  if (a === "admin_plan_set") {
    if (!UUID.test(String(b.org_id || ""))) return json({ error: "empresa inválida" }, 400);
    const l = (v: unknown, re: RegExp) => { const x = [...new Set((Array.isArray(v) ? v : []).map(String).filter((s) => re.test(s)))]; return x.length ? x.slice(0, 40) : null; };
    const n = Number(b.max_users);
    const { data, error } = await db.from("lo_orgs").update({ max_users: Number.isInteger(n) && n > 0 && n <= 500 ? n : null, families: l(b.families, /^[a-z_]{2,20}$/), focus_ufs: l(b.focus_ufs, /^[A-Z]{2}$/), ends_at: DATE.test(String(b.ends_at || "")) ? b.ends_at : null }).eq("id", b.org_id).select("id").maybeSingle();
    return error || !data ? json({ error: "não consegui gravar" }, 400) : json({ ok: true });
  }
  return json({ error: "ação desconhecida" }, 400);
});
