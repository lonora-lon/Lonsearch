// Captura de contatos da landing lonora-landing-page (LGPD: consentimento explícito, só o necessário, sem leitura pública).
import { createClient } from "jsr:@supabase/supabase-js@2";

const ORIGINS = [/^https:\/\/lonora-landing-page(-[a-z0-9-]+)?\.vercel\.app$/, /^https:\/\/lonora-dun\.vercel\.app$/, /^http:\/\/localhost:\d+$/];
const okOrigin = (o: string | null) => !!o && ORIGINS.some((r) => r.test(o));
const cors = (o: string | null) => ({
  "Access-Control-Allow-Origin": okOrigin(o) ? o! : "https://lonora-landing-page.vercel.app",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
  "Vary": "Origin",
});
const S = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,120}\.[a-z]{2,24}$/i;
const ONE = (v: string, list: string[]) => (list.includes(v) ? v : "");

async function sha(t: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const H = { ...cors(origin), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: H });
  if (req.method !== "POST" || !okOrigin(origin)) return new Response(JSON.stringify({ ok: false, error: "origem" }), { status: 403, headers: H });
  let b: any = {};
  try { b = await req.json(); } catch { return new Response(JSON.stringify({ ok: false, error: "formato" }), { status: 400, headers: H }); }

  // robôs: campo isca preenchido ou envio rápido demais → finge sucesso e não grava
  if (S(b.site, 50) || !(Number(b.t) >= 2500)) return new Response(JSON.stringify({ ok: true }), { headers: H });

  const lead = {
    nome: S(b.nome, 120), email: S(b.email, 160).toLowerCase(), empresa: S(b.empresa, 160), cargo: S(b.cargo, 120) || null,
    telefone: S(b.telefone, 30).replace(/[^\d+() -]/g, "") || null,
    segmento: ONE(S(b.segmento, 60), ["Dispositivos médicos", "Farmacêutica", "Distribuidor", "Diagnóstico", "Outro"]) || null,
    interesse: ONE(S(b.interesse, 60), ["Raio-X da linha", "Calendário de congressos 2027", "Demonstração"]) || null,
    area: S(b.area, 40) || null, linha: S(b.linha, 80) || null, uf: S(b.uf, 20) || null,
    consent: b.consent === true, consent_text: S(b.consent_text, 600), origem: S(b.origem, 200) || null,
    utm: b.utm && typeof b.utm === "object" ? Object.fromEntries(Object.entries(b.utm).slice(0, 6).map(([k, v]) => [S(k, 20), S(v, 80)])) : null,
  };
  if (lead.nome.length < 2 || lead.empresa.length < 2 || !EMAIL.test(lead.email) || !lead.consent || lead.consent_text.length < 20)
    return new Response(JSON.stringify({ ok: false, error: "campos" }), { status: 422, headers: H });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const ip_hash = ip ? (await sha(ip + "|" + new Date().toISOString().slice(0, 10) + "|" + Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!.slice(-16))).slice(0, 32) : null;
  if (ip_hash) {
    const { count } = await db.from("lo_leads").select("id", { count: "exact", head: true }).eq("ip_hash", ip_hash).gte("created_at", new Date(Date.now() - 3600_000).toISOString());
    if ((count || 0) >= 6) return new Response(JSON.stringify({ ok: false, error: "limite" }), { status: 429, headers: H });
  }
  const { error } = await db.from("lo_leads").insert({ ...lead, ip_hash });
  if (error) return new Response(JSON.stringify({ ok: false, error: "gravar" }), { status: 500, headers: H });
  return new Response(JSON.stringify({ ok: true }), { headers: H });
});
