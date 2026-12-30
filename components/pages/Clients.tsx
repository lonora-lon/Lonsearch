"use client";
import { ligada } from "@/lib/intel/ativas";
import { useEffect, useState } from "react";
import { Sheet } from "../Pop";
import { AREA_META } from "./Home";
import type { Area } from "../store";
import { Facts, Instead, facts } from "../Live";
import { safeHref } from "../ui";
import Titulares from "./Titulares";
import { emp } from "../empresa";
import { FAMILIES } from "../lonora";

/** O que o contrato de cada empresa permite: o servidor recusa o que estiver fora. */
type Ct = { id: string; max_users: number | null; families: string[] | null; focus_ufs: string[] | null; ends_at: string | null; limit: number | null; users: number; retornos: number; decisoes: number; dias_de_uso: number };
function Contrato({ c, areas, onSave }: { c: Ct; areas: Area[]; onSave: () => void }) {
  const [f, setF] = useState<{ n: string; fam: string[]; ufs: string; fim: string } | null>(null);
  const all = areas.flatMap((a) => (FAMILIES[a] || []).map((x) => ({ id: x.id, l: x.short })));
  const left = c.ends_at ? Math.round((Date.parse(c.ends_at) - Date.now()) / 864e5) : null;
  if (!f) return <div className="ix-row lo-user"><span>Contrato<small className="lo-dim"> · {[c.limit ? `${c.users} de ${c.limit} acessos` : `${c.users} acessos, sem limite`, c.families?.length ? `${c.families.length} linha${c.families.length === 1 ? "" : "s"}` : "todas as linhas das áreas", c.focus_ufs?.length ? `estados prioritários: ${c.focus_ufs.join(", ")}` : "", c.ends_at ? `termina em ${new Date(c.ends_at + "T12:00").toLocaleDateString("pt-BR")}${left != null && left >= 0 && left <= 30 ? ` (${left} dias)` : ""}` : "", c.dias_de_uso ? `${c.dias_de_uso} dias de uso em 30` : "", c.decisoes ? `${c.decisoes} decis${c.decisoes === 1 ? "ão" : "ões"} em 30 dias` : ""].filter(Boolean).join(" · ")}</small></span><button className="btn" onClick={() => setF({ n: String(c.max_users || ""), fam: c.families || [], ufs: (c.focus_ufs || []).join(", "), fim: c.ends_at || "" })}>Editar contrato</button></div>;
  return <div className="cl-ct"><div className="r"><label>Acessos<input type="number" min={1} max={500} value={f.n} placeholder="padrão do plano" onChange={(e) => setF({ ...f, n: e.target.value })} /></label><label>Estados prioritários<input type="text" value={f.ufs} placeholder="Ex.: PR, SC" onChange={(e) => setF({ ...f, ufs: e.target.value.toUpperCase() })} /></label><label>Fim do contrato<input type="date" value={f.fim} onChange={(e) => setF({ ...f, fim: e.target.value })} /></label></div>
    {all.length ? <label>Linhas contratadas (nenhuma marcada = todas)<span className="chips">{all.map((x) => <button type="button" key={x.id} className={f.fam.includes(x.id) ? "on" : ""} aria-pressed={f.fam.includes(x.id)} onClick={() => setF({ ...f, fam: f.fam.includes(x.id) ? f.fam.filter((y) => y !== x.id) : [...f.fam, x.id] })}>{x.l}</button>)}</span></label> : null}
    <div className="r"><button className="btn" onClick={() => setF(null)}>Cancelar</button><button className="btn btn-black" onClick={async () => { const r = await emp("admin_plan_set", { org_id: c.id, max_users: Number(f.n) || null, families: f.fam, focus_ufs: f.ufs.split(/[^A-Z]+/).filter((x) => x.length === 2), ends_at: f.fim }); if (r.ok) { setF(null); onSave(); } else alert(r.error || "Não consegui salvar."); }}>Salvar contrato</button></div></div>;
}

