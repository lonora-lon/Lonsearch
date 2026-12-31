"use client";
import { itemClaro } from "@/lib/intel/itemClaro";
import { useMemo, useState } from "react";
import type { LO, Purchase } from "./lonora";
import { talkOf, brl } from "./lonora";
import { lessons } from "./congressIntel";
import type { LS } from "./store";
import { safeHref } from "./ui";
import { todayBR } from "@/lib/crawler/dates";
import "./quem.css";
import { Diamante } from "./Selo";
import { NF } from "../lib/intel/nf";

/**
 * Regra do Thiago (22/12/2026): número sem nome não serve. Todo "3 especialistas", "2 editais" ou "1 estudo" vem com
 * quem, o quê, quando e o caminho direto, na mesma tela. Nomes sempre de A a Z, só com o fato público (aula, congresso, ano).
 */
export type Pessoa = { id: string; name: string; talk: string; cid: string; cong: string; year: string; theme: boolean; n: number; /** a edição já aconteceu (laranja) ou ainda vai acontecer (verde piscina) */ past?: boolean; /** o tema está no próprio título, não só na sessão */ direto?: boolean };
/** título que é cargo ou abertura, não aula: nunca aparece como tema */
const CARGO = /^(apresenta[çc][ãa]o|abertura|encerramento|discuss[ãa]o|debate|debatedor|mesa|presidente|vice|moderador|coordena|secret[áa]ri|perguntas|palestrante|convidad|homenage|gincana|quiz|prova\b|sorteio|coffee|almo[çc]o|coquetel|boas[- ]vindas|entrega de|assembleia)|presidente d[oa]|gincana|homenagem|special tribute/i;
/** título cortado pela fonte ("...influência da"): termina com reticências, nunca no meio da frase */
const SIG = /^(EVAR|TEVAR|FEVAR|BEVAR|TAVI|TAVR|AVC|AVCI|TEP|TVP|TEV|DAP|DAOP|IC|FA|CDI|ECG|ECO|UTI|SUS|IVUS|CTO|FFR|OCT|EPAP|LCA|LCP|HPB|RTU|DM1|DM2|GLP|HIV|DRC|FAV|SAVE|DEIC|SOBRAC|SBC|SBU|SBOT|SBACV|EUA|II|III|IV|VI|VII|HFREF|HFPEF|ICFER|ICFEP|SGLT2|INOCA|MINOCA|PET|RM|TC|IA)$/;
/** título todo em maiúsculas vira frase normal, com as siglas preservadas */
const frase = (x: string) => { const t = x.replace(/^\s*(te[óo]rico|pr[áa]tico)\s+/i, "").replace(/^\s*(TL|TLO|P[ÔO]STER|E-?P)\.?\s*\d+\s*[-–:.]\s*/i, "").trim(), up = (t.match(/[A-ZÀ-Ý]/g) || []).length, lo = (t.match(/[a-zà-ý]/g) || []).length; if (up <= lo * 1.5 || t.length < 12) return t; const l = t.split(/(\s+|[()/:,.–—-])/).map((w) => (SIG.test(w) || /\d/.test(w) ? w : w.toLowerCase())).join(""); return l.charAt(0).toUpperCase() + l.slice(1); };
const fim = (y: string) => { const x = frase(y); return (/\s(a|o|as|os|e|ou|de|da|do|das|dos|em|na|no|nas|nos|com|para|por|pela|pelo|ao|à|um|uma|the|of|and|in|for|to|with)$/i.test(x.trim()) ? x.trim().replace(/(\s(a|o|as|os|e|ou|de|da|do|das|dos|em|na|no|nas|nos|com|para|por|pela|pelo|ao|à|um|uma|the|of|and|in|for|to|with))+$/i, "") + "…" : x); };
const curto = (n: string) => n.split(/\s[–—-]\s/)[0].trim();

