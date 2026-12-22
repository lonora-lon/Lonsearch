"use client";
import { useState } from "react";
import { Brain } from "@/components/Brand";
import { Bridge, useStep } from "@/components/pages/Bridge";
import "@/components/pages/home.css";

export default function Login() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useStep();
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
    <div className="hq hq-in">
      <section className="hq-top">
        <div className="hq-left">
          <header className="hq-bar"><a href="/conheca" className="hq-logo"><i><Brain size={20} stroke={1.5} /></i>Lonora</a></header>
          <div>
            <div className="hq-hi">
              <h1>Entre na <em className="gc">sua conta.</em></h1>
              <p>Congressos, palestrantes, hospitais e mercado da saúde em um só lugar, com a fonte de cada número.</p>
            </div>
            <form className="hq-form" onSubmit={submit}>
              <h2>Acessar conta<small>Ambiente exclusivo da sua empresa.</small></h2>
              <label className="field">
                <span className="label">E-mail</span>
                <input className="input" type="email" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@empresa.com.br" />
              </label>
              <label className="field">
                <span className="label">Senha</span>
                <input className="input" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" />
              </label>
              {err && <div className="pill err" role="alert" style={{ alignSelf: "flex-start" }}>{err}</div>}
              <button className="btn btn-black" disabled={busy || !pw}>{busy ? "Entrando…" : "Entrar na Lonora"} <span aria-hidden>→</span></button>
              <p>Acesso somente por convite. <a href="/conheca">Conheça a Lonora</a></p>
            </form>
          </div>
          <span className="hq-mini">Dados por conta, protegidos por autenticação. <a href="/privacidade" target="_blank" rel="noreferrer">Privacidade</a></span>
        </div>
        <div className="hq-right">
          <div className="hq-aur" aria-hidden="true"><i /><i /><i /></div>
          <div className="hq-r-h"><h2>Do congresso ao mercado,{" "}<br />em quatro ligações.</h2></div>
          <Bridge step={step} setStep={setStep} />
        </div>
      </section>
    </div>
  );
}
