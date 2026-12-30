"use client";
/**
 * Sala de controle (só o dono): o sistema inteiro ao vivo, na ordem em que o dado anda.
 * Fonte pública → motor/robô → conferência → banco → cruzamento → tela → porta de acesso → cliente.
 * Tudo aqui é leitura real (gateway admin_system + registros dos robôs em tempo real). Sem código interno na tela.
 */
import { ligada } from "@/lib/intel/ativas";
import { FUNCOES, FILA } from "@/lib/funcoes";
import { LICOES } from "@/lib/licoes";
import CONFERIDO from "@/lib/conferido.json";
import { parte } from "@/lib/intel/conta";
import { useEffect, useMemo, useRef, useState } from "react";
import { supa } from "@/lib/supa";
import { tidyLog } from "@/lib/crawler/tidy";
import { Encontro } from "../Gem";
import { AREA_META } from "./Home";
import { frase, type Mudou } from "@/lib/intel/vigiaTexto";
import { safeHref } from "../ui";
import { Arc, Facts, Instead, Num, Thread, Wave, br, cnt, facts } from "../Live";
import { FAMILIES } from "../lonora";
import WireMap from "../system/WireMap";
import { BASES, GHA, H, KIND_PT, NODES, STATIONS, ago, areaL, brt, lastRun, motor, nextCron, nextOf, type Live, type Node, type State, type Status } from "../system/nodes";
import "./system.css";

type Log = { at: string; level: string; stage: string; message: string; m?: boolean };
const AREAS = ["vascular", "urologia", "cardiologia", "oncologia", "endocrinologia", "ortopedia", "hematologia"].filter(ligada);
const compact = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1).replace(".", ",")} mi` : x >= 1e4 ? `${Math.round(x / 1e3)} mil` : br(x));
const hhmm = (d: Date | string) => new Date(d).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
const wait = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} h ${String(m).padStart(2, "0")} min` : m ? `${m} min ${String(s % 60).padStart(2, "0")} s` : `${s} s`; };
/** Prefixo do motor por peça (para histórico e próxima leitura). */
const PRE: Record<string, string> = { m01: "M01 ", m02: "M02 ", m03: "M03 ", m04: "M04 ", m05: "M05 ", m05c: "M05c ", m05b: "M05b ", m06: "M06 ", m09: "M09 ", m09b: "M09b ", m10: "M10 ", m15: "M15 ", m16: "M16 ", m17: "M17 ", m22: "M22 ", m03b: "M03b " };
const nameOf = (motorKey: string) => { const id = Object.keys(PRE).find((k) => motorKey.startsWith(PRE[k])) || (motorKey.startsWith("M22b") ? "m22" : motorKey.startsWith("M06b") ? "m03b" : ""); return NODES.find((x) => x.id === id)?.label || motorKey.replace(/^M\d+[a-z]?\s*/, ""); };
/** Erro técnico da fonte em português de gente. */
const whyErr = (e?: string | null) => { const t = (e || "").toLowerCase(); return /404|410/.test(t) ? "a página mudou de endereço" : /403|401|429/.test(t) ? "o site não permite leitura automática; respeitamos" : /timeout|abort|tempo/.test(t) ? "o site demorou a responder" : /5\d\d/.test(t) ? "o site estava fora do ar" : "sem resposta na última leitura"; };
/** Motivo de retenção em português de gente (o texto técnico do motor fica no banco). */
const FAM_NAME: Record<string, string> = Object.fromEntries(Object.values(FAMILIES).flatMap((l) => (l || []).map((f) => [f.id, f.short.toLowerCase()])));
const whyQ = (q: string) => {
  const m = q.match(/edital sem item da (?:família|linha) (\w+)/); if (m) return `Edital citava o tema, mas sem item de ${FAM_NAME[m[1]] || m[1]}`;
  if (/CNES não encontrado/.test(q)) return "Hospital ainda sem ficha no cadastro aberto";
  if (/CNES indisponível|HTTPSConnection|timed out|Max retries/i.test(q)) return "A fonte não respondeu na hora da leitura";
  if (/respondeu (4\d\d|5\d\d)/.test(q)) return "A fonte recusou ou limitou a leitura; nova tentativa no próximo ciclo";
  if (/^título sem/.test(q)) return "Publicação achada na busca ampla, mas o título é de outro tema";
  return q.charAt(0).toUpperCase() + q.slice(1);
};
const STAGE_PT: Record<string, string> = { "início": "Começou", coleta: "Lendo", "gravação": "Guardou", radar: "Pista", sentinela: "Site novo", programa: "Programação", "programação": "Programação", verificação: "Conferiu", investigação: "Investigando", fim: "Terminou" };

