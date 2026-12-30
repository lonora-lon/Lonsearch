"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LO } from "../lonora";
import { UF_NAMES } from "@/lib/intel/themes";
import { BR_PATHS, BR_CENTER, BR_VIEW, projectBR } from "@/lib/intel/brMap";
import { NF } from "../../lib/intel/nf";

const fmtN = (n: number) => NF.format(Math.round(n));
type Box = { x: number; y: number; w: number; h: number };
const FULL: Box = { x: 0, y: 0, w: BR_VIEW.w, h: BR_VIEW.h };
/** caixa que envolve os estados pedidos, com folga */
const boxOf = (ufs: string[]): Box => {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const u of ufs) if (BR_PATHS[u]) for (const m of BR_PATHS[u].matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)) { const x = +m[1], y = +m[2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x0 > x1) return FULL;
  const span = Math.max(x1 - x0, y1 - y0, 60), pad = span * 0.1, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = Math.max(x1 - x0, span * 0.85) + pad * 2, h = Math.max(y1 - y0, span * 0.85) + pad * 2;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
};
export type Linha = { k: string; v: string };
/**
 * Mapa do Brasil (contornos do IBGE). Território refeito em 29/12/2026: aproximação suave (botões, pinça, roda com Ctrl/⌘ e arrasto),
 * regiões, estado em destaque no mesmo mapa (sem trocar de tela), ficha do estado ao passar o mouse com os números cruzados,
 * e legenda que diz o período. O que o mapa mostra é sempre o mesmo recorte da lista e da resposta escrita.
 */
