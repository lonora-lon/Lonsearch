"use client";
import { useEffect, useState } from "react";

const TIPOS: [string, string][] = [["acesso", "Saber quais dados meus aparecem"], ["correcao", "Corrigir um dado"], ["exclusao", "Retirar o meu nome"], ["oposicao", "Não concordo com o uso dos meus dados"], ["informacao", "Tirar uma dúvida"], ["outro", "Outro assunto"]];
/** Canal do titular (LGPD, art. 18): grava o pedido com protocolo e prazo. Fora do ar, vira e-mail. */
export default function TitularForm({ mail }: { mail: string }) {
  const [ready, setReady] = useState<boolean | null>(null);
  const [f, setF] = useState({ nome: "", email: "", tipo: "acesso", citado: "", mensagem: "", site: "" });
  const [t0] = useState(() => Date.now());
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [done, setDone] = useState<{ protocolo?: string; prazo?: string } | null>(null);
  useEffect(() => { fetch("/api/titular").then((r) => r.json()).then((j) => setReady(!!j.ready)).catch(() => setReady(false)); }, []);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  if (done) return <div className="lg-done" role="status"><b>Pedido recebido{done.protocolo ? `: ${done.protocolo}` : ""}.</b><span>{done.prazo ? `Respondemos por e-mail até ${done.prazo.split("-").reverse().join("/")}.` : "Respondemos por e-mail em até 15 dias."} Guarde o número do protocolo.</span></div>;
  if (ready === false) return <p>{mail ? <>Escreva para <a href={`mailto:${mail}?subject=Dados%20pessoais%20na%20Lonora`}>{mail}</a>. Respondemos em até 15 dias.</> : "O formulário está fora do ar agora. Volte em alguns minutos."}</p>;
  return (
    <form className="lg-form" onSubmit={async (e) => {
      e.preventDefault(); setErr(""); setBusy(true);
      const r = await fetch("/api/titular", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, t: Date.now() - t0 }) }).catch(() => null);
      const j = await r?.json().catch(() => ({})); setBusy(false);
      if (r?.ok && j?.ok) setDone(j); else setErr(j?.error && j.error !== "indisponivel" ? j.error : `Não consegui registrar agora. ${mail ? `Escreva para ${mail}.` : "Tente de novo em alguns minutos."}`);
    }}>
      <label>Seu nome<input required minLength={3} maxLength={160} autoComplete="name" value={f.nome} onChange={set("nome")} /></label>
      <label>Seu e-mail<input required type="email" maxLength={160} autoComplete="email" value={f.email} onChange={set("email")} /></label>
      <label className="w">O que você precisa<select value={f.tipo} onChange={set("tipo")}>{TIPOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label className="w">Nome como aparece na Lonora, se for diferente<input maxLength={300} value={f.citado} onChange={set("citado")} /></label>
      <label className="w">Detalhes<textarea rows={4} maxLength={3000} value={f.mensagem} onChange={set("mensagem")} /></label>
      <input className="lg-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.site} onChange={set("site")} />
      <p className="w lg-n">Usamos estes dados só para responder ao pedido e comprovar a resposta. Não envie documentos nem dados de saúde.</p>
      {err ? <p className="w lg-err" role="alert">{err}</p> : null}
      <button className="w" disabled={busy || ready === null}>{busy ? "Enviando…" : "Enviar pedido"}</button>
    </form>
  );
}
