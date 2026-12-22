"use client";
import { useMemo, useState } from "react";
import type { LO } from "../lonora";
import { UF_NAMES } from "@/lib/intel/themes";
import { BR_PATHS, BR_CENTER, BR_VIEW, projectBR } from "@/lib/intel/brMap";

const fmtN = (n: number) => Math.round(n).toLocaleString("pt-BR");
/** Mapa do Brasil (contornos do IBGE) com camada por estado e hospitais como pontos proporcionais ao volume. */
export default function BrazilMap({ lo, val, color, show, sel, layer, max, diverging, onPick, onHosp }: { lo: LO; val: (u: string) => number | null; color: (x: number | null) => string; show: (x: number | null) => string; sel?: string; layer: string; max: number; diverging: boolean; onPick: (u: string) => void; onHosp: (cnes: string) => void }) {
  const [hov, setHov] = useState<{ x: number; y: number; t: string; s: string } | null>(null);
  const [dots, setDots] = useState(true);
  const ref = useState<{ el: HTMLDivElement | null }>({ el: null })[0];
  const pts = useMemo(() => {
    const H = lo.hospitals.filter((h) => h.q12 > 0 && h.est?.raw?.lat && h.est?.raw?.lng);
    const m = Math.max(1, ...H.map((h) => h.q12));
    return H.map((h) => { const [x, y] = projectBR(Number(h.est!.raw!.lng), Number(h.est!.raw!.lat)); return { h, x, y, r: 2 + Math.sqrt(h.q12 / m) * 13 }; }).sort((a, b) => b.r - a.r);
  }, [lo.hospitals]);
  // estado escolhido: o Brasil sai e o estado ocupa o mapa inteiro, com os hospitais dele
  const box = useMemo(() => {
    if (!sel || !BR_PATHS[sel]) return null;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const m of BR_PATHS[sel].matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)) { const x = +m[1], y = +m[2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const span = Math.max(x1 - x0, y1 - y0), pad = span * 0.08;
    return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2, span };
  }, [sel]);
  const ptsUf = useMemo(() => {
    if (!box || !sel) return [];
    const H = pts.filter((p) => p.h.uf === sel); const m = Math.max(1, ...H.map((p) => p.h.q12));
    return H.map((p) => ({ ...p, r: box.span * (0.006 + Math.sqrt(p.h.q12 / m) * 0.03) }));
  }, [box, pts, sel]);
  const tip = (e: React.MouseEvent, t: string, s2: string) => { const r = ref.el?.getBoundingClientRect(); if (r) setHov({ x: e.clientX - r.left, y: e.clientY - r.top, t, s: s2 }); };
  const dark = (u: string) => { const v = val(u); return !diverging && v != null && v > 0 && Math.sqrt(v / max) > 0.62; };
  return (
    <div className="lo-br" ref={(el) => { ref.el = el; }} onMouseLeave={() => setHov(null)}>
      {box && sel ? (
        <div className="lo-br-state" key={sel}>
          <button className="lo-br-back" onClick={() => onPick(sel)}>← Brasil inteiro</button>
          <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} className="lo-br-svg st" role="img" aria-label={`Mapa de ${UF_NAMES[sel] || sel} · ${layer}`}>
            <defs><linearGradient id="lo-st-g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#f4f7fa" /><stop offset="1" stopColor="#dfe7ee" /></linearGradient><filter id="lo-st-sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy={box.span * 0.012} stdDeviation={box.span * 0.018} floodColor="#1e293b" floodOpacity=".16" /></filter></defs>
            <path d={BR_PATHS[sel]} className="lo-br-uf st" style={{ fill: "url(#lo-st-g)" }} filter="url(#lo-st-sh)" onMouseMove={(e) => tip(e, UF_NAMES[sel] || sel, `${layer}: ${show(val(sel))}`)} />
            {dots ? ptsUf.map(({ h, x, y, r }) => (
              <circle key={h.cnes} cx={x} cy={y} r={r} className="lo-br-dot st" onClick={(e) => { e.stopPropagation(); onHosp(h.cnes); }}
                onMouseMove={(e) => { e.stopPropagation(); tip(e, h.name, `${h.city || ""} · ${fmtN(h.q12)} ${lo.fam?.proc} em 12m`); }} />
            )) : null}
          </svg>
          <span className="lo-br-stn"><b>{UF_NAMES[sel] || sel}</b>{layer}: {show(val(sel))} · {ptsUf.length} hospitais com {lo.fam?.proc} no SUS</span>
        </div>
      ) : (
      <svg viewBox={`0 0 ${BR_VIEW.w} ${BR_VIEW.h}`} className="lo-br-svg" role="img" aria-label={`Mapa do Brasil · ${layer}`}>
        <defs>
          <filter id="lo-br-sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#1e293b" floodOpacity=".18" /></filter>
        </defs>
        <g filter="url(#lo-br-sh)">
          {Object.entries(BR_PATHS).map(([u, d]) => (
            <path key={u} d={d} className={`lo-br-uf ${u === sel ? "on" : ""}`} style={{ fill: color(val(u)) }}
              onClick={() => onPick(u)} onMouseMove={(e) => tip(e, UF_NAMES[u] || u, `${layer}: ${show(val(u))}`)} />
          ))}
        </g>
        {sel && BR_PATHS[sel] ? <path d={BR_PATHS[sel]} className="lo-br-sel" /> : null}
        {dots ? pts.map(({ h, x, y, r }) => (
          <circle key={h.cnes} cx={x} cy={y} r={r} className="lo-br-dot" onClick={(e) => { e.stopPropagation(); onHosp(h.cnes); }}
            onMouseMove={(e) => { e.stopPropagation(); tip(e, h.name, `${h.city || ""}${h.uf ? `/${h.uf}` : ""} · ${fmtN(h.q12)} ${lo.fam?.proc} em 12m`); }} />
        )) : null}
        {Object.entries(BR_CENTER).map(([u, [x, y]]) => (["DF", "SE", "AL", "RN", "PB", "ES", "RJ", "SC"].includes(u) && u !== sel ? null :
          <text key={u} x={x} y={y} className={`lo-br-lbl ${dark(u) ? "inv" : ""}`}>{u}</text>
        ))}
      </svg>
      )}
      {hov ? <div className="lo-br-tip" style={{ left: hov.x, top: hov.y }}><b>{hov.t}</b><span>{hov.s}</span></div> : null}
      <div className="lo-br-legend">
        <span className="lo-br-l">{layer}</span>
        <span className={`lo-br-ramp ${diverging ? "div" : ""}`} />
        <span className="lo-br-mm"><small>{diverging ? "queda" : "menor"}</small><small>{diverging ? "alta" : "maior"}</small></span>
        <button className={`lo-br-toggle ${dots ? "on" : ""}`} onClick={() => setDots(!dots)}><i />Hospitais · {fmtN(sel ? ptsUf.length : pts.length)}</button>
      </div>
    </div>
  );
}
