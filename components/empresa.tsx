"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useMe } from "./me";
import { Menu } from "./Pop";
import { ETAPAS } from "./jornada";
import type { Insight } from "./insights";
import { GUARDA_CLIENTE } from "@/lib/guarda";
import "./empresa.css";

/** Área privada da empresa: o que ela respondeu sobre cada sinal e a etapa de cada conta. Nada daqui entra na base comum. */
export async function emp(action: string, body: Record<string, unknown> = {}): Promise<any> {
  return fetch("/api/empresa", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...body }) }).then((r) => r.json()).catch(() => ({ error: "Sem conexão. Tente de novo." }));
}
export type Verd = "ja_sabia" | "irrelevante" | "investigar" | "incorreto" | "decidi";
export const VERD: Record<Verd, string> = { investigar: "Investigar", decidi: "Tomei uma decisão", ja_sabia: "Já sabia", irrelevante: "Não serve para nós", incorreto: "Dado incorreto" };
export type Ret = { id: string; area: string; family: string | null; sig_id: string; title: string; cnes: string | null; verdict: Verd; decision: string | null; created_at: string; updated_at: string };
export type Conta = { cnes: string; status: string; label: string | null; stage: number | null; next_action: string | null; next_at: string | null; owner_name: string | null; updated_at: string };

// uma leitura por sessão, compartilhada por todas as telas
type St = { ret: Ret[]; contas: Conta[]; ok: boolean };
let st: St = { ret: [], contas: [], ok: false }; const ouve = new Set<() => void>(); let lendo = false;
const muda = (n: Partial<St>) => { st = { ...st, ...n }; ouve.forEach((f) => f()); };
export const relerContas = () => emp("stage_list").then((r) => r.results && muda({ contas: r.results }));
export function useEmpresa() {
  const { me } = useMe(), cli = GUARDA_CLIENTE && me?.role === "cliente";
  const s = useSyncExternalStore((f) => { ouve.add(f); return () => ouve.delete(f); }, () => st, () => st);
  useEffect(() => { if (!cli || st.ok || lendo) return; lendo = true; Promise.all([emp("feedback_list"), emp("stage_list")]).then(([a, b]) => { lendo = false; if (!a.error && !b.error) muda({ ret: a.results || [], contas: b.results || [], ok: true }); }); }, [cli]);
  return { ...s, cli };
}
export async function responder(x: { sig_id: string; title: string; area: string; family?: string; cnes?: string | null; verdict: Verd; decision?: string | null }) {
  const r = await emp("feedback_set", x); if (!r.result) return r.error || "Não consegui salvar.";
  muda({ ret: [r.result, ...st.ret.filter((y) => y.sig_id !== x.sig_id)] }); return null;
}
export async function desfazer(id: string) { const r = await emp("feedback_remove", { id }); if (r.ok) muda({ ret: st.ret.filter((x) => x.id !== id) }); }

