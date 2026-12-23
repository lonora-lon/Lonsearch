"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Area } from "./store";
import { donoDoCofre, esvaziaCofre, respira } from "@/lib/cofre";
import type { Line, Decision } from "./lines";
import { GUARDA_CLIENTE } from "@/lib/guarda";

export type Role = "dono" | "cliente" | "robo";
export type Me = {
  role: Role;
  user: { name: string | null; email: string | null };
  org: { name: string; plan: string; areas: Area[]; family: string | null; families?: string[] | null } | null;
};
export type Saved = { id: string; kind: "hospital" | "compra" | "congresso" | "publicacao"; ref: string; label: string | null; note: string | null; created_at: string };

type Ctx = {
  me: Me | null;
  isOwner: boolean;
  areas: Area[] | null; // null = todas
  saved: Saved[];
  isSaved: (kind: Saved["kind"], ref: string) => Saved | undefined;
  toggleSave: (kind: Saved["kind"], ref: string, label: string) => Promise<void>;
  /** linhas de produto da empresa (M21): montam a tela dela */
  lines: Line[];
  decisions: Decision[];
};
const C = createContext<Ctx>({ me: null, isOwner: false, areas: null, saved: [], isSaved: () => undefined, toggleSave: async () => {}, lines: [], decisions: [] });
export const useMe = () => useContext(C);

export function MeProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [saved, setSaved] = useState<Saved[]>([]);
  useEffect(() => {
    let alive = true;
    (async () => {
      for (let i = 0; alive; i++) {
        try {
          const r = await fetch("/api/me", { cache: "no-store" });
          if (r.status === 401) { await esvaziaCofre(); location.href = "/login"; return; }
          if (r.ok) { const j = await r.json(); await donoDoCofre([j.role, j.user?.email, j.org?.name, j.org?.areas, j.org?.families].join("|")); if (alive) setMe(j); break; }
        } catch {}
        await respira(Math.min(8000, 1200 * (i + 1)));
      }
    })();
    return () => { alive = false; };
  }, []);
  const loadSaved = useCallback(async () => {
    try { const r = await fetch("/api/saved", { cache: "no-store" }); if (r.ok) setSaved((await r.json()).results || []); } catch {}
  }, []);
  useEffect(() => { if (GUARDA_CLIENTE && me?.role === "cliente") loadSaved(); }, [me, loadSaved]);
  const [lines, setLines] = useState<Line[]>([]);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  useEffect(() => {
    if (me?.role !== "cliente") return;
    fetch("/api/priv", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "lines_list" }) })
      .then((r) => r.json()).then((j) => { setLines(j.lines || []); setDecisions(j.decisions || []); }).catch(() => {});
  }, [me]);
  const isSaved = useCallback((kind: Saved["kind"], ref: string) => saved.find((s) => s.kind === kind && s.ref === ref), [saved]);
  const toggleSave = useCallback(async (kind: Saved["kind"], ref: string, label: string) => {
    const cur = saved.find((s) => s.kind === kind && s.ref === ref);
    if (cur) {
      setSaved((l) => l.filter((x) => x.id !== cur.id));
      const r = await fetch(`/api/saved?id=${encodeURIComponent(cur.id)}`, { method: "DELETE" });
      if (!r.ok) { alert("Não consegui remover. Tente de novo."); loadSaved(); }
    } else {
      const r = await fetch("/api/saved", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, ref, label }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.result) { alert(j.error || "Não consegui salvar. Tente de novo."); return; }
      setSaved((l) => [j.result, ...l]);
    }
  }, [saved, loadSaved]);
  const isOwner = me?.role === "dono";
  const areas = me?.role === "cliente" ? ((me.org?.areas || []) as Area[]) : null;
  return <C.Provider value={{ me, isOwner, areas, saved, isSaved, toggleSave, lines, decisions }}>{children}</C.Provider>;
}

/** Botão de salvar (só aparece para empresas clientes; o dono não tem lista própria). */
export function SaveBtn({ kind, refId, label }: { kind: Saved["kind"]; refId: string; label: string }) {
  const { me, isSaved, toggleSave } = useMe();
  const [busy, setBusy] = useState(false);
  if (!GUARDA_CLIENTE || me?.role !== "cliente") return null;
  const on = !!isSaved(kind, refId);
  return (
    <button className={`lo-save ${on ? "on" : ""}`} disabled={busy} onClick={async (e) => { e.stopPropagation(); setBusy(true); try { await toggleSave(kind, refId, label); } finally { setBusy(false); } }}>
      <svg width="13" height="13" viewBox="0 0 16 16" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5"><path d="M4 2.5h8a.5.5 0 0 1 .5.5v10.6L8 10.8l-4.5 2.8V3a.5.5 0 0 1 .5-.5Z" /></svg>
      {on ? "Salvo" : "Salvar"}
    </button>
  );
}
