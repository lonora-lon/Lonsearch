"use client";
/**
 * Território em WebGL (30/12/2026, pedido do Thiago: "mapa mais inteligente, interativo, dinâmico, sem deixar a página lenta").
 * Mesma tecnologia dos exemplos que ele mandou (deck.gl), carregada só nesta tela. Sem mapa de fundo de terceiros: só os contornos do IBGE.
 * - roda do mouse aproxima, arrasto move, botão direito (ou Ctrl + arrasto) gira e inclina; no celular, dois dedos;
 * - quatro jeitos de ver: Estados (a pergunta escolhida), Hospitais (volume no SUS), Concentração (hexágonos que somam os hospitais
 *   de cada área) e Conexões (fio do congresso ao hospital onde atende quem deu aula da linha, últimos 24 meses);
 * - 2D ou 3D: em 3D a altura é o próprio número.
 * Os números da ficha são os mesmos da lista ao lado (vêm prontos da tela). Sem WebGL, volta o mapa em SVG.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Deck, FlyToInterpolator, WebMercatorViewport, type MapViewState, type PickingInfo } from "@deck.gl/core";
import { PolygonLayer, PathLayer, ScatterplotLayer, ColumnLayer, ArcLayer, TextLayer } from "@deck.gl/layers";
import type { LO } from "../lonora";
import type { LS } from "../store";
import type { CI } from "../congressIntel";
import { UF_NAMES } from "@/lib/intel/themes";
import { BR_PATHS, BR_CENTER } from "@/lib/intel/brMap";
import { normTxt } from "../ui";
import { Tm } from "../Tempo";
import { noPalco } from "./Palco";
import BrazilMapSvg, { type Linha } from "./BrazilMap";
import { NF } from "../../lib/intel/nf";
import "./mapa3.css";

const fmtN = (n: number) => NF.format(Math.round(n));
// mesma projeção do arquivo do IBGE (lib/intel/brMap.ts), ao contrário: SVG → longitude/latitude
const K = 0.965926, MINX = -71.46238, MINY = -5.2718, S = 26.423183;
const geo = (x: number, y: number): [number, number] => [(x / S + MINX) / K, -(y / S + MINY)];
type Ring = [number, number][];
type UfPoly = { u: string; rings: Ring[] };
const dentro = (p: [number, number], r: Ring) => { let o = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) o = !o; } return o; };
/** contornos dos estados: cada pedaço vira um polígono; pedaço dentro de outro do mesmo estado é buraco (o DF dentro de Goiás) */
const POLYS: UfPoly[] = (() => {
  const out: UfPoly[] = [];
  for (const [u, d] of Object.entries(BR_PATHS)) {
    const subs: Ring[] = d.split(/M/).filter((s) => s.trim()).map((s) => [...s.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map((m) => geo(+m[1], +m[2]))).filter((r) => r.length > 2);
    const buraco = subs.map((r, i) => subs.some((o, j) => j !== i && o.length > r.length && dentro(r[0], o)));
    subs.forEach((r, i) => { if (!buraco[i]) out.push({ u, rings: [r, ...subs.filter((h, j) => buraco[j] && dentro(h[0], r))] }); });
  }
  return out;
})();
const BOUNDS_OF = (ufs: string[]): [[number, number], [number, number]] => {
  let w = 1e9, s = 1e9, e = -1e9, n = -1e9;
  for (const p of POLYS) if (!ufs.length || ufs.includes(p.u)) for (const [x, y] of p.rings[0]) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
  return [[w, s], [e, n]];
};
const CENTRO: Record<string, [number, number]> = Object.fromEntries(Object.entries(BR_CENTER).map(([u, [x, y]]) => [u, geo(x, y)]));
const PEQ = new Set(["DF", "SE", "AL", "RN", "PB", "ES", "RJ", "SC"]);
type C4 = [number, number, number, number];
/** cor da tela (rgba ou #hex) → cor opaca sobre o papel (em 3D, cor transparente embaralha a profundidade) */
const opaca = (c: string, papel: [number, number, number] = [244, 247, 250]): C4 => {
  let r = 255, g = 255, b = 255, a = 1;
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (m) { const p = m[1].split(",").map((x) => parseFloat(x)); [r, g, b] = p; a = p[3] ?? 1; }
  else if (/^#[0-9a-f]{6}/i.test(c)) { r = parseInt(c.slice(1, 3), 16); g = parseInt(c.slice(3, 5), 16); b = parseInt(c.slice(5, 7), 16); }
  return [Math.round(r * a + papel[0] * (1 - a)), Math.round(g * a + papel[1] * (1 - a)), Math.round(b * a + papel[2] * (1 - a)), 255];
};
const ROXO: C4 = [139, 108, 240, 255], PISCINA: C4 = [30, 168, 224, 255], AGUA: C4 = [31, 200, 176, 255], LARANJA: C4 = [245, 154, 74, 255], TINTA: C4 = [16, 32, 58, 255];
const mistura = (a: C4, b: C4, t: number): C4 => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)).concat(255) as C4;

