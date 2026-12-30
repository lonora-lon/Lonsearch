"use client";
/**
 * Volume × crescimento por estado (30/12/2026): a pergunta de quem decide território ("onde é grande e está crescendo?"),
 * respondida em frase antes do gráfico. Volume = procedimentos pelo SUS em 12 meses (a mesma conta da lista ao lado);
 * crescimento = variação de 12 meses contra os 12 anteriores (variaUF, do Livro). A linha do meio do volume é a mediana dos estados
 * comparados; a do crescimento é o Brasil. Estado com mês do SUS ainda não publicado fica fora e a tela diz quantos.
 */
import { useMemo, useState } from "react";
import { UF_NAMES } from "@/lib/intel/themes";
import { pct } from "../lonora";
import { NF } from "../../lib/intel/nf";
import "./mapa3.css";

export type Ponto = { u: string; vol: number; g: number };
const W = 340, H = 300, P = { l: 30, r: 12, t: 14, b: 26 };
const e = (l: string[]) => l.join(", ").replace(/, ([^,]*)$/, " e $1");
const lista = (us: string[]) => { const n = us.map((u) => UF_NAMES[u] || u); return n.length <= 6 ? e(n) : `${n.slice(0, 5).join(", ")} e mais ${n.length - 5}`; };

export function Dispersao({ pts, nat, fora, proc, onPick }: { pts: Ponto[]; nat: number; fora: number; proc: string; onPick: (u: string) => void }) {
  const [hov, setHov] = useState<string | null>(null);
  const m = useMemo(() => {
    if (pts.length < 4) return null;
    const vs = pts.map((p) => p.vol).sort((a, b) => a - b), med = vs[Math.floor(vs.length / 2)];
    const lx = (v: number) => Math.log10(Math.max(1, v)), x0 = lx(vs[0]) - 0.08, x1 = lx(vs[vs.length - 1]) + 0.08;
    const gs = pts.map((p) => p.g), g0 = Math.min(nat, ...gs), g1 = Math.max(nat, ...gs), pad = Math.max(0.02, (g1 - g0) * 0.1), y0 = g0 - pad, y1 = g1 + pad;
    const X = (v: number) => P.l + ((lx(v) - x0) / (x1 - x0)) * (W - P.l - P.r), Y = (g: number) => P.t + (1 - (g - y0) / (y1 - y0)) * (H - P.t - P.b);
    const vmax = vs[vs.length - 1], R = (v: number) => 3 + Math.sqrt(v / vmax) * 11;
    const q = (p: Ponto) => (p.vol >= med ? (p.g > nat ? "gc" : "gs") : p.g > nat ? "mc" : "ms");
    const by = (k: string) => pts.filter((p) => q(p) === k).sort((a, b) => b.vol - a.vol).map((p) => p.u);
    return { med, nat, X, Y, R, q, gc: by("gc"), mc: by("mc"), gs: by("gs"), yt: [y0 + (y1 - y0) * 0.1, nat, y1 - (y1 - y0) * 0.1] };
  }, [pts, nat]);
  if (!m) return <p className="ix-note">A comparação entre volume e crescimento aparece quando houver estados com 24 meses de SUS lidos.</p>;
  const h = hov ? pts.find((p) => p.u === hov) : null;
  return (
    <div className="dsp">
      <p className="dsp-r">
        {m.gc.length ? <><b>{lista(m.gc)}</b> {m.gc.length === 1 ? "está" : "estão"} entre os maiores e crescendo acima do Brasil ({pct(m.nat)}).</> : <>Nenhum dos maiores estados cresce acima do Brasil ({pct(m.nat)}).</>}
        {m.mc.length ? <> Menores, mas crescendo acima do Brasil: {lista(m.mc)}.</> : null}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="dsp-g" role="img" aria-label="Volume e crescimento por estado">
        <line x1={m.X(m.med)} x2={m.X(m.med)} y1={P.t} y2={H - P.b} className="dsp-m" />
        <line x1={P.l} x2={W - P.r} y1={m.Y(m.nat)} y2={m.Y(m.nat)} className="dsp-m" />
        <text x={W - P.r} y={P.t + 9} className="dsp-q" textAnchor="end">maiores · crescendo acima do Brasil</text>
        <text x={P.l + 4} y={P.t + 9} className="dsp-q">menores · acima do Brasil</text>
        <text x={W - P.r} y={H - P.b - 6} className="dsp-q" textAnchor="end">maiores · abaixo do Brasil</text>
        <text x={m.X(m.med) + 4} y={H - 8} className="dsp-a">mediana dos estados</text>
        <text x={P.l - 4} y={m.Y(m.nat) - 4} className="dsp-a" textAnchor="start">Brasil {pct(m.nat)}</text>
        <text x={P.l} y={H - 8} className="dsp-a">menor volume</text>
        <text x={W - P.r} y={H - 8} className="dsp-a" textAnchor="end">maior volume</text>
        {[...pts].sort((a, b) => b.vol - a.vol).map((p) => {
          const k = m.q(p);
          return <g key={p.u} className={`dsp-p ${k} ${hov === p.u ? "on" : ""}`} onMouseEnter={() => setHov(p.u)} onMouseLeave={() => setHov(null)} onClick={() => onPick(p.u)}>
            <circle cx={m.X(p.vol)} cy={m.Y(p.g)} r={m.R(p.vol)} />
            {m.R(p.vol) >= 6 || k === "gc" || hov === p.u ? <text x={m.X(p.vol)} y={m.Y(p.g) + 3} textAnchor="middle">{p.u}</text> : null}
          </g>;
        })}
      </svg>
      <p className="dsp-h">{h ? <><b>{UF_NAMES[h.u]}</b>: {NF.format(Math.round(h.vol))} {proc} em 12 meses, {pct(h.g)} em um ano</> : <>Passe o mouse num estado para ver os números; toque para abrir.</>}</p>
      {fora ? <p className="ix-note">{fora === 1 ? "1 estado fica" : `${fora} estados ficam`} fora da comparação por ter mês do SUS ainda não publicado nos últimos 24 meses.</p> : null}
    </div>
  );
}
