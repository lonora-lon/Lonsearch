"use client";
import { useEffect, useMemo, useState } from "react";
import { supa } from "@/lib/supa";
import { nextCron } from "./system/nodes";
import { Num } from "./Live";
import type { LS } from "./store";
import "./vivo.css";

/**
 * O sistema trabalhando, à vista: contagem até a próxima conferência, o que já entrou hoje e o ritmo da semana.
 * Só dado real (execuções gravadas pelos motores e pelos robôs, e a agenda de verdade deles). Nada de número inventado para dar movimento.
 */
type Run = { motor: string; status: string; finished_at: string | null; started_at: string; accepted: number };
const NOME: [RegExp, string, string][] = [
  [/^M05 /, "Editais públicos", "PNCP"], [/^M05/, "Contratos públicos", "PNCP"], [/^M02/, "Produção do SUS", "DATASUS"], [/^M03 /, "Hospitais", "CNES"], [/^M03/, "Grupos que mantêm os hospitais", "Receita Federal"], [/^M04/, "Estrutura e especialistas", "CNES"], [/^M01/, "Procedimentos", "SIGTAP"],
  [/^M06 /, "Planos de saúde", "ANS"], [/^M06/, "Beneficiários", "ANS"], [/^M09 /, "Publicações", "OpenAlex"], [/^M09/, "Publicações", "PubMed"], [/^M10/, "Estudos clínicos", "ClinicalTrials.gov"], [/^M15/, "Registros sanitários", "Anvisa"], [/^M16/, "Ambulatório", "SIA/SUS"], [/^M17/, "Comércio exterior", "Comex Stat"], [/^M22/, "Atendimento particular", "CNES e CIHA"],
];
const nome = (m: string) => NOME.find(([r]) => r.test(m));
// só os relógios exatos (pg_cron do banco): a conferência de hora em hora e o robô de cada área. Os motores do GitHub atrasam
// horas em relação à agenda, então entram pela entrega de verdade, nunca por contagem regressiva
const AGENDA: [string, string][] = [["7 * * * *", "Nova conferência"]];
const ROBO: Record<string, [string, string]> = { vascular: ["0 9 * * *", "0 13 * * *"], urologia: ["20 9 * * *", "20 13 * * *"], cardiologia: ["40 9 * * *", "40 13 * * *"], oncologia: ["0 10 * * *", "0 14 * * *"], endocrinologia: ["20 10 * * *", "20 14 * * *"], ortopedia: ["40 10 * * *", "40 14 * * *"], hematologia: ["0 11 * * *", "0 15 * * *"] };
const H = 3600e3, brDay = (t: number) => new Date(t - 3 * H).toISOString().slice(0, 10);
const ago = (t: number, now: number) => { const m = Math.max(0, Math.round((now - t) / 6e4)); return m < 1 ? "agora" : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} ${Math.round(m / 1440) === 1 ? "dia" : "dias"}`; };
const p2 = (n: number) => String(n).padStart(2, "0");

let memo: Run[] = []; // a faixa e o menu mostram a mesma leitura, sem uma dizer uma coisa e a outra dizer outra
const quem = new Set<(r: Run[]) => void>(); let lendo = 0;
function ler() { if (document.hidden || Date.now() - lendo < 20000) return; lendo = Date.now(); supa().from("lo_motor_runs").select("motor,status,finished_at,started_at,accepted").order("id", { ascending: false }).limit(120).then(({ data }) => { if (data) { memo = data as Run[]; quem.forEach((f) => f(memo)); } else lendo = 0; }); }
export function useVivo(ls: LS) {
  const [runs, setRuns] = useState<Run[]>(memo), [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    quem.add(setRuns); ler(); const a = setInterval(ler, 60000), c = setInterval(() => { if (!document.hidden) setNow(Date.now()); }, 5000);
    return () => { quem.delete(setRuns); clearInterval(a); clearInterval(c); };
  }, []);
  const min = Math.floor(now / 6e4);
  return useMemo(() => {
    const t = min * 6e4, ok = runs.filter((r) => (r.status === "ok" || r.status === "parcial") && r.finished_at && nome(r.motor));
    const fila = [...AGENDA, ...(ROBO[ls.area] ? [[ROBO[ls.area][0], "Congressos da área"], [ROBO[ls.area][1], "Programações da área"]] as [string, string][] : [])].map(([c, l]) => ({ l, at: nextCron(c, new Date(t))?.getTime() || Infinity })).sort((a, b) => a.at - b.at);
    // o que aconteceu, do mais novo para o mais velho: motores e buscas de congressos da área
    const feitos = [...ok.map((r) => { const n = nome(r.motor)!; return { at: Date.parse(r.finished_at!), l: n[1], s: n[2], n: r.accepted || 0, u: "r" }; }), ...ls.runs.filter((r) => r.finished_at && (r.status === "success" || r.status === "partial")).map((r) => ({ at: Date.parse(r.finished_at!), l: r.trigger === "cron_prog" ? "Programações da área" : "Congressos da área", s: "sites oficiais dos congressos", n: r.requests || 0, u: "p" }))].sort((a, b) => b.at - a.at);
    const vivo = new Map<string, (typeof feitos)[number]>(); for (const f of feitos) if (!vivo.has(f.l)) vivo.set(f.l, f);
    const dias = Array.from({ length: 7 }, (_, i) => { const d = brDay(t - (6 - i) * 24 * H); return { d, n: feitos.filter((f) => f.u === "r" && brDay(f.at) === d).reduce((a, f) => a + f.n, 0), k: feitos.filter((f) => brDay(f.at) === d).length }; });
    const rodando = ls.running ? "Congressos da área" : (() => { const r = runs.find((x) => x.status === "running" && t - Date.parse(x.started_at) < 3 * H); return r ? nome(r.motor)?.[1] : null; })();
    return { fila, ultimos: [...vivo.values()], dias, rodando, lido: runs.length > 0 };
  }, [runs, min, ls.runs, ls.running, ls.area]) as { fila: { l: string; at: number }[]; ultimos: { at: number; l: string; s: string; n: number; u: string }[]; dias: { d: string; n: number; k: number }[]; rodando: string | null; lido: boolean };
}
function Relogio({ at }: { at: number }) {
  const [now, setNow] = useState(() => Date.now()); useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((at - now) / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
  return <b className="vv-clk" role="timer">{d ? `${d}d ` : ""}{p2(h)}:{p2(m)}:{p2(s % 60)}</b>;
}
/** Anel que enche conforme a próxima leitura chega. */
function Anel({ at, on }: { at: number; on: boolean }) {
  const c = 2 * Math.PI * 21, v = on ? 1 : 1 - Math.min(1, Math.max(0, (at - Date.now()) / H));
  return <svg className={`vv-ring ${on ? "on" : ""}`} viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" /><circle className="f" cx="24" cy="24" r="21" strokeDasharray={on ? `${c * 0.28} ${c}` : `${c * v} ${c}`} transform="rotate(-90 24 24)" /><circle className="p" cx="24" cy="24" r="3.2" /></svg>;
}
/** Faixa grande (Personal): próxima leitura, última entrega de cada base e o ritmo dos últimos 7 dias. */
export function Vivo({ ls }: { ls: LS }) {
  // todas as entregas à vista, sem rodízio (Thiago, 29/12: um por vez escondia as outras bases)
  const v = useVivo(ls), n = v.ultimos.length, [ab, setAb] = useState(false);
  if (!n || !v.lido) return null;
  const u = v.ultimos[0], nx = v.fila[0], mx = Math.max(1, ...v.dias.map((d) => d.n)), hoje = v.dias[6], sem = v.dias.reduce((a, d) => a + d.n, 0), br = (x: number) => x.toLocaleString("pt-BR");
  return (
    <section className="vv" aria-label="A Lonora em funcionamento">
      <div className="vv-a"><Anel at={nx.at} on={!!v.rodando} /><p>{v.rodando ? <><small>Lendo agora</small><b className="vv-clk">{v.rodando}</b></> : <><small>{nx.l} em</small><Relogio at={nx.at} /></>}</p></div>
      <div className="vv-b"><i /><p><small>Última entrega, {ago(u.at, Date.now())}</small><b>{u.l}{u.n ? <>, {br(u.n)} {u.u === "p" ? (u.n === 1 ? "página conferida" : "páginas conferidas") : u.n === 1 ? "registro lido" : "registros lidos"}</> : null}</b><em>{u.s}</em>{n > 1 ? <button className="vv-all" onClick={() => setAb(!ab)} aria-expanded={ab}>{ab ? "Fechar a lista" : `Ver as ${n} entregas`}</button> : null}</p></div>
      {ab ? <ul className="vv-list">{v.ultimos.map((x) => <li key={x.l}><b>{x.l}</b><span>{x.n ? `${br(x.n)} ${x.u === "p" ? (x.n === 1 ? "página conferida" : "páginas conferidas") : x.n === 1 ? "registro lido" : "registros lidos"}` : "conferido"}</span><em>{ago(x.at, Date.now())}{x.s ? ` · ${x.s}` : ""}</em></li>)}</ul> : null}
      {sem ? <div className="vv-c"><div className="vv-bars" role="img" aria-label={`Registros lidos por dia nos últimos 7 dias, ${br(sem)} no total`}>{v.dias.map((d, k) => <span key={d.d} className={k === 6 ? "h" : ""} title={`${d.d.split("-").reverse().slice(0, 2).join("/")}: ${br(d.n)} registros`}><i style={{ height: `${d.n ? Math.max(8, Math.sqrt(d.n / mx) * 100) : 3}%` }} /></span>)}</div><p><small>{hoje.n ? "Lidos hoje" : "Lidos em 7 dias"}</small><b><Num v={hoje.n || sem} /></b></p></div> : null}
    </section>
  );
}
/** Versão do menu: sempre à vista, em todas as telas. */
export function VivoMini({ ls }: { ls: LS }) {
  const v = useVivo(ls), nx = v.fila[0], u = v.ultimos[0]; if (!nx) return null;
  return <div className="vv-mini"><Anel at={nx.at} on={!!v.rodando} /><p>{v.rodando ? <><small>Lendo agora</small><b>{v.rodando}</b></> : <><small>{nx.l} em</small><Relogio at={nx.at} /></>}{u ? <em>Última leitura {ago(u.at, Date.now())}</em> : null}</p></div>;
}