type Org = { id: string; name: string; plan: string; areas: Area[]; family: string | null; active: boolean; notes: string | null; created_at: string; cnpjs?: string[] | null };
const fmtCnpj = (c: string) => c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
/** dígitos verificadores do CNPJ (Receita Federal) */
function cnpjOk(c: string) {
  if (!/^\d{14}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
  const dv = (n: number) => { const w = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const s = w.reduce((a, x, i) => a + x * Number(c[i]), 0) % 11; return s < 2 ? 0 : 11 - s; };
  return dv(12) === Number(c[12]) && dv(13) === Number(c[13]);
}
type User = { id: string; org_id: string | null; email: string; name: string | null; role: string; active: boolean; created_at: string; last_login_at: string | null };
type Lead = { id: string; created_at: string; nome: string; email: string; empresa: string; cargo: string | null; telefone: string | null; segmento: string | null; interesse: string | null; area: string | null; linha: string | null; uf: string | null; origem: string | null; status: string };
const LEAD_ST: [string, string][] = [["novo", "Novo"], ["em_contato", "Em contato"], ["enviado", "Raio-X enviado"], ["descartado", "Descartado"]];
/** prazo prometido na página pública: até 2 dias úteis */
const due = (iso: string) => { const d = new Date(iso); let n = 2; while (n) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n--; } return d; };
const PLANS = [["piloto", "Piloto · R$ 2.990"], ["professional", "Professional · R$ 4.990"], ["advanced", "Advanced · R$ 7.490"], ["enterprise", "Enterprise"], ["demo", "Demonstração"]];
const AREAS = (Object.keys(AREA_META) as Area[]).filter(ligada);

