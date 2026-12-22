"use client";
import "../app/legal.css";
import { useEffect, useState } from "react";
import { LEGAL } from "@/lib/legal";
import { logout } from "./logout";

/** Primeiro acesso (ou termos novos): o cliente lê, aceita e o aceite fica registrado com versão, data e IP. */
export function TermsGate() {
  const [need, setNeed] = useState(false), [ok, setOk] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { fetch("/api/conta", { cache: "no-store" }).then((r) => r.json()).then((j) => setNeed(j.accepted === false)).catch(() => {}); }, []);
  if (!need) return null;
  return (
    <div className="tg" role="dialog" aria-modal="true" aria-labelledby="tgh"><div className="tg-in">
      <h2 id="tgh">Antes de entrar</h2>
      <p>Leia os <a href="/termos" target="_blank" rel="noreferrer">Termos de uso</a> e a <a href="/privacidade" target="_blank" rel="noreferrer">Privacidade</a>. Em resumo:</p>
      <ul><li>Aqui há fatos públicos com fonte; cálculos aparecem como cálculo.</li><li>A Lonora não recomenda médico, congresso nem compra.</li><li>Dados de profissionais só podem ter uso profissional legítimo.</li></ul>
      <label className="ck"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /><span>Li e aceito os Termos de uso, em meu nome e pela empresa que represento.</span></label>
      {err ? <p className="tg-msg er" role="alert">{err}</p> : null}
      <div className="tg-f"><button className="go" disabled={!ok || busy} onClick={async () => { setBusy(true); setErr(""); const r = await fetch("/api/conta", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accept: LEGAL.version }) }).catch(() => null); setBusy(false); if (r?.ok) setNeed(false); else setErr("Não consegui registrar o aceite. Tente de novo."); }}>Aceitar e entrar</button><button className="no" onClick={() => logout()}>Sair</button></div>
    </div></div>
  );
}
/** Troca de senha do próprio usuário (a provisória aparece uma vez só para quem cria o acesso). */
export function PasswordBox({ close }: { close: () => void }) {
  const [a, setA] = useState(""), [b, setB] = useState(""), [c, setC] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && close(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [close]);
  return (
    <div className="tg" role="dialog" aria-modal="true" aria-labelledby="pwh" onClick={close}><form className="tg-in" onClick={(e) => e.stopPropagation()} onSubmit={async (e) => {
      e.preventDefault(); if (b !== c) { setMsg({ ok: false, t: "As duas senhas novas estão diferentes." }); return; }
      setBusy(true); const r = await fetch("/api/conta", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: a, new_password: b }) }).catch(() => null); const j = await r?.json().catch(() => ({})); setBusy(false);
      if (r?.ok) { setMsg({ ok: true, t: "Senha trocada." }); setA(""); setB(""); setC(""); } else setMsg({ ok: false, t: j?.error || "Não consegui trocar agora. Tente de novo." });
    }}>
      <h2 id="pwh">Trocar a senha</h2>
      <label className="fld">Senha atual<input type="password" autoComplete="current-password" required value={a} onChange={(e) => setA(e.target.value)} /></label>
      <label className="fld">Senha nova, com 10 caracteres ou mais<input type="password" autoComplete="new-password" required minLength={10} maxLength={200} value={b} onChange={(e) => setB(e.target.value)} /></label>
      <label className="fld">Repita a senha nova<input type="password" autoComplete="new-password" required minLength={10} maxLength={200} value={c} onChange={(e) => setC(e.target.value)} /></label>
      {msg ? <p className={`tg-msg ${msg.ok ? "ok" : "er"}`} role="status">{msg.t}</p> : null}
      <div className="tg-f"><button className="go" disabled={busy}>{busy ? "Trocando…" : "Trocar senha"}</button><button type="button" className="no" onClick={close}>Fechar</button></div>
    </form></div>
  );
}
