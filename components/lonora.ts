"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { readAll, supa } from "@/lib/supa";
import type { Area } from "./store";
import { todayBR } from "@/lib/crawler/dates";

/** Famílias de dispositivos por área (taxonomia M01 no worker/motores.py — mesmos ids).
 *  proc: como chamar os procedimentos; device: o produto nas compras; sci: tema na ciência; talk: palestras da família. */
export type Family = { id: string; short: string; label: string; proc: string; device: string; sci: string; talk: RegExp };
export const FAMILIES: Partial<Record<Area, Family[]>> = {
  vascular: [
    { id: "aorta", short: "Aorta", label: "Aorta · aneurisma e dissecção", proc: "procedimentos de aorta", device: "endoprótese de aorta", sci: "aorta, aneurisma e endopróteses", talk: /aort|aneurism|\bevar\b|\btevar\b|endopr[oó]tese|disseca[cç]|endoleak/i },
    { id: "dap", short: "Arterial periférica", label: "Doença arterial periférica", proc: "procedimentos arteriais periféricos", device: "stent e balão periféricos", sci: "doença arterial periférica e isquemia de membros", talk: /arterial perif|\bdap\b|\bdaop\b|claudica|isquemia cr[ií]tica|femoropopl|infrapopl|bal[aã]o farmacol|revasculariza/i },
    { id: "varizes", short: "Varizes", label: "Varizes e doença venosa", proc: "procedimentos de varizes", device: "termoablação e escleroterapia", sci: "varizes e insuficiência venosa", talk: /varizes|safena|termoabla|radiofrequ|laser endovenoso|espuma|escleroter|insufici[eê]ncia venosa/i },
  ],
  cardiologia: [
    { id: "coronaria", short: "Coronária", label: "Angioplastia coronária e stents", proc: "procedimentos coronários", device: "stent e balão coronários", sci: "intervenção coronária e stents", talk: /coron[aá]ri|angioplastia|\bstent|infarto|\bicp\b|revasculariza/i },
    { id: "valvas", short: "Valvas", label: "Valvas cardíacas e TAVI", proc: "procedimentos valvares", device: "prótese valvar", sci: "valvopatias e TAVI", talk: /valv|\btavi\b|\btavr\b|mitral|estenose a[oó]rtica|transcateter/i },
    { id: "ritmo", short: "Ritmo", label: "Marcapasso, CDI e ablação", proc: "procedimentos de ritmo", device: "marcapasso, CDI e cateter de ablação", sci: "arritmias e dispositivos implantáveis", talk: /marca.?passo|\bcdi\b|desfibrilador|abla[cç][aã]o|ressincroniza|fibrila[cç][aã]o atrial|arritm/i },
  ],
  urologia: [
    { id: "litiase", short: "Litíase", label: "Cálculo urinário e endourologia", proc: "procedimentos de cálculo urinário", device: "material de endourologia", sci: "litíase e endourologia", talk: /c[aá]lculo|lit[ií]ase|litotri|ureteroscop|nefrolito|endourolog/i },
    { id: "prostata", short: "Próstata", label: "Próstata (HPB e câncer)", proc: "procedimentos de próstata", device: "material para ressecção prostática", sci: "cirurgia da próstata", talk: /pr[oó]stat|\bhpb\b|\brtu\b|enuclea/i },
  ],
  ortopedia: [
    { id: "quadril", short: "Quadril", label: "Prótese de quadril", proc: "artroplastias de quadril", device: "prótese de quadril", sci: "artroplastia de quadril", talk: /quadril|acet[aá]bul|artroplastia total do quadril/i },
    { id: "joelho", short: "Joelho", label: "Prótese de joelho", proc: "artroplastias de joelho", device: "prótese de joelho", sci: "artroplastia de joelho", talk: /joelho|artroplastia total do joelho|\batj\b/i },
    { id: "coluna", short: "Coluna", label: "Coluna (artrodese e descompressão)", proc: "cirurgias de coluna", device: "implante de coluna", sci: "cirurgia de coluna", talk: /coluna|lombar|cervical|artrodese|discectomia|vertebr/i },
  ],
};

export type HospRow = { cnes: string; uf: string | null; munic: string | null; q12: number; qprev: number; v12: number; endo12: number; open12: number; last_comp: string; ref_comp: string };
export type Est = { cnes: string; name: string | null; legal_name: string | null; cnpj: string | null; owner_cnpj: string | null; uf: string | null; city: string | null; kind: string | null; management: string | null; raw?: { lat?: number | null; lng?: number | null; bairro?: string | null } | null };
export type MonthRow = { comp: string; uf: string | null; rule: string; qty: number; value: number };
export type Proc = { code: string; name: string; include: boolean; rule: string | null; competence: string | null };
export type Purchase = { id: string; orgao_cnpj: string | null; orgao_name: string | null; unit_name: string | null; uf: string | null; city: string | null; title: string | null; modality: string | null; status: string | null; value_est: number | null; published_at: string | null; opens_at: string | null; closes_at: string | null; url: string | null; items: { n?: number; descricao: string; qtd?: number; unidade?: string; valor_unit_est?: number; valor_total_est?: number; situacao?: string }[] | null };
export type Work = { id: string; doi: string | null; pmid: string | null; title: string | null; year: number | null; venue: string | null; type: string | null; cited_by: number | null; institutions: { name: string; ror?: string }[] | null; authors: { name: string; br?: boolean; inst?: string[] }[] | null; url: string | null };
export type MotorRun = { id: number; motor: string; started_at: string; finished_at: string | null; status: string; accepted: number; rejected: number; notes: any };
export type Quar = { id: number; motor: string; ref: string | null; reason: string; at: string };
export type Hospital = HospRow & { name: string; city: string | null; est?: Est; growth: number | null };

