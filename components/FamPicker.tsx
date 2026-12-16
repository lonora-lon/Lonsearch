"use client";
import { useEffect, useRef, useState } from "react";
import { useFam, type Family } from "./lonora";

/**
 * Recorte de linhas (arquivo mãe, pp. 48–50): marca várias linhas da área, ou "Todas", e a Lonora consolida
 * com contagem distinta (hospital, edital e aula entram uma vez só). Recortes salvos por equipe (Diretoria,
 * Vendas, Marketing…) ficam neste navegador.
 */
type Saved = { name: string; ids: string[] };
const KEY = () => `lonora.recortes.${(typeof location !== "undefined" ? location.hash.split("/")[1] : "") || "vascular"}`;
const readSaved = (): Saved[] => { try { const j = JSON.parse(localStorage.getItem(KEY()) || "[]"); return Array.isArray(j) ? j : []; } catch { return []; } };

/** Lista de marcação (usada no seletor e no primeiro acesso). */
export function LineChecklist({ fams, draft, setDraft }: { fams: Family[]; draft: string[]; setDraft: (ids: string[]) => void }) {
  const all = draft.length === fams.length;
  const toggle = (id: string) => setDraft(draft.includes(id) ? draft.filter((x) => x !== id) : [...draft, id]);
  return (
    <div className="fp-list">
      <button type="button" className={`fp-all ${all ? "on" : ""}`} onClick={() => setDraft(all ? [] : fams.map((f) => f.id))}>
        <i aria-hidden>{all ? "✓" : ""}</i><b>Todas da área</b><small>{fams.length} linhas · visão consolidada</small>
      </button>
      <div className="fp-grid">
        {fams.map((f) => {
          const on = draft.includes(f.id);
          return (
            <button type="button" key={f.id} className={on ? "on" : ""} onClick={() => toggle(f.id)} aria-pressed={on} title={f.label}>
              <i aria-hidden>{on ? "✓" : ""}</i><span><b>{f.short}</b>{f.trade ? <small>{f.trade}</small> : null}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function FamPicker() {
  const { fams, fam, sel, setSel } = useFam();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(sel);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [name, setName] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) { setDraft(sel); setSaved(readSaved()); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); };
  }, [open]);
  if (fams.length < 2) return null;
  const n = sel.length, all = n === fams.length;
  const changed = draft.length !== sel.length || draft.some((x) => !sel.includes(x));
  const apply = () => { if (draft.length) { setSel(draft); setOpen(false); } };
  const store = (l: Saved[]) => { setSaved(l); try { localStorage.setItem(KEY(), JSON.stringify(l)); } catch {} };
  const saveAs = () => { const nm = name.trim().slice(0, 40); if (!nm || !draft.length) return; store([...saved.filter((s) => s.name.toLowerCase() !== nm.toLowerCase()), { name: nm, ids: draft }]); setName(""); };
  const noSus = fams.filter((f) => draft.includes(f.id) && f.id === "lipedema");
  return (
    <div className="fp" ref={ref}>
      <button type="button" className="fp-btn" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="dialog">
        <span className="fp-k">Linhas</span>
        <b>{all ? "Todas da área" : n === 1 ? fam?.short : n === 2 ? fams.filter((f) => sel.includes(f.id)).map((f) => f.short).join(" + ") : `${fams.find((f) => f.id === sel[0])?.short} e mais ${n - 1}`}</b>
        {!all && n > 2 ? <span className="fp-n">{n}</span> : null}
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
      </button>
      {open ? (
        <div className="fp-pop" role="dialog" aria-label="Linhas de produto">
          <div className="fp-h"><b>Linhas de produto</b><span>Marque uma ou várias. A Lonora junta tudo sem contar duas vezes o mesmo hospital, edital ou palestra.</span></div>
          {saved.length ? (
            <div className="fp-saved">
              <span className="fp-k">Recortes salvos</span>
              {saved.map((s) => (
                <span key={s.name} className="fp-chip">
                  <button type="button" onClick={() => setDraft(s.ids.filter((id) => fams.some((f) => f.id === id)))}>{s.name}<small>{s.ids.length}</small></button>
                  <button type="button" className="x" aria-label={`Apagar recorte ${s.name}`} onClick={() => store(saved.filter((x) => x.name !== s.name))}>×</button>
                </span>
              ))}
            </div>
          ) : null}
          <LineChecklist fams={fams} draft={draft} setDraft={setDraft} />
          <div className="fp-notes">
            {draft.length > 1 ? <p>Com mais de uma linha, planos de saúde (ANS) ficam fora da soma: uma internação pode ter procedimentos de duas linhas e contaria duas vezes.</p> : null}
            {noSus.length ? <p>Lipedema não tem procedimento próprio na tabela do SUS: entra em congressos, ciência e estudos, não em volume SUS.</p> : null}
          </div>
          <div className="fp-f">
            <div className="fp-save"><input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveAs()} placeholder="Salvar como… (ex.: Vendas)" maxLength={40} /><button type="button" className="lo-btn-ghost" disabled={!name.trim() || !draft.length} onClick={saveAs}>Salvar</button></div>
            <button type="button" className="lo-btn" disabled={!draft.length || !changed} onClick={apply}>{draft.length ? `Ver ${draft.length === fams.length ? "todas" : draft.length === 1 ? "1 linha" : `${draft.length} linhas`}` : "Marque uma linha"}</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
