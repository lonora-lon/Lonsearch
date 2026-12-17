"use client";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { supa, readAll } from "@/lib/supa";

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
export type Sponsor = { id: string; key: string; name: string; website: string | null; congress_count: number };
export type Sponsorship = { id: string; sponsor_id: string; congress_id: string; tier: string | null; source_url: string | null; archived: boolean };
export type Appearance = { id: string; person_id: string; congress_id: string; role: string; talk: string; session: string | null; day: string | null; start_time: string | null; end_time: string | null; source_url?: string | null; origin?: string | null };

function upsertBy<T extends Record<string, any>>(list: T[], row: T, key = "id"): T[] {
  const i = list.findIndex((x) => x[key] === row[key]);
  if (i === -1) return [...list, row];
  const copy = list.slice();
  copy[i] = { ...copy[i], ...row };
  return copy;
}

export type Area = "vascular" | "urologia" | "cardiologia" | "oncologia" | "endocrinologia" | "ortopedia" | "hematologia";
export type ProgramFile = { id: string; congress_id: string; area: string; source_url: string; found_on: string | null; storage_path: string; public_url: string; kind: string; mime: string | null; bytes: number | null; title: string | null; status: string; captured_at: string; score: number | null; doc_type: string | null; completeness: string | null; method: string | null; generated: boolean | null };
export type Investigation = { id: string; congress_id: string; started_at: string; result: string; strategies: { nome: string; status: string; achados: number; ms: number; nota?: string }[] | null; queries: string[] | null; rejected: { url: string; motivo: string }[] | null; stats: any };