// hexágonos (lado ≈ 45 km) em metros de Mercator; o raio real fica pela latitude média do país
const RT = 6378137, HEX = 45000 / Math.cos((15 * Math.PI) / 180), SQ3 = Math.sqrt(3);
const merc = (lng: number, lat: number): [number, number] => [RT * ((lng * Math.PI) / 180), RT * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))];
const unmerc = (x: number, y: number): [number, number] => [((x / RT) * 180) / Math.PI, ((2 * Math.atan(Math.exp(y / RT)) - Math.PI / 2) * 180) / Math.PI];
const hexDe = (lng: number, lat: number) => {
  const [x, y] = merc(lng, lat), q = ((SQ3 / 3) * x - y / 3) / HEX, r = ((2 / 3) * y) / HEX, s = -q - r;
  let rq = Math.round(q), rr = Math.round(r); const rs = Math.round(s), dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
  return { k: `${rq},${rr}`, c: unmerc(HEX * (SQ3 * rq + (SQ3 / 2) * rr), HEX * 1.5 * rr) };
};

type Modo = "estados" | "hospitais" | "hex" | "conexoes";
type Hosp = { cnes: string; name: string; city: string | null; uf: string | null; q12: number; qprev: number; growth: number | null; p: [number, number] };
type Fio = { k: string; cnes: string; cid: string; from: [number, number]; to: [number, number]; n: number; nomes: string[]; hosp: string; lugarH: string; cong: string; lugarC: string; ano: string; ja: boolean };
type Palco = { cid: string; p: [number, number]; cong: string; lugar: string; ano: string; ja: boolean; hosp: number; n: number };
type Tip = { x: number; y: number; el: React.ReactNode };

const temGL = () => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } };

export default function BrazilMapGL(props: {
  ls: LS; lo: LO; talks: any[]; ci: CI[]; val: (u: string) => number | null; color: (x: number | null) => string; show: (x: number | null) => string; sel?: string; foco?: string[];
  layer: string; periodo?: string; max: number; diverging: boolean; onPick: (u: string) => void; onHosp: (cnes: string) => void; onCong: (id: string) => void; ficha?: (u: string) => Linha[];
}) {
  const [gl] = useState(() => (typeof window === "undefined" ? true : temGL()));
  if (!gl) return <BrazilMapSvg {...props} />;
  return <Mapa {...props} />;
}