/** aulas por pessoa, uma vez só para a tela inteira */
export function useQuem(ls: LS, lo: LO, talks: any[]) {
  return useMemo(() => {
    const hoje = todayBR(), name = new Map<string, string>(talks.map((t) => [t.person_id, t.medico]));
    const by = new Map<string, { talk: string; ses?: string | null; cid: string; d: string; theme: boolean; dir: boolean; past: boolean }[]>();
    for (const l of lessons(talks as any)) {
      const cid = l.key.split("|")[0], c = ls.byId.get(cid); if (!c || c.status === "descartado") continue;
      const o = { talk: l.talk, ses: l.session, cid, d: c.start_date || "", past: (c.end_date || c.start_date || "") < hoje, theme: talkOf(lo.fam, l.talk, l.session) && !CARGO.test(l.talk), dir: !!lo.fam && lo.fam.talk.test(l.talk) };
      for (const p of l.people) { const a = by.get(p); if (a) a.push(o); else by.set(p, [o]); }
    }
    /** quem dá aula: com um congresso, só as aulas dele; sem, a aula da linha mais recente (ou a mais recente) */
    const pick = (ids: Iterable<string>, cid?: string): Pessoa[] => {
      const out: Pessoa[] = [];
      for (const id of new Set(ids)) {
        const l = (by.get(id) || []).filter((x) => !cid || x.cid === cid); if (!l.length) continue;
        const b = [...l].sort((a, z) => Number(z.theme) - Number(a.theme) || Number(z.dir) - Number(a.dir) || Number(CARGO.test(a.talk)) - Number(CARGO.test(z.talk)) || z.d.localeCompare(a.d))[0];
        out.push({ id, name: name.get(id) || "", talk: tituloAula(b.talk, b.ses), cid: b.cid, cong: curto(ls.byId.get(b.cid)?.name || ""), year: b.d.slice(0, 4), theme: b.theme, direto: b.theme && b.dir, past: b.past, n: l.length });
      }
      // primeiro quem falou do tema da linha, depois os outros; dentro de cada grupo, de A a Z (nunca por quantidade)
      return out.filter((x) => x.name).sort((a, z) => Number(z.theme) - Number(a.theme) || a.name.localeCompare(z.name, "pt-BR"));
    };
    const team = (cnes: string) => (lo.linksBy.byCnes.get(cnes) || []).map((l) => l.person_id);
    /** os palcos da equipe de um hospital: congresso → quem deu aula e se alguma foi da linha (a constelação da Personal) */
    const palcos = (cnes: string) => { const m = new Map<string, { tema: boolean; p: Set<string> }>(); for (const id of new Set(team(cnes))) for (const x of by.get(id) || []) { const o = m.get(x.cid) || { tema: false, p: new Set<string>() }; o.tema ||= x.theme; o.p.add(id); m.set(x.cid, o); } return m; };
    return { pick, team, palcos, daConta: (cnes: string, cid?: string) => pick(team(cnes), cid) };
  }, [ls.byId, lo.linksBy, lo.fam?.id, talks]); // eslint-disable-line react-hooks/exhaustive-deps
}
export type Quem = ReturnType<typeof useQuem>;
/** "Ana Souza, João Lima e mais 2" */
export const nomes = (l: Pessoa[], max = 3) => { const a = l.slice(0, max).map((x) => x.name), r = l.length - a.length; return r > 0 ? `${a.join(", ")} e mais ${r}` : a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} e ${a[a.length - 1]}`; };

/** rótulo que não diz o assunto: "Simpósio satélite", "Sala 1", "Mesa redonda 3" */
const MUDO = /^(simp[óo]sio sat[ée]lite|(sala|mesa[- ]redonda|mesa|bloco|sess[ãa]o|m[óo]dulo|painel|audit[óo]rio)\s*:?\s*(\d+|[ivx]+|moderna|plen[áa]ria|audit[óo]rio.*)?)$/i;
/** a aula de alguém como se diz: o título; sem título próprio, a sessão em que a pessoa falou */
export const tituloAula = (x?: string | null, sessao?: string | null) => {
  const t = (x || "").replace(/^\s*\d{1,2}\.\s+(?=\p{L})/u, "").trim(); if (t && !CARGO.test(t) && !MUDO.test(t)) return fim(t);
  const s = (sessao || "").trim(); if (s.length > 5 && !CARGO.test(s) && !MUDO.test(s) && s !== t) return `Na sessão “${fim(s)}”`;
  return MUDO.test(t) && /^simp/i.test(t) ? "Em simpósio satélite" : "Participação na programação";
};
/** Nomes na própria frase: citou "12 médicos", os nomes estão ali. Os primeiros à vista e o resto abre no lugar, sem trocar de tela. */
export function Nomes({ list, go, max = 4 }: { list: { id: string; name: string; theme?: boolean }[]; go?: (id: string) => void; max?: number }) {
  const [all, setAll] = useState(false); if (!list.length) return null;
  const v = all || list.length <= max + 1 ? list : list.slice(0, max), r = list.length - v.length;
  return <span className="qm-n">{v.map((x, i) => <span key={x.id}>{i ? (i === v.length - 1 && !r ? " e " : ", ") : ""}{go ? <a role="link" tabIndex={0} className={x.theme ? "dl" : undefined} onClick={() => go(x.id)} onKeyDown={(e) => e.key === "Enter" && go(x.id)}>{x.name}</a> : <span className={x.theme ? "dl" : undefined}>{x.name}</span>}</span>)}{r ? <> <button onClick={() => setAll(true)}>e mais {r}</button></> : null}</span>;
}
/** Lista de pessoas com a aula de cada uma. Abre inteira ali mesmo, sem trocar de tela. */
export function Gente({ list, go, max = 3, semCong }: { list: Pessoa[]; go: (id: string) => void; max?: number; semCong?: boolean }) {
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  return (
    <div className="qm">
      <ul>{(all ? list : list.slice(0, max)).map((p) => <li key={p.id} className={p.theme ? "dl" : undefined}><button onClick={() => go(p.id)}>{p.name}</button><span>{p.theme ? <em className="qm-t"><Diamante size={11} />{p.direto === false ? "Em sessão da sua linha" : "Falou da sua linha"}</em> : null}{p.talk}{semCong ? null : <> · <span className={p.past === false ? "tx-cur" : "tx-past"}>{p.cong}{p.cong.includes(p.year) ? "" : `, ${p.year}`}</span></>}</span></li>)}</ul>
      {list.length > max ? <button className="mais" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver mais ${list.length - max} ${list.length - max === 1 ? "nome" : "nomes"}`}</button> : null}
    </div>
  );
}
export const un = (u: string | undefined, n: number) => { const t = (u || "unidade").toLowerCase().trim(); return /^(un|und|unid|unidade)\b/.test(t) || /1[.,]?0* unidade/.test(t) ? (n === 1 ? "unidade" : "unidades") : t; };
/** O que o edital pede, por quanto, até quando e o link oficial. */
export function Edital({ b, max = 2 }: { b: Purchase; max?: number }) {
  const [all, setAll] = useState(false), it = b.items || [], u = safeHref(b.url || "");
  const cap = (s: string) => itemClaro(s); // texto completo no edital oficial
  return (
    <div className="qm">
      <ul>{(all ? it : it.slice(0, max)).map((x, i) => <li key={i}><b>{cap(x.descricao || "")}</b><span>{[x.qtd ? `${NF.format(Number(x.qtd))} ${un(x.unidade, Number(x.qtd))}` : "", x.valor_unit_est ? `${brl(x.valor_unit_est)}${Number(x.qtd) === 1 ? "" : " cada"}, estimado` : ""].filter(Boolean).join(" · ")}</span></li>)}</ul>
      <div className="ac">{it.length > max ? <button className="mais" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver mais ${it.length - max} ${it.length - max === 1 ? "item" : "itens"}`}</button> : null}{u ? <a href={safeHref(u)} target="_blank" rel="noreferrer">Abrir o edital no portal oficial ↗</a> : null}</div>
    </div>
  );
}
