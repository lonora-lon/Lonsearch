"use client";
import { useEffect, useState } from "react";
import { supa } from "@/lib/supa";
import { facts } from "../Live";

type P = { id: string; protocolo: string; created_at: string; due_at: string; nome: string; email: string; tipo: string; citado: string | null; mensagem: string | null; status: string; resolved_at: string | null };
const T: Record<string, string> = { acesso: "Quer saber quais dados aparecem", correcao: "Quer corrigir um dado", exclusao: "Quer retirar o nome", oposicao: "Não concorda com o uso", informacao: "Tem uma dúvida", outro: "Outro assunto" };
const ST: [string, string][] = [["novo", "Novo"], ["em_analise", "Em análise"], ["atendido", "Atendido"], ["recusado", "Recusado com motivo"]];
const br = (d: string) => new Date(d.length === 10 ? d + "T12:00" : d).toLocaleDateString("pt-BR");
/** Pedidos de médicos e outros titulares (LGPD): prazo de 15 dias, e retirada do nome em um clique. Só o dono. */
export default function Titulares() {
  const [d, setD] = useState<{ ready?: boolean; pedidos: P[] } | null>(null), [msg, setMsg] = useState("");
  const [q, setQ] = useState(""), [hits, setHits] = useState<{ id: string; name: string }[]>([]);
  const load = () => fetch("/api/conformidade", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setD(j)).catch(() => {});
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const v = q.trim().replace(/[%_,()]/g, " "); if (v.length < 4) { setHits([]); return; } let on = true;
    const t = setTimeout(async () => { const { data } = await supa().from("ls_people").select("id,name").ilike("name", `%${v.split(/\s+/).join("%")}%`).is("merged_into", null).eq("opt_out", false).order("name").limit(8); if (on) setHits(data || []); }, 250);
    return () => { on = false; clearTimeout(t); };
  }, [q]);
  const post = async (b: unknown) => { const r = await fetch("/api/conformidade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok || j.error) { setMsg(j.error || "Não consegui gravar agora."); return null; } await load(); return j; };
  if (!d) return null;
  const open = d.pedidos.filter((p) => p.status === "novo" || p.status === "em_analise");
  return (
    <div className="ix-box" style={{ marginBottom: 16 }}>
      <div className="ix-box-h">Pedidos sobre dados pessoais{open.length ? ` · ${open.length} em aberto` : ""}</div>
      {d.pedidos.length ? d.pedidos.slice(0, 40).map((p) => <div key={p.id} className="cl-lead">
        <div><b>{p.nome}</b><small>{T[p.tipo] || p.tipo}{p.citado ? ` · aparece como ${p.citado}` : ""}</small>{p.mensagem ? <small>{p.mensagem}</small> : null}</div>
        <div><span>{p.protocolo}</span><small>{facts(`pedido em ${br(p.created_at)}`, p.resolved_at ? `respondido em ${br(p.resolved_at)}` : `responder até ${br(p.due_at)}`)}</small></div>
        <div className="cl-lead-a"><a className="btn" href={`mailto:${encodeURIComponent(p.email)}?subject=${encodeURIComponent(`Seu pedido ${p.protocolo}`)}`}>E-mail</a>
          <select className="lx-select" aria-label={`Situação do pedido de ${p.nome}`} value={p.status} onChange={(e) => post({ id: p.id, status: e.target.value })}>{ST.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      </div>) : <p className="ix-note" style={{ marginTop: 0 }}>Os pedidos feitos em /privacidade caem aqui, com prazo de 15 dias para responder.</p>}
      <div style={{ marginTop: 14 }}>
        <input className="input" placeholder="Retirar um nome da Lonora: digite o nome" aria-label="Retirar um nome da Lonora" value={q} onChange={(e) => { setQ(e.target.value); setMsg(""); }} />
        {hits.map((h) => <div key={h.id} className="ix-row lo-user"><span>{h.name}</span><button className="btn" onClick={async () => { if (!confirm(`Retirar ${h.name} de todas as telas e exportações?\n\nO nome fica só na lista de bloqueio, para não voltar nas próximas leituras.`)) return; const j = await post({ person_id: h.id }); if (j) { setMsg(`${j.name} saiu das telas. Quem está com o sistema aberto deixa de ver ao recarregar.`); setQ(""); } }}>Retirar</button></div>)}
        {q.trim().split(/\s+/).length >= 2 && q.trim().length >= 6 ? <div className="ix-row lo-user"><span>{q.trim()}<small className="lo-dim"> não está na lista? Bloqueie o nome completo: vale para publicações, cadastro CNES e próximas leituras.</small></span><button className="btn" onClick={async () => { const nome = q.trim(); if (!confirm(`Bloquear o nome ${nome}?\n\nQuem tem exatamente esse nome no cadastro CNES também deixa de aparecer.`)) return; const j = await post({ bloquear: nome }); if (j) { setMsg(`${j.name} está bloqueado. Quem está com o sistema aberto deixa de ver ao recarregar.`); setQ(""); } }}>Bloquear nome</button></div> : null}
        {msg ? <p className="ix-note" role="status">{msg}</p> : null}
      </div>
    </div>
  );
}