/** Resposta da empresa a um sinal: útil, já sabia, incorreto… e a decisão que saiu dele. */
export function Resposta({ x, area, family }: { x: Insight; area: string; family?: string }) {
  const { cli, ret } = useEmpresa(), at = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false), [txt, setTxt] = useState(""), [esc, setEsc] = useState(false), [err, setErr] = useState("");
  const cur = ret.find((r) => r.sig_id === x.id);
  if (!cli) return null;
  const go = async (verdict: Verd, decision?: string) => { const e = await responder({ sig_id: x.id, title: x.title, area, family, cnes: x.cnes || null, verdict, decision }); if (e) setErr(e); else { setOpen(false); setEsc(false); setErr(""); } };
  return (
    <>
      <button ref={at} className={`em-resp ${cur ? "on" : ""}`} onClick={() => { setOpen(!open); setTxt(cur?.decision || ""); setEsc(false); }} aria-haspopup="menu" aria-expanded={open}>{cur ? VERD[cur.verdict] : "Decidir"}</button>
      {open ? <Menu anchor={at} onClose={() => setOpen(false)} width={290} className="em-menu" role="dialog">
        {esc ? <div className="em-dec"><b>O que vocês decidiram?</b><textarea autoFocus rows={3} maxLength={1500} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Ex.: mandar uma segunda pessoa ao congresso" /><div><button className="lo-btn-ghost" onClick={() => setEsc(false)}>Voltar</button><button className="lo-btn" disabled={!txt.trim()} onClick={() => go("decidi", txt.trim())}>Salvar decisão</button></div></div>
          : <>{(Object.keys(VERD) as Verd[]).map((v) => <button key={v} className={`em-op ${cur?.verdict === v ? "on" : ""}`} onClick={() => (v === "decidi" ? setEsc(true) : go(v))}>{VERD[v]}</button>)}
            {cur ? <button className="em-op dim" onClick={() => { desfazer(cur.id); setOpen(false); }}>Desfazer</button> : null}</>}
        {err ? <p className="em-err">{err}</p> : <p className="em-nota">Só a sua empresa vê.</p>}
      </Menu> : null}
    </>
  );
}

/** Etapa da conta informada pela própria empresa (vale para o hospital privado, onde não há edital). */
export function EtapaConta({ cnes }: { cnes: string }) {
  const { cli, contas } = useEmpresa(), c = contas.find((x) => x.cnes === cnes);
  const [f, setF] = useState<{ stage: string; next_action: string; next_at: string; owner_name: string } | null>(null), [busy, setBusy] = useState(false);
  if (!cli || !c) return null;
  if (!f) return (
    <div className="em-etp">
      <span><b>{c.stage ? `${c.stage} de 6 · ${ETAPAS[c.stage - 1]}` : "Etapa ainda não informada pela sua equipe"}</b><small>{[c.next_action, c.next_at && `até ${new Date(c.next_at + "T12:00").toLocaleDateString("pt-BR")}`, c.owner_name].filter(Boolean).join(" · ") || "Registre a próxima ação e quem cuida dela."}</small></span>
      <button className="lo-more" onClick={() => setF({ stage: String(c.stage || ""), next_action: c.next_action || "", next_at: c.next_at || "", owner_name: c.owner_name || "" })}>{c.stage || c.next_action ? "Atualizar" : "Registrar"}</button>
    </div>
  );
  return (
    <form className="em-form" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const r = await emp("stage_set", { cnes, ...f, stage: Number(f.stage) || null }); setBusy(false); if (r.result) { await relerContas(); setF(null); } else alert(r.error || "Não consegui salvar."); }}>
      <label>Etapa<select value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value })}><option value="">A confirmar</option>{ETAPAS.map((t, i) => <option key={t} value={i + 1}>{i + 1} · {t}</option>)}</select></label>
      <label className="g">Próxima ação<input value={f.next_action} maxLength={300} onChange={(e) => setF({ ...f, next_action: e.target.value })} placeholder="Ex.: enviar ficha técnica à engenharia clínica" /></label>
      <label>Até<input type="date" value={f.next_at} onChange={(e) => setF({ ...f, next_at: e.target.value })} /></label>
      <label>Quem cuida<input value={f.owner_name} maxLength={80} onChange={(e) => setF({ ...f, owner_name: e.target.value })} placeholder="Da sua equipe" /></label>
      <div><button type="button" className="lo-btn-ghost" onClick={() => setF(null)}>Cancelar</button><button className="lo-btn" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</button></div>
    </form>
  );
}
/** as seis etapas em uma linha fina, com a atual acesa */
export const Trilha = ({ n }: { n: number }) => <span className="em-tri" role="img" aria-label={`Etapa ${n} de 6: ${ETAPAS[n - 1]}`}>{ETAPAS.map((t, i) => <i key={t} className={i + 1 < n ? "p" : i + 1 === n ? "on" : ""} title={`${i + 1} · ${t}`} />)}</span>;
