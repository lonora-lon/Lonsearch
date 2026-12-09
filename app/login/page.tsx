"use client";
import { useState } from "react";
import { Prism } from "@/components/Brand";

export default function Login() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: email.trim(), password: pw }) });
      if (r.ok) { window.location.href = "/"; return; }
      const j = await r.json().catch(() => ({}));
      setErr(j?.error || "E-mail ou senha incorretos");
    } catch { setErr("Sem conexão. Tente de novo."); }
    setBusy(false);
  };
  return (
    <div className="login lo-login">
      <div className="lo-ribbon" aria-hidden="true" />
      <form className="lo-login-card" onSubmit={submit}>
        <div className="brand lo-brand"><Prism size={40} /><div className="lo-word lo-word-xl">Lonora<sup>™</sup></div></div>
        <div>
          <h1><b>Inteligência que conecta</b><br />ciência, mercado e decisões.</h1>
          <p className="muted">Dados e conhecimento em uma única plataforma para a indústria da saúde.</p>
        </div>
        <label className="field">
          <span className="label">E-mail</span>
          <input className="input" type="email" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@empresa.com.br" />
        </label>
        <label className="field">
          <span className="label">Senha</span>
          <input className="input" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" />
        </label>
        {err && <div className="pill err" style={{ alignSelf: "flex-start" }}>{err}</div>}
        <button className="btn btn-black" disabled={busy || !pw}>{busy ? "Entrando…" : "Entrar"}</button>
        <small className="faint">Administrador: deixe o e-mail em branco e use a senha mestra. · <a href="/privacidade" target="_blank" rel="noreferrer">Privacidade</a></small>
      </form>
    </div>
  );
}
