"use client";
import { uniqApps } from "@/lib/intel/uniqApps";
import { padraoFala } from "@/lib/intel/falas"; // nenhuma empresa na tela; o mesmo preparo do motor de sinais e da prova
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { supa, readAll, assina } from "@/lib/supa";
import { doCofre, noCofre, respira } from "@/lib/cofre";
import { outraEdicao, outroEvento } from "@/lib/intel/edicao";
import { todayBR } from "@/lib/crawler/dates";

export type Congress = {
  id: string; key: string; name: string; kind: string | null; start_date: string | null; end_date: string | null;
  city: string | null; state: string | null; country: string | null; region: string | null; venue: string | null;
  scope: string | null; size: string | null; official_url: string | null; ticket_url: string | null; image_url: string | null;
  score: number; status: string; sources: string[]; source_count: number; first_seen_at: string; last_seen_at: string;
  program_status: string; program_url: string | null; program_checked_at: string | null; raw?: any;
};
export type ProgramMeta = { congress_id: string; url: string; format: string; item_count: number; quality: number; fetched_at: string; days: string[] };
export type Run = { id: string; trigger: string; status: string; started_at: string; finished_at: string | null; duration_ms: number | null; sources_total: number; sources_ok: number; sources_error: number; requests: number; candidates: number; accepted: number; new_count: number; updated_count: number; programs_found: number; signals: number };
export type LogRow = { id: number; run_id: string; source_id: string | null; at: string; level: string; stage: string | null; message: string; meta: any; fresh?: boolean };
export type SourceRow = { id: string; name: string; kind: string; layer: string; url: string | null; query: string | null; region: string; config: any; enabled: boolean; last_run_at: string | null; last_status: string | null; last_found: number; last_error: string | null; last_ms: number | null };
export type SignalRow = { id: string; key: string; kind: string; title: string; url: string | null; publisher: string | null; published_at: string | null; detected_name: string | null; detected_date: string | null; congress_id: string | null; status: string; first_seen_at: string };
export type Person = { id: string; key: string; name: string; title: string | null; congress_count: number; appearance_count: number; aliases?: string[] };
export type Appearance = { id: string; person_id: string; congress_id: string; role: string; talk: string; session: string | null; day: string | null; start_time: string | null; end_time: string | null; source_url?: string | null; origin?: string | null };


export type Area = "vascular" | "urologia" | "cardiologia" | "oncologia" | "endocrinologia" | "ortopedia" | "hematologia";
export type ProgramFile = { id: string; congress_id: string; area: string; source_url: string; found_on: string | null; storage_path: string; public_url: string; kind: string; mime: string | null; bytes: number | null; title: string | null; status: string; captured_at: string; score: number | null; doc_type: string | null; completeness: string | null; method: string | null; generated: boolean | null };
export type Investigation = { id: string; congress_id: string; started_at: string; result: string; strategies: { nome: string; status: string; achados: number; ms: number; nota?: string }[] | null; queries: string[] | null; rejected: { url: string; motivo: string }[] | null; stats: any };

