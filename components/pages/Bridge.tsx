"use client";
/**
 * "Como a Lonora liga": congresso → quem fala → onde atende → o mercado do hospital.
 * Painel grafite da tela inicial (com os números da especialidade) e do login (sem números).
 * Só fatos somados: nenhum nome de médico, nenhuma nota, nenhuma indicação de congresso.
 */
import React, { useEffect, useState } from "react";
import { Num, br } from "../Live";

export type BridgeStat = { n?: number | null; l: string; sub?: string | null };
const Y1 = [46, 98, 150, 202, 254], Y2 = [28, 63, 98, 133, 168, 203, 238, 272], Y3 = [46, 88, 130, 172, 214, 256];
const X = [100, 300, 500, 700];
// ligações fixas do desenho (ilustração do caminho, não é dado)
const E1 = [[0, 0], [0, 2], [1, 1], [1, 3], [2, 2], [2, 4], [2, 5], [3, 4], [3, 6], [4, 5], [4, 7]];
const E2 = [[0, 0], [1, 0], [1, 2], [2, 1], [3, 1], [3, 3], [4, 2], [4, 4], [5, 3], [6, 4], [6, 5], [7, 5]];
const cv = (x0: number, y0: number, x1: number, y1: number) => `M${x0},${y0} C${(x0 + x1) / 2},${y0} ${(x0 + x1) / 2},${y1} ${x1},${y1}`;

export const STEPS = [
  { t: "O congresso", d: "Os robôs leem todo dia os sites das sociedades médicas e abrem a programação oficial de cada congresso." },
  { t: "Quem fala", d: "Cada aula vira um registro com título, tema, sessão e palestrante. Só fatos: sem nota e sem ranking de médico." },
  { t: "Onde atende", d: "O palestrante é ligado ao hospital pelo CNES, o cadastro público do Ministério da Saúde. Na dúvida, não liga." },
  { t: "O mercado do hospital", d: "O hospital mostra o que faz da sua linha: SUS, planos de saúde, compras públicas e estudos clínicos." },
];

export function Bridge({ stats, color, step, setStep, last }: { last?: { t: string; d: string } | null; stats?: (BridgeStat | null)[] | null; color?: string; step: number; setStep: (i: number, byUser?: boolean) => void }) {
  const list = last ? [...STEPS.slice(0, 3), last] : STEPS; // especialidade sem linha de produto troca a última ligação
  return (
    <div className="hq-bridge" style={{ ["--ac" as any]: color || "#8B6CF0" }}>
      <svg className={`hq-net s${step}`} viewBox="0 0 800 300" aria-hidden="true">
        <defs>
          <linearGradient id="hqg" gradientUnits="userSpaceOnUse" x1="80" y1="0" x2="720" y2="0"><stop offset="0" stopColor="#A78BFA" /><stop offset=".5" stopColor="#38BDF8" /><stop offset="1" stopColor="#2DD4BF" /></linearGradient>
          <radialGradient id="hqr"><stop offset="0" stopColor="#2DD4BF" stopOpacity=".28" /><stop offset="1" stopColor="#2DD4BF" stopOpacity="0" /></radialGradient>
        </defs>
        <g className="e e1">{E1.map(([a, b], i) => <path key={i} d={cv(X[0], Y1[a], X[1], Y2[b])} />)}</g>
        <g className="e e2">{E2.map(([a, b], i) => <path key={i} d={cv(X[1], Y2[a], X[2], Y3[b])} />)}</g>
        <g className="e e3">{Y3.map((y, i) => <path key={i} d={cv(X[2], y, X[3] - 46, 150)} />)}</g>
        <g className="f f1">{E1.map(([a, b], i) => <path key={i} pathLength={100} style={{ animationDelay: `${-i * 0.53}s` }} d={cv(X[0], Y1[a], X[1], Y2[b])} />)}</g>
        <g className="f f2">{E2.map(([a, b], i) => <path key={i} pathLength={100} style={{ animationDelay: `${-i * 0.47}s` }} d={cv(X[1], Y2[a], X[2], Y3[b])} />)}</g>
        <g className="f f3">{Y3.map((y, i) => <path key={i} pathLength={100} style={{ animationDelay: `${-i * 0.61}s` }} d={cv(X[2], y, X[3] - 46, 150)} />)}</g>
        <g className="n n1">{Y1.map((y, i) => <g key={i}><rect x={X[0] - 13} y={y - 11} width="26" height="22" rx="7" /><path d={`M${X[0] - 6},${y - 3}h12M${X[0] - 6},${y + 3}h7`} /></g>)}</g>
        <g className="n n2">{Y2.map((y, i) => <g key={i}><circle cx={X[1]} cy={y} r="8" /><circle cx={X[1]} cy={y} r="2.4" className="dot" style={{ animationDelay: `${-i * 0.37}s` }} /></g>)}</g>
        <g className="n n3">{Y3.map((y, i) => <g key={i}><rect x={X[2] - 11} y={y - 11} width="22" height="22" rx="7" /><path d={`M${X[2]},${y - 5}v10M${X[2] - 5},${y}h10`} /></g>)}</g>
        <g className="n n4">
          <circle cx={X[3]} cy="150" r="88" fill="url(#hqr)" stroke="none" className="halo" />
          <circle cx={X[3]} cy="150" r="46" /><circle cx={X[3]} cy="150" r="56" className="orb" pathLength={100} />
          {[14, 22, 18, 30, 26, 38].map((h, i) => <path key={i} className="bar" style={{ animationDelay: `${-i * 0.4}s`, transformOrigin: `0 168px` }} d={`M${X[3] - 20 + i * 8},168v${-h}`} />)}
        </g>
      </svg>
      <ol className="hq-steps">
        {list.map((s, i) => {
          const k = stats?.[i];
          return (
            <li key={s.t}>
              <button className={step === i ? "on" : ""} onClick={() => setStep(i, true)} onMouseEnter={() => setStep(i, true)} onFocus={() => setStep(i, true)} aria-pressed={step === i}>
                <em>{i + 1}</em>
                <span className="t">{s.t}</span>
                {k?.n ? <span className="v"><b title={br(k.n)}><Num key={`${color}-${i}`} v={k.n} /></b><small>{k.l}</small></span> : stats ? <span className="v wait"><i /><small>{k ? k.l : "lendo a base"}</small></span> : null}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="hq-say" key={step}><b>{list[step].t}.</b> {list[step].d}{stats?.[step]?.sub ? <small>{stats[step]!.sub}</small> : null}</p>
    </div>
  );
}

/** Passo que anda sozinho; para quando a pessoa escolhe um. */
export function useStep(ms = 4200): [number, (i: number, byUser?: boolean) => void] {
  const [s, setS] = useState(0); const [held, setHeld] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => { if (Date.now() - held > 9000) setS((x) => (x + 1) % STEPS.length); }, ms);
    return () => clearInterval(t);
  }, [ms, held]);
  return [s, (i, u) => { setS(i); if (u) setHeld(Date.now()); }];
}
