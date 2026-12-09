"use client";
import { useEffect, useState } from "react";
import { AREA_META } from "./Home";
import type { Area } from "../store";

type Org = { id: string; name: string; plan: string; areas: Area[]; family: string | null; active: boolean; notes: string | null; created_at: string };
type User = { id: string; org_id: string | null; email: string; name: string | null; role: string; active: boolean; created_at: string; last_login_at: string | null };
const PLANS = [["piloto", "Piloto · R$ 2.990"], ["professional", "Professional · R$ 4.990"], ["advanced", "Advanced · R$ 7.490"], ["enterprise", "Enterprise"], ["demo", "Demonstração"]];
const AREAS = Object.keys(AREA_META) as Area[];

/** Clientes e acessos — só o dono. Cada empresa só enxerga a si mesma; aqui é o único lugar com a lista completa. */
export default function Clients() {
  const [data, setData] = useState<{ orgs: Org[]; users: User[] } | null>(null);
  const [err, setErr] = useState("");
  const [temp, setTemp] = useState<{ email: string; pass: string } | null>(null);
  const [form, setForm] = useState<{ name: string; plan: string; areas: Area[]; family: string }>({ name: "", plan: "piloto", areas: ["vascular"], family: "Aorta" });
  const load = async () => {
    const r = await fetch("/api/clients", { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error || "Sem permissão."); return; }
    setData(j);
  };
  useEffect(() => { load(); }, []);
  const post = async (body: any) => {
    const r = await fetch("/api/clients", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) { alert(j.error || "Não deu certo. Tente de novo."); return null; }
    await load();
    return j;
  };
  const addUser = async (org: Org) => {
    const email = prompt(`E-mail do novo acesso para ${org.name}:`)?.trim();
    if (!email) return;
    const name = prompt("Nome da pessoa (opcional):")?.trim() || null;
    const j = await post({ user: { email, name, org_id: org.id, role: "cliente" } });
    if (j?.temp_password) setTemp({ email, pass: j.temp_password });
  };
  if (err) return <div className="page"><div className="lo-empty"><b>{err}</b></div></div>;
  if (!data) return <div className="page" style={{ display: "grid", placeItems: "center" }}><span className="live"><span className="dot on" />Carregando…</span></div>;
  return (
    <div className="page fade-in">
      <div className="page-head"><div><div className="lx-eyebrow lo-eyebrow">Lonora · Administração</div><h1>Clientes e acessos</h1><p>Cada empresa vê só os próprios salvos e nunca sabe quem mais é cliente. Senhas ficam cifradas; a provisória aparece uma única vez.</p></div></div>
      {temp ? (
        <div className="lo-temp"><b>Acesso criado para {temp.email}</b><span>Senha provisória (copie agora, não aparece de novo): <code>{temp.pass}</code></span><small>Envie por um canal seguro e peça para a pessoa trocar a senha no primeiro acesso.</small><button className="btn" onClick={() => setTemp(null)}>Ok, copiei</button></div>
      ) : null}
      <div className="ix-box" style={{ marginBottom: 16 }}>
        <div className="ix-box-h">Nova empresa</div>
        <div className="lo-form">
          <input className="input" placeholder="Nome da empresa" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <select className="lx-select" value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })}>{PLANS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <input className="input" placeholder="Família de produto (ex.: Aorta)" value={form.family} onChange={(e) => setForm({ ...form, family: e.target.value })} />
          <div className="lo-areas">{AREAS.map((a) => <label key={a}><input type="checkbox" checked={form.areas.includes(a)} onChange={(e) => setForm({ ...form, areas: e.target.checked ? [...form.areas, a] : form.areas.filter((x) => x !== a) })} />{AREA_META[a].label}</label>)}</div>
          <button className="btn btn-black" disabled={!form.name.trim() || !form.areas.length} onClick={async () => { if (await post({ org: form })) setForm({ name: "", plan: "piloto", areas: ["vascular"], family: "Aorta" }); }}>Criar empresa</button>
        </div>
      </div>
      {!data.orgs.length ? <div className="lo-empty"><b>Nenhuma empresa cadastrada.</b><span>Crie a primeira acima — por exemplo, uma empresa de demonstração para apresentar aos pilotos.</span></div> : null}
      <div className="lo-orgs">
        {data.orgs.map((o) => {
          const us = data.users.filter((u) => u.org_id === o.id);
          return (
            <div key={o.id} className={`ix-box ${o.active ? "" : "lo-off"}`}>
              <div className="lo-buy-h"><span className={`lo-pill ${o.active ? "ok" : ""}`}>{o.active ? "Ativa" : "Suspensa"}</span><b>{o.name}</b><small className="lo-dim">{PLANS.find((p) => p[0] === o.plan)?.[1]} · {o.areas.map((a) => AREA_META[a]?.label).join(", ")}{o.family ? ` · ${o.family}` : ""}</small></div>
              {us.map((u) => (
                <div key={u.id} className="ix-row lo-user">
                  <span>{u.name ? `${u.name} · ` : ""}{u.email}<small className="lo-dim"> · {u.last_login_at ? `último acesso ${new Date(u.last_login_at).toLocaleDateString("pt-BR")}` : "nunca entrou"}</small></span>
                  <button className="btn" onClick={async () => { if (confirm(`Gerar nova senha provisória para ${u.email}?`)) { const j = await post({ user: { id: u.id, name: u.name, active: u.active, reset: true } }); if (j?.temp_password) setTemp({ email: u.email, pass: j.temp_password }); } }}>Nova senha</button>
                  <button className="btn" onClick={() => post({ user: { id: u.id, name: u.name, active: !u.active } })}>{u.active ? "Bloquear" : "Liberar"}</button>
                </div>
              ))}
              {!us.length ? <p className="ix-empty">Sem acessos ainda.</p> : null}
              <div className="lo-org-actions">
                <button className="btn" onClick={() => addUser(o)}>+ Acesso</button>
                <button className="btn" onClick={() => { if (confirm(o.active ? `Suspender ${o.name}? Todos os acessos param na hora.` : `Reativar ${o.name}?`)) post({ org: { ...o, active: !o.active } }); }}>{o.active ? "Suspender empresa" : "Reativar empresa"}</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