export function useLS(area: Area = "vascular") {
  const [ready, setReady] = useState(false);
  const [congresses, setCongresses] = useState<Congress[]>([]);
  const [programs, setPrograms] = useState<ProgramMeta[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [signals, setSignals] = useState<SignalRow[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [peopleReady, setPeopleReady] = useState(false);
  const [apps, setApps] = useState<Appearance[]>([]);
  const [connected, setConnected] = useState(false);
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [files, setFiles] = useState<ProgramFile[]>([]);
  const [invs, setInvs] = useState<Investigation[]>([]);
  const [ships, setShips] = useState<Sponsorship[]>([]);
  const loadSponsors = useCallback(async () => {
    const [a, b] = await Promise.all([readAll<Sponsor>("ls_sponsors", "id,key,name,website,congress_count"), readAll<Sponsorship>("ls_sponsorships", "id,sponsor_id,congress_id,tier,source_url,archived")]);
    setSponsors(a); setShips(b);
  }, []);
  const spTimer = useRef<any>(null);
  const peopleTimer = useRef<any>(null);

  const areaRef = useRef(area); areaRef.current = area;
  const runIds = useRef<Set<string>>(new Set());
  const loadPeople = useCallback(async (attempt = 0): Promise<void> => {
    try { await loadPeopleOnce(); }
    catch (e) { console.error("palestrantes", e); if (attempt < 4) setTimeout(() => loadPeople(attempt + 1), 3000 * (attempt + 1)); else setPeopleReady(true); }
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
    setPeople(p.filter((x) => !out.has(x.id))); setApps(a.filter((x) => !out.has(x.person_id)).map((x) => ({ ...x, role: (x.role || "palestrante").toLowerCase() }))); setPeopleReady(true);
  };

  useEffect(() => {
    let alive = true;
    // carga inicial com nova tentativa se a rede falhar (antes ficava preso em "Carregando…")
    const boot = async (attempt = 0): Promise<void> => {
      try { await bootOnce(); }
      catch (e) { console.error("carga", e); if (alive && attempt < 5) setTimeout(() => boot(attempt + 1), 2000 * (attempt + 1)); }
    };
    const bootOnce = async () => {
      const [c, p, r, s, sg, pf] = await Promise.all([
        readAll<Congress>("ls_congresses", "id,key,name,kind,start_date,end_date,city,state,country,region,venue,scope,size,official_url,ticket_url,image_url,score,status,sources,source_count,first_seen_at,last_seen_at,program_status,program_url,program_checked_at,raw", (q) => q.eq("area", area)),
        readAll<ProgramMeta>("ls_programs", "congress_id,url,format,item_count,quality,fetched_at,days"),
        supa().from("ls_runs").select("*").eq("area", area).order("started_at", { ascending: false }).limit(60).then((x) => (x.data as Run[]) || []),
        readAll<SourceRow>("ls_sources", "*", (q) => q.eq("area", area)),
        readAll<SignalRow>("ls_signals", "*", (q) => q.eq("area", area)),
        readAll<ProgramFile>("ls_program_files", "id,congress_id,area,source_url,found_on,storage_path,public_url,kind,mime,bytes,title,status,captured_at,score,doc_type,completeness,method,generated", (q) => q.eq("area", area)).catch(() => [] as ProgramFile[]),
      ]).then((x) => x as unknown as [Congress[], ProgramMeta[], Run[], SourceRow[], SignalRow[], ProgramFile[]]);
      if (!alive) return;
      setCongresses(c); setPrograms(p); setRuns(r); setSources(s); setSignals(sg); setFiles(pf);
      runIds.current = new Set(r.map((x) => x.id));
      setReady(true);
      // investigações e logs só servem às telas do robô: chegam depois, sem segurar a primeira tela
      supa().from("ls_investigations").select("id,congress_id,started_at,result,strategies,queries,rejected,stats").eq("area", area).order("started_at", { ascending: false }).limit(1500).then((x) => {
        const lastInv = new Map<string, Investigation>(); for (const v of (x.data as Investigation[]) || []) if (!lastInv.has(v.congress_id)) lastInv.set(v.congress_id, v);
        if (alive) setInvs([...lastInv.values()]);
      });
      if (r[0]) supa().from("ls_logs").select("*").eq("run_id", r[0].id).order("id", { ascending: true }).limit(1000).then(({ data }) => { if (alive) setLogs((data as LogRow[]) || []); });
      loadPeople();
      loadSponsors().catch((e) => console.error("patrocinadores", e));
    };
    boot();
    let reT: any = null;

    const ch = supa()
      .channel("lonsearch-live-" + area)
      .on("postgres_changes", { event: "*", schema: "public", table: "ls_congresses" }, (e: any) => {
        if (e.eventType === "DELETE") setCongresses((l) => l.filter((x) => x.id !== e.old.id));
        else if ((e.new.area || "vascular") === areaRef.current) setCongresses((l) => upsertBy(l, e.new));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "ls_program_files" }, (e: any) => {
        if (e.eventType === "DELETE") setFiles((l) => l.filter((x) => x.id !== e.old.id));
        else if ((e.new.area || "vascular") === areaRef.current) setFiles((l) => upsertBy(l, e.new));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "ls_programs" }, (e: any) => {
        if (e.eventType !== "DELETE") { const { items, raw_text, ...meta } = e.new; setPrograms((l) => upsertBy(l, meta, "congress_id")); }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "ls_runs" }, (e: any) => {
        if ((e.new?.area || "vascular") !== areaRef.current) return;
        if (e.eventType === "INSERT") { runIds.current.add(e.new.id); setRuns((l) => [e.new, ...l]); setLogs([]); }
        else if (e.eventType === "UPDATE") {
          setRuns((l) => upsertBy(l, e.new));
          // as tabelas de dados exigem chave de leitura e não mandam aviso ao vivo: ao fim de cada busca, recarrega
          if (e.new.status !== "running") { clearTimeout(reT); reT = setTimeout(() => { if (alive) boot(); }, 2500); }
        }
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "ls_logs" }, (e: any) => {
        if (!runIds.current.has(e.new.run_id)) return;
        setLogs((l) => {
          const next = [...l.map((x) => (x.fresh ? { ...x, fresh: false } : x)), { ...e.new, fresh: true }];
          return next.length > 1500 ? next.slice(-1500) : next;
        });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "ls_sources" }, (e: any) => {
        if (e.eventType === "DELETE") setSources((l) => l.filter((x) => x.id !== e.old.id));
        else if ((e.new.area || "vascular") === areaRef.current) setSources((l) => upsertBy(l, e.new));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "ls_signals" }, (e: any) => {
        if (e.eventType !== "DELETE" && (e.new.area || "vascular") === areaRef.current) setSignals((l) => upsertBy(l, e.new));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "ls_people" }, () => {
        clearTimeout(peopleTimer.current);
        peopleTimer.current = setTimeout(loadPeople, 1500);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "ls_sponsorships" }, () => {
        clearTimeout(spTimer.current);
        spTimer.current = setTimeout(() => loadSponsors().catch(() => {}), 1500);
      })
      .subscribe((st) => setConnected(st === "SUBSCRIBED"));
    return () => { alive = false; clearTimeout(reT); supa().removeChannel(ch); };
  }, [loadPeople, loadSponsors, area]);

  const ids = useMemo(() => new Set(congresses.map((c) => c.id)), [congresses]);
  const appsA = useMemo(() => apps.filter((a) => ids.has(a.congress_id)), [apps, ids]);
  const peopleA = useMemo(() => { const pids = new Set(appsA.map((a) => a.person_id)); return people.filter((p) => pids.has(p.id)); }, [people, appsA]);
  const shipsA = useMemo(() => ships.filter((x) => ids.has(x.congress_id)), [ships, ids]);
  const sponsorsA = useMemo(() => { const sids = new Set(shipsA.map((x) => x.sponsor_id)); return sponsors.filter((x) => sids.has(x.id)); }, [sponsors, shipsA]);
  const programsA = useMemo(() => programs.filter((p) => ids.has(p.congress_id)), [programs, ids]);
  const running = runs.find((r) => r.status === "running" && Date.now() - Date.parse(r.started_at) < 8 * 60 * 1000);
  const byId = useMemo(() => new Map(congresses.map((c) => [c.id, c])), [congresses]);
  const progById = useMemo(() => new Map(programsA.map((p) => [p.congress_id, p])), [programsA]);
  // Programação LIDA = 20+ palestras na base. Arquivo encontrado sem palestras lidas nunca vira "programação publicada"
  // (página de apresentação, pré-congresso, caderno comercial e curso já foram confundidos com programação).
  const gradeIds = useMemo(() => { const n = new Map<string, number>(); for (const a of appsA) n.set(a.congress_id, (n.get(a.congress_id) || 0) + 1); return new Set([...n].filter(([, k]) => k >= 20).map(([id]) => id)); }, [appsA]);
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
  /** só arquivos aprovados (o que a tela chama de programação); filesAllBy inclui os "a conferir" (controle interno) */
  const filesBy = useMemo(() => groupFiles(files.filter((f) => f.status === "aprovado")), [files]);
  const filesAllBy = useMemo(() => groupFiles(files), [files]);
  const invBy = useMemo(() => new Map(invs.map((x) => [x.congress_id, x])), [invs]);
  return { area, files, filesBy, filesAllBy, gradeIds, invBy, sponsors: sponsorsA, ships: shipsA, ready, connected, congresses, programs: programsA, runs, logs, setLogs, sources, signals, people: peopleA, apps: appsA, peopleAll: people, appsAll: apps, peopleReady, running, byId, progById, reloadPeople: loadPeople };
}

export type LS = ReturnType<typeof useLS>;

export async function admin(ops: any[]) {
  const r = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ops }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.error || "Falha");
  return r.json();
}

export async function loadProgramItems(congressId: string) {
  const { data } = await supa().from("ls_programs").select("items,days,url,format,quality,item_count,fetched_at").eq("congress_id", congressId).maybeSingle();
  return data as any;
}

export async function loadRunLogs(runId: string) {
  const { data } = await supa().from("ls_logs").select("*").eq("run_id", runId).order("id", { ascending: true }).limit(2000);
  return (data as LogRow[]) || [];
}