/* ── palco: posição das estações e caminhos ── */
const POS: Record<string, [number, number]> = { fontes: [128, 190], motores: [330, 98], robos: [330, 282], entrada: [482, 190], banco: [612, 158], regras: [736, 212], guardiao: [846, 158], site: [954, 212], acesso: [1056, 158], clientes: [1146, 212] };
const LINKS: [string, string][] = [["fontes", "motores"], ["fontes", "robos"], ["motores", "entrada"], ["robos", "entrada"], ["entrada", "banco"], ["banco", "regras"], ["regras", "guardiao"], ["guardiao", "site"], ["site", "acesso"], ["acesso", "clientes"]];
const curve = (a: string, z: string) => { const [x1, y1] = POS[a], [x2, y2] = POS[z], mx = (x1 + x2) / 2; return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`; };
const WEB_PATH = [curve("fontes", "robos"), curve("robos", "entrada"), curve("entrada", "banco")].map((d, i) => (i ? d.replace(/^M[^C]+/, " ") : d)).join("");

/** Um registro real chegando agora: percorre o caminho uma vez. */
function Comet({ done }: { done: () => void }) {
  const p = useRef<SVGPathElement>(null), g = useRef<SVGGElement>(null);
  useEffect(() => {
    const el = p.current; if (!el) return; const L = el.getTotalLength(), t0 = performance.now(); let raf = 0;
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / 2600), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, pt = el.getPointAtLength(L * e); g.current?.setAttribute("transform", `translate(${pt.x},${pt.y})`); if (k < 1) raf = requestAnimationFrame(tick); else done(); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <><path ref={p} d={WEB_PATH} fill="none" stroke="none" /><g ref={g} className="sx-comet"><circle r="9" /><circle r="3.4" /></g></>;
}

function NodeCard({ nd, lv, st, hist, next }: { nd: Node; lv?: Live; st: State; hist?: number[]; next?: Date | null }) {
  return (
    <article className={`sx-card ${st}`}>
      <header><i className={`sx-dot ${st}`} /><div><b>{nd.label}</b><small>{nd.sub}</small></div>{hist && hist.length > 2 ? <Wave values={hist} w={92} h={30} tone={st === "err" ? "laranja" : "piscina"} /> : null}</header>
      {lv?.lines.filter(Boolean).length ? <p className="now">{lv.lines.filter(Boolean).map((l, i) => <span key={i}>{l}</span>)}</p> : null}
      <p className="what">{nd.what}</p>
      <p className="path"><span>{nd.from.replace(/\.$/, "")}</span><em>→</em><span>{nd.to.replace(/\.$/, "")}</span></p>
      {nd.rule ? <p className="rule">{nd.rule}</p> : null}
      {next ? <footer>próxima leitura {brt(next)}</footer> : null}
    </article>
  );
}

type Vg = { id: string; congress_id: string; result: string; started_at: string; finished_at: string | null; accepted: Mudou[] | null; stats: any };
/** programações conferidas pela equipe: o que mudou no site desde a última leitura e o que não dá para vigiar */
function Vigiadas({ l, visto }: { l: Vg[]; visto: (id: string) => void }) {
  const [ok, setOk] = useState(""), mud = l.filter((x) => x.result === "mudou"), viv = l.filter((x) => x.result === "vigiando"), sem = viv.filter((x) => !x.stats?.lidas);
  const texto = (x: Vg) => `A programação de "${x.stats?.nome}" mudou no site. Confira e atualize na Lonora:\n${(x.accepted || []).map((m) => `- ${frase(m)}`).join("\n")}\nLink: ${x.stats?.links?.[0] || ""}`;
  return <>
    <h3>Programações que o Vigia acompanha {viv.length ? <b>{viv.length}</b> : null}</h3>
    {mud.map((x) => <article key={x.id} className="sx-card warn"><header><i className="sx-dot warn" /><div><b>{x.stats?.nome}</b><small>mudou no site, visto {ago(x.started_at)}</small></div></header>
      <p className="now">{(x.accepted || []).slice(0, 12).map((m, i) => <span key={i}>{frase(m)}</span>)}{(x.accepted || []).length > 12 ? <span>e mais {(x.accepted || []).length - 12}</span> : null}</p>
      <div className="lo-acv-act"><button className="lo-more" onClick={() => { navigator.clipboard?.writeText(texto(x)).then(() => { setOk(x.id); setTimeout(() => setOk(""), 2500); }).catch(() => {}); }}>{ok === x.id ? "Copiado" : "Copiar para mandar ao Claude"}</button><button className="lo-more" onClick={() => visto(x.id)}>Já resolvi</button></div></article>)}
    {viv.length ? <div className="sx-bars">{[...sem, ...viv.filter((x) => x.stats?.lidas)].map((x) => <div key={x.id}><span>{x.stats?.nome}<small>{x.stats?.lidas ? (x.stats.metade ? "a página veio pela metade; guardei a versão anterior" : "sem mudança desde a última leitura") : `não consigo vigiar: ${x.stats?.motivo || "o site não abriu"}`}</small></span><b>{ago(x.finished_at || x.started_at)}</b></div>)}</div>
      : <Instead tone="agua">Quando você mandar uma programação de congresso que ainda vai acontecer, ela entra aqui sozinha e o Vigia confere o link todo dia.</Instead>}
  </>;
}

/** o que tentou entrar e não passou no Padrão de verificação: nada disso está nas telas */
function Barradas({ l, visto }: { l: Vg[]; visto: (id: string) => void }) {
  const [ok, setOk] = useState("");
  const texto = (x: Vg) => `Programação barrada na verificação da Lonora.\nCongresso: ${x.stats?.nome} (${x.stats?.data || "sem data"})\nMotivo: ${x.stats?.motivo}\nLink: ${x.stats?.link || "sem link"}\nVerifique a edição certa e ajuste.`;
  return <>
    <h3>Barradas na entrada <b>{l.length}</b></h3>
    <p className="sx-ft">Não provaram ser da edição do congresso. Não entraram no banco nem nas telas.</p>
    {l.slice(0, 30).map((x) => <article key={x.id} className="sx-card warn"><header><i className="sx-dot warn" /><div><b>{x.stats?.nome}</b><small>barrada {ago(x.started_at)}</small></div></header>
      <p className="now"><span>{String(x.stats?.motivo || "").replace(/^./, (c) => c.toUpperCase())}.</span></p>
      <div className="lo-acv-act">{/^https?:/.test(x.stats?.link || "") ? <a className="lo-more" href={safeHref(x.stats.link)} target="_blank" rel="noreferrer">Abrir a fonte ↗</a> : null}<button className="lo-more" onClick={() => { navigator.clipboard?.writeText(texto(x)).then(() => { setOk(x.id); setTimeout(() => setOk(""), 2500); }).catch(() => {}); }}>{ok === x.id ? "Copiado" : "Copiar para mandar ao Claude"}</button><button className="lo-more" onClick={() => visto(x.id)}>Já resolvi</button></div></article>)}
  </>;
}

export default function SystemRoom() {
  const [s, setS] = useState<Status | null>(null), [err, setErr] = useState(""), [now, setNow] = useState(Date.now());
  const [grupo, setGrupo] = useState("Travas e conferências");
  const [st, setSt] = useState<string>("fontes"), [showWire, setShowWire] = useState(false);
  const [logs, setLogs] = useState<Log[]>([]), [dayLogs, setDayLogs] = useState<Log[]>([]);
  const [hot, setHot] = useState<Record<string, number>>({}), [comets, setComets] = useState<number[]>([]);
  const [area, setArea] = useState(""), [only, setOnly] = useState<"" | "novo" | "err">("");
  const cid = useRef(0), detail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true;
    let again: any; const retry = () => { clearTimeout(again); again = setTimeout(load, 4000); };
    const load = () => { if (document.hidden) return; fetch("/api/admin/system", { cache: "no-store" }).then((r) => r.json()).then((j) => { if (!alive) return; if (j.error) { if (j.error !== "sem permissão") retry(); } if (j.error) setErr(/timeout|statement/i.test(j.error) ? "o banco está ocupado; lendo de novo" : j.error === "sem permissão" ? "entre como dono para ver esta sala" : "nova tentativa em 20 s"); else { setS(j); setErr(""); } }).catch(() => alive && setErr("sem conexão; nova tentativa em 20 s")); };
    // o que já aconteceu hoje (horário de Brasília): marcos dos robôs, não cada linha
    const loadDay = () => { if (document.hidden) return; const d0 = new Date(Date.now() - 3 * H).toISOString().slice(0, 10) + "T03:00:00Z"; supa().from("ls_logs").select("at,level,stage,message").gte("at", d0).or("level.in.(success,warn,error),stage.in.(início,gravação,radar,sentinela)").order("at", { ascending: false }).limit(60).then(({ data }) => { if (alive && data) setDayLogs((data as Log[]).map((x) => ({ ...x, message: tidyLog(x.message) }))); }); };
    loadDay(); load();
    const tl = setInterval(loadDay, 60000), t = setInterval(load, 20000), c = setInterval(() => setNow(Date.now()), 1000);
    const back = () => { if (!document.hidden) { load(); loadDay(); } }; document.addEventListener("visibilitychange", back);
    // ao vivo: cada registro novo dos robôs vira um cometa no mapa e uma linha na narração
    let last = 0;
    let lastId = 0;
    const show = (r: any) => {
      const t1 = Date.now(); setLogs((l) => [{ at: r.at, level: r.level, stage: r.stage, message: tidyLog(r.message) }, ...l].slice(0, 30));
      setHot((h) => ({ ...h, r_cong: t1, b_cong: t1, s_web: t1 }));
      if (t1 - last > 260 && !document.hidden) { last = t1; setComets((x) => [...x, ++cid.current].slice(-8)); }
    };
    const tail = async () => {
      if (document.hidden) return;
      const { data } = await supa().from("ls_logs").select("id,at,level,stage,message").gt("id", lastId).order("id", { ascending: !!lastId }).limit(lastId ? 40 : 1); if (!alive || !data?.length) return;
      const first = !lastId; lastId = Math.max(lastId, ...data.map((x: any) => Number(x.id))); if (first) return;
      data.forEach((r: any, i: number) => setTimeout(() => { if (alive) show(r); }, i * 280)); // um a um, como chegaram
    };
    tail(); const tg = setInterval(tail, 5000);
    return () => { alive = false; clearTimeout(again); clearInterval(tl); clearInterval(t); clearInterval(c); clearInterval(tg); document.removeEventListener("visibilitychange", back); };
  }, []);
  const [vg, setVg] = useState<Vg[]>([]);
  useEffect(() => { let on = true; supa().from("ls_investigations").select("id,congress_id,result,started_at,finished_at,accepted,stats").or("engine.eq.vigia,engine.eq.barreira").or("result.eq.mudou,result.eq.vigiando,result.eq.barrada").order("started_at", { ascending: false }).limit(200).then(({ data }) => { if (on && Array.isArray(data)) setVg(data as unknown as Vg[]); }); return () => { on = false; }; }, []);
  const visto = (id: string) => { fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ops: [{ action: "update", table: "ls_investigations", payload: { id } }] }) }).then((r) => { if (r.ok) setVg((l) => l.filter((x) => x.id !== id)); }).catch(() => {}); };
  const min = Math.floor(now / 60000);
  const live = useMemo(() => { const m = new Map<string, Live>(); if (s) for (const nd of NODES) if (nd.live) m.set(nd.id, nd.live(s, min * 60000)); return m; }, [s, min]);
  const stateOf = (id: string): State => (hot[id] && now - hot[id] < 15000 ? "run" : live.get(id)?.state || (id.startsWith("g_") || id.startsWith("t_") || id.startsWith("o_") ? (s ? "ok" : "idle") : "idle"));
  const feed = useMemo(() => {
    const d0 = Date.parse(new Date(min * 60000 - 3 * H).toISOString().slice(0, 10) + "T03:00:00Z");
    const mot: Log[] = (s?.motors || []).filter((m) => Date.parse(m.finished_at || m.started_at) >= d0).map((m) => ({ at: m.finished_at || m.started_at, level: m.status === "erro" ? "error" : m.finished_at ? "success" : "info", m: true, stage: "Motor", message: `${nameOf(m.motor)}: ${!m.finished_at ? "lendo agora" : m.status === "erro" ? "a fonte não respondeu, tenta de novo no próximo ciclo" : facts(cnt(m.accepted, "registro guardado", "registros guardados"), cnt(m.rejected, "retido na conferência", "retidos na conferência")) || "conferiu, nada novo na fonte"}` }));
    const seen = new Set<string>(), out: Log[] = [];
    for (const l of [...logs, ...dayLogs, ...mot].sort((a, b) => b.at.localeCompare(a.at))) { const k = l.at + l.message; if (seen.has(k)) continue; seen.add(k); out.push(l); }
    return out.slice(0, 60);
  }, [logs, dayLogs, s, min]);

  /* fontes de congresso e bases oficiais */
  const srcs = useMemo(() => (s?.sources || []).filter((x) => x.on).sort((a, b) => AREAS.indexOf(a.area) - AREAS.indexOf(b.area) || a.name.localeCompare(b.name, "pt-BR")), [s?.sources]);
  const srcErr = srcs.filter((x) => x.st === "erro" || x.st === "error");
  const baseSt = (b: (typeof BASES)[number]): State => (!s ? "idle" : !b.pre ? live.get("r_inv")?.state || "ok" : motor(b.pre, b.pre === "M06 " ? 24 * 40 : 24 * 9)(s, now).state);
  const nSrc = srcs.length + BASES.length;

  /* agenda: próximos horários reais */
  const agenda = useMemo(() => {
    const out: { at: Date; l: string; t: "motor" | "robo" }[] = [];
    const from = new Date(min * 60000);
    for (const g of GHA) { const d = nextCron(g.cron, from); if (d) out.push({ at: d, l: g.l.split(" · ")[0], t: g.k === "nav" ? "robo" : "motor" }); }
    for (const c of s?.crons || []) { const [, a, k] = c.name.match(/^lonora_([a-z]+)_(completa|programas)$/) || []; if (!a || !c.active) continue; const d = nextCron(c.schedule, from); if (d) out.push({ at: d, l: `${k === "completa" ? "Busca de congressos" : "Caça a programações"} · ${areaL(a)}`, t: "robo" }); }
    return out.sort((a, b) => a.at.getTime() - b.at.getTime());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s?.crons, Math.floor(min / 5)]);
  const nx = agenda.find((x) => x.at.getTime() > now), day24 = agenda.filter((x) => x.at.getTime() - now < 24 * H && x.at.getTime() > now);

  /* números das estações */
  const mot = NODES.filter((x) => PRE[x.id]), motOk = mot.filter((x) => ["ok", "run", "warn"].includes(stateOf(x.id))).length;
  const rows = (s?.tables || []).reduce((a, t) => a + Math.max(0, t.n), 0);
  const lem = (s?.motors || []).filter((m) => !/^(Guardião|Vigia)/.test(m.motor));
  const acc = lem.reduce((a, m) => a + (m.accepted || 0), 0), rej = lem.reduce((a, m) => a + (m.rejected || 0), 0);
  const sig = (s?.signals || []).reduce((a, x) => a + x.n, 0);
  const recent = (s?.runs || []).filter((r) => now - Date.parse(r.started_at) < 30 * H).length;
  const orgs = (s?.tables || []).find((t) => t.t === "lo_orgs")?.n || 0, leads = s?.leads?.n || 0;
  const running = [...(s?.motors || []).filter((m) => !m.finished_at && now - Date.parse(m.started_at) < 6 * H).map((m) => ({ l: nameOf(m.motor), at: m.started_at })), ...(s?.runs || []).filter((r) => r.status === "running" && now - Date.parse(r.started_at) < 20 * 60000).map((r) => ({ l: `Robô que encontra congressos, em ${areaL(r.area)}`, at: r.started_at }))];
  const stLive = (id: string): { v: string; g: number; st: State; sub: string } => {
    if (!s) return { v: "", g: 4, st: "idle", sub: "lendo…" };
    const worst = (ids: string[]): State => { const l = ids.map(stateOf); return l.includes("run") ? "run" : l.includes("err") ? "err" : l.includes("warn") ? "warn" : "ok"; };
    switch (id) {
      case "fontes": { const bad = srcErr.length + BASES.filter((b) => baseSt(b) === "err").length; return { v: br(nSrc), g: ((nSrc - bad) / nSrc) * 100, st: bad ? "warn" : "ok", sub: `${nSrc - bad} respondendo` }; }
      case "motores": return { v: String(mot.length), g: (motOk / mot.length) * 100, st: worst(mot.map((x) => x.id)), sub: `${motOk} já trabalhando` };
      case "robos": return { v: String(AREAS.length), g: (Math.min(recent, AREAS.length) / AREAS.length) * 100, st: worst(["r_cong", "r_inv"]), sub: AREAS.length === 1 ? (recent ? "área em dia" : "área") : `${recent} áreas em dia` };
      case "entrada": return { v: parte(acc / Math.max(1, acc + rej)), g: (acc / Math.max(1, acc + rej)) * 100, st: "ok", sub: "passam na prova" };
      case "banco": return { v: compact(rows), g: ((s.db_mb || 0) / 500) * 100, st: (s.db_mb || 0) > 450 ? "err" : (s.db_mb || 0) > 380 ? "warn" : "ok", sub: "registros" };
      case "regras": return { v: br(sig), g: 100, st: stateOf("m_sig"), sub: "sinais valendo" };
      case "guardiao": { const g = (s.motors || []).filter((m) => m.motor.startsWith("Guardião")), c = g.reduce((a, m) => a + (m.accepted || 0), 0), r = g.reduce((a, m) => a + (m.rejected || 0), 0); return { v: c ? compact(c) : "pronto", g: c ? (c / (c + r)) * 100 : 100, st: g.some((m) => m.status === "erro") || r ? "err" : g.length ? "ok" : "idle", sub: r ? (r === 1 ? "1 não bateu" : `${br(r)} não bateram`) : c ? "contas certas" : "para a 1ª conferência" }; }
      case "site": return { v: "no ar", g: 100, st: "ok", sub: `${NODES.filter((x) => x.col === 6).length} telas` };
      case "acesso": return { v: "ok", g: 100, st: err ? "warn" : "ok", sub: "chave do dia" };
      default: return { v: leads ? br(leads) : orgs ? br(orgs) : "pronto", g: 100, st: "ok", sub: leads ? "pedidos de Raio-X" : orgs ? (orgs === 1 ? "empresa" : "empresas") : "para o 1º" };
    }
  };
  const S = STATIONS.find((x) => x.id === st)!;
  const pick = (id: string) => { setSt(id); if (window.innerWidth < 900) setTimeout(() => detail.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60); };
  const histOf = (id: string) => (s?.motor_hist || []).filter((x) => PRE[id] && x.motor.startsWith(PRE[id])).sort((a, b) => a.s.localeCompare(b.s)).map((x) => x.a || 0);
  const dots = useMemo(() => Array.from({ length: srcs.length + BASES.length }, (_, i) => { const r = 8.6 * Math.sqrt(i + 0.6), a = i * 2.399963; return [POS.fontes[0] + r * Math.cos(a), POS.fontes[1] + r * Math.sin(a)] as const; }), [srcs.length]);
  const byArea = AREAS.map((a) => ({ a, l: srcs.filter((x) => x.area === a) }));
  const shown = srcs.filter((x) => (!area || x.area === area) && (!only || (only === "err" ? srcErr.includes(x) : (x.found || 0) > 0)));
  const quar = useMemo(() => { const m = new Map<string, { r: string; m: string; n: number }>(); for (const q of s?.quarantine || []) { const k = whyQ(q.reason) + nameOf(q.motor), o = m.get(k); if (o) o.n += q.n; else m.set(k, { r: whyQ(q.reason), m: nameOf(q.motor), n: q.n }); } return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 12); }, [s?.quarantine]);
  const maxQ = Math.max(1, ...quar.map((q) => q.n));
  const p24 = (s?.pulse24 || []).map((x) => x.n), acts = p24.reduce((a, b) => a + b, 0);
  const sigAt = (s?.signals || []).map((x) => x.last).sort().pop();
  const todo: { t: string; d: string; to?: string; at?: string; tone: string }[] = !s ? [] : [
    sigAt && now - Date.parse(sigAt) > 30 * H ? { t: `Motor de sinais parado: última foto ${ago(sigAt, now)}`, d: "As telas seguem calculando os sinais na hora; o que para é a memória e o Boletim da semana.", tone: "laranja" } : null,
    (s.db_mb || 0) > 380 ? { t: `Banco em ${br(s.db_mb!)} de 500 MB`, d: "O plano gratuito para de gravar ao encher. O plano Pro do Supabase resolve e liga o backup diário.", tone: "laranja" } : null,
    s.files?.review ? { t: `${br(s.files.review)} arquivos de programação para conferir`, d: "O robô encontrou, mas não teve certeza de que é a edição certa.", to: "programacoes", tone: "roxo" } : null,
    s.pairs ? { t: `${br(s.pairs)} pares de nomes parecidos`, d: "Mesma pessoa com grafia diferente? A decisão é sua.", to: "nomes", tone: "roxo" } : null,
    srcErr.length ? { t: `${srcErr.length} ${srcErr.length === 1 ? "fonte não respondeu" : "fontes não responderam"}`, d: srcErr.slice(0, 3).map((x) => `${x.name}: ${whyErr(x.err)}`).join(" · "), to: "fontes", tone: "laranja" } : null,
    s.leads?.week ? { t: `${s.leads.week} ${s.leads.week === 1 ? "pedido novo" : "pedidos novos"} de Raio-X`, d: "Promessa da página: resposta em até 2 dias úteis.", to: "clientes", tone: "agua" } : null,
    ...(s.motors || []).filter((m) => m.motor.startsWith("Guardião") && (m.rejected || m.status === "erro")).map((m) => ({ t: m.motor.endsWith("entrega") ? `O Guardião segurou: ${(m.notes?.retidos || []).map((x: any) => x.base).join(" e ") || "dado novo"}` : m.status === "erro" ? "O Guardião não terminou a conferência" : `${br(m.rejected || 0)} ${m.rejected === 1 ? "número não bateu" : "números não bateram"}`, d: m.motor.endsWith("entrega") ? "O cliente segue vendo a última versão boa. O motivo está na estação Guardião." : "O que não bateu está na estação Guardião.", at: "guardiao", tone: "laranja" })),
    vg.some((x) => x.result === "mudou") ? { t: `${cnt(vg.filter((x) => x.result === "mudou").length, "programação mudou", "programações mudaram")} no site do congresso`, d: "Veja o que mudou e mande para atualizar.", at: "robos", tone: "laranja" } : null,
  ].filter(Boolean) as any;
  const CF = CONFERIDO as { em?: string; que?: string; provas: { n: string; ok: number }[]; antes: { em: string; que: string }[] };
  const curArea = typeof window !== "undefined" ? window.location.hash.split("/")[1] || "vascular" : "vascular";

  return (
    <div className="page fade-in sys sx">
      <header className="sx-top">
        <div>
          <span className="lx-eyebrow">Só você vê esta tela</span>
          <h1>Sala de <em className="gc">controle</em></h1>
          <p>O caminho de cada dado, da fonte pública até a tela do cliente. Toque em qualquer estação para ver o que acontece ali.</p>
        </div>
        <button className="sx-open" onClick={() => setShowWire(true)}><Encontro size={20} />Abrir o mapa vivo em tela inteira</button>
        <span className={`sx-beat ${err ? "err" : s ? "ok" : ""}`}><i />{err || (s ? `ao vivo · lido ${ago(s.at, now)}` : "abrindo o sistema")}</span>
      </header>

      {/* agora: uma frase que qualquer pessoa entende */}
      <section className="sx-now" aria-live="polite">
        <div className="sx-now-t">
          <em>{running.length ? "Trabalhando agora" : "Agora"}</em>
          <p>{running.length ? <><b>{running[0].l}</b> está lendo as fontes desde {hhmm(running[0].at)}{running.length > 1 ? `, com mais ${running.length - 1} em paralelo` : ""}.</> : s && nx ? <>Todas as leituras do dia até aqui terminaram. A próxima é <b>{nx.l}</b>, às {hhmm(nx.at)}.</> : <>Conferindo cada motor, cada robô e cada fonte.</>}</p>
          {logs[0] ? <small key={logs[0].at + logs[0].message} className="sx-line"><i />{logs[0].message}</small> : feed[0] ? <small className="sx-line"><i />{hhmm(feed[0].at)} · {feed[0].message}</small> : null}
        </div>
        {s && nx && !running.length ? <div className="sx-cd"><b>{wait(nx.at.getTime() - now)}</b><small>para a próxima leitura</small></div> : null}
        {acts ? <div className="sx-p24"><Wave values={p24} w={250} h={54} tone="agua" /><small><b><Num v={acts} /></b> ações dos robôs em 24 horas</small></div> : null}
      </section>

      {/* o palco */}
      <section className="sx-stage">
        <svg viewBox="0 0 1200 384" role="img" aria-label="Caminho do dado, das fontes públicas até o cliente">
          <defs><linearGradient id="sxg" x1="0" x2="1"><stop offset="0" stopColor="var(--p-pisc)" /><stop offset=".5" stopColor="var(--p-roxo)" /><stop offset="1" stopColor="var(--p-agua)" /></linearGradient></defs>
          {LINKS.map(([a, z], i) => <g key={a + z}><path id={`sxp${i}`} d={curve(a, z)} className={`sx-l ${st === a || st === z ? "on" : ""}`} />{Array.from({ length: i < 2 ? 5 : 3 }, (_, k) => <circle key={k} r={1.7} className={`sx-p ${["b", "r", "b", "r", "l", "a", "r", "a", "b", "a"][i]}`}><animateMotion dur={`${4.6 + (i % 3) * 0.7}s`} begin={`${-k * (i < 2 ? 1.05 : 1.7) - i * 0.4}s`} repeatCount="indefinite"><mpath href={`#sxp${i}`} /></animateMotion></circle>)}</g>)}
          <g className="sx-cloud" onClick={() => pick("fontes")}>
            <circle cx={POS.fontes[0]} cy={POS.fontes[1]} r="108" className="halo" />
            {dots.map(([x, y], i) => { const b = i < BASES.length ? BASES[i] : null, r = b ? null : srcs[i - BASES.length]; const bad = b ? baseSt(b) === "err" : !!r && srcErr.includes(r); return <circle key={i} cx={x} cy={y} r={b ? 3.6 : 2.5} className={bad ? "bad" : ""} style={{ fill: bad ? "var(--p-lar)" : b ? "var(--p-pisc)" : AREA_META[r!.area as keyof typeof AREA_META]?.color || "var(--p-roxo)", animationDelay: `${-(i * 0.37) % 6}s`, opacity: area && r && r.area !== area ? 0.15 : undefined }}><title>{b ? `${b.n}: ${b.gives}` : `${r!.name} · ${areaL(r!.area)}`}</title></circle>; })}
          </g>
          {STATIONS.map((x) => { const [cx, cy] = POS[x.id], v = stLive(x.id), R = 31, C = 2 * Math.PI * R, up = x.id === "motores"; const w = x.t.split(" "), cut = w.length > 2 ? Math.ceil(w.length / 2) : w.length; const isF = x.id === "fontes"; return (
            <g key={x.id} className={`sx-st ${v.st} ${st === x.id ? "sel" : ""}`} role="button" tabIndex={0} aria-label={`${x.t}: ${v.sub}`} onClick={() => pick(x.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(x.id); } }}>
              {isF ? <><rect x={cx - 34} y={cy - 17} width="68" height="34" rx="17" className="plate" /><text x={cx} y={cy + 6} className="v big">{v.v}</text><text x={cx} y={cy + 132} className="t">{x.t}</text><text x={cx} y={cy + 149} className="s">{v.sub}</text></> : <>
                <circle cx={cx} cy={cy} r={R + 7} className="glow" /><circle cx={cx} cy={cy} r={R} className="disc" /><circle cx={cx} cy={cy} r={R} className="ring" strokeDasharray={`${(Math.max(3, v.g) / 100) * C} ${C}`} transform={`rotate(-90 ${cx} ${cy})`} />
                <text x={cx} y={cy + 4.5} className={`v ${v.v.length > 5 ? "sm" : ""}`}>{v.v}</text>
                <text x={cx} y={up ? cy - 72 : cy + 52} className="t">{w.slice(0, cut).join(" ")}{cut < w.length ? <tspan x={cx} dy="14">{w.slice(cut).join(" ")}</tspan> : null}</text>
                <text x={cx} y={(up ? cy - 72 : cy + 52) + (cut < w.length ? 14 : 0) + 15} className="s">{v.sub}</text></>}
            </g>); })}
          {comets.map((c) => <Comet key={c} done={() => setComets((l) => l.filter((x) => x !== c))} />)}
        </svg>
        <nav className="sx-rail" aria-label="Estações">{STATIONS.map((x) => { const v = stLive(x.id); return <button key={x.id} className={`${v.st} ${st === x.id ? "on" : ""}`} onClick={() => pick(x.id)}><Arc v={v.g} size={46} tone={x.tone}><b>{x.n}</b></Arc><span><b>{x.t}</b><small>{x.id === "fontes" || x.id === "motores" ? `${v.sub.replace(/^(\d+) /, `$1 de ${v.v} `)}` : /^\d/.test(v.v) ? `${v.v} ${v.sub}` : facts(v.v === "ok" ? null : v.v, v.sub)}</small></span><i className={`sx-dot ${v.st}`} /></button>; })}</nav>
        <p className="sx-key"><span><i className="sx-dot ok" />em dia</span><span><i className="sx-dot run" />lendo agora</span><span><i className="sx-dot warn" />continua no próximo ciclo</span><span><i className="sx-dot err" />fonte não respondeu</span><em>O ponto que brilha e corre sozinho é um registro real chegando neste instante.</em></p>
      </section>

      {/* a estação aberta */}
      <section className={`sx-det t-${S.tone}`} ref={detail} key={st}>
        <header><span className="n">{S.n}</span><div><h2>{S.t}</h2><p>{S.long}</p></div>
          <div className="nav"><button onClick={() => pick(STATIONS[(S.n + STATIONS.length - 2) % STATIONS.length].id)} aria-label="Estação anterior">←</button><button onClick={() => pick(STATIONS[S.n % STATIONS.length].id)} aria-label="Próxima estação">→</button></div></header>

        {st === "fontes" ? <>
          <h3>Bases oficiais e científicas <b>{BASES.length}</b></h3>
          <div className="sx-bases">{BASES.map((b) => { const x = baseSt(b), f = s ? b.fresh?.(s) : null, r = s && b.pre ? lastRun(s, b.pre) : null, n1 = b.pre ? nextOf(b.pre) : null; return <a key={b.n} href={safeHref(b.url)} target="_blank" rel="noreferrer" className={x}><header><i className={`sx-dot ${x}`} /><b>{b.n}</b><small>{b.org}</small></header><p>{b.gives}</p><footer>{!s ? <span>lendo…</span> : null}{f ? <span>dado até {f}</span> : null}{r ? <span>{(() => { if (!r.finished_at && now - Date.parse(r.started_at) < 6 * H) return `lendo agora, desde ${brt(new Date(r.started_at))}`; const okR = r.status !== "erro" ? r : null; const good = okR ? okR.finished_at || okR.started_at : (s!.motor_hist || []).filter((x) => x.motor === r.motor && x.st !== "erro" && x.f).map((x) => x.f!).sort().pop(); return okR ? `lida ${ago(good, now)}` : `sem resposta ${ago(r.finished_at || r.started_at, now)}${good ? ` · última leitura boa ${ago(good, now)}` : ""}`; })()}</span> : !s ? null : b.pre ? <span>primeira leitura {n1 ? brt(n1) : "no próximo ciclo"}</span> : <span>consultada quando uma programação some do ar</span>}</footer></a>; })}</div>
          {srcs.length ? <><h3>Sites que anunciam congressos <b>{srcs.length}</b></h3>
          <div className="sx-pills">{AREAS.length > 1 ? <button className={!area ? "on" : ""} onClick={() => setArea("")}>Todas</button> : null}{byArea.filter((x) => AREAS.length > 1 && x.l.length).map(({ a, l }) => <button key={a} className={area === a ? "on" : ""} onClick={() => setArea(area === a ? "" : a)}><i style={{ background: AREA_META[a as keyof typeof AREA_META]?.color }} />{areaL(a)}<small>{l.length}</small></button>)}
            <span className="sp" />{srcs.some((x) => (x.found || 0) > 0) ? <button className={only === "novo" ? "on" : ""} onClick={() => setOnly(only === "novo" ? "" : "novo")}>Com eventos na última leitura</button> : null}{srcErr.length ? <button className={only === "err" ? "on" : ""} onClick={() => setOnly(only === "err" ? "" : "err")}>Sem resposta<small>{srcErr.length}</small></button> : null}</div>
          <div className="sx-srcs">{shown.map((x) => { const bad = srcErr.includes(x); return <a key={x.id} href={safeHref(x.url)} target="_blank" rel="noreferrer" className={bad ? "err" : ""}><i className="sx-dot" style={{ background: bad ? "var(--p-lar)" : AREA_META[x.area as keyof typeof AREA_META]?.color }} /><span><b>{x.name}</b><small>{facts(KIND_PT[x.kind] || x.kind, areaL(x.area))}</small></span><em>{bad ? whyErr(x.err) : facts(cnt(x.found, "evento lido", "eventos lidos") || "sem novidade", x.at ? ago(x.at, now) : null)}</em></a>; })}</div>
          {!shown.length ? <Instead tone="agua" act={{ l: "Ver todas", go: () => { setArea(""); setOnly(""); } }}>{only === "err" ? "Todas as fontes desta área responderam na última leitura." : "Escolha outra área para ver as fontes."}</Instead> : null}</> : null}
        </> : null}

        {st === "motores" ? <div className="sx-cards">{mot.map((nd) => <NodeCard key={nd.id} nd={nd} lv={live.get(nd.id)} st={stateOf(nd.id)} hist={histOf(nd.id)} next={nextOf(PRE[nd.id])} />)}</div> : null}

        {st === "robos" ? <>
          <div className="sx-cards">{S.nodes.map((id) => <NodeCard key={id} nd={NODES.find((x) => x.id === id)!} lv={live.get(id)} st={id === "r_nav" ? "ok" : stateOf(id)} />)}</div>
          <h3>{AREAS.length === 1 ? "A área nos últimos 14 dias" : `As ${AREAS.length} áreas nos últimos 14 dias`}</h3>
          <div className="sx-areas">{AREAS.map((a) => { const h = (s?.run_hist || []).filter((x) => x.area === a), r = (s?.runs || []).find((x) => x.area === a), d = Array.from({ length: 14 }, (_, i) => { const k = new Date(now - (13 - i) * 24 * H).toISOString().slice(0, 10); return h.filter((x) => x.s.startsWith(k)).reduce((q, x) => q + (x.req || 0), 0); }), mx = Math.max(1, ...d); const nw = h.reduce((q, x) => q + (x.n || 0), 0), pg = h.reduce((q, x) => q + (x.p || 0), 0), rq = h.reduce((q, x) => q + (x.req || 0), 0); return (
            <div key={a}><header><i className="sx-dot" style={{ background: AREA_META[a as keyof typeof AREA_META]?.color }} /><b>{areaL(a)}</b><small>{r ? `${r.status === "running" ? "buscando agora" : ago(r.started_at, now)}` : "na agenda"}</small></header>
              <div className="bars" aria-hidden="true">{d.map((v, i) => <i key={i} className={v ? "" : "z"} style={{ height: `${v ? 10 + (v / mx) * 90 : 4}%`, animationDelay: `${i * 40}ms`, background: v ? AREA_META[a as keyof typeof AREA_META]?.color : undefined }} />)}</div>
              <p>{facts(cnt(nw, "congresso novo", "congressos novos"), cnt(pg, "programação", "programações"), cnt(rq, "página aberta", "páginas abertas"))}</p></div>); })}</div>
          {vg.some((x) => x.result === "barrada") ? <Barradas l={vg.filter((x) => x.result === "barrada")} visto={visto} /> : null}
          <Vigiadas l={vg} visto={visto} />
        </> : null}

        {st === "guardiao" ? <>
          <div className="sx-cards">{S.nodes.map((id) => <NodeCard key={id} nd={NODES.find((x) => x.id === id)!} lv={live.get(id)} st={stateOf(id)} />)}</div>
          {(() => { const it = (s?.motors || []).filter((m) => m.motor.startsWith("Guardião")).flatMap((m) => [...((m.notes?.retidos || []) as any[]).map((x) => ({ k: x.base, d: x.motivo })), ...((m.notes?.itens || []) as string[]).map((x) => ({ k: "Não bateu", d: x }))]);
            return it.length ? <><h3>O que não passou <b>{it.length}</b></h3><div className="sx-bars">{it.slice(0, 30).map((x, i) => <div key={i}><span>{x.k}<small>{x.d}</small></span></div>)}</div></> : null; })()}
          <h3>O que o Guardião garante, e o que não garante</h3>
          <div className="sx-two"><p><b>Garante</b>O mesmo número tem uma conta só, está igual em todas as telas conferidas e bate com o que está no banco.</p><p><b>Não garante</b>Que a fonte acertou. Se o hospital informou errado ao SUS, o número chega errado; por isso a fonte e a data ficam sempre à vista.</p></div>
        </> : null}

        {st === "entrada" ? <>
          <div className="sx-cards">{S.nodes.map((id) => <NodeCard key={id} nd={NODES.find((x) => x.id === id)!} lv={live.get(id)} st={stateOf(id)} />)}</div>
          {quar.length ? <><h3>O que ficou retido em 30 dias, e por quê</h3><div className="sx-bars">{quar.map((q, i) => <div key={i}><span>{q.r}<small>{q.m}</small></span><Thread v={(q.n / maxQ) * 100} tone="laranja" /><b>{br(q.n)}</b></div>)}</div></> : null}
          <h3>Dois caminhos de entrada manual</h3>
          <div className="sx-two"><p><b>Achados da equipe</b>Listas, PDFs e links que você ou o Kalil encontram entram pela Central de acervo, com prévia privada e revisão humana antes de publicar.</p><p><b>Decisões humanas</b>Arquivo duvidoso, nome repetido e linha da empresa esperam o seu sim ou não. O que você decide nunca é refeito pelo robô.</p></div>
        </> : null}

        {st === "banco" ? <>
          <Facts list={[{ v: rows, l: "registros guardados", tone: "agua" }, s?.db_mb ? { txt: <>{br(s.db_mb)}<small> de 500 MB</small></>, l: "espaço usado no plano atual", tone: s.db_mb > 380 ? "laranja" : "piscina", gauge: (s.db_mb / 500) * 100 } : null, { v: s?.files?.n, l: "arquivos originais de programação", tone: "roxo" }, { v: s?.fresh?.people, l: "palestrantes identificados", tone: "piscina" }]} />
          <div className="sx-cards">{S.nodes.map((id) => <NodeCard key={id} nd={NODES.find((x) => x.id === id)!} lv={live.get(id)} st={stateOf(id)} />)}</div>
        </> : null}

        {st === "regras" ? <>
          <div className="sx-cards">{S.nodes.map((id) => <NodeCard key={id} nd={NODES.find((x) => x.id === id)!} lv={live.get(id)} st={stateOf(id)} />)}</div>
        </> : null}

        {st === "site" || st === "acesso" ? <div className="sx-cards">{S.nodes.map((id) => <NodeCard key={id} nd={NODES.find((x) => x.id === id)!} lv={live.get(id)} st={stateOf(id)} />)}</div> : null}

        {st === "clientes" ? <>
          <Facts list={[{ v: orgs, l: orgs === 1 ? "empresa cadastrada" : "empresas cadastradas", tone: "roxo" }, { v: leads, l: "pedidos de Raio-X pela página", tone: "agua" }, { v: s?.leads?.week, l: "chegaram nesta semana", tone: "laranja" }, { v: (s?.tables || []).find((t) => t.t === "lo_saved")?.n, l: "itens que os clientes acompanham", tone: "piscina" }]} />
          <div className="sx-two"><p><b>Como o cliente chega</b>A página pública explica a Lonora e oferece o Raio-X. O pedido fica guardado em área privada e aparece aqui na hora. O acesso é criado por você em Clientes.</p><p><b>O que ele nunca vê</b>Outro cliente, nome de concorrente, nome de fornecedor, nota de médico ou indicação de congresso. Isso vale para toda tela e todo arquivo exportado.</p></div>
          {!leads ? <Instead act={{ l: "Abrir a página de captura", go: () => window.open("/raio-x", "_blank", "noopener") }}>A página de captura está no ar. O primeiro pedido acende esta estação.</Instead> : null}
        </> : null}
      </section>

      <div className="sx-row2">
        <section className="sx-box">
          <h3>Acontecendo hoje{feed.length ? <b>{feed.length}</b> : null}</h3>
          {feed.length ? <div className="sx-feed">{feed.map((l, i) => <div key={l.at + i} className={`${l.level}${l.m ? " mot" : ""}${i < logs.length ? " new" : ""}`}><time>{hhmm(l.at)}</time><i /><span><b>{l.m ? "Motor" : STAGE_PT[l.stage] || l.stage.charAt(0).toUpperCase() + l.stage.slice(1)}</b>{l.message}</span></div>)}</div> : <Instead tone="piscina">{s ? "O dia ainda está começando." : "Lendo os registros de hoje."} {s && nx ? `A primeira leitura sai às ${hhmm(nx.at)}.` : ""}</Instead>}
        </section>
        <section className="sx-box">
          <h3>Precisa de você{todo.length ? <b>{todo.length}</b> : null}</h3>
          {todo.length ? <div className="sx-todo">{todo.map((x, i) => { const T: any = x.to || x.at ? "button" : "div"; return <T key={i} onClick={x.at ? () => { pick(x.at!); detail.current?.scrollIntoView({ behavior: "smooth", block: "start" }); } : x.to ? () => { window.location.hash = `/${curArea}/${x.to}`; } : undefined} className={`t-${x.tone}`}><i /><span><b>{x.t}</b><small>{x.d}</small></span>{x.to || x.at ? <em>abrir</em> : null}</T>; })}</div> : <Instead tone="agua">{s ? "Tudo decidido. Quando surgir uma dúvida que só você resolve, ela aparece aqui." : "Lendo as pendências."}</Instead>}
        </section>
      </div>

      <section className="sx-box sx-ag">
        <h3>As próximas 24 horas{day24.length ? <b>{day24.length}</b> : null}</h3>
        <div className="sx-line24"><u />{day24.map((x, i) => <i key={i} className={x.t} style={{ left: `${((x.at.getTime() - now) / (24 * H)) * 100}%` }} title={`${hhmm(x.at)} · ${x.l}`} />)}{[0, 6, 12, 18, 24].map((h) => <span key={h} style={{ left: `${(h / 24) * 100}%` }}>{h ? hhmm(new Date(now + h * H)) : "agora"}</span>)}</div>
        <div className="sx-agl">{day24.slice(0, 18).map((x, i) => <div key={i} className={x.t}><time>{hhmm(x.at)}</time><span>{x.l}</span></div>)}</div>
        <p className="sx-ft">Além disso, o vigia confere a cada 15 minutos se alguma leitura travou, e os números das telas são recalculados de hora em hora. {agenda.filter((x) => x.at.getTime() - now >= 24 * H).slice(0, 3).map((x) => `${x.l}: ${brt(x.at)}`).join(" · ")}</p>
      </section>

      <section className="sx-box sx-fun">
        <h3>Tudo o que a Lonora faz <b>{FUNCOES.length}</b></h3>
        <p className="sx-ft">Cada função entra aqui no mesmo dia em que é criada. O selo Novo fica por 14 dias.</p>
        {CF.em ? <div className="sx-pub"><p><b>Versão no ar, conferida em {brt(new Date(CF.em))}</b>{CF.que}</p><ul>{CF.provas.map((x) => <li key={x.n}><i className="sx-dot ok" />{x.n}{x.ok > 1 ? <small>{br(x.ok)} conferências</small> : null}</li>)}</ul>{CF.antes.length ? <details><summary>Publicações anteriores</summary>{CF.antes.map((x) => <p key={x.em}>{brt(new Date(x.em))} · {x.que}</p>)}</details> : null}</div> : null}
        {(["Travas e conferências", "Telas do cliente", "Só para você", "Motores e robôs"] as const).map((g) => { const l = FUNCOES.filter((x) => x.g === g).sort((a, b) => b.desde.localeCompare(a.desde) || a.n.localeCompare(b.n, "pt-BR")), nv = l.filter((x) => now - Date.parse(x.desde) < 14 * 24 * H && x.desde >= "2026-12-26").length, on = grupo === g; return (
          <div key={g} className={`sx-fg ${on ? "on" : ""}`}>
            <button aria-expanded={on} onClick={() => setGrupo(on ? "" : g)}><b>{g}</b><small>{l.length} funções{nv ? `, ${nv === 1 ? "1 nova" : `${nv} novas`}` : ""}</small><i aria-hidden="true">{on ? "−" : "+"}</i></button>
            {on ? <div className="sx-fl">{l.map((x) => { const r = x.motor && s ? (s.motors || []).find((m) => m.motor.startsWith(x.motor!)) : null, st2 = x.off ? "off" : r ? (r.status === "erro" ? "err" : r.status === "running" ? "run" : r.status === "ok" ? "ok" : "warn") : "ok"; return (
              <div key={x.id}><i className={`sx-dot ${st2}`} /><span><b>{x.n}{!x.off && x.desde >= "2026-12-26" && now - Date.parse(x.desde) < 14 * 24 * H ? <em>Novo</em> : null}</b><small>{x.d}</small><small className="q">{x.off ? `Desligada: ${x.off}` : [`desde ${x.desde.slice(8)}/${x.desde.slice(5, 7)}/${x.desde.slice(0, 4)}`, r?.finished_at ? `última vez ${ago(r.finished_at, now)}` : "", x.apoio ? "abre por link" : ""].filter(Boolean).join(" · ")}</small></span>{x.ver && !x.off && !["ficha", "visita"].includes(x.ver) ? <a href={`#/${curArea}/${x.ver}`}>Abrir</a> : null}</div>); })}</div> : null}
          </div>); })}
      </section>

      <section className="sx-box sx-fun">
        <h3>O que a Lonora já aprendeu <b>{LICOES.length}</b></h3>
        <p className="sx-ft">Cada erro encontrado vira uma trava. Se alguma dessas travas sumir, a versão nova não vai ao ar.</p>
        <div className={`sx-fg ${grupo === "licoes" ? "on" : ""}`}>
          <button aria-expanded={grupo === "licoes"} onClick={() => setGrupo(grupo === "licoes" ? "" : "licoes")}><b>Erros que não voltam</b><small>{LICOES.length} lições</small><i aria-hidden="true">{grupo === "licoes" ? "−" : "+"}</i></button>
          {grupo === "licoes" ? <div className="sx-fl">{LICOES.map((x) => <div key={x.erro}><i className="sx-dot ok" /><span><b>{x.erro}</b><small>{x.hoje}</small><small className="q">desde {x.em.slice(8)}/{x.em.slice(5, 7)}/{x.em.slice(0, 4)}</small></span></div>)}</div> : null}
        </div>
      </section>

      <section className="sx-build">
        <h3>Como a Lonora é construída e protegida</h3>
        <ol>
          <li><i>A</i><b>Você e Kalil</b><span>Decidem o que a indústria precisa responder e aprovam cada mudança.</span></li>
          <li><i>B</i><b>IA que programa</b><span>Escreve o código, testa e explica. Ela constrói o sistema; não inventa dado dentro dele.</span></li>
          <li><i>C</i><b>Conferência automática</b><span>Nada entra no ar sem passar por todas as conferências na cópia de teste. Uma falha e a publicação para.</span></li>
          <li><i>D</i><b>Cofre do código</b><span>Cada versão fica guardada no GitHub. Se algo sair errado, volta para a anterior.</span></li>
        </ol>
        <div className="sx-next"><b>Na fila</b>{FILA.map((x) => <span key={x.n} title={x.d}>{x.n}</span>)}</div>
      </section>

      {showWire ? <WireMap pronto={!!s} live={live} stateOf={stateOf} chegou={logs.length} onClose={() => setShowWire(false)} agora={running.length ? `${running[0].l} está lendo as fontes agora` : s && nx ? `Leituras em dia. A próxima: ${nx.l}, às ${hhmm(nx.at)}` : undefined} /> : null}
      <p className="sys-foot">Leitura direta do banco a cada 20 segundos, com os registros dos robôs em tempo real. O total de registros é a estimativa do próprio banco. Horários de Brasília.</p>
    </div>
  );
}