export function useLonora(area: Area, famId?: string) {
  const fams = FAMILIES[area] || [];
  const fam = fams.find((f) => f.id === famId) || fams[0];
  const [state, setState] = useState<{ ready: boolean; error?: string; hosp: HospRow[]; est: Est[]; month: MonthRow[]; procs: Proc[]; buys: Purchase[]; works: Work[]; runs: MotorRun[]; quar: Quar[] }>({ ready: false, hosp: [], est: [], month: [], procs: [], buys: [], works: [], runs: [], quar: [] });
  useEffect(() => {
    if (!fam) { setState((s) => ({ ...s, ready: true })); return; }
    let alive = true;
    const load = async (attempt = 0): Promise<void> => {
      try {
        const f = (q: any) => q.eq("family", fam.id);
        const [hosp, est, month, procs, buys, works, runs, quar] = await Promise.all([
          readAll<HospRow>("lo_v_hospital", "cnes,uf,munic,q12,qprev,v12,endo12,open12,last_comp,ref_comp", f),
          readAll<Est>("lo_establishments", "cnes,name,legal_name,cnpj,owner_cnpj,uf,city,kind,management,raw"),
          readAll<MonthRow>("lo_v_month", "comp,uf,rule,qty,value", f),
          readAll<Proc>("lo_procedures", "code,name,include,rule,competence", f),
          readAll<Purchase>("lo_purchases", "id,orgao_cnpj,orgao_name,unit_name,uf,city,title,modality,status,value_est,published_at,opens_at,closes_at,url,items", f),
          readAll<Work>("lo_works", "id,doi,pmid,title,year,venue,type,cited_by,institutions,authors,url", f),
          supa().from("lo_motor_runs").select("id,motor,started_at,finished_at,status,accepted,rejected,notes").order("id", { ascending: false }).limit(80).then((x) => (x.data as MotorRun[]) || []),
          supa().from("lo_quarantine").select("id,motor,ref,reason,at").order("id", { ascending: false }).limit(300).then((x) => (x.data as Quar[]) || []),
        ]);
        if (alive) setState({ ready: true, hosp, est, month, procs, buys, works, runs, quar });
      } catch (e: any) {
        console.error("lonora", e);
        if (alive && attempt < 4) setTimeout(() => load(attempt + 1), 2000 * (attempt + 1));
        else if (alive) setState((s) => ({ ...s, ready: true, error: "Não consegui carregar os dados agora." }));
      }
    };
    load();
    return () => { alive = false; };
  }, [fam?.id]);

  // comparação de 12 meses só vale com 24 meses de série carregada (o motor carrega do mais recente para trás)
  const comps = useMemo(() => [...new Set(state.month.map((m) => m.comp))].sort(), [state.month]);
  const full = comps.length >= 24;
  const hospitals = useMemo<Hospital[]>(() => {
    const em = new Map(state.est.map((e) => [e.cnes, e]));
    return state.hosp.map((h) => {
      const e = em.get(h.cnes);
      return { ...h, est: e, name: e?.name || e?.legal_name || `Hospital · CNES ${h.cnes}`, city: e?.city || null, uf: e?.uf || h.uf, growth: full && h.qprev >= 5 ? (h.q12 - h.qprev) / h.qprev : null };
    }).sort((a, b) => b.q12 - a.q12 || a.name.localeCompare(b.name, "pt-BR"));
  }, [state.hosp, state.est, full]);

  /** Compras públicas ligadas a um hospital pelo CNPJ (do próprio hospital ou da mantenedora). */
  const buysByCnpj = useMemo(() => {
    const m = new Map<string, Purchase[]>();
    for (const b of state.buys) if (b.orgao_cnpj) { const l = m.get(b.orgao_cnpj) || []; l.push(b); m.set(b.orgao_cnpj, l); }
    return m;
  }, [state.buys]);
  const buysOf = (h: Hospital) => [...new Set([...(h.est?.cnpj ? buysByCnpj.get(h.est.cnpj) || [] : []), ...(h.est?.owner_cnpj ? buysByCnpj.get(h.est.owner_cnpj) || [] : [])])];

  return { fam, fams, ...state, hospitals, buysOf, comps, full };
}
export type LO = ReturnType<typeof useLonora>;

export const isOpen = (b: Purchase) => b.status === "aberta" || (!!b.closes_at && b.closes_at.slice(0, 10) >= todayBR() && !/encerr|revog|anul|desert|fracass/i.test(b.status || ""));
export const compLabel = (c?: string | null) => (c && c.length === 6 ? `${["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(c.slice(4)) - 1]}/${c.slice(2, 4)}` : "—");
export const brl = (v?: number | null) => (v == null || isNaN(Number(v)) ? "—" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }));
export const pct = (v: number | null) => (v == null ? "—" : `${v > 0 ? "+" : ""}${Math.round(v * 100)}%`);

/** Troca de família (seletor no topo das telas Lonora). */
export const FamCtx = createContext<{ fams: Family[]; fam?: Family; pick: (id: string) => void }>({ fams: [], pick: () => {} });
export const useFam = () => useContext(FamCtx);
