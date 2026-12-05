"use client";
import { useState } from "react";
import { Orb } from "@/components/Orb";

export default function Login() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: pw }) });
      if (r.ok) { window.location.href = "/"; return; }
      const j = await r.json().catch(() => ({}));
      setErr(j?.error || "Senha incorreta");
    } catch { setErr("Sem conexão. Tente de novo."); }
    setBusy(false);
  };
  return (
    <div className="login">
      <div className="card login-card frame" style={{ minHeight: 0, display: "grid" }}>
        <form className="login-left" onSubmit={submit}>
          <div className="brand"><div className="brand-mark">LS</div><div className="brand-name">LONSEARCH</div></div>
          <div>
            <h1 style={{ margin: "18px 0 6px", fontSize: 28, fontWeight: 650, letterSpacing: "-0.03em" }}>Radar de congressos médicos</h1>
            <p className="muted" style={{ margin: 0, lineHeight: 1.5 }}>Busca diária automática, programação científica e mapa de palestrantes.</p>
          </div>
          <label className="field">
            <span className="label">Senha de acesso</span>
            <input className="input" type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" style={{ height: 40 }} />
          </label>
          {err && <div className="pill err" style={{ alignSelf: "flex-start" }}>{err}</div>}
          <button className="btn btn-black" disabled={busy || !pw}>{busy ? "Entrando…" : "Entrar"}</button>
          <small className="faint" style={{ marginTop: "auto" }}>Lonora · Longecta</small>
        </form>
        <div className="login-right"><Orb /></div>
      </div>
    </div>
  );
}
