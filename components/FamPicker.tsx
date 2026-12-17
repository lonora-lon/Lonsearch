"use client";
import { useContext, useEffect, useRef, useState } from "react";
import { useFam, LoCtx, type Family } from "./lonora";
import { usePrefs, PERFIS, CANAIS, type Perfil, type Canal } from "./prefs";
import { UF_NAMES } from "@/lib/intel/themes";
const ufName = (u: string) => UF_NAMES[u] || u;

/**
 * O RECORTE é um só (arquivo mãe, pp. 48–50): linhas de produto + estados + perfil e canal. Várias linhas ou "Todas"
 * são consolidadas com contagem distinta (hospital, edital e palestra entram uma vez só). Recortes salvos por equipe
 * (Diretoria, Vendas, Marketing…) guardam tudo junto, neste navegador. "Ajustar recorte" abre este mesmo painel.
 */
type Saved = { name: string; ids: string[]; ufs?: string[]; canal?: Canal; perfil?: Perfil };
export const openRecorte = () => window.dispatchEvent(new Event("lonora:recorte"));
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
  const lo = useContext(LoCtx);
  const { prefs, save } = usePrefs();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(sel);
  const [ufs, setUfs] = useState<string[]>([]);
  const [canal, setCanal] = useState<Canal>("licitacao");
  const [perfil, setPerfil] = useState<Perfil>("marketing");
  const [saved, setSaved] = useState<Saved[]>([]);
  const [name, setName] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const on = () => setOpen(true); window.addEventListener("lonora:recorte", on); return () => window.removeEventListener("lonora:recorte", on); }, []);
  useEffect(() => { if (open) { setDraft(sel); setUfs(prefs?.ufs || []); setCanal(prefs?.canal || "licitacao"); setPerfil(prefs?.perfil || "marketing"); setSaved(readSaved()); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); };
  }, [open]);
  if (!fams.length) return null;
  const allUFs = [...new Set((lo?.hospitals || []).map((h) => h.uf).filter(Boolean) as string[])].sort();
  const n = sel.length, all = n === fams.length;
  const lineLabel = all ? "Todas as linhas" : n === 1 ? fam?.short : n === 2 ? fams.filter((f) => sel.includes(f.id)).map((f) => f.short).join(" + ") : `${fams.find((f) => f.id === sel[0])?.short} e mais ${n - 1}`;
  const pu = prefs?.ufs || [];
  const ufLabel = !pu.length ? "Brasil" : pu.length <= 3 ? pu.join(", ") : `${pu.length} estados`;
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  const changed = !same(draft, sel) || !same(ufs, pu) || canal !== (prefs?.canal || "licitacao") || perfil !== (prefs?.perfil || "marketing");
  const apply = () => { if (!draft.length) return; setSel(draft); save({ ...(prefs || { tour: true }), perfil, ufs, canal }); setOpen(false); };
  const store = (l: Saved[]) => { setSaved(l); try { localStorage.setItem(KEY(), JSON.stringify(l)); } catch {} };
  const saveAs = () => { const nm = name.trim().slice(0, 40); if (!nm || !draft.length) return; store([...saved.filter((s) => s.name.toLowerCase() !== nm.toLowerCase()), { name: nm, ids: draft, ufs, canal, perfil }]); setName(""); };
  const load = (s: Saved) => { setDraft(s.ids.filter((id) => fams.some((f) => f.id === id))); setUfs(s.ufs || []); if (s.canal) setCanal(s.canal); if (s.perfil) setPerfil(s.perfil); };
  const noSus = fams.filter((f) => draft.includes(f.id) && f.id === "lipedema");
  const ambu = fams.filter((f) => draft.includes(f.id) && (f.id === "diag_vasc" || f.id === "diag_cardio"));
  return (
    <div className="fp" ref={ref}>
      <button type="button" className="fp-btn" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="dialog">
        <span className="fp-k">Recorte</span>
        <b>{fams.length > 1 ? lineLabel : fam?.short}<em> · {ufLabel}</em></b>
        {!all && n > 2 ? <span className="fp-n">{n}</span> : null}
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
      </button>
      {open ? (
        <div className="fp-pop" role="dialog" aria-label="Recorte">
          <div className="fp-h"><b>Seu recorte</b><span>Linhas, estados e como sua empresa vende. Vale para todas as telas; a Lonora junta as linhas sem contar duas vezes o mesmo hospital, edital ou palestra.</span></div>
          {saved.length ? (
            <div className="fp-saved">
              <span className="fp-k">Recortes salvos</span>
              {saved.map((s) => (
                <span key={s.name} className="fp-chip">
                  <button type="button" onClick={() => load(s)}>{s.name}<small>{s.ids.length} linha{s.ids.length === 1 ? "" : "s"}{s.ufs?.length ? ` · ${s.ufs.length} UF` : ""}</small></button>
                  <button type="button" className="x" aria-label={`Apagar recorte ${s.name}`} onClick={() => store(saved.filter((x) => x.name !== s.name))}>×</button>
                </span>
              ))}
            </div>
          ) : null}
          {fams.length > 1 ? <><div className="fp-sec">1 · Linhas de produto</div><LineChecklist fams={fams} draft={draft} setDraft={setDraft} /></> : null}
          <div className="fp-sec">{fams.length > 1 ? "2 · " : ""}Estados</div>
          <div className="fp-ufs">
            <button type="button" className={!ufs.length ? "on" : ""} onClick={() => setUfs([])}>Brasil inteiro</button>
            {allUFs.map((u) => <button type="button" key={u} className={ufs.includes(u) ? "on" : ""} title={ufName(u)} onClick={() => setUfs(ufs.includes(u) ? ufs.filter((x) => x !== u) : [...ufs, u])}>{u}</button>)}
          </div>
          <div className="fp-sec">{fams.length > 1 ? "3 · " : ""}Perfil e canal de venda</div>
          <div className="fp-row">
            <label><span>Perfil</span><select value={perfil} onChange={(e) => setPerfil(e.target.value as Perfil)}>{(Object.keys(PERFIS) as Perfil[]).map((k) => <option key={k} value={k}>{PERFIS[k].l}</option>)}</select></label>
            <label><span>Canal</span><select value={canal} onChange={(e) => setCanal(e.target.value as Canal)}>{(Object.keys(CANAIS) as Canal[]).map((k) => <option key={k} value={k}>{CANAIS[k].l}</option>)}</select></label>
          </div>
          <div className="fp-notes">
            {draft.length > 1 ? <p>Com mais de uma linha, planos de saúde (ANS) ficam fora da soma: uma internação pode ter procedimentos de duas linhas e contaria duas vezes.</p> : null}
            {noSus.length ? <p>Lipedema não tem procedimento próprio na tabela do SUS: entra em congressos, ciência e estudos, não em volume SUS.</p> : null}
            {ambu.length ? <p>{ambu.map((f) => f.short).join(" e ")}: exames são ambulatoriais; o volume aparece na produção ambulatorial de cada hospital, não nas internações.</p> : null}
          </div>
          <div className="fp-f">
            <div className="fp-save"><input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveAs()} placeholder="Salvar como… (ex.: Vendas)" maxLength={40} /><button type="button" className="lo-btn-ghost" disabled={!name.trim() || !draft.length} onClick={saveAs}>Salvar</button></div>
            <button type="button" className="lo-btn" disabled={!draft.length || !changed} onClick={apply}>{draft.length ? "Aplicar recorte" : "Marque uma linha"}</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
