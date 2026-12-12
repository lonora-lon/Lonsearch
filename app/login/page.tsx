"use client";
import { useEffect, useState } from "react";
import { Brain } from "@/components/Brand";
import { Showcase, SLIDES } from "@/components/pages/Home";

export default function Login() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [slide, setSlide] = useState(0);
  useEffect(() => { const r = setInterval(() => setSlide((x) => (x + 1) % SLIDES.length), 7000); return () => clearInterval(r); }, []);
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
    <div className="hz">
      <section className="hz-left">
        <div className="hz-tile"><Brain size={26} stroke={1.5} /></div>
        <div className="hz-eyebrow">Lonora</div>
        <h1 className="hz-title">Inteligência de mercado<br />e congressos para a saúde.</h1>
        <p className="hz-lead">Entre no ambiente onde SUS, hospitais, compras públicas, congressos e ciência viram um só patrimônio de inteligência.</p>
        <form className="hz-card hz-login" onSubmit={submit}>
          <div className="hz-card-h"><span><b>Acessar conta</b><small style={{ display: "block", marginTop: 4 }}>Ambiente exclusivo da sua empresa.</small></span>
            <span className="hz-lock"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg></span></div>
          <label className="field">
            <span className="label">E-mail</span>
            <input className="input" type="email" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@empresa.com.br" />
          </label>
          <label className="field">
            <span className="label">Senha</span>
            <input className="input" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" />
          </label>
          {err && <div className="pill err" style={{ alignSelf: "flex-start" }}>{err}</div>}
          <button className="btn btn-black hz-enter" disabled={busy || !pw}>{busy ? "Entrando…" : "Entrar na Lonora"} <span aria-hidden>→</span></button>
          <small className="faint" style={{ textAlign: "center" }}>Acesso somente por convite. <a href="/conheca" style={{ color: "inherit", textDecoration: "underline" }}>Conheça a Lonora</a></small>
        </form>
        <div className="hz-foot">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6Z" /><path d="m9 12 2 2 4-4" /></svg>
          Dados por conta, protegidos por autenticação. <a href="/privacidade" target="_blank" rel="noreferrer">Privacidade</a>
        </div>
      </section>
      <Showcase slide={slide} setSlide={setSlide} stats={null} />
    </div>
  );
}