function Mapa({ ls, lo, talks, ci, val, color, show, sel, foco, layer, periodo, max, diverging, onPick, onHosp, onCong, ficha }: Parameters<typeof BrazilMapGL>[0]) {
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), deck = useRef<Deck<any> | null>(null);
  const [foc, setFoc] = useState<string | null>(null), [modo, setModo] = useState<Modo>("estados"), [d3, setD3] = useState(false), [tip, setTip] = useState<Tip | null>(null), [zb, setZb] = useState(0), [hov, setHov] = useState<string | null>(null);
  const vs = useRef<MapViewState>({ longitude: -52, latitude: -15, zoom: 3.4, pitch: 0, bearing: 0 }), minZ = useRef(2.6), [girou, setGirou] = useState(false);
  const calmo = typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const toque = typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const naArea = (u?: string | null) => (sel ? u === sel : foco?.length ? !!u && foco.includes(u) : true);
  const focoK = sel || (foco || []).join();

  // ── dados ──
  const hosp = useMemo<Hosp[]>(() => lo.hospitals.filter((h) => h.q12 > 0 && h.est?.raw?.lat && h.est?.raw?.lng).map((h) => ({ cnes: h.cnes, name: h.name, city: h.city, uf: h.uf, q12: h.q12, qprev: h.qprev, growth: h.growth, p: [Number(h.est!.raw!.lng), Number(h.est!.raw!.lat)] as [number, number] })).sort((a, b) => b.q12 - a.q12), [lo.hospitals]);
  const hMax = useMemo(() => Math.max(1, ...hosp.map((h) => h.q12)), [hosp]);
  const vis = useMemo(() => hosp.filter((h) => naArea(h.uf)), [hosp, focoK]); // eslint-disable-line react-hooks/exhaustive-deps
  const hex = useMemo(() => {
    const m = new Map<string, { k: string; c: [number, number]; v: number; n: number; top: Hosp; uf: string | null }>();
    for (const h of vis) { const { k, c } = hexDe(h.p[0], h.p[1]); const o = m.get(k); if (o) { o.v += h.q12; o.n++; if (h.q12 > o.top.q12) o.top = h; } else m.set(k, { k, c, v: h.q12, n: 1, top: h, uf: h.uf }); }
    const l = [...m.values()], mx = Math.max(1, ...l.map((x) => x.v));
    return { l, mx };
  }, [vis]);
  // cidade do congresso: o centro dos hospitais daquela cidade; sem hospital, o centro do estado
  const cidade = useMemo(() => { const m = new Map<string, [number, number, number]>(); for (const h of hosp) { const k = `${normTxt(h.city || "")}|${h.uf}`, o = m.get(k) || [0, 0, 0]; o[0] += h.p[0]; o[1] += h.p[1]; o[2]++; m.set(k, o); } return m; }, [hosp]);
  const precisaFio = modo === "conexoes";
  const fios = useMemo(() => {
    if (!precisaFio || !lo.ready) return { f: [] as Fio[], palcos: [] as Palco[], tema: true };
    const np = noPalco(ls, lo, talks, ci), tema = np.some((h) => h.falas.some((x) => x.tema)), hBy = new Map(hosp.map((h) => [h.cnes, h])), by = new Map<string, Fio & { gente: Set<string> }>();
    for (const h of np) {
      const hh = hBy.get(h.cnes); if (!hh) continue;
      for (const x of h.falas) {
        if (tema && !x.tema) continue;
        const c = ls.byId.get(x.cid); if (!c) continue;
        const cc = cidade.get(`${normTxt(c.city || "")}|${c.state}`), from: [number, number] | undefined = cc ? [cc[0] / cc[2], cc[1] / cc[2]] : c.state ? CENTRO[c.state] : undefined; if (!from) continue;
        if (!naArea(h.uf) && !naArea(c.state)) continue;
        const k = `${x.cid}>${h.cnes}`; let o = by.get(k);
        if (!o) by.set(k, (o = { k, cnes: h.cnes, cid: x.cid, from, to: hh.p, n: 0, nomes: [], gente: new Set(), hosp: h.nome, lugarH: [h.cidade, h.uf].filter(Boolean).join("/"), cong: x.cong, lugarC: [c.city, c.state].filter(Boolean).join("/"), ano: x.ano, ja: x.ja }));
        o.n++; if (!o.gente.has(x.pid)) { o.gente.add(x.pid); o.nomes.push(x.nome); }
      }
    }
    const f = [...by.values()].map(({ gente, ...r }) => ({ ...r, nomes: [...r.nomes].sort((a, b) => a.localeCompare(b, "pt-BR")) }));
    const pm = new Map<string, Palco>(); for (const x of f) { const o = pm.get(x.cid); if (o) { o.hosp++; o.n += x.n; } else pm.set(x.cid, { cid: x.cid, p: x.from, cong: x.cong, lugar: x.lugarC, ano: x.ano, ja: x.ja, hosp: 1, n: x.n }); }
    return { f, palcos: [...pm.values()], tema };
  }, [precisaFio, lo.ready, lo.linksBy, lo.fam?.id, talks, ci, ls.people, hosp, cidade, focoK]); // eslint-disable-line react-hooks/exhaustive-deps
  const fMax = Math.max(1, ...fios.f.map((x) => x.n));

  // ── vista ──
  const enquadra = (ufs: string[], ms = 900) => {
    const el = box.current; if (!el || !el.clientWidth) return;
    const v = new WebMercatorViewport({ width: el.clientWidth, height: el.clientHeight }), pad = Math.min(el.clientWidth, el.clientHeight) * (ufs.length ? 0.14 : 0.06);
    let f: { longitude: number; latitude: number; zoom: number };
    try { f = v.fitBounds(BOUNDS_OF(ufs), { padding: { top: Math.min(pad + 40, el.clientHeight / 4), bottom: Math.min(pad + 56, el.clientHeight / 4), left: Math.min(pad, el.clientWidth / 5), right: Math.min(pad, el.clientWidth / 5) } }); } catch { return; }
    if (!ufs.length) minZ.current = f.zoom - 0.7;
    voa({ longitude: f.longitude, latitude: f.latitude, zoom: f.zoom, pitch: vs.current.pitch, bearing: vs.current.bearing }, ms);
  };
  const voa = (to: Partial<MapViewState>, ms = 900) => {
    const n = { ...vs.current, ...to, transitionDuration: calmo ? 0 : ms, transitionInterpolator: new FlyToInterpolator({ speed: 1.6 }) } as any;
    vs.current = n; deck.current?.setProps({ viewState: n });
  };
  const muda = (v: MapViewState) => {
    const c = { ...v, zoom: Math.max(minZ.current, Math.min(11.5, v.zoom)), longitude: Math.max(-80, Math.min(-28, v.longitude)), latitude: Math.max(-38, Math.min(9, v.latitude)) };
    vs.current = c; deck.current?.setProps({ viewState: c });
    const b = Math.floor(c.zoom * 2) / 2; setZb((z) => (z === b ? z : b));
    const g = Math.abs(c.bearing) > 2 || c.pitch > 3; setGirou((x) => (x === g ? x : g));
    setTip(null);
  };

  // ── camadas ──
  const elev = (u: string) => { const v = val(u); if (v == null || v === 0) return 0; return Math.sqrt(Math.min(1, Math.abs(v) / max)) * 420000; };
  const camadas = () => {
    const est = new PolygonLayer<UfPoly>({
      id: "estados", data: POLYS, getPolygon: (d) => d.rings as any, pickable: true, autoHighlight: !d3, highlightColor: [16, 32, 58, 26],
      extruded: true, wireframe: false, getElevation: (d) => (modo === "estados" ? elev(d.u) : 0), elevationScale: d3 && modo === "estados" ? 1 : 0,
      getFillColor: (d) => { if (modo !== "estados") return naArea(d.u) ? [236, 241, 246, 255] : [244, 247, 250, 255]; const c = opaca(color(val(d.u))); return naArea(d.u) ? (hov === d.u && d3 ? mistura(c, TINTA, 0.12) : c) : [234, 239, 245, 255]; },
      material: d3 ? { ambient: 0.5, diffuse: 0.62, shininess: 24, specularColor: [40, 46, 54] } : false, // em 2D a cor é exata, sem luz
      updateTriggers: { getFillColor: [modo, layer, max, focoK, hov, d3, diverging], getElevation: [modo, layer, max] },
      transitions: calmo ? {} : { elevationScale: { duration: 900 }, getFillColor: 500, getElevation: 700 },
    });
    const bordas = new PathLayer<UfPoly>({ id: "bordas", data: POLYS, getPath: (d) => d.rings[0] as any, getColor: [255, 255, 255, 255], widthUnits: "pixels", getWidth: 0.7, widthMinPixels: 0.5, jointRounded: true, visible: !(d3 && modo === "estados") });
    const marca = new PathLayer<UfPoly>({ id: "marca", data: POLYS.filter((p) => (sel ? p.u === sel : foco?.includes(p.u))), getPath: (d) => d.rings[0] as any, getColor: sel ? [16, 32, 58, 230] : [30, 168, 224, 200], widthUnits: "pixels", getWidth: sel ? 1.2 : 0.9, jointRounded: true, visible: !(d3 && modo === "estados"), updateTriggers: { getColor: focoK } });
    const L: any[] = [est, bordas, marca];
    if (modo === "hospitais") {
      if (d3) L.push(new ColumnLayer<Hosp>({ id: "hosp-col", data: vis, getPosition: (d) => d.p, diskResolution: 18, radius: 3800, extruded: true, pickable: true, autoHighlight: true, highlightColor: [16, 32, 58, 90],
        getElevation: (d) => Math.sqrt(d.q12 / hMax) * 520000, getFillColor: (d) => (d.growth != null && d.growth >= 0.15 ? AGUA : d.growth != null && d.growth <= -0.15 ? LARANJA : ROXO),
        material: { ambient: 0.6, diffuse: 0.6, shininess: 40, specularColor: [80, 80, 90] }, transitions: calmo ? {} : { getElevation: { duration: 900, enter: () => [0] } } }));
      else L.push(new ScatterplotLayer<Hosp>({ id: "hosp", data: vis, getPosition: (d) => d.p, radiusUnits: "pixels", getRadius: (d) => 1.4 + Math.sqrt(d.q12 / hMax) * 10, pickable: true, autoHighlight: true, highlightColor: [16, 32, 58, 110],
        getFillColor: (d) => [...(d.growth != null && d.growth >= 0.15 ? AGUA : d.growth != null && d.growth <= -0.15 ? LARANJA : ROXO).slice(0, 3), 120] as any, stroked: true, getLineColor: [255, 255, 255, 200], lineWidthUnits: "pixels", getLineWidth: 0.6,
        transitions: calmo ? {} : { getRadius: { duration: 600, enter: () => [0] } } }));
    }
    if (modo === "hex") L.push(new ColumnLayer<(typeof hex.l)[number]>({ id: "hex", data: hex.l, getPosition: (d) => d.c, diskResolution: 6, radius: 45000 * 0.78, angle: 90, extruded: true, pickable: true, autoHighlight: true, highlightColor: [255, 255, 255, 90],
      getElevation: (d) => Math.pow(d.v / hex.mx, 0.75) * 720000, elevationScale: d3 ? 1 : 0, getFillColor: (d) => { const t = Math.sqrt(d.v / hex.mx); return t < 0.5 ? mistura([222, 230, 239, 255], PISCINA, t * 2) : mistura(PISCINA, ROXO, (t - 0.5) * 2); },
      material: { ambient: 0.72, diffuse: 0.42, shininess: 12, specularColor: [30, 30, 36] }, updateTriggers: { getElevation: hex.mx }, transitions: calmo ? {} : { elevationScale: { duration: 900 }, getElevation: 600 } }));
    if (modo === "conexoes") {
      L.push(new ArcLayer<Fio>({ id: "fios", data: fios.f, getSourcePosition: (d) => d.from, getTargetPosition: (d) => d.to, getSourceColor: (d) => [...ROXO.slice(0, 3), !foc || d.cid === foc || d.cnes === foc ? (foc ? 240 : 120) : 14] as any, getTargetColor: (d) => [...PISCINA.slice(0, 3), !foc || d.cid === foc || d.cnes === foc ? (foc ? 240 : 120) : 14] as any, updateTriggers: { getSourceColor: foc, getTargetColor: foc },
        getWidth: (d) => 0.6 + Math.sqrt(d.n / fMax) * 1.4, widthUnits: "pixels", widthMinPixels: 0.5, getHeight: 0.34, pickable: true, autoHighlight: true, highlightColor: [16, 32, 58, 220], greatCircle: false,
        transitions: calmo ? {} : { getWidth: { duration: 700, enter: () => [0] } } }));
      L.push(new ScatterplotLayer<Hosp>({ id: "fio-h", data: vis.filter((h) => fios.f.some((x) => x.cnes === h.cnes)), getPosition: (d) => d.p, radiusUnits: "pixels", getRadius: 2.2, getFillColor: [...PISCINA.slice(0, 3), 235] as any, stroked: false, pickable: true, autoHighlight: true, highlightColor: [16, 32, 58, 160] }));
      L.push(new ScatterplotLayer<Palco>({ id: "palcos", data: fios.palcos, getPosition: (d) => d.p, radiusUnits: "pixels", getRadius: (d) => 4 + Math.min(6, Math.sqrt(d.hosp) * 1.4), getFillColor: [255, 255, 255, 235], stroked: true, getLineColor: ROXO, lineWidthUnits: "pixels", getLineWidth: 1, pickable: true, autoHighlight: true, highlightColor: [139, 108, 240, 90] }));
    }
    const rot = Object.entries(CENTRO).filter(([u]) => (zb >= 4.5 || !PEQ.has(u) || u === sel) && (!(sel || foco?.length) || naArea(u)));
    L.push(new TextLayer<[string, [number, number]]>({ id: "siglas", data: rot, getPosition: ([u, p]) => [p[0], p[1], d3 && modo === "estados" ? elev(u) + 9000 : 0], getText: ([u]) => u, getSize: zb >= 5.5 ? 13 : 11.5, sizeUnits: "pixels",
      getColor: ([u]) => { if (modo !== "estados") return [70, 86, 110, 200]; const v = val(u); return !diverging && v != null && v > 0 && Math.sqrt(v / max) > 0.62 ? [255, 255, 255, 240] : [40, 56, 82, 220]; },
      fontFamily: "Inter, system-ui, -apple-system, sans-serif", fontWeight: 600, characterSet: "ABCDEFGHIJKLMNOPQRSTUVWXYZ", billboard: true, parameters: { depthCompare: "always" } as any,
      updateTriggers: { getColor: [modo, layer, max, diverging], getPosition: [d3, modo, layer, max], getSize: zb } }));
    return L;
  };

  // ── ficha ao passar ──
  const rows = (l: Linha[]) => l.map((x, i) => <span key={i} className={x.v ? "" : "s"}>{x.k}{x.v ? <em>{x.v}</em> : null}</span>);
  const nomes = (l: string[]) => (l.length <= 3 ? l.join(", ").replace(/, ([^,]*)$/, " e $1") : `${l.slice(0, 3).join(", ")} e mais ${l.length - 3}`);
  const ed = (ano: string, ja: boolean) => (ja ? `edição de ${ano}` : `programação de ${ano}`);
  const hover = (i: PickingInfo) => {
    const o: any = i.object, id = i.layer?.id;
    setHov(id === "estados" && o ? o.u : null); setFoc(o && id === "palcos" ? o.cid : o && (id === "fio-h") ? o.cnes : null);
    if (!o || !id) { setTip(null); return; }
    let el: React.ReactNode = null;
    if (id === "estados") el = <><b>{UF_NAMES[o.u] || o.u}</b>{rows(ficha ? ficha(o.u) : [{ k: layer, v: show(val(o.u)) }])}</>;
    else if (id === "hosp" || id === "hosp-col" || id === "fio-h") el = <><b>{o.name}</b>{rows([{ k: [o.city, o.uf].filter(Boolean).join("/"), v: "" }, { k: `${lo.fam?.proc} pelo SUS em 12 meses`, v: fmtN(o.q12) }, ...(o.qprev ? [{ k: "nos 12 meses anteriores", v: fmtN(o.qprev) }] : []), { k: "Toque para abrir o hospital", v: "" }])}</>;
    else if (id === "hex") el = <><b>{o.n === 1 ? "1 hospital nesta área" : `${fmtN(o.n)} hospitais nesta área`}</b>{rows([{ k: `${lo.fam?.proc} pelo SUS em 12 meses, somados`, v: fmtN(o.v) }, { k: o.n === 1 ? o.top.name : `O de maior volume: ${o.top.name}`, v: o.n === 1 ? "" : fmtN(o.top.q12) }, { k: "Toque para abrir o hospital de maior volume", v: "" }])}</>;
    else if (id === "fios") el = <><b>{o.cong}</b><span className="s"><Tm>{ed(o.ano, o.ja)}</Tm>{o.lugarC ? ` · ${o.lugarC}` : ""}</span><span>{o.n === 1 ? "1 aula" : `${fmtN(o.n)} aulas`} {fios.tema ? "da sua linha" : ""}, de quem atende em</span><span className="h">{o.hosp}<small>{o.lugarH}</small></span><span className="s">{nomes(o.nomes)}</span></>;
    else if (id === "palcos") el = <><b>{o.cong}</b><span className="s"><Tm>{ed(o.ano, o.ja)}</Tm>{o.lugar ? ` · ${o.lugar}` : ""}</span>{rows([{ k: fios.tema ? "aulas da sua linha" : "aulas", v: fmtN(o.n) }, { k: "hospitais de onde vieram os médicos", v: fmtN(o.hosp) }, { k: "Toque para abrir o congresso", v: "" }])}</>;
    const r = box.current?.getBoundingClientRect(), w = r?.width || 800, h = r?.height || 600;
    setTip({ x: Math.min(i.x + 16, w - 330), y: i.y > h - 230 ? Math.max(10, i.y - 230) : i.y + 16, el });
  };
  const clique = (i: PickingInfo) => {
    const o: any = i.object, id = i.layer?.id; if (!o) return;
    if (id === "estados") onPick(o.u);
    else if (id === "hosp" || id === "hosp-col" || id === "fio-h") onHosp(o.cnes);
    else if (id === "hex") onHosp(o.top.cnes);
    else if (id === "fios") onHosp(o.cnes);
    else if (id === "palcos") onCong(o.cid);
  };

  // ── ciclo do deck ──
  const ult = useRef({ hover, clique }); ult.current = { hover, clique };
  useEffect(() => {
    if (!cv.current) return;
    const d = new Deck<any>({
      canvas: cv.current, width: "100%", height: "100%", viewState: vs.current, useDevicePixels: Math.min(2, window.devicePixelRatio || 1),
      controller: { scrollZoom: { smooth: true, speed: 0.012 }, dragPan: !toque, dragRotate: true, touchRotate: true, touchZoom: true, doubleClickZoom: true, keyboard: true, inertia: 260 },
      touchAction: toque ? "pan-y" : "none",
      onViewStateChange: ({ viewState }) => { muda(viewState as unknown as MapViewState); return viewState; },
      onHover: (i) => ult.current.hover(i), onClick: (i) => ult.current.clique(i),
      getCursor: ({ isDragging, isHovering }) => (isDragging ? "grabbing" : isHovering ? "pointer" : "grab"),
      layers: [],
    });
    deck.current = d;
    const ro = new ResizeObserver(() => enquadra(sel ? [sel] : foco || [], 0)); if (box.current) ro.observe(box.current);
    return () => { ro.disconnect(); d.finalize(); deck.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { enquadra(sel ? [sel] : foco || []); }, [focoK]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { deck.current?.setProps({ layers: camadas() }); });
  const d3vai = (on: boolean) => { if (on === d3) return; setD3(on); voa({ pitch: on ? 50 : 0, bearing: on ? -14 : 0, zoom: Math.max(minZ.current, vs.current.zoom + (on ? 0.4 : -0.4)) }, 1000); };
  const zoomPor = (dz: number) => voa({ zoom: Math.max(minZ.current, Math.min(11.5, vs.current.zoom + dz)) }, 360);
  const reto = () => { if (d3) d3vai(false); else voa({ pitch: 0, bearing: 0 }, 700); };

  const MODOS: [Modo, string][] = [["estados", "Estados"], ["hospitais", "Hospitais"], ["hex", "Concentração"], ["conexoes", "Conexões"]];
  const leg = modo === "estados"
    ? <><span className="m3-lt"><b>{layer}</b>{periodo ? <small>{periodo}</small> : null}</span><span className="m3-ramp"><i className={diverging ? "dv" : ""} /><span><small>{diverging ? "queda" : "menor"}</small><small>{diverging ? "alta" : "maior"}</small></span></span></>
    : modo === "hospitais" ? <><span className="m3-lt"><b>{fmtN(vis.length)} hospitais com {lo.fam?.proc} pelo SUS</b><small>{d3 ? "altura" : "tamanho"} = volume em 12 meses</small></span><span className="m3-key"><i style={{ background: "#1FC8B0" }} />cresceu 15% ou mais<i style={{ background: "#F59A4A" }} />caiu 15% ou mais<i style={{ background: "#8B6CF0" }} />estável</span></>
    : modo === "hex" ? <><span className="m3-lt"><b>Onde o volume se concentra</b><small>cada hexágono soma os hospitais de uma área de cerca de 90 km{d3 ? "; altura = volume" : ""}</small></span><span className="m3-ramp"><i className="hx" /><span><small>menor</small><small>maior</small></span></span></>
    : <><span className="m3-lt"><b>Do palco ao hospital</b><small>{fios.f.length ? `${fmtN(fios.f.length)} fios: aulas ${fios.tema ? "da sua linha " : ""}nos congressos dos últimos 24 meses, até o hospital onde o médico atende` : "Cruzando as aulas com os hospitais…"}</small></span><span className="m3-key"><i className="o" />congresso<i style={{ background: "#1EA8E0" }} />hospital</span></>;
  return (
    <div className={`m3 ${d3 ? "d3" : ""}`} ref={box} onMouseLeave={() => { setTip(null); setHov(null); }}>
      <canvas ref={cv} className="m3-cv" aria-label={`Mapa ${sel ? `de ${UF_NAMES[sel]}` : "do Brasil"}: ${modo === "estados" ? layer : MODOS.find((x) => x[0] === modo)?.[1]}`} role="img" />
      <div className="m3-top">
        <div className="m3-seg" role="tablist" aria-label="O que o mapa mostra">{MODOS.map(([k, l]) => <button key={k} role="tab" aria-selected={modo === k} className={modo === k ? "on" : ""} onClick={() => { setModo(k); setTip(null); if ((k === "hex" || k === "conexoes") && !d3) d3vai(true); }}>{l}</button>)}</div>
        <div className="m3-seg dim" role="group" aria-label="Perspectiva"><button className={!d3 ? "on" : ""} onClick={() => d3vai(false)} aria-pressed={!d3}>2D</button><button className={d3 ? "on" : ""} onClick={() => d3vai(true)} aria-pressed={d3}>3D</button></div>
      </div>
      <div className="m3-ctl" role="group" aria-label="Aproximar o mapa">
        <button onClick={() => zoomPor(0.8)} aria-label="Aproximar">+</button>
        <button onClick={() => zoomPor(-0.8)} aria-label="Afastar">−</button>
        {girou ? <button onClick={reto} aria-label="Voltar o norte para cima" className="n"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 11 8H5z" fill="currentColor" /><path d="M8 14.5 5 8h6z" fill="currentColor" opacity=".3" /></svg></button> : null}
        {sel || foco?.length ? <button className="t" onClick={() => (sel ? onPick(sel) : enquadra(foco || []))}>{sel ? "← Voltar" : "Centralizar"}</button> : null}
      </div>
      {tip ? <div className="m3-tip" style={{ left: tip.x, top: tip.y }}>{tip.el}</div> : null}
      <div className="m3-leg">{leg}</div>
      <small className="m3-dica">{toque ? "Dois dedos para mover, aproximar e girar" : "Role para aproximar · arraste para mover · botão direito para girar e inclinar"}</small>
    </div>
  );
}
