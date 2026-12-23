"use client";
/** Um botão só: a pessoa escolhe para quem é e o arquivo baixa pronto. Nada para preencher, nada fica guardado na Lonora. */
import { useRef, useState } from "react";
import type { LS } from "./store";
import type { LO } from "./lonora";
import type { CI } from "./congressIntel";
import { Menu } from "./Pop";
import type { Versao } from "./dossie";

const OP: [Versao | "dados", string, string][] = [["marketing", "Para o marketing", "PowerPoint, com tema, quem falou, hospitais e edições"], ["diretoria", "Para a diretoria", "PowerPoint, em uma página"], ["compliance", "Para o compliance", "PowerPoint, só os fatos do evento"], ["dados", "Todos os dados", "Excel, para filtrar e ordenar"]];
export function DossieBtn({ ls, lo, x, talks }: { ls: LS; lo: LO; x: CI; talks: any[] }) {
  const at = useRef<HTMLButtonElement>(null), [open, setOpen] = useState(false), [st, setSt] = useState<"" | "indo" | "foi" | "erro">("");
  const vai = async (v: Versao | "dados") => { setOpen(false); setSt("indo"); try { const m = await import("./dossie"), d = m.montaDossie(ls, lo, x, talks); await (v === "dados" ? m.baixaXls(d) : m.baixaPpt(d, v)); setSt("foi"); } catch (e) { console.error(e); setSt("erro"); } setTimeout(() => setSt(""), 3200); };
  return <>
    <button ref={at} className="ds-bt" aria-haspopup="menu" aria-expanded={open} disabled={st === "indo" || !lo.done} onClick={() => setOpen(!open)}>{st === "indo" || !lo.done ? "Preparando…" : st === "foi" ? "✓ Baixado" : st === "erro" ? "Tente de novo" : "Baixar dossiê"}</button>
    {open ? <Menu anchor={at} onClose={() => setOpen(false)} width={330} left className="lo-xm-pop">{OP.map(([v, t, s]) => <button key={v} role="menuitem" onClick={() => vai(v)}><b>{t}</b><small>{s}</small></button>)}<p>O arquivo fica com você. A Lonora não guarda nada.</p></Menu> : null}
  </>;
}