/** Clientes e acessos — só o dono. Cada empresa só enxerga a si mesma; aqui é o único lugar com a lista completa. */
export default function Clients() {
  const [data, setData] = useState<{ orgs: Org[]; users: User[]; leads?: Lead[] } | null>(null);
  const [err, setErr] = useState(""), [cts, setCts] = useState<Ct[]>([]);
  const loadCt = () => emp("admin_plans").then((r) => r.results && setCts(r.results));
  const [temp, setTemp] = useState<{ email: string; pass: string } | null>(null);
  const [ok, setOk] = useState("");
  const copia = (t: string, k: string) => { navigator.clipboard?.writeText(t).then(() => { setOk(k); setTimeout(() => setOk(""), 2500); }).catch(() => alert("O navegador não deixou copiar. Selecione o texto e copie.")); };
  const mostra = (email: string, j: any) => { if (!j) return; if (j.temp_password) setTemp({ email, pass: j.temp_password }); else alert("O acesso foi salvo, mas a senha não veio na resposta. Toque em “Nova senha” para gerar outra."); };
  const [form, setForm] = useState<{ name: string; plan: string; areas: Area[]; family: string; cnpj: string }>({ name: "", plan: "piloto", areas: ["vascular"], family: "Aorta", cnpj: "" });
  const load = async () => {
    const r = await fetch("/api/clients", { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error || "Sem permissão."); return; }
    setData(j);
  };
  useEffect(() => { load(); loadCt(); }, []);
  const post = async (body: any) => {
    const r = await fetch("/api/clients", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) { alert(j.error || "Não deu certo. Tente de novo."); return null; }
    await load(); loadCt();
    return j;
  };
  /** CNPJs da própria empresa cliente: base da participação dela nos editais (nunca de outra empresa). */
  const editCnpjs = async (org: Org) => {
    const v = prompt(`CNPJs de ${org.name} (matriz e filiais), separados por vírgula.\nConfirme que pertencem à própria empresa cliente: a participação dela nos editais é calculada só por eles.`, (org.cnpjs || []).map(fmtCnpj).join(", "));
    if (v == null) return;
    const list = [...new Set(v.split(/[,;\s]+/).map((x) => x.replace(/\D/g, "")).filter(Boolean))];
    const bad = list.filter((x) => !cnpjOk(x));
    if (bad.length) { alert(`CNPJ inválido: ${bad.join(", ")}. Nada foi alterado.`); return; }
    // confere a razão social na Receita antes de gravar: um CNPJ errado mostraria ao cliente a fatia de outra empresa
    if (list.length) {
      const r = await fetch("/api/clients", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lookup: list }) }).then((x) => x.json()).catch(() => null);
      const lines = (r?.results || []).map((x: any) => `${fmtCnpj(x.cnpj)} → ${x.name || "não encontrado na Receita"}${x.situacao && x.situacao !== "ATIVA" ? ` (${x.situacao})` : ""}`);
      if (!confirm(`Confira se todos são de ${org.name}:\n\n${lines.join("\n") || list.map(fmtCnpj).join("\n")}\n\nGravar?`)) return;
    }
    await post({ org: { ...org, cnpjs: list } });
  };
  /** cria a empresa já com o CNPJ conferido na Receita: a participação nos editais funciona no primeiro acesso */
  const createOrg = async () => {
    const c = form.cnpj.replace(/\D/g, "");
    if (c && !cnpjOk(c)) { alert("CNPJ inválido. Confira os números ou deixe em branco."); return; }
    if (c) {
      const r = await fetch("/api/clients", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lookup: [c] }) }).then((x) => x.json()).catch(() => null);
      const x = r?.results?.[0];
      if (!confirm(`${fmtCnpj(c)} → ${x?.name || "não encontrado na Receita"}\n\nEste CNPJ é de ${form.name}?`)) return;
    }
    const { cnpj, ...org } = form;
    if (await post({ org: { ...org, cnpjs: c ? [c] : [] } })) setForm({ name: "", plan: "piloto", areas: ["vascular"], family: "Aorta", cnpj: "" });
  };
  const addUser = async (org: Org) => {
    const email = prompt(`E-mail do novo acesso para ${org.name}:`)?.trim();
    if (!email) return;
    const name = prompt("Nome da pessoa (opcional):")?.trim() || null;
    const j = await post({ user: { email, name, org_id: org.id, role: "cliente" } });
    mostra(email, j);
  };
  if (err) return <div className="page"><div className="lo-empty"><b>{err}</b></div></div>;
  if (!data) return <div className="page" style={{ display: "grid", placeItems: "center" }}><span className="live"><span className="dot on" />Abrindo clientes e pedidos…</span></div>;
  return (
    <div className="page fade-in">
      <div className="page-head"><div><div className="lx-eyebrow lo-eyebrow">Lonora · Administração</div><h1>Clientes e acessos</h1><p>Cada empresa vê só os próprios salvos e nunca sabe quem mais é cliente. Senhas ficam cifradas; a provisória aparece uma única vez.</p></div></div>
      {temp ? <Sheet label="Senha provisória" onClose={() => setTemp(null)} width={520} className="cl-sn">
        <h2>Senha provisória pronta</h2>
        <p>Copie agora: por segurança, ela não aparece de novo. Se perder, gere outra.</p>
        <dl><div><dt>Endereço</dt><dd>{window.location.origin}/login</dd></div><div><dt>E-mail</dt><dd>{temp.email}</dd></div><div><dt>Senha</dt><dd><code>{temp.pass}</code></dd></div></dl>
        <div className="b"><button className="btn btn-black" autoFocus onClick={() => copia(temp.pass, "senha")}>{ok === "senha" ? "Copiada" : "Copiar a senha"}</button><button className="btn" onClick={() => copia(`Acesso à Lonora\n${window.location.origin}/login\nE-mail: ${temp.email}\nSenha provisória: ${temp.pass}\nTroque a senha no primeiro acesso.`, "tudo")}>{ok === "tudo" ? "Copiado" : "Copiar tudo para enviar"}</button></div>
        <small>Envie por um canal seguro. Para ver como o cliente vê, abra o endereço em uma janela anônima e entre com estes dados.</small>
      </Sheet> : null}
      {(() => {
        const all = data.leads || [], open = all.filter((l) => l.status !== "descartado"), novos = open.filter((l) => l.status === "novo");
        const late = novos.filter((l) => due(l.created_at).getTime() < Date.now()), month = open.filter((l) => Date.now() - Date.parse(l.created_at) < 30 * 864e5);
        return <>
          <Facts list={[{ v: novos.length, l: novos.length === 1 ? "pedido de Raio-X esperando resposta" : "pedidos de Raio-X esperando resposta", tone: "roxo" }, { v: late.length, l: "fora do prazo de 2 dias úteis", tone: "laranja" }, { v: month.length, l: "pedidos nos últimos 30 dias", tone: "agua" }, { v: data.orgs.filter((o) => o.active).length, l: data.orgs.filter((o) => o.active).length === 1 ? "empresa ativa" : "empresas ativas", tone: "piscina" }, { v: data.users.filter((u) => u.active).length, l: "acessos liberados", tone: "piscina" }]} />
          <div className="ix-box" style={{ margin: "14px 0 16px" }}>
            <div className="ix-box-h">Pedidos de Raio-X{open.length ? ` · ${open.length}` : ""}</div>
            {open.length ? open.map((l) => <div key={l.id} className="cl-lead">
              <div><b>{l.empresa}</b><small>{facts(l.nome, l.cargo, l.segmento)}</small></div>
              <div><span>{facts(l.interesse, l.linha || l.area, l.uf) || "Raio-X"}</span><small>pedido em {new Date(l.created_at).toLocaleDateString("pt-BR")}{l.status === "novo" ? ` · responder até ${due(l.created_at).toLocaleDateString("pt-BR")}` : ""}</small></div>
              <div className="cl-lead-a"><a className="btn" href={`mailto:${encodeURIComponent(l.email)}`}>E-mail</a>{l.telefone && l.telefone.replace(/\D/g, "").length >= 10 ? <a className="btn" href={safeHref(`https://wa.me/${(() => { const d = l.telefone!.replace(/\D/g, ""); return d.length <= 11 ? "55" + d : d; })()}`)} target="_blank" rel="noreferrer">WhatsApp</a> : null}
                <select className="lx-select" value={l.status} aria-label={`Situação do pedido de ${l.empresa}`} onChange={(e) => post({ lead: { id: l.id, status: e.target.value } })}>{LEAD_ST.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
            </div>) : <Instead tone="agua" act={{ l: "Abrir a página de captura", go: () => window.open("/raio-x", "_blank", "noopener") }}>A página de captura está no ar. Cada pedido cai aqui na hora, com o prazo de resposta de 2 dias úteis.</Instead>}
          </div>
        </>;
      })()}
      <Titulares />
      <div className="ix-box" style={{ marginBottom: 16 }}>
        <div className="ix-box-h">Nova empresa</div>
        <div className="lo-form">
          <input className="input" placeholder="Nome da empresa" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className="input" placeholder="CNPJ da empresa (para a participação nos editais)" value={form.cnpj} onChange={(e) => setForm({ ...form, cnpj: e.target.value })} />
          <select className="lx-select" value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })}>{PLANS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <input className="input" placeholder="Família de produto (ex.: Aorta)" value={form.family} onChange={(e) => setForm({ ...form, family: e.target.value })} />
          <div className="lo-areas">{AREAS.map((a) => <label key={a}><input type="checkbox" checked={form.areas.includes(a)} onChange={(e) => setForm({ ...form, areas: e.target.checked ? [...form.areas, a] : form.areas.filter((x) => x !== a) })} />{AREA_META[a].label}</label>)}</div>
          <button className="btn btn-black" disabled={!form.name.trim() || !form.areas.length} onClick={createOrg}>Criar empresa</button>
        </div>
      </div>
      {!data.orgs.length ? <div className="lo-empty"><b>Cadastre a primeira empresa.</b><span>Crie a primeira acima — por exemplo, uma empresa de demonstração para apresentar aos pilotos.</span></div> : null}
      <div className="lo-orgs">
        {data.orgs.map((o) => {
          const us = data.users.filter((u) => u.org_id === o.id);
          return (
            <div key={o.id} className={`ix-box ${o.active ? "" : "lo-off"}`}>
              <div className="lo-buy-h"><span className={`lo-pill ${o.active ? "ok" : ""}`}>{o.active ? "Ativa" : "Suspensa"}</span><b>{o.name}</b><small className="lo-dim">{PLANS.find((p) => p[0] === o.plan)?.[1]} · {o.areas.map((a) => AREA_META[a]?.label).join(", ")}{o.family ? ` · ${o.family}` : ""}</small></div>
              {us.map((u) => (
                <div key={u.id} className="ix-row lo-user">
                  <span>{u.name ? `${u.name} · ` : ""}{u.email}<small className="lo-dim"> · {u.last_login_at ? `último acesso ${new Date(u.last_login_at).toLocaleDateString("pt-BR")}` : "ainda não entrou"}</small></span>
                  <button className="btn" onClick={async () => { if (confirm(`Gerar nova senha provisória para ${u.email}?`)) { const j = await post({ user: { id: u.id, name: u.name, active: u.active, reset: true } }); mostra(u.email, j); } }}>Nova senha</button>
                  <button className="btn" onClick={() => post({ user: { id: u.id, name: u.name, org_id: u.org_id, active: !u.active } })}>{u.active ? "Bloquear" : "Liberar"}</button>
                </div>
              ))}
              {!us.length ? <p className="ix-empty">Sem acessos ainda.</p> : null}
              {(() => { const c = cts.find((x) => x.id === o.id); return c ? <Contrato c={c} areas={o.areas} onSave={loadCt} /> : null; })()}
              <div className="ix-row lo-user"><span>CNPJs da empresa<small className="lo-dim"> · {o.cnpjs?.length ? o.cnpjs.map(fmtCnpj).join(" · ") : "não informados: a participação nos editais não aparece para este cliente"}</small></span>
                <button className="btn" onClick={() => editCnpjs(o)}>{o.cnpjs?.length ? "Editar CNPJs" : "+ CNPJ"}</button></div>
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
