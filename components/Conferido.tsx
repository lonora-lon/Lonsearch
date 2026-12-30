"use client";
/** Sinal no topo e aviso de funcionamento: quando o sistema foi conferido, quando cada base foi lida e se algo está fora do ar. Só fato, sem "ao vivo". */
import { useEffect, useState } from "react";
import { Sheet } from "./Pop";
import { n as fmtN } from "./system/nodes";
import type { useLS } from "./store";
import type { useLonora } from "./lonora";
const BASES: [RegExp, string, number][] = [[/^M02 /, "Produção do SUS", 9], [/^M05 /, "Editais públicos", 3], [/^M04 /, "Hospitais e especialistas", 9], [/^M06 /, "Planos de saúde", 40], [/^M16 /, "Ambulatório do SUS", 9], [/^M09 /, "Publicações científicas", 9], [/^M10 /, "Estudos clínicos", 9]];
const quando = (iso: string) => { const o = { timeZone: "America/Sao_Paulo" } as const, d = new Date(iso), dia = (x: Date) => x.toLocaleDateString("pt-BR", o), h = d.toLocaleTimeString("pt-BR", { ...o, hour: "2-digit", minute: "2-digit" }); return dia(d) === dia(new Date()) ? `hoje, ${h}` : dia(d) === dia(new Date(Date.now() - 864e5)) ? `ontem, ${h}` : d.toLocaleDateString("pt-BR", { ...o, day: "2-digit", month: "2-digit" }); };
export function LivePill({ ls, lo }: { ls: ReturnType<typeof useLS>; lo: ReturnType<typeof useLonora> }) {
  const [, tick] = useState(0), [ab, setAb] = useState(false), [on, setOn] = useState(true);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(t); }, []);
  useEffect(() => { const f = () => setOn(navigator.onLine !== false); f(); window.addEventListener("online", f); window.addEventListener("offline", f); return () => { window.removeEventListener("online", f); window.removeEventListener("offline", f); }; }, []);
  if (!on) return <span className="live-pill off" title="A última leitura continua na tela. Quando a internet voltar, a Lonora atualiza sozinha."><i />Sem internet</span>;
  const recent = (t?: string | null) => !!t && Date.now() - Date.parse(t) < 3 * 3600e3, fim = lo.runs.filter((r) => r.finished_at && r.status !== "erro");
  const running = ls.running || lo.runs.some((r) => r.status === "running" && recent(r.started_at)), g = fim.find((r) => r.motor === "Guardião · contas" && !r.rejected);
  const cong = ls.runs.filter((r) => r.finished_at).map((r) => r.finished_at!).sort().pop(), last = [...fim.map((r) => r.finished_at!), ...(cong ? [cong] : [])].sort().pop();
  const linhas = [cong ? { l: "Congressos e programações", at: cong, max: 2 } : null, ...BASES.map(([re, l, max]) => {
    // base sem leitura completa nunca some da lista: parcial ou sem registro aparece em laranja (auditoria 28/12/2026)
    const r = fim.find((x) => re.test(x.motor)), ok = fim.find((x) => re.test(x.motor) && x.status === "ok");
    return r ? { l, at: (ok || r).finished_at!, max, parcial: r.status === "parcial" } : { l, at: "", max, falta: true };
  })].filter(Boolean) as { l: string; at: string; max: number; parcial?: boolean; falta?: boolean }[];
  const atraso = linhas.filter((x) => x.falta || x.parcial || Date.now() - Date.parse(x.at) > x.max * 864e5);
  return <>
    <button type="button" className={`live-pill ${running ? "run" : ""}`} onClick={() => setAb(true)} title="Ver quando cada base foi lida e conferida">
      <i />{running ? <>Atualizando agora<em className="live-dots"><b>.</b><b>.</b><b>.</b></em></> : g ? `Conferido ${quando(g.finished_at!)}` : last ? `Lido ${quando(last)}` : "Leituras em dia"}
    </button>
    {ab ? <Sheet label="Leituras e conferência" onClose={() => setAb(false)} width={560} className="cfd">
      <h2>{atraso.length ? (atraso.length === 1 ? "Uma leitura pede atenção" : `${atraso.length} leituras pedem atenção`) : "Tudo funcionando"}</h2>
      <p>{atraso.length ? "A última versão completa continua na tela, com a data dela. A leitura é refeita sozinha e continua de onde parou." : "Todas as bases foram lidas dentro do prazo delas."}</p>
      {g ? <p className="g"><b>{fmtN(g.accepted || 0)}</b> contas refeitas por outro caminho e todas bateram, {quando(g.finished_at!)}.</p> : null}
      <ul>{linhas.map((x) => <li key={x.l} className={atraso.includes(x) ? "a" : ""}><i /><span>{x.l}{x.parcial ? <small> · a última leitura terminou em parte e continua de onde parou</small> : null}</span><b>{x.falta ? "buscando a leitura" : quando(x.at)}</b></li>)}</ul>
      <small>A data aqui é a da leitura. O mês do dado aparece ao lado de cada número, porque as fontes oficiais publicam com atraso. <a href="/seguranca" target="_blank" rel="noreferrer">Segurança e proteção</a></small>
    </Sheet> : null}
  </>;
}