export default function BrazilMap({ lo, val, color, show, sel, foco, layer, periodo, max, diverging, onPick, onHosp, ficha, brilho }: {
  lo: LO; val: (u: string) => number | null; color: (x: number | null) => string; show: (x: number | null) => string; sel?: string; foco?: string[];
  layer: string; periodo?: string; max: number; diverging: boolean; onPick: (u: string) => void; onHosp: (cnes: string) => void; ficha?: (u: string) => Linha[]; brilho?: Set<string>;
}) {
  const [hov, setHov] = useState<{ x: number; y: number; t: string; l: Linha[] } | null>(null);
  const [dots, setDots] = useState(true);
  const wrap = useRef<HTMLDivElement | null>(null), svg = useRef<SVGSVGElement | null>(null);
  // a caixa visível anda suave até o alvo (estado, região ou Brasil)
  const alvo = useMemo<Box>(() => (sel && BR_PATHS[sel] ? boxOf([sel]) : foco?.length ? boxOf(foco) : FULL), [sel, foco?.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const [vb, setVb] = useState<Box>(FULL), cur = useRef<Box>(FULL), raf = useRef(0);
  const vai = (b: Box, ms = 520) => {
    cancelAnimationFrame(raf.current); const a = { ...cur.current }, t0 = performance.now();
    if (typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches) ms = 0;
    const step = (t: number) => { const k = ms ? Math.min(1, (t - t0) / ms) : 1, e = 1 - Math.pow(1 - k, 3), n = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, w: a.w + (b.w - a.w) * e, h: a.h + (b.h - a.h) * e }; cur.current = n; setVb(n); if (k < 1) raf.current = requestAnimationFrame(step); };
    raf.current = requestAnimationFrame(step);
  };
  useEffect(() => { vai(alvo); return () => cancelAnimationFrame(raf.current); }, [alvo]); // eslint-disable-line react-hooks/exhaustive-deps
  const zoom = cur.current.w ? BR_VIEW.w / vb.w : 1;
  const zoomPor = (f: number, cx?: number, cy?: number) => {
    const b = cur.current, w = Math.min(FULL.w * 1.05, Math.max(70, b.w / f)), h = w * (b.h / b.w);
    const px = cx ?? b.x + b.w / 2, py = cy ?? b.y + b.h / 2, rx = (px - b.x) / b.w, ry = (py - b.y) / b.h;
    vai({ x: px - rx * w, y: py - ry * h, w, h }, 260);
  };
  // pontos do SVG a partir da tela
  const pt = (cx: number, cy: number) => { const r = svg.current?.getBoundingClientRect(); const b = cur.current; if (!r) return [b.x + b.w / 2, b.y + b.h / 2]; const s = Math.max(b.w / r.width, b.h / r.height), ox = (r.width * s - b.w) / 2, oy = (r.height * s - b.h) / 2; return [b.x - ox + (cx - r.left) * s, b.y - oy + (cy - r.top) * s]; };
  // arrasto e pinça (ponteiro); roda só com Ctrl/⌘ para não sequestrar a rolagem da página
  const ptrs = useRef(new Map<number, { x: number; y: number }>()), drag = useRef<{ x: number; y: number; b: Box; d?: number } | null>(null), moveu = useRef(false);
  const down = (e: React.PointerEvent) => { ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); moveu.current = false; const p = [...ptrs.current.values()]; drag.current = { x: p[0].x, y: p[0].y, b: { ...cur.current }, d: p.length === 2 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : undefined }; };
  const move = (e: React.PointerEvent) => {
    if (!ptrs.current.has(e.pointerId) || !drag.current) return; ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = [...ptrs.current.values()], r = svg.current?.getBoundingClientRect(); if (!r) return; const d0 = drag.current;
    if (p.length === 2 && d0.d) { const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), f = d / d0.d, w = Math.min(FULL.w * 1.05, Math.max(70, d0.b.w / f)), h = w * (d0.b.h / d0.b.w); const n = { x: d0.b.x + (d0.b.w - w) / 2, y: d0.b.y + (d0.b.h - h) / 2, w, h }; cur.current = n; setVb(n); moveu.current = true; return; }
    const s = Math.max(d0.b.w / r.width, d0.b.h / r.height), dx = (e.clientX - d0.x) * s, dy = (e.clientY - d0.y) * s;
    if (Math.abs(e.clientX - d0.x) + Math.abs(e.clientY - d0.y) > 4) moveu.current = true;
    if (moveu.current && zoom > 1.05) { const n = { ...d0.b, x: d0.b.x - dx, y: d0.b.y - dy }; cur.current = n; setVb(n); setHov(null); }
  };
  const up = (e: React.PointerEvent) => { ptrs.current.delete(e.pointerId); if (!ptrs.current.size) drag.current = null; };
  useEffect(() => {
    const el = svg.current; if (!el) return;
    const w = (e: WheelEvent) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); const [x, y] = pt(e.clientX, e.clientY); zoomPor(e.deltaY < 0 ? 1.35 : 1 / 1.35, x, y); };
    el.addEventListener("wheel", w, { passive: false }); return () => el.removeEventListener("wheel", w);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const pts = useMemo(() => {
    const H = lo.hospitals.filter((h) => h.q12 > 0 && h.est?.raw?.lat && h.est?.raw?.lng);
    const m = Math.max(1, ...H.map((h) => h.q12));
    return H.map((h) => { const [x, y] = projectBR(Number(h.est!.raw!.lng), Number(h.est!.raw!.lat)); return { h, x, y, r: 2 + Math.sqrt(h.q12 / m) * 13 }; }).sort((a, b) => b.r - a.r);
  }, [lo.hospitals]);
  const naArea = (u?: string | null) => (sel ? u === sel : foco?.length ? !!u && foco.includes(u) : true);
  const visiveis = pts.filter((p) => naArea(p.h.uf));
  const k = Math.max(1, Math.sqrt(zoom)); // ponto cresce menos que o mapa: com zoom, os hospitais se separam
  const tip = (e: React.MouseEvent, t: string, l: Linha[]) => { const r = wrap.current?.getBoundingClientRect(); if (r && !moveu.current) setHov({ x: e.clientX - r.left, y: e.clientY - r.top, t, l }); };
  const linhasUF = (u: string): Linha[] => (ficha ? ficha(u) : [{ k: layer, v: show(val(u)) }]);
  const dark = (u: string) => { const v = val(u); return !diverging && v != null && v > 0 && Math.sqrt(v / max) > 0.62; };
  const ramp = diverging ? "linear-gradient(90deg, rgba(245,154,74,.82), rgba(255,255,255,.9), rgba(31,200,176,.82))" : "linear-gradient(90deg, rgba(18,136,190,.08), rgba(18,136,190,.85))";
  return (
    <div className={`lo-br lo-br2 ${zoom > 1.05 ? "zoom" : ""}`} ref={wrap} onMouseLeave={() => setHov(null)}>
      <div className="br2-ctl" role="group" aria-label="Aproximar o mapa">
        <button onClick={() => zoomPor(1.5)} aria-label="Aproximar">+</button>
        <button onClick={() => zoomPor(1 / 1.5)} aria-label="Afastar">−</button>
        {sel || foco?.length || zoom > 1.05 ? <button className="t" onClick={() => { if (sel) onPick(sel); else vai(alvo); }}>{sel ? "← Voltar" : "Centralizar"}</button> : null}
      </div>
      <svg ref={svg} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className="lo-br-svg br2-svg" role="img" aria-label={`Mapa ${sel ? `de ${UF_NAMES[sel]}` : "do Brasil"} · ${layer}`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ touchAction: zoom > 1.05 ? "none" : "pan-y" }}>
        <defs><filter id="br2-sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#1e293b" floodOpacity=".14" /></filter></defs>
        <g filter="url(#br2-sh)">
          {Object.entries(BR_PATHS).map(([u, d]) => {
            const fora = !naArea(u);
            return <path key={u} d={d} className={`lo-br-uf br2-uf ${u === sel ? "on" : ""} ${fora ? "fora" : ""}`} style={{ fill: color(val(u)) }}
              onClick={() => { if (!moveu.current) onPick(u); }} onMouseMove={(e) => tip(e, UF_NAMES[u] || u, linhasUF(u))} />;
          })}
        </g>
        {sel && BR_PATHS[sel] ? <path d={BR_PATHS[sel]} className="lo-br-sel br2-sel" /> : null}
        {foco?.length && !sel ? foco.map((u) => BR_PATHS[u] ? <path key={u} d={BR_PATHS[u]} className="br2-foco" /> : null) : null}
        {dots ? visiveis.map(({ h, x, y, r }) => (
          <circle key={h.cnes} cx={x} cy={y} r={r / k} className={`lo-br-dot br2-dot ${brilho?.has(h.cnes) ? "ab" : ""}`} onClick={(e) => { e.stopPropagation(); if (!moveu.current) onHosp(h.cnes); }}
            onMouseMove={(e) => { e.stopPropagation(); tip(e, h.name, [{ k: [h.city, h.uf].filter(Boolean).join("/"), v: "" }, { k: `${lo.fam?.proc} pelo SUS em 12 meses`, v: fmtN(h.q12) }, ...(h.qprev ? [{ k: "nos 12 meses anteriores", v: fmtN(h.qprev) }] : []), { k: "", v: "Toque para abrir o hospital" }]); }} />
        )) : null}
        {dots && brilho ? visiveis.filter((p) => brilho.has(p.h.cnes)).slice(0, 40).map(({ h, x, y, r }) => <circle key={`p${h.cnes}`} cx={x} cy={y} r={(r + 6) / k} className="br2-pulso" />) : null}
        {Object.entries(BR_CENTER).map(([u, [x, y]]) => {
          const peq = ["DF", "SE", "AL", "RN", "PB", "ES", "RJ", "SC"].includes(u);
          if ((peq && zoom < 2.2 && u !== sel) || !naArea(u) && (sel || foco?.length)) return null;
          return <text key={u} x={x} y={y} className={`lo-br-lbl br2-lbl ${dark(u) ? "inv" : ""}`} style={{ fontSize: 15 / Math.max(1, zoom * 0.75) }}>{u}</text>;
        })}
      </svg>
      {hov ? <div className="lo-br-tip br2-tip" style={{ left: hov.x, top: hov.y }}><b>{hov.t}</b>{hov.l.map((x, i) => <span key={i} className={x.v ? "" : "s"}>{x.k}{x.v ? <em>{x.v}</em> : null}</span>)}</div> : null}
      <div className="lo-br-legend br2-leg">
        <span className="br2-lt"><b>{layer}</b>{periodo ? <small>{periodo}</small> : null}</span>
        <span className="br2-ramp"><i style={{ background: ramp }} /><span><small>{diverging ? "queda" : "menor"}</small><small>{diverging ? "alta" : "maior"}</small></span></span>
        {brilho?.size ? <span className="br2-ab"><i />hospital com edital aberto</span> : null}<button className={`lo-br-toggle ${dots ? "on" : ""}`} onClick={() => setDots(!dots)} aria-pressed={dots}><i />{fmtN(visiveis.length)} hospitais{sel ? ` ${UF_NAMES[sel] ? "no estado" : ""}` : foco?.length ? " na região" : ""}</button>
        <small className="br2-dica">Arraste para mover · {typeof navigator !== "undefined" && /Mac/.test(navigator.platform) ? "⌘" : "Ctrl"} + roda ou pinça para aproximar</small>
      </div>
    </div>
  );
}
