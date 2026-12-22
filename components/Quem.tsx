"use client";
import { useMemo, useState } from "react";
import type { LO, Purchase } from "./lonora";
import { talkOf, brl } from "./lonora";
import { lessons } from "./congressIntel";
import type { LS } from "./store";
import { safeHref } from "./ui";
import "./quem.css";

/**
 * Regra do Thiago (22/12/2026): número sem nome não serve. Todo "3 especialistas", "2 editais" ou "1 estudo" vem com
 * quem, o quê, quando e o caminho direto, na mesma tela. Nomes sempre de A a Z, só com o fato público (aula, congresso, ano).
 */
export type Pessoa = { id: string; name: string; talk: string; cid: string; cong: string; year: string; theme: boolean; n: number };
/** título que é cargo ou abertura, não aula: nunca aparece como tema */
const CARGO = /^(apresenta[çc][ãa]o|abertura|encerramento|discuss[ãa]o|debate|debatedor|mesa|presidente|vice|moderador|coordena|secret[áa]ri|perguntas|palestrante|convidad)|presidente d[oa]/i;
/** título cortado pela fonte ("...influência da"): termina com reticências, nunca no meio da frase */
const fim = (x: string) => (/\s(a|o|as|os|e|ou|de|da|do|das|dos|em|na|no|nas|nos|com|para|por|pela|pelo|ao|à|um|uma|the|of|and|in|for|to|with)$/i.test(x.trim()) ? x.trim().replace(/(\s(a|o|as|os|e|ou|de|da|do|das|dos|em|na|no|nas|nos|com|para|por|pela|pelo|ao|à|um|uma|the|of|and|in|for|to|with))+$/i, "") + "…" : x);
const curto = (n: string) => n.split(/\s[–—-]\s/)[0].trim();

/** aulas por pessoa, uma vez só para a tela inteira */
export function useQuem(ls: LS, lo: LO, talks: any[]) {
  return useMemo(() => {
    const name = new Map<string, string>(talks.map((t) => [t.person_id, t.medico]));
    const by = new Map<string, { talk: string; cid: string; d: string; theme: boolean }[]>();
    for (const l of lessons(talks as any)) {
      const cid = l.key.split("|")[0], c = ls.byId.get(cid); if (!c || c.status === "descartado") continue;
      const o = { talk: l.talk, cid, d: c.start_date || "", theme: talkOf(lo.fam, l.talk, l.session) };
      for (const p of l.people) { const a = by.get(p); if (a) a.push(o); else by.set(p, [o]); }
    }
    /** quem dá aula: com um congresso, só as aulas dele; sem, a aula da linha mais recente (ou a mais recente) */
    const pick = (ids: Iterable<string>, cid?: string): Pessoa[] => {
      const out: Pessoa[] = [];
      for (const id of new Set(ids)) {
        const l = (by.get(id) || []).filter((x) => !cid || x.cid === cid); if (!l.length) continue;
        const b = [...l].sort((a, z) => Number(z.theme) - Number(a.theme) || Number(CARGO.test(a.talk)) - Number(CARGO.test(z.talk)) || z.d.localeCompare(a.d))[0];
        out.push({ id, name: name.get(id) || "", talk: CARGO.test(b.talk) ? "Participação na programação" : fim(b.talk), cid: b.cid, cong: curto(ls.byId.get(b.cid)?.name || ""), year: b.d.slice(0, 4), theme: b.theme, n: l.length });
      }
      // primeiro quem falou do tema da linha, depois os outros; dentro de cada grupo, de A a Z (nunca por quantidade)
      return out.filter((x) => x.name).sort((a, z) => Number(z.theme) - Number(a.theme) || a.name.localeCompare(z.name, "pt-BR"));
    };
    const team = (cnes: string) => (lo.linksBy.byCnes.get(cnes) || []).map((l) => l.person_id);
    return { pick, team, daConta: (cnes: string, cid?: string) => pick(team(cnes), cid) };
  }, [ls.byId, lo.linksBy, lo.fam?.id, talks]); // eslint-disable-line react-hooks/exhaustive-deps
}
export type Quem = ReturnType<typeof useQuem>;
/** "Ana Souza, João Lima e mais 2" */
export const nomes = (l: Pessoa[], max = 3) => { const a = l.slice(0, max).map((x) => x.name), r = l.length - a.length; return r > 0 ? `${a.join(", ")} e mais ${r}` : a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} e ${a[a.length - 1]}`; };

/** Lista de pessoas com a aula de cada uma. Abre inteira ali mesmo, sem trocar de tela. */
export function Gente({ list, go, max = 3, semCong }: { list: Pessoa[]; go: (id: string) => void; max?: number; semCong?: boolean }) {
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  return (
    <div className="qm">
      <ul>{(all ? list : list.slice(0, max)).map((p) => <li key={p.id}><button onClick={() => go(p.id)}>{p.name}</button><span>{p.theme ? <em className="qm-t">Falou da sua linha</em> : null}{p.talk}{semCong ? "" : ` · ${p.cong}${p.cong.includes(p.year) ? "" : `, ${p.year}`}`}</span></li>)}</ul>
      {list.length > max ? <button className="mais" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver mais ${list.length - max} ${list.length - max === 1 ? "nome" : "nomes"}`}</button> : null}
    </div>
  );
}
const un = (u: string | undefined, n: number) => { const t = (u || "unidade").toLowerCase().trim(); return /^(un|und|unid|unidade)\b/.test(t) || /1[.,]?0* unidade/.test(t) ? (n === 1 ? "unidade" : "unidades") : t; };
/** O que o edital pede, por quanto, até quando e o link oficial. */
export function Edital({ b, max = 2 }: { b: Purchase; max?: number }) {
  const [all, setAll] = useState(false), it = b.items || [], u = safeHref(b.url || "");
  const cap = (s: string) => { const t = s.replace(/^\s*(c[óo]digo ghc:?\s*\d+\s*)?(especifica[çc][ãa]o:\s*)?/i, "").replace(/\s+/g, " ").trim(); const up = (t.match(/[A-ZÀ-Ý]/g) || []).length, lw = (t.match(/[a-zà-ý]/g) || []).length; const l = up > lw * 1.5 ? t.charAt(0) + t.slice(1).toLowerCase() : t; return l.length > 150 ? l.slice(0, 147).replace(/\s\S*$/, "") + "…" : l; };
  return (
    <div className="qm">
      <ul>{(all ? it : it.slice(0, max)).map((x, i) => <li key={i}><b>{cap(x.descricao || "")}</b><span>{[x.qtd ? `${Number(x.qtd).toLocaleString("pt-BR")} ${un(x.unidade, Number(x.qtd))}` : "", x.valor_unit_est ? `${brl(x.valor_unit_est)} cada, estimado` : ""].filter(Boolean).join(" · ")}</span></li>)}</ul>
      <div className="ac">{it.length > max ? <button className="mais" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver mais ${it.length - max} ${it.length - max === 1 ? "item" : "itens"}`}</button> : null}{u ? <a href={safeHref(u)} target="_blank" rel="noreferrer">Abrir o edital no portal oficial ↗</a> : null}</div>
    </div>
  );
}