export function useLS(area: Area = "vascular") {
  const [ready, setReady] = useState(false);
  const [congBase, setCongresses] = useState<Congress[]>([]);
  const [programs, setPrograms] = useState<ProgramMeta[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [signals, setSignals] = useState<SignalRow[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [peopleReady, setPeopleReady] = useState(false);
  const [apps, setApps] = useState<Appearance[]>([]);
  const [connected, setConnected] = useState(false);
  const [files, setFiles] = useState<ProgramFile[]>([]);
  /** a fonte é sempre quem publicou: endereço que aponta para a nossa cópia guardada volta a ser o endereço de origem (nunca citar a Lonora como fonte de uma programação) */
  const congresses = useMemo(() => { const de = new Map(files.map((f) => [f.public_url, f.source_url || f.found_on || null])); return congBase.map((c) => (c.program_url?.includes("/ls-programas/") ? { ...c, program_url: de.get(c.program_url) || c.official_url || null } : c)).map((c) => (c.program_url && c.program_status !== "encontrada" && (c.end_date || c.start_date || "9") >= todayBR() ? { ...c, program_url: null } : c)) /* endereço só achado, sem programação lida, não é programação desta edição */.map((c) => (c.name?.includes("|") ? { ...c, name: c.name.replace(/\s*\|\s*/g, " · ") } : c)); }, [congBase, files]);
  const [invs, setInvs] = useState<Investigation[]>([]);

  const areaRef = useRef(area); areaRef.current = area;
  const runIds = useRef<Set<string>>(new Set());
  const vivo = useRef(true), temCofre = useRef(""); // assinatura do que está na tela vindo do cofre
  const base = useRef<{ c?: Congress[]; p?: ProgramMeta[]; f?: ProgramFile[]; pe?: Person[]; ap?: Appearance[] }>({});
  const doArea = (k: string) => k.startsWith("ls_programs?") || (/^ls_(congresses|program_files|v_people|v_apps)\?/.test(k) && k.includes(`area=eq.${areaRef.current}`));
  const guarda = () => { const b = base.current; if (b.c && b.pe && b.ap) { const s = assina(doArea); if (s !== temCofre.current) { temCofre.current = s; noCofre(`ls:${areaRef.current}`, s, b); } } };
  // sem limite de tentativas: caiu o sinal, espera voltar e continua sozinha
  const loadPeople = useCallback(async (): Promise<void> => {
    for (let i = 0; vivo.current; i++) { try { await loadPeopleOnce(); return; } catch (e) { console.error("palestrantes", e); await respira(Math.min(12000, 2000 * (i + 1))); } }
  }, []);
  const loadPeopleOnce = async () => {
    const [p, a] = await Promise.all([
      // só a área aberta (antes vinham todas as áreas: 5–6 s a mais na primeira carga)
      readAll<Person & { opt_out?: boolean; merged_into?: string | null }>("ls_v_people", "id,key,name,title,congress_count,appearance_count,opt_out,aliases,merged_into", (q) => q.eq("area", areaRef.current)),
      readAll<Appearance>("ls_v_apps", "id,person_id,congress_id,role,talk,session,day,start_time,end_time,source_url,origin", (q) => q.eq("area", areaRef.current)),
    ]);
    // LGPD: quem pediu oposição/exclusão some de todas as telas e exportações
    // fichas unificadas (merged_into) são só ponte para a ficha principal
    const out = new Set(p.filter((x) => x.opt_out || x.merged_into).map((x) => x.id));
    const pe = p.filter((x) => !out.has(x.id)), ap = a.filter((x) => !out.has(x.person_id)).map(padraoFala);
    if (!vivo.current) return; const igual = !!temCofre.current && assina(doArea) === temCofre.current;
    base.current.pe = pe; base.current.ap = ap; if (!igual) { setPeople(pe); setApps(ap); } setPeopleReady(true); guarda();
  };

  useEffect(() => {
    let alive = true, chegou = false; vivo.current = true;
    // abre na hora com a última leitura guardada neste navegador; a nova chega por trás
    doCofre<Required<typeof base.current>>(`ls:${area}`).then((r) => {
      if (!alive || chegou || !r) return; const v = r.v; temCofre.current = r.sig; base.current = { ...v, ...base.current };
      setCongresses(v.c); setPrograms(v.p || []); setFiles(v.f || []); setPeople(v.pe); setApps(v.ap); setPeopleReady(true); setReady(true);
    });
    const boot = async (): Promise<void> => {
      for (let i = 0; alive; i++) { try { await bootOnce(); return; } catch (e) { console.error("carga", e); await respira(Math.min(12000, 1500 * (i + 1))); } }
    };
    const bootOnce = async () => {
      // o que só serve às telas do robô chega por conta própria e nunca segura a página
      supa().from("ls_runs").select("*").eq("area", area).order("started_at", { ascending: false }).limit(60).then((x) => {
        const r = (x.data as Run[]) || []; if (!alive) return; setRuns(r); runIds.current = new Set(r.map((y) => y.id));
        if (r[0]) supa().from("ls_logs").select("*").eq("run_id", r[0].id).order("id", { ascending: true }).limit(1000).then(({ data }) => { if (alive) setLogs((data as LogRow[]) || []); });
      });
      readAll<SourceRow>("ls_sources", "*", (q) => q.eq("area", area)).then((s) => { if (alive) setSources(s); }).catch(() => {});
      readAll<SignalRow>("ls_signals", "*", (q) => q.eq("area", area)).then((s) => { if (alive) setSignals(s); }).catch(() => {});
      const [c, p, pf] = await Promise.all([
        readAll<Congress>("ls_congresses", "id,key,name,kind,start_date,end_date,city,state,country,region,venue,scope,size,official_url,ticket_url,image_url,score,status,sources,source_count,first_seen_at,last_seen_at,program_status,program_url,program_checked_at,raw", (q) => q.eq("area", area)),
        readAll<ProgramMeta>("ls_programs", "congress_id,url,format,item_count,quality,fetched_at,days"),
        readAll<ProgramFile>("ls_program_files", "id,congress_id,area,source_url,found_on,storage_path,public_url,kind,mime,bytes,title,status,captured_at,score,doc_type,completeness,method,generated", (q) => q.eq("area", area)).catch(() => [] as ProgramFile[]),
      ]);
      if (!alive) return; chegou = true;
      base.current.c = c; base.current.p = p; base.current.f = pf;
      if (!temCofre.current || assina(doArea) !== temCofre.current) { setCongresses(c); setPrograms(p); setFiles(pf); }
      setReady(true); guarda();
      // investigações e logs só servem às telas do robô: chegam depois, sem segurar a primeira tela
      supa().from("ls_investigations").select("id,congress_id,started_at,result,strategies,queries,rejected,stats").eq("area", area).neq("engine", "vigia").neq("engine", "barreira").order("started_at", { ascending: false }).limit(1500).then((x) => {
        const lastInv = new Map<string, Investigation>(); for (const v of (x.data as Investigation[]) || []) if (!lastInv.has(v.congress_id)) lastInv.set(v.congress_id, v);
        if (alive) setInvs([...lastInv.values()]);
      });
      // patrocinadores NÃO vão ao navegador: nenhuma tela usa e empresa nenhuma vê outra (regra do Thiago)
    };
    boot(); loadPeople();
    let reT: any = null;

    // sistema vivo sem falar com o banco: a tela pergunta ao servidor o que mudou (a cada 20 s; 5 s com um robô rodando)
    let lastLog = 0, timer: any = null; const seen = new Map<string, string>();
    const beat = async () => {
      let wait = 20000;
      if (!document.hidden) try {
        const { data } = await supa().from("ls_runs").select("*").eq("area", area).order("started_at", { ascending: false }).limit(60);
        if (!alive) return;
        if (data) {
          const l = data as Run[]; setRuns(l); setConnected(true);
          const ended = l.some((r) => seen.get(r.id) === "running" && r.status !== "running"), on = l.find((r) => r.status === "running");
          for (const r of l) seen.set(r.id, r.status);
          if (ended) { clearTimeout(reT); reT = setTimeout(() => { if (alive) { boot(); loadPeople(); } }, 2500); } // busca terminou: traz os dados novos
          if (on) {
            wait = 5000; if (!runIds.current.has(on.id)) { runIds.current.add(on.id); setLogs([]); lastLog = 0; }
            const g = await supa().from("ls_logs").select("*").eq("run_id", on.id).gt("id", lastLog).order("id", { ascending: true }).limit(400);
            const n = (g.data as LogRow[]) || []; if (alive && n.length) { lastLog = Number(n[n.length - 1].id); setLogs((o) => [...o.filter((x) => !n.some((y) => y.id === x.id)).map((x) => ({ ...x, fresh: false })), ...n.map((x) => ({ ...x, fresh: true }))].slice(-1500)); }
          }
        }
      } catch { if (alive) setConnected(false); }
      if (alive) timer = setTimeout(beat, wait);
    };
    timer = setTimeout(beat, 3000);
    const back = () => { if (!document.hidden) { clearTimeout(timer); beat(); } }; document.addEventListener("visibilitychange", back);
    return () => { alive = false; vivo.current = false; clearTimeout(reT); clearTimeout(timer); document.removeEventListener("visibilitychange", back); };
  }, [loadPeople, area]);

  const ids = useMemo(() => new Set(congresses.filter((c) => c.status !== "descartado").map((c) => c.id)), [congresses]); // descartado não leva aula nem pessoa a tela nenhuma
  // "convidado" = nome na lista oficial de palestrantes, sem palestra publicada: presença no congresso, nunca palestra
  const allA = useMemo(() => uniqApps(apps.filter((a) => ids.has(a.congress_id))), [apps, ids]);
  const appsA = useMemo(() => allA.filter((a) => a.role !== "convidado"), [allA]), listed = useMemo(() => allA.filter((a) => a.role === "convidado"), [allA]);
  const peopleA = useMemo(() => { const pids = new Set(allA.map((a) => a.person_id)); return people.filter((p) => pids.has(p.id)); }, [people, allA]);
  const programsA = useMemo(() => programs.filter((p) => ids.has(p.congress_id)), [programs, ids]);
  const running = runs.find((r) => r.status === "running" && Date.now() - Date.parse(r.started_at) < 8 * 60 * 1000);
  const byId = useMemo(() => new Map(congresses.map((c) => [c.id, c])), [congresses]);
  const progById = useMemo(() => new Map(programsA.map((p) => [p.congress_id, p])), [programsA]);
  // Programação LIDA = 20+ palestras na base. Arquivo encontrado sem palestras lidas nunca vira "programação publicada"
  // (página de apresentação, pré-congresso, caderno comercial e curso já foram confundidos com programação).
  const gradeIds = useMemo(() => { const n = new Map<string, number>(); for (const a of appsA) n.set(a.congress_id, (n.get(a.congress_id) || 0) + 1); return new Set([...n].filter(([, k]) => k >= 20).map(([id]) => id)); }, [appsA]);
  /** o arquivo é da programação DESTA edição? congresso que ainda vai acontecer só mostra arquivo depois da programação lida */
  const daEdicao = (f: ProgramFile) => { const c = byId.get(f.congress_id); return !!c && !outraEdicao(f, c) && ((c.end_date || c.start_date || "") < todayBR() || gradeIds.has(c.id)); };
  const groupFiles = (list: ProgramFile[]) => {
    const m = new Map<string, ProgramFile[]>();
    const seen = new Set<string>();
    for (const f of list) {
      const k = `${f.congress_id}|${f.source_url}`; if (seen.has(k)) continue; seen.add(k); // o mesmo arquivo gravado duas vezes aparece uma
      if (!m.has(f.congress_id)) m.set(f.congress_id, []); m.get(f.congress_id)!.push(f);
    }
    for (const l of m.values()) l.sort((a, b) => b.captured_at.localeCompare(a.captured_at));
    return m;
  };
  /** só arquivos aprovados (o que a tela chama de programação); filesAllBy = os que NÃO provaram ser desta edição ou estão a conferir (controle interno, nunca dentro da ficha do congresso) */
  const filesBy = useMemo(() => groupFiles(files.filter((f) => f.status === "aprovado" && daEdicao(f))), [files, byId, gradeIds]); // eslint-disable-line react-hooks/exhaustive-deps
  // arquivo que anuncia OUTRO evento não fica pendurado em congresso nenhum, nem em "A conferir" (o Guardião D33 aponta)
  const filesAllBy = useMemo(() => groupFiles(files.filter((f) => { const c = byId.get(f.congress_id); return f.status !== "barrado" && (!c || !outroEvento(f, c)) && (f.status !== "aprovado" || !daEdicao(f)); })), [files, byId, gradeIds]); // eslint-disable-line react-hooks/exhaustive-deps
  const invBy = useMemo(() => new Map(invs.map((x) => [x.congress_id, x])), [invs]);
  return { area, files, filesBy, filesAllBy, gradeIds, invBy, ready, connected, congresses, programs: programsA, runs, logs, setLogs, sources, signals, people: peopleA, apps: appsA, listed, peopleAll: people, appsAll: apps, peopleReady, running, byId, progById, reloadPeople: loadPeople };
}

export type LS = ReturnType<typeof useLS>;

export async function admin(ops: any[]) {
  const r = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ops }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.error || "Falha");
  return r.json();
}

export async function loadRunLogs(runId: string) {
  const { data } = await supa().from("ls_logs").select("*").eq("run_id", runId).order("id", { ascending: true }).limit(2000);
  return (data as LogRow[]) || [];
}
