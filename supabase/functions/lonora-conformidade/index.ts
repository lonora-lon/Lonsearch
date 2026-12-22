// Conformidade da Lonora (LGPD e Marco Civil): pedidos de titulares, aceite dos termos e registro de acesso.
// Separada do ls-gateway de propósito: os motores e robôs não passam por aqui.
import { createClient } from "npm:@supabase/supabase-js@2";
const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const S = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0009\u000b-\u001f<>]/g, " ").replace(/ {2,}/g, " ").trim().slice(0, max) : "");
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,120}\.[a-z]{2,24}$/i;
const UUID = /^[0-9a-f-]{36}$/;
const TIPOS = ["acesso", "correcao", "exclusao", "oposicao", "informacao", "outro"];
const SITS = ["novo", "em_analise", "atendido", "recusado"];

let priv: { v: string; at: number } | null = null;
async function robotSecret() {
  if (!priv || Date.now() - priv.at > 60_000) priv = { v: (await db.from("ls_private").select("v").eq("k", "secret").maybeSingle()).data?.v ?? "", at: Date.now() };
  return priv.v;
}
/** Quem chama: a assinatura e a situação da conta são conferidas pelo gateway; aqui só se lê o que ele já validou. */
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
const missing = (e: any) => !!e && /does not exist|schema cache/i.test(e.message || "");

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b: any; try { b = await req.json(); } catch { return json({ error: "json" }, 400); }
  const a = String(b?.action || "");

  if (a === "status") { const { error } = await db.from("lo_titular").select("id").limit(1); return json({ ready: !error }); }
  if (a === "titular_new") {
    // campo isca preenchido ou envio rápido demais: robô
    if (S(b.site, 50) || !(Number(b.t) >= 2500)) return json({ ok: true });
    const row = { nome: S(b.nome, 160), email: S(b.email, 160).toLowerCase(), tipo: TIPOS.includes(b.tipo) ? b.tipo : "outro", mensagem: S(b.mensagem, 3000) || null, citado: S(b.citado, 300) || null };
    if (row.nome.length < 3 || !EMAIL.test(row.email)) return json({ error: "Confira o nome e o e-mail." }, 422);
    const hour = new Date(Date.now() - 3600_000).toISOString();
    const { count, error: e0 } = await db.from("lo_titular").select("id", { count: "exact", head: true }).gte("created_at", hour);
    if (e0) return json({ error: "indisponivel" }, 503);
    const { count: mine } = await db.from("lo_titular").select("id", { count: "exact", head: true }).eq("email", row.email).gte("created_at", hour);
    if ((count ?? 0) >= 40 || (mine ?? 0) >= 4) return json({ error: "Muitos pedidos agora. Tente de novo em uma hora ou escreva por e-mail." }, 429);
    const { data, error } = await db.from("lo_titular").insert(row).select("protocolo,due_at").single();
    return error ? json({ error: "indisponivel" }, 503) : json({ ok: true, protocolo: data.protocolo, prazo: data.due_at });
  }

  const me = await who(b.token, b.secret);
  if (!me) return json({ error: "unauthorized" }, 401);

  if (a === "acesso") {
    // Marco Civil, art. 15: data, hora e IP de quem usa a aplicação. Uma linha por entrada ou abertura (até 1 a cada 30 min).
    const ip = S(b.ip, 64) || null, kind = b.kind === "login" ? "login" : "uso";
    if (kind === "uso") {
      let q = db.from("lo_access_log").select("id").gte("at", new Date(Date.now() - 30 * 60_000).toISOString()).limit(1);
      q = me.u ? q.eq("user_id", me.u) : q.is("user_id", null); if (ip) q = q.eq("ip", ip);
      const { data } = await q; if (data?.length) return json({ ok: true });
    }
    const { error } = await db.from("lo_access_log").insert({ kind, role: me.role, user_id: me.u, org_id: me.o, ip });
    return json({ ok: !error });
  }
  if (a === "terms_status") {
    if (me.role !== "cliente" || !me.u) return json({ ok: true, accepted: true });
    const { data, error } = await db.from("lo_terms").select("id").eq("user_id", me.u).eq("version", S(b.version, 20)).limit(1);
    return json({ ok: !error, accepted: !!error || !!data?.length });
  }
  if (a === "terms_accept") {
    if (!me.u) return json({ ok: true });
    const { error } = await db.from("lo_terms").upsert({ user_id: me.u, org_id: me.o, version: S(b.version, 20), ip: S(b.ip, 64) || null }, { onConflict: "user_id,version", ignoreDuplicates: true });
    return error ? json({ error: "não consegui registrar o aceite" }, 503) : json({ ok: true });
  }

  if (me.role !== "dono") return json({ error: "sem permissão" }, 403);
  if (a === "admin_titular") {
    const { data, error } = await db.from("lo_titular").select("*").order("created_at", { ascending: false }).limit(300);
    return json({ ready: !missing(error), pedidos: data ?? [] });
  }
  if (a === "admin_titular_set") {
    if (!UUID.test(String(b.id || "")) || !SITS.includes(b.status)) return json({ error: "pedido inválido" }, 400);
    const done = b.status === "atendido" || b.status === "recusado";
    const { error } = await db.from("lo_titular").update({ status: b.status, resolved_at: done ? new Date().toISOString() : null, ...(b.resposta !== undefined ? { resposta: S(b.resposta, 3000) || null } : {}) }).eq("id", b.id);
    return error ? json({ error: error.message }, 400) : json({ ok: true });
  }
  if (a === "admin_ocultar") {
    // oposição ou exclusão: a ficha some de todas as telas e a linha fica só como lista de supressão (o robô não regrava)
    if (!UUID.test(String(b.person_id || ""))) return json({ error: "pessoa inválida" }, 400);
    const { data, error } = await db.from("ls_people").update({ opt_out: true, opt_out_at: new Date().toISOString() }).eq("id", b.person_id).select("name").maybeSingle();
    if (error || !data) return json({ error: error?.message || "não encontrei essa pessoa" }, 400);
    const { error: e2 } = await db.from("lo_staff").update({ opt_out: true }).eq("person_id", b.person_id);
    return json({ ok: true, name: data.name, cnes: !e2 });
  }
  if (a === "admin_bloquear_nome") {
    // quem só assina publicação ou só está no cadastro CNES não tem ficha: cria a linha de bloqueio, que toda leitura respeita
    const nome = S(b.nome, 120), up = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/ +/g, " ").trim();
    const t = up.split(" ").filter((w) => w && !["de", "da", "do", "das", "dos", "e"].includes(w));
    if (t.length < 2 || nome.length < 6) return json({ error: "Escreva o nome completo." }, 400);
    // chave própria: não atinge a ficha de um homônimo parcial. Se o robô ler o nome completo depois, a união de grafias leva o bloqueio junto
    const { error } = await db.from("ls_people").upsert({ key: `bloqueio:${t.join("-")}`, name: nome, opt_out: true, opt_out_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) return json({ error: "não consegui gravar" }, 400);
    const { error: e2 } = await db.from("lo_staff").update({ opt_out: true }).ilike("name", nome.replace(/[%_]/g, " "));
    return json({ ok: true, name: nome, cnes: !e2 });
  }
  return json({ error: "ação desconhecida" }, 400);
});
