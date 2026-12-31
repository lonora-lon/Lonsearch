"use client";
/** Busca rápida (⌘K / Ctrl+K): contas, congressos, editais e estados num só lugar. Sem IA: texto normalizado. */
import { buscar } from "@/lib/intel/busca";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { LS } from "./store";
import type { LO } from "./lonora";
import { normTxt, today } from "./ui";
import { UF_NAMES } from "@/lib/intel/themes";
import { NF } from "../lib/intel/nf";

type Hit = { k: string; t: string; s: string; tag: string; go: () => void };

export function QuickSearch({ ls, lo, go, fam, ask }: { ls: LS; lo: LO; go: (p: string, s?: string) => void; fam: boolean; ask?: boolean }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(""), [i, setI] = useState(0);
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); } if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f);
  }, []);
  useEffect(() => { if (open) { setQ(""); setI(0); setTimeout(() => inp.current?.focus(), 30); } }, [open]);
  const hits = useMemo<Hit[]>(() => {
    const s = normTxt(q.trim()); if (s.length < 2) return [];
    const words = s.split(/\s+/);
    const out: Hit[] = [];
    for (const [uf, name] of buscar(Object.entries(UF_NAMES), q, ([u, n]) => `${n} ${u}`)) if ((s.length > 2 || normTxt(uf) === s)) out.push({ k: "uf" + uf, t: name, s: "Território: volume, crescimento, hospitais e agenda", tag: "Estado", go: () => go("mapa", uf) });
    for (const p of buscar(ls.people, q, (x) => [x.name, ...(x.aliases || [])])) out.push({ k: "p" + p.id, t: p.name, s: `${p.congress_count === 1 ? "1 congresso" : `${p.congress_count} congressos`} no arquivo${p.aliases?.length ? ` · também citado como ${p.aliases[0]}` : ""}`, tag: "Médico", go: () => go("perfis", p.id) });
    if (fam) for (const h of buscar(lo.hospitals.filter((x) => x.q12), q, (x) => `${x.name} ${x.city || ""} ${x.cnes} ${x.est?.legal_name || ""}`)) out.push({ k: "h" + h.cnes, t: h.name, s: `${[h.city, h.uf].filter(Boolean).join("/")} · ${NF.format(h.q12)} ${lo.fam?.proc} em 12 meses`, tag: "Conta", go: () => go("hospitais", h.cnes) });
    const t = today(), ago2 = String(Number(t.slice(0, 4)) - 2) + t.slice(4);
    for (const c of buscar(ls.congresses.filter((x) => x.status !== "descartado" && (x.start_date || "") >= ago2), q, (x) => `${x.name} ${x.city || ""} ${x.state || ""}`)) out.push({ k: "c" + c.id, t: c.name, s: `${c.start_date ? new Date(c.start_date + "T12:00").toLocaleDateString("pt-BR") : "data a confirmar"} · ${[c.city, c.state].filter(Boolean).join("/")}`, tag: (c.start_date || "") >= t ? "Congresso" : "Congresso realizado", go: () => go(fam ? "eventos" : "congressos", c.id) });
    if (fam) for (const b of buscar(lo.buys, q, (x) => `${x.orgao_name || ""} ${x.unit_name || ""} ${x.city || ""} ${x.title || ""}`)) out.push({ k: "b" + b.id, t: b.orgao_name || b.unit_name || "Órgão público", s: `${b.city ? `${b.city}/${b.uf} · ` : ""}${(b.title || "").slice(0, 80)}`, tag: "Edital", go: () => go("compras", b.id) });
    const rank = (h: Hit) => (normTxt(h.t).startsWith(words[0]) ? 0 : 1) + ({ Estado: 0, "Médico": 0.05, Conta: 0.1, Congresso: 0.2, Edital: 0.3 } as Record<string, number>)[h.tag] || 0.4;
    return out.sort((a, b) => rank(a) - rank(b)).slice(0, 9);
  }, [q, ls.congresses, ls.people, lo, fam, go]);
  return (
    <>
      <button className="qs-btn" onClick={() => setOpen(true)} aria-label="Buscar"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>Buscar<kbd>⌘K</kbd></button>
      {open ? createPortal(
        <div className="qs-back" onClick={() => setOpen(false)}>
          <div className="qs" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Busca rápida">
            <input ref={inp} value={q} placeholder={ask ? "Médico, hospital, congresso, estado ou uma pergunta" : fam ? "Médico, hospital, congresso, órgão ou estado" : "Médico, congresso, cidade ou estado"} onChange={(e) => { setQ(e.target.value); setI(0); }}
              onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(x + 1, hits.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); } if (e.key === "Enter" && hits[i]) { hits[i].go(); setOpen(false); } }} />
            <div className="qs-list">
              {hits.map((h, j) => <button key={h.k} className={j === i ? "on" : ""} onMouseEnter={() => setI(j)} onClick={() => { h.go(); setOpen(false); }}><em>{h.tag}</em><b>{h.t}</b><small>{h.s}</small></button>)}
              {q.trim().length >= 2 && !hits.length ? <p>Nada encontrado com “{q}”.</p> : null}
              {ask && q.trim().length >= 3 ? <button className="qs-ask" onClick={() => { go("pergunte", q.trim()); setOpen(false); }}><em>Pergunta</em><b>Perguntar à base: {q.trim()}</b><small>resposta com os congressos que a sustentam</small></button> : null}
              {q.trim().length < 2 ? <p>Digite pelo menos 2 letras. Use ↑ ↓ e Enter.</p> : null}
            </div>
          </div>
        </div>, document.body) : null}
    </>
  );
}
