"use client";
/**
 * Território em WebGL (30/12/2026, pedido do Thiago: "mapa mais inteligente, interativo, dinâmico, sem deixar a página lenta").
 * Mesma tecnologia dos exemplos que ele mandou (deck.gl), carregada só nesta tela. Sem mapa de fundo de terceiros: só os contornos do IBGE.
 * - roda do mouse aproxima, arrasto move, botão direito (ou Ctrl + arrasto) gira e inclina; no celular, dois dedos;
 * - quatro jeitos de ver: Estados (a pergunta escolhida), Hospitais (volume no SUS), Concentração (hexágonos que somam os hospitais
 *   de cada área) e Conexões (fio do congresso ao hospital onde atende quem deu aula da linha, últimos 24 meses, com o pulso de luz correndo);
 * - 2D ou 3D: em 3D a altura é o próprio número;
 * - etapa 1 (30/12/2026): tela inteira (o mesmo mapa muda de lugar, nada recomeça), linha do tempo com play (SUS mês a mês, 24 meses),
 *   "Mostre-me" (a câmera visita as descobertas, frases prontas pela tela), editais abertos e congressos dos próximos 12 meses por cima, discretos.
 * Os números da ficha são os mesmos da lista ao lado (vêm prontos da tela). Sem WebGL, volta o mapa em SVG.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Deck, FlyToInterpolator, WebMercatorViewport, type MapViewState, type PickingInfo } from "@deck.gl/core";
import { PolygonLayer, PathLayer, ScatterplotLayer, ColumnLayer, ArcLayer, TextLayer } from "@deck.gl/layers";
import { type LO, isBid, compLabel } from "../lonora";
import type { LS } from "../store";
import type { CI } from "../congressIntel";
import { UF_NAMES } from "@/lib/intel/themes";
import { BR_PATHS, BR_CENTER } from "@/lib/intel/brMap";
import { normTxt, today } from "../ui";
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
const ROXO: C4 = [139, 108, 240, 255], PISCINA: C4 = [30, 168, 224, 255], AGUA: C4 = [31, 200, 176, 255], LARANJA: C4 = [245, 154, 74, 255], TINTA: C4 = [16, 32, 58, 255], VAZIO: C4 = [234, 239, 245, 255];
const mistura = (a: C4, b: C4, t: number): C4 => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)).concat(255) as C4;
const alfa = (c: C4, a: number) => [c[0], c[1], c[2], a] as C4;
/** volume do mês na mesma escala do mapa (piscina) */
const corMes = (v: number, mx: number) => opaca(`rgba(18,136,190,${0.07 + 0.78 * Math.sqrt(Math.min(1, v / mx))})`);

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
// o pulso do fio segue a mesma curva que o ArcLayer desenha (parábola no espaço de Mercator; altura = distância × 0,34)
const ARCO = 0.34;
const noArco = (a: [number, number], b: [number, number], t: number, latC: number): [number, number, number] => {
  const A = merc(a[0], a[1]), B = merc(b[0], b[1]), d = Math.hypot(B[0] - A[0], B[1] - A[1]), [lng, lat] = unmerc(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t);
  return [lng, lat, Math.sqrt(t * (1 - t)) * d * ARCO * Math.cos((latC * Math.PI) / 180)];
};

type Modo = "estados" | "hospitais" | "hex" | "conexoes";
type Hosp = { cnes: string; name: string; city: string | null; uf: string | null; q12: number; qprev: number; growth: number | null; p: [number, number] };
type Fio = { k: string; cnes: string; cid: string; from: [number, number]; to: [number, number]; n: number; nomes: string[]; hosp: string; lugarH: string; cong: string; lugarC: string; ano: string; ja: boolean; fase: number };
type Palco = { cid: string; p: [number, number]; cong: string; lugar: string; ano: string; ja: boolean; hosp: number; n: number };
type Pino = { k: string; p: [number, number]; lugar: string; n: number; itens: { t: string; s: string; d: string }[]; go?: string };
type Tip = { x: number; y: number; el: React.ReactNode };
/** parada do "Mostre-me": o estado, um título curto e a frase (montada pela tela com os mesmos números da lista) */
export type Parada = { u: string; k: string; t: React.ReactNode };
/** série mensal do SUS por estado: a mesma que a linha do Território lê */
export type Meses = { comps: string[]; v: Map<string, number>; gap: Map<string, string[]> };

const temGL = () => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } };
type Props = {
  ls: LS; lo: LO; talks: any[]; ci: CI[]; val: (u: string) => number | null; color: (x: number | null) => string; show: (x: number | null) => string; sel?: string; foco?: string[];
  layer: string; periodo?: string; max: number; diverging: boolean; onPick: (u: string) => void; onHosp: (cnes: string) => void; onCong: (id: string) => void; onCompras?: () => void; ficha?: (u: string) => Linha[];
  paradas?: Parada[]; meses?: Meses; /** o que acompanha o mapa na tela inteira: as perguntas e a resposta escrita */ topo?: React.ReactNode;
};

export default function BrazilMapGL(props: Props) {
  const [gl] = useState(() => (typeof window === "undefined" ? true : temGL()));
  if (!gl) return <BrazilMapSvg {...props} />;
  return <Mapa {...props} />;
}

function Mapa({ ls, lo, talks, ci, val, color, show, sel, foco, layer, periodo, max, diverging, onPick, onHosp, onCong, onCompras, ficha, paradas = [], meses, topo }: Props) {
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), deck = useRef<Deck<any> | null>(null), slot = useRef<HTMLDivElement>(null);
  const [modo, setModo] = useState<Modo>("estados"), [d3, setD3] = useState(false), [tip, setTip] = useState<Tip | null>(null), [zb, setZb] = useState(0), [hov, setHov] = useState<string | null>(null), [foc, setFoc] = useState<string | null>(null);
  const [cheia, setCheia] = useState(false), [mes, setMes] = useState<number | null>(null), [toca, setToca] = useState(false), [tour, setTour] = useState<number | null>(null), [pausa, setPausa] = useState(false);
  const vs = useRef<MapViewState>({ longitude: -52, latitude: -15, zoom: 3.4, pitch: 0, bearing: 0 }), minZ = useRef(2.6), [girou, setGirou] = useState(false), t0 = useRef(performance.now()), d3Antes = useRef(false);
  const calmo = typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const toque = typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const destaque = tour != null ? paradas[tour]?.u : undefined;
  const naArea = (u?: string | null) => (destaque ? true : sel ? u === sel : foco?.length ? !!u && foco.includes(u) : true);
  const focoK = sel || (foco || []).join();
  // a mesma caixa do mapa muda de lugar entre a página e a tela inteira: o mapa não recomeça e nada se perde
  const [host] = useState(() => (typeof document === "undefined" ? null : Object.assign(document.createElement("div"), { className: "m3-host" })));
  useLayoutEffect(() => {
    if (!host) return; const alvo = cheia ? document.body : slot.current; if (alvo && host.parentElement !== alvo) alvo.appendChild(host);
    document.documentElement.classList.toggle("m3-cheia-on", cheia);
    return () => { document.documentElement.classList.remove("m3-cheia-on"); };
  }, [cheia, host]);
  useEffect(() => () => { host?.remove(); }, [host]);

  // ── dados ──
  const hosp = useMemo<Hosp[]>(() => lo.hospitals.filter((h) => h.q12 > 0 && h.est?.raw?.lat && h.est?.raw?.lng).map((h) => ({ cnes: h.cnes, name: h.name, city: h.city, uf: h.uf, q12: h.q12, qprev: h.qprev, growth: h.growth, p: [Number(h.est!.raw!.lng), Number(h.est!.raw!.lat)] as [number, number] })).sort((a, b) => b.q12 - a.q12), [lo.hospitals]);
  const hMax = useMemo(() => Math.max(1, ...hosp.map((h) => h.q12)), [hosp]);
  const vis = useMemo(() => hosp.filter((h) => naArea(h.uf)), [hosp, focoK, destaque]); // eslint-disable-line react-hooks/exhaustive-deps
  const hex = useMemo(() => {
    const m = new Map<string, { k: string; c: [number, number]; v: number; n: number; top: Hosp; uf: string | null }>();
    for (const h of vis) { const { k, c } = hexDe(h.p[0], h.p[1]); const o = m.get(k); if (o) { o.v += h.q12; o.n++; if (h.q12 > o.top.q12) o.top = h; } else m.set(k, { k, c, v: h.q12, n: 1, top: h, uf: h.uf }); }
    const l = [...m.values()], mx = Math.max(1, ...l.map((x) => x.v));
    return { l, mx };
  }, [vis]);
  // cidade: o centro dos hospitais daquela cidade; sem hospital, o centro do estado
  const cidade = useMemo(() => { const m = new Map<string, [number, number, number]>(); for (const h of hosp) { const k = `${normTxt(h.city || "")}|${h.uf}`, o = m.get(k) || [0, 0, 0]; o[0] += h.p[0]; o[1] += h.p[1]; o[2]++; m.set(k, o); } return m; }, [hosp]);
  const ondeFica = (city?: string | null, uf?: string | null): [number, number] | undefined => { const c = cidade.get(`${normTxt(city || "")}|${uf}`); return c ? [c[0] / c[2], c[1] / c[2]] : uf ? CENTRO[uf] : undefined; };
  const fios = useMemo(() => {
    if (modo !== "conexoes" || !lo.ready) return { f: [] as Fio[], palcos: [] as Palco[], tema: true };
    const np = noPalco(ls, lo, talks, ci), tema = np.some((h) => h.falas.some((x) => x.tema)), hBy = new Map(hosp.map((h) => [h.cnes, h])), by = new Map<string, Fio & { gente: Set<string> }>();
    for (const h of np) {
      const hh = hBy.get(h.cnes); if (!hh) continue;
      for (const x of h.falas) {
        if (tema && !x.tema) continue;
        const c = ls.byId.get(x.cid); if (!c) continue;
        const from = ondeFica(c.city, c.state); if (!from) continue;
        if (!naArea(h.uf) && !naArea(c.state)) continue;
        const k = `${x.cid}>${h.cnes}`; let o = by.get(k);
        if (!o) by.set(k, (o = { k, cnes: h.cnes, cid: x.cid, from, to: hh.p, n: 0, nomes: [], gente: new Set(), hosp: h.nome, lugarH: [h.cidade, h.uf].filter(Boolean).join("/"), cong: x.cong, lugarC: [c.city, c.state].filter(Boolean).join("/"), ano: x.ano, ja: x.ja, fase: (by.size * 0.6180339) % 1 }));
        o.n++; if (!o.gente.has(x.pid)) { o.gente.add(x.pid); o.nomes.push(x.nome); }
      }
    }
    const f = [...by.values()].map(({ gente, ...r }) => ({ ...r, nomes: [...r.nomes].sort((a, b) => a.localeCompare(b, "pt-BR")) }));
    const pm = new Map<string, Palco>(); for (const x of f) { const o = pm.get(x.cid); if (o) { o.hosp++; o.n += x.n; } else pm.set(x.cid, { cid: x.cid, p: x.from, cong: x.cong, lugar: x.lugarC, ano: x.ano, ja: x.ja, hosp: 1, n: x.n }); }
    return { f, palcos: [...pm.values()], tema };
  }, [modo, lo.ready, lo.linksBy, lo.fam?.id, talks, ci, ls.people, hosp, cidade, focoK]); // eslint-disable-line react-hooks/exhaustive-deps
  const fMax = Math.max(1, ...fios.f.map((x) => x.n));
  // por cima do mapa, discretos: editais abertos da linha (por cidade) e congressos da área nos próximos 12 meses (por cidade)
  const pinos = useMemo(() => {
    const hoje = today(), em12 = new Date(Date.parse(hoje) + 365 * 864e5).toISOString().slice(0, 10), ed = new Map<string, Pino>(), cg = new Map<string, Pino>();
    for (const b of lo.buys) if (b.uf && isBid(b)) {
      const p = ondeFica(b.city, b.uf); if (!p) continue; const k = `${normTxt(b.city || "")}|${b.uf}`, o = ed.get(k) || { k, p, lugar: [b.city, b.uf].filter(Boolean).join("/"), n: 0, itens: [] }; o.n++;
      const dias = b.closes_at ? Math.max(0, Math.ceil((Date.parse(b.closes_at) - Date.parse(hoje + "T00:00:00")) / 864e5)) : null;
      o.itens.push({ t: b.orgao_name || b.unit_name || "Órgão público", s: dias == null ? "prazo correndo" : dias === 0 ? "prazo termina hoje" : `prazo em ${dias} ${dias === 1 ? "dia" : "dias"}`, d: b.closes_at || "9" }); ed.set(k, o);
    }
    for (const c of ls.congresses) if (c.state && c.status !== "descartado" && (c.start_date || "") >= hoje && (c.start_date || "") <= em12) {
      const p = ondeFica(c.city, c.state); if (!p) continue; const k = `${normTxt(c.city || "")}|${c.state}`, o = cg.get(k) || { k, p, lugar: [c.city, c.state].filter(Boolean).join("/"), n: 0, itens: [] }; o.n++;
      o.itens.push({ t: c.name, s: new Date(c.start_date + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }), d: c.start_date || "" }); o.go = o.n === 1 ? c.id : undefined; cg.set(k, o);
    }
    for (const o of [...ed.values(), ...cg.values()]) o.itens.sort((a, b) => a.d.localeCompare(b.d)); // o mais próximo primeiro
    return { ed: [...ed.values()].filter((x) => naArea(x.k.split("|")[1])), cg: [...cg.values()].filter((x) => naArea(x.k.split("|")[1])) };
  }, [lo.buys, ls.congresses, cidade, focoK, destaque]); // eslint-disable-line react-hooks/exhaustive-deps
  // linha do tempo: 24 meses do SUS por estado; mês que o DATASUS ainda não publicou para um estado fica sem cor, nunca zero
  const tempo = useMemo(() => {
    if (!meses?.comps.length) return null;
    const c = meses.comps, tot = c.map((m) => Object.keys(UF_NAMES).reduce((a, u) => a + (meses.gap.get(u)?.includes(m) ? 0 : meses.v.get(`${u}|${m}`) || 0), 0));
    let mx = 1; for (const m of c) for (const u of Object.keys(UF_NAMES)) if (!meses.gap.get(u)?.includes(m)) mx = Math.max(mx, meses.v.get(`${u}|${m}`) || 0);
    return { c, tot, mx, tMax: Math.max(1, ...tot) };
  }, [meses]);
  const mesC = mes != null && tempo ? tempo.c[mes] : null;
  const vMes = (u: string) => (mesC && !meses!.gap.get(u)?.includes(mesC) ? meses!.v.get(`${u}|${mesC}`) || 0 : null);

  // ── vista ──
  const enquadra = (ufs: string[], ms = 900, extra: Partial<MapViewState> = {}, dz = 0) => {
    const el = box.current; if (!el || !el.clientWidth) return;
    const v = new WebMercatorViewport({ width: el.clientWidth, height: el.clientHeight }), pad = Math.min(el.clientWidth, el.clientHeight) * (ufs.length ? 0.14 : 0.06);
    let f: { longitude: number; latitude: number; zoom: number };
    try { f = v.fitBounds(BOUNDS_OF(ufs), { padding: { top: Math.min(pad + 48, el.clientHeight / 4), bottom: Math.min(pad + 70, el.clientHeight / 4), left: Math.min(pad, el.clientWidth / 5), right: Math.min(pad, el.clientWidth / 5) } }); } catch { return; }
    if (!ufs.length) minZ.current = f.zoom - 0.7;
    const inclina = (extra.pitch ?? vs.current.pitch) > 20;
    voa({ longitude: f.longitude, latitude: f.latitude, zoom: Math.max(minZ.current, f.zoom + (inclina ? 0.35 : 0) + dz), pitch: vs.current.pitch, bearing: vs.current.bearing, ...extra }, ms);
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
  const elev = (u: string) => { if (mesC) { const m = vMes(u); return m ? Math.sqrt(Math.min(1, m / tempo!.mx)) * 420000 : 0; } const v = val(u); if (v == null || v === 0) return 0; return Math.sqrt(Math.min(1, Math.abs(v) / max)) * 420000; };
  const corUF = (u: string): C4 => { if (mesC) { const m = vMes(u); return m == null ? VAZIO : corMes(m, tempo!.mx); } return opaca(color(val(u))); };
  const ed3 = d3 && modo === "estados";
  const camadas = (t: number) => {
    const pulso = (fase: number) => (calmo ? 0.5 : (((t / 1600 + fase) % 1) + 1) % 1);
    const est = new PolygonLayer<UfPoly>({
      id: "estados", data: POLYS, getPolygon: (d) => d.rings as any, pickable: true, autoHighlight: !d3, highlightColor: [16, 32, 58, 26],
      extruded: true, wireframe: false, getElevation: (d) => (modo === "estados" ? elev(d.u) : 0), elevationScale: ed3 ? 1 : 0,
      getFillColor: (d) => { if (modo !== "estados") return naArea(d.u) ? [236, 241, 246, 255] : [244, 247, 250, 255]; const c = corUF(d.u); return !naArea(d.u) ? VAZIO : (hov === d.u && d3) || destaque === d.u ? mistura(c, TINTA, destaque === d.u ? 0.18 : 0.12) : destaque ? mistura(c, [244, 247, 250, 255], 0.55) : c; },
      material: d3 ? { ambient: 0.5, diffuse: 0.62, shininess: 24, specularColor: [40, 46, 54] } : false, // em 2D a cor é exata, sem luz
      updateTriggers: { getFillColor: [modo, layer, max, focoK, hov, d3, diverging, mesC, destaque], getElevation: [modo, layer, max, mesC] },
      transitions: calmo ? {} : { elevationScale: { duration: 900 }, getFillColor: mesC ? 420 : 500, getElevation: mesC ? 520 : 700 },
    });
    const bordas = new PathLayer<UfPoly>({ id: "bordas", data: POLYS, getPath: (d) => d.rings[0] as any, getColor: [255, 255, 255, 255], widthUnits: "pixels", getWidth: 0.7, widthMinPixels: 0.5, jointRounded: true, visible: !ed3 });
    const alvoMarca = destaque ? [destaque] : sel ? [sel] : foco || [];
    const marca = new PathLayer<UfPoly>({ id: "marca", data: POLYS.filter((p) => alvoMarca.includes(p.u)), getPath: (d) => (ed3 ? d.rings[0].map(([x, y]) => [x, y, elev(d.u) + 600]) : d.rings[0]) as any, getColor: destaque || sel ? [16, 32, 58, 230] : [30, 168, 224, 200], widthUnits: "pixels", getWidth: destaque || sel ? 1.2 : 0.9, jointRounded: true, updateTriggers: { getColor: [focoK, destaque], getPath: [ed3, mesC, layer] } });
    const L: any[] = [est, bordas, marca];
    if (modo === "estados" && !mesC && !destaque) {
      // editais abertos: ponto azul-noite com um anel que respira; congressos que vêm: anel roxo fino
      L.push(new ScatterplotLayer<Pino>({ id: "ed-halo", data: pinos.ed, getPosition: (d) => d.p, radiusUnits: "pixels", getRadius: (d) => (4 + Math.min(5, Math.sqrt(d.n) * 1.6)) * (1 + 0.9 * pulso(d.n * 0.37)), getFillColor: [0, 0, 0, 0], stroked: true, getLineColor: (d) => alfa(TINTA, Math.round(120 * (1 - pulso(d.n * 0.37)))), lineWidthUnits: "pixels", getLineWidth: 0.8, updateTriggers: { getRadius: t, getLineColor: t } }));
      L.push(new ScatterplotLayer<Pino>({ id: "editais", data: pinos.ed, getPosition: (d) => d.p, radiusUnits: "pixels", getRadius: (d) => 2.4 + Math.min(3, Math.sqrt(d.n)), getFillColor: TINTA, stroked: true, getLineColor: [255, 255, 255, 255], lineWidthUnits: "pixels", getLineWidth: 1, pickable: true, autoHighlight: true, highlightColor: [30, 168, 224, 255] }));
      L.push(new ScatterplotLayer<Pino>({ id: "congs", data: pinos.cg, getPosition: (d) => d.p, radiusUnits: "pixels", getRadius: (d) => 4.5 + Math.min(5, Math.sqrt(d.n) * 1.5), getFillColor: [255, 255, 255, 200], stroked: true, getLineColor: ROXO, lineWidthUnits: "pixels", getLineWidth: 1, pickable: true, autoHighlight: true, highlightColor: [139, 108, 240, 120] }));
    }
    if (modo === "hospitais") {
      if (d3) L.push(new ColumnLayer<Hosp>({ id: "hosp-col", data: vis, getPosition: (d) => d.p, diskResolution: 18, radius: 3800, extruded: true, pickable: true, autoHighlight: true, highlightColor: [16, 32, 58, 90],
        getElevation: (d) => Math.sqrt(d.q12 / hMax) * 520000, getFillColor: (d) => (d.growth != null && d.growth >= 0.15 ? AGUA : d.growth != null && d.growth <= -0.15 ? LARANJA : ROXO),
        material: { ambient: 0.6, diffuse: 0.6, shininess: 40, specularColor: [80, 80, 90] }, transitions: calmo ? {} : { getElevation: { duration: 900, enter: () => [0] } } }));
      else L.push(new ScatterplotLayer<Hosp>({ id: "hosp", data: vis, getPosition: (d) => d.p, radiusUnits: "pixels", getRadius: (d) => 1.4 + Math.sqrt(d.q12 / hMax) * 10, pickable: true, autoHighlight: true, highlightColor: [16, 32, 58, 110],
        getFillColor: (d) => alfa(d.growth != null && d.growth >= 0.15 ? AGUA : d.growth != null && d.growth <= -0.15 ? LARANJA : ROXO, 120), stroked: true, getLineColor: [255, 255, 255, 200], lineWidthUnits: "pixels", getLineWidth: 0.6,
        transitions: calmo ? {} : { getRadius: { duration: 600, enter: () => [0] } } }));
    }
    if (modo === "hex") L.push(new ColumnLayer<(typeof hex.l)[number]>({ id: "hex", data: hex.l, getPosition: (d) => d.c, diskResolution: 6, radius: 45000 * 0.78, angle: 90, extruded: true, pickable: true, autoHighlight: true, highlightColor: [255, 255, 255, 90],
      getElevation: (d) => Math.pow(d.v / hex.mx, 0.75) * 720000, elevationScale: d3 ? 1 : 0, getFillColor: (d) => { const k = Math.sqrt(d.v / hex.mx); return k < 0.5 ? mistura([222, 230, 239, 255], PISCINA, k * 2) : mistura(PISCINA, ROXO, (k - 0.5) * 2); },
      material: { ambient: 0.72, diffuse: 0.42, shininess: 12, specularColor: [30, 30, 36] }, updateTriggers: { getElevation: hex.mx }, transitions: calmo ? {} : { elevationScale: { duration: 900 }, getElevation: 600 } }));
    if (modo === "conexoes") {
      const aceso = (d: Fio) => !foc || d.cid === foc || d.cnes === foc;
      L.push(new ArcLayer<Fio>({ id: "fios", data: fios.f, getSourcePosition: (d) => d.from, getTargetPosition: (d) => d.to, getSourceColor: (d) => alfa(ROXO, aceso(d) ? (foc ? 240 : 110) : 14), getTargetColor: (d) => alfa(PISCINA, aceso(d) ? (foc ? 240 : 110) : 14), updateTriggers: { getSourceColor: foc, getTargetColor: foc },
        getWidth: (d) => 0.6 + Math.sqrt(d.n / fMax) * 1.4, widthUnits: "pixels", widthMinPixels: 0.5, getHeight: ARCO, pickable: true, autoHighlight: true, highlightColor: [16, 32, 58, 220], greatCircle: false,
        transitions: calmo ? {} : { getWidth: { duration: 700, enter: () => [0] } } }));
      // o pulso de luz: um ponto que corre pelo fio do congresso ao hospital (com um rastro curto)
      if (!calmo) {
        const lat = vs.current.latitude, ativos = fios.f.filter(aceso);
        L.push(new ScatterplotLayer<Fio>({ id: "pulso-r", data: ativos, getPosition: (d) => noArco(d.from, d.to, Math.max(0, pulso(d.fase) - 0.035), lat), radiusUnits: "pixels", getRadius: 1.4, getFillColor: alfa(ROXO, 90), updateTriggers: { getPosition: [t, lat] } }));
        L.push(new ScatterplotLayer<Fio>({ id: "pulso", data: ativos, getPosition: (d) => noArco(d.from, d.to, pulso(d.fase), lat), radiusUnits: "pixels", getRadius: 2, getFillColor: [255, 255, 255, 245], stroked: true, getLineColor: alfa(ROXO, 200), lineWidthUnits: "pixels", getLineWidth: 0.8, updateTriggers: { getPosition: [t, lat] } }));
      }
      L.push(new ScatterplotLayer<Hosp>({ id: "fio-h", data: vis.filter((h) => fios.f.some((x) => x.cnes === h.cnes)), getPosition: (d) => d.p, radiusUnits: "pixels", getRadius: 2.2, getFillColor: alfa(PISCINA, 235), stroked: false, pickable: true, autoHighlight: true, highlightColor: [16, 32, 58, 160] }));
      L.push(new ScatterplotLayer<Palco>({ id: "palcos", data: fios.palcos, getPosition: (d) => d.p, radiusUnits: "pixels", getRadius: (d) => 4 + Math.min(6, Math.sqrt(d.hosp) * 1.4), getFillColor: [255, 255, 255, 235], stroked: true, getLineColor: ROXO, lineWidthUnits: "pixels", getLineWidth: 1, pickable: true, autoHighlight: true, highlightColor: [139, 108, 240, 90] }));
    }
    const rot = Object.entries(CENTRO).filter(([u]) => (zb >= 4.5 || !PEQ.has(u) || u === sel || u === destaque) && (!(sel || foco?.length) || naArea(u)));
    L.push(new TextLayer<[string, [number, number]]>({ id: "siglas", data: rot, getPosition: ([u, p]) => [p[0], p[1], ed3 ? elev(u) + 9000 : 0], getText: ([u]) => u, getSize: zb >= 5.5 ? 13 : 11.5, sizeUnits: "pixels",
      getColor: ([u]) => { if (modo !== "estados") return [70, 86, 110, 200]; const v = mesC ? vMes(u) : val(u), mx = mesC ? tempo!.mx : max; return !diverging && v != null && v > 0 && Math.sqrt(v / mx) > 0.62 ? [255, 255, 255, 240] : [40, 56, 82, 220]; },
      fontFamily: "Inter, system-ui, -apple-system, sans-serif", fontWeight: 600, characterSet: "ABCDEFGHIJKLMNOPQRSTUVWXYZ", billboard: true, parameters: { depthCompare: "always" } as any,
      updateTriggers: { getColor: [modo, layer, max, diverging, mesC], getPosition: [d3, modo, layer, max, mesC], getSize: zb } }));
    return L;
  };

  // ── ficha ao passar ──
  const rows = (l: Linha[]) => l.map((x, i) => <span key={i} className={x.v ? "" : "s"}>{x.k}{x.v ? <em>{x.v}</em> : null}</span>);
  const nomes = (l: string[]) => (l.length <= 3 ? l.join(", ").replace(/, ([^,]*)$/, " e $1") : `${l.slice(0, 3).join(", ")} e mais ${l.length - 3}`);
  const ed = (ano: string, ja: boolean) => (ja ? `edição de ${ano}` : `programação de ${ano}`);
  const lista = (o: Pino) => <>{o.itens.slice(0, 3).map((x, j) => <span key={j} className="h">{x.t}<small>{x.s}</small></span>)}{o.n > 3 ? <span className="s">e mais {o.n - 3}</span> : null}</>;
  const hover = (i: PickingInfo) => {
    const o: any = i.object, id = i.layer?.id;
    setHov(id === "estados" && o ? o.u : null); setFoc(o && id === "palcos" ? o.cid : o && id === "fio-h" ? o.cnes : null);
    if (!o || !id) { setTip(null); return; }
    let el: React.ReactNode = null;
    if (id === "estados") el = mesC ? <><b>{UF_NAMES[o.u] || o.u}</b>{vMes(o.u) == null ? <span className="s">{compLabel(mesC)}: mês ainda não publicado pelo DATASUS para este estado</span> : rows([{ k: `${lo.fam?.proc} pelo SUS em ${compLabel(mesC)}`, v: fmtN(vMes(o.u)!) }])}</> : <><b>{UF_NAMES[o.u] || o.u}</b>{rows(ficha ? ficha(o.u) : [{ k: layer, v: show(val(o.u)) }])}</>;
    else if (id === "hosp" || id === "hosp-col" || id === "fio-h") el = <><b>{o.name}</b>{rows([{ k: [o.city, o.uf].filter(Boolean).join("/"), v: "" }, { k: `${lo.fam?.proc} pelo SUS em 12 meses`, v: fmtN(o.q12) }, ...(o.qprev ? [{ k: "nos 12 meses anteriores", v: fmtN(o.qprev) }] : []), { k: "Toque para abrir o hospital", v: "" }])}</>;
    else if (id === "hex") el = <><b>{o.n === 1 ? "1 hospital nesta área" : `${fmtN(o.n)} hospitais nesta área`}</b>{rows([{ k: `${lo.fam?.proc} pelo SUS em 12 meses, somados`, v: fmtN(o.v) }, { k: o.n === 1 ? o.top.name : `O de maior volume: ${o.top.name}`, v: o.n === 1 ? "" : fmtN(o.top.q12) }, { k: "Toque para abrir o hospital de maior volume", v: "" }])}</>;
    else if (id === "fios") el = <><b>{o.cong}</b><span className="s"><Tm>{ed(o.ano, o.ja)}</Tm>{o.lugarC ? ` · ${o.lugarC}` : ""}</span><span>{o.n === 1 ? "1 aula" : `${fmtN(o.n)} aulas`} {fios.tema ? "da sua linha" : ""}, de quem atende em</span><span className="h">{o.hosp}<small>{o.lugarH}</small></span><span className="s">{nomes(o.nomes)}</span></>;
    else if (id === "palcos") el = <><b>{o.cong}</b><span className="s"><Tm>{ed(o.ano, o.ja)}</Tm>{o.lugar ? ` · ${o.lugar}` : ""}</span>{rows([{ k: fios.tema ? "aulas da sua linha" : "aulas", v: fmtN(o.n) }, { k: "hospitais de onde vieram os médicos", v: fmtN(o.hosp) }, { k: "Toque para abrir o congresso", v: "" }])}</>;
    else if (id === "editais") el = <><b>{o.n === 1 ? "1 edital aberto com itens da linha" : `${fmtN(o.n)} editais abertos com itens da linha`}</b><span className="s">{o.lugar}</span>{lista(o)}<span className="s">Toque para ver em Compras públicas</span></>;
    else if (id === "congs") el = <><b>{o.n === 1 ? "Congresso nos próximos 12 meses" : `${fmtN(o.n)} congressos nos próximos 12 meses`}</b><span className="s">{o.lugar}</span>{lista(o)}{o.go ? <span className="s">Toque para abrir o congresso</span> : null}</>;
    const r = box.current?.getBoundingClientRect(), w = r?.width || 800, h = r?.height || 600;
    setTip({ x: Math.min(i.x + 16, w - 330), y: i.y > h - 230 ? Math.max(10, i.y - 230) : i.y + 16, el });
  };
  const clique = (i: PickingInfo) => {
    const o: any = i.object, id = i.layer?.id; if (!o) return;
    if (tour != null) { setTour(null); return; }
    if (cheia && id !== "estados") setCheia(false); // abrir outra tela: volta ao tamanho da página antes
    if (id === "estados") onPick(o.u);
    else if (id === "hosp" || id === "hosp-col" || id === "fio-h") onHosp(o.cnes);
    else if (id === "hex") onHosp(o.top.cnes);
    else if (id === "fios") onHosp(o.cnes);
    else if (id === "palcos") onCong(o.cid);
    else if (id === "editais") onCompras?.();
    else if (id === "congs" && o.go) onCong(o.go);
  };

  // ── ciclo do deck ──
  const ult = useRef({ hover, clique, camadas }); ult.current = { hover, clique, camadas };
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
    let primeira = true;
    const ro = new ResizeObserver(() => { if (primeira && box.current?.clientWidth) { primeira = false; enquadra(sel ? [sel] : foco || [], 0); } }); if (box.current) ro.observe(box.current);
    return () => { ro.disconnect(); d.finalize(); deck.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tour == null) enquadra(sel ? [sel] : foco || []); }, [focoK]); // eslint-disable-line react-hooks/exhaustive-deps
  // o que se mexe (o pulso dos fios, o anel dos editais) anda num laço só, fora do React; parado, desenha uma vez a cada mudança
  const anima = !calmo && ((modo === "conexoes" && fios.f.length > 0) || (modo === "estados" && !mesC && !destaque && pinos.ed.length > 0));
  useEffect(() => {
    if (!anima) { deck.current?.setProps({ layers: camadas(performance.now() - t0.current) }); return; }
    let q = 0, ant = 0; const passo = (t: number) => { q = requestAnimationFrame(passo); if (t - ant < 30) return; ant = t; deck.current?.setProps({ layers: ult.current.camadas(t - t0.current) }); };
    q = requestAnimationFrame(passo); return () => cancelAnimationFrame(q);
  });
  const d3vai = (on: boolean) => { if (on === d3) return; setD3(on); voa({ pitch: on ? 50 : 0, bearing: on ? -14 : 0, zoom: Math.max(minZ.current, vs.current.zoom + (on ? 0.4 : -0.4)) }, 1000); };
  const zoomPor = (dz: number) => voa({ zoom: Math.max(minZ.current, Math.min(11.5, vs.current.zoom + dz)) }, 360);
  const reto = () => { if (d3) d3vai(false); else voa({ pitch: 0, bearing: 0 }, 700); };

  // ── linha do tempo: play anda um mês a cada 0,9 s; no último, para ──
  useEffect(() => {
    if (!toca || !tempo) return;
    const id = setInterval(() => setMes((m) => { const n = m == null ? 0 : m + 1; if (n >= tempo.c.length - 1) { setToca(false); return tempo.c.length - 1; } return n; }), calmo ? 1400 : 900);
    return () => clearInterval(id);
  }, [toca, tempo, calmo]);
  const play = () => { if (modo !== "estados") setModo("estados"); setTour(null); if (toca) { setToca(false); return; } if (mes == null || mes >= (tempo?.c.length || 1) - 1) setMes(0); setToca(true); if (!d3) d3vai(true); };
  const doze = () => { setToca(false); setMes(null); };

  // ── Mostre-me: a câmera visita cada descoberta; anda sozinha a cada 6,5 s e para enquanto o mouse está no cartão ──
  useEffect(() => {
    if (tour == null) return; const p = paradas[tour]; if (!p) { setTour(null); return; }
    if (!pausa) { setModo("estados"); setMes(null); setToca(false); setTip(null); enquadra([p.u], 1400, { pitch: 44, bearing: tour % 2 ? 10 : -12 }, -1.25); } // o estado com o entorno: o volume ao lado dos vizinhos
    if (pausa) return;
    const id = setTimeout(() => setTour((i) => (i == null ? null : i + 1 < paradas.length ? i + 1 : null)), 6500); return () => clearTimeout(id);
  }, [tour, pausa]); // eslint-disable-line react-hooks/exhaustive-deps
  const comeca = () => { d3Antes.current = d3; setD3(true); setPausa(false); setTour(0); };
  const fim = useRef(false);
  useEffect(() => { if (tour != null) { fim.current = true; return; } if (!fim.current) return; fim.current = false; setD3(d3Antes.current); enquadra(sel ? [sel] : foco || [], 1200, { pitch: d3Antes.current ? 50 : 0, bearing: d3Antes.current ? -14 : 0 }); }, [tour]); // eslint-disable-line react-hooks/exhaustive-deps

  // Esc: sai do passeio, depois da tela inteira
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key !== "Escape") return; if (tour != null) setTour(null); else if (cheia) setCheia(false); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [tour, cheia]);
  const pri = useRef(true);
  useEffect(() => { if (pri.current) { pri.current = false; return; } const id = setTimeout(() => enquadra(sel ? [sel] : foco || [], 700), 60); return () => clearTimeout(id); }, [cheia]); // eslint-disable-line react-hooks/exhaustive-deps

  const MODOS: [Modo, string][] = [["estados", "Estados"], ["hospitais", "Hospitais"], ["hex", "Concentração"], ["conexoes", "Conexões"]];
  const proc = lo.fam?.proc ? `${lo.fam.proc.charAt(0).toUpperCase()}${lo.fam.proc.slice(1)}` : "Procedimentos";
  const leg = modo === "estados"
    ? mesC ? <><span className="m3-lt"><b>{proc} pelo SUS em {compLabel(mesC)}</b><small>a mesma escala em todos os meses{d3 ? "; altura = volume do mês" : ""}</small></span><span className="m3-ramp"><i /><span><small>menor</small><small>maior</small></span></span></>
      : <><span className="m3-lt"><b>{layer}</b>{periodo ? <small>{periodo}</small> : null}</span><span className="m3-ramp"><i className={diverging ? "dv" : ""} /><span><small>{diverging ? "queda" : "menor"}</small><small>{diverging ? "alta" : "maior"}</small></span></span>{pinos.ed.length || pinos.cg.length ? <span className="m3-key">{pinos.ed.length ? <><i className="e" />edital aberto</> : null}{pinos.cg.length ? <><i className="o" />congresso nos próximos 12 meses</> : null}</span> : null}</>
    : modo === "hospitais" ? <><span className="m3-lt"><b>{fmtN(vis.length)} hospitais com {lo.fam?.proc} pelo SUS</b><small>{d3 ? "altura" : "tamanho"} = volume em 12 meses</small></span><span className="m3-key"><i style={{ background: "#1FC8B0" }} />cresceu 15% ou mais<i style={{ background: "#F59A4A" }} />caiu 15% ou mais<i style={{ background: "#8B6CF0" }} />estável</span></>
    : modo === "hex" ? <><span className="m3-lt"><b>Onde o volume se concentra</b><small>cada hexágono soma os hospitais de uma área de cerca de 90 km{d3 ? "; altura = volume" : ""}</small></span><span className="m3-ramp"><i className="hx" /><span><small>menor</small><small>maior</small></span></span></>
    : <><span className="m3-lt"><b>Do palco ao hospital</b><small>{fios.f.length ? `${fmtN(fios.f.length)} fios: aulas ${fios.tema ? "da sua linha " : ""}nos congressos dos últimos 24 meses, até o hospital onde o médico atende` : "Cruzando as aulas com os hospitais…"}</small></span><span className="m3-key"><i className="o" />congresso<i style={{ background: "#1EA8E0" }} />hospital</span></>;
  const par = tour != null ? paradas[tour] : null;
  const mapa = (
    <div className={`m3 ${d3 ? "d3" : ""} ${cheia ? "cheia" : ""} ${par ? "tour" : ""}`} ref={box} onMouseLeave={() => { setTip(null); setHov(null); setFoc(null); }}>
      <canvas ref={cv} className="m3-cv" aria-label={`Mapa ${sel ? `de ${UF_NAMES[sel]}` : "do Brasil"}: ${modo === "estados" ? layer : MODOS.find((x) => x[0] === modo)?.[1]}`} role="img" />
      <div className="m3-top">
        <div className="m3-seg" role="tablist" aria-label="O que o mapa mostra">{MODOS.map(([k, l]) => <button key={k} role="tab" aria-selected={modo === k} className={modo === k ? "on" : ""} onClick={() => { setModo(k); setTip(null); setTour(null); if (k !== "estados") doze(); if ((k === "hex" || k === "conexoes") && !d3) d3vai(true); }}>{l}</button>)}</div>
        <div className="m3-seg dim" role="group" aria-label="Perspectiva"><button className={!d3 ? "on" : ""} onClick={() => d3vai(false)} aria-pressed={!d3}>2D</button><button className={d3 ? "on" : ""} onClick={() => d3vai(true)} aria-pressed={d3}>3D</button></div>
        {paradas.length ? <button className={`m3-show ${par ? "on" : ""}`} onClick={() => (par ? setTour(null) : comeca())}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.8v10.4L13 8z" fill="currentColor" /></svg>{par ? "Encerrar" : "Mostre-me"}</button> : null}
      </div>
      {cheia && topo && !par ? <div className="m3-topo">{topo}</div> : null}
      <div className="m3-ctl" role="group" aria-label="Aproximar o mapa">
        <button onClick={() => setCheia(!cheia)} aria-label={cheia ? "Voltar ao tamanho da página" : "Abrir em tela inteira"} title={cheia ? "Voltar (Esc)" : "Tela inteira"} className="f"><svg viewBox="0 0 16 16" aria-hidden="true">{cheia ? <path d="M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4" /> : <path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" />}</svg></button>
        <button onClick={() => zoomPor(0.8)} aria-label="Aproximar">+</button>
        <button onClick={() => zoomPor(-0.8)} aria-label="Afastar">−</button>
        {girou ? <button onClick={reto} aria-label="Voltar o norte para cima" className="n"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 11 8H5z" fill="currentColor" /><path d="M8 14.5 5 8h6z" fill="currentColor" opacity=".3" /></svg></button> : null}
        {(sel || foco?.length) && !par ? <button className="t" onClick={() => (sel ? onPick(sel) : enquadra(foco || []))}>{sel ? "← Voltar" : "Centralizar"}</button> : null}
      </div>
      {tip && !par ? <div className="m3-tip" style={{ left: tip.x, top: tip.y }}>{tip.el}</div> : null}
      {par ? (
        <div className="m3-tour" onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)} role="dialog" aria-label="Descobertas no mapa">
          <div className="m3-tour-h"><span>{par.k}</span><small>{tour! + 1} de {paradas.length}</small></div>
          <p key={tour}>{par.t}</p>
          <div className="m3-tour-a">
            <span className="m3-dots">{paradas.map((_, i) => <i key={i} className={i === tour ? "on" : i < tour! ? "foi" : ""} />)}</span>
            <button onClick={() => setTour((i) => (i ? i - 1 : 0))} disabled={!tour}>Anterior</button>
            <button className="p" onClick={() => setTour((i) => (i != null && i + 1 < paradas.length ? i + 1 : null))}>{tour! + 1 < paradas.length ? "Próxima" : "Concluir"}</button>
            <button onClick={() => { const u = par.u; setTour(null); setCheia(false); onPick(u); }}>Ver o estado</button>
          </div>
          {!pausa && !calmo ? <i className="m3-tour-t" key={`t${tour}`} /> : null}
        </div>
      ) : null}
      {!par ? <div className={`m3-leg ${modo === "estados" && tempo ? "com-tempo" : ""}`}>{leg}</div> : null}
      {modo === "estados" && tempo && !par ? (
        <div className="m3-tempo" role="group" aria-label="Linha do tempo do SUS">
          <button className="pl" onClick={play} aria-label={toca ? "Pausar" : "Ver mês a mês"}><svg viewBox="0 0 16 16" aria-hidden="true">{toca ? <path d="M4.5 3h2.2v10H4.5zM9.3 3h2.2v10H9.3z" fill="currentColor" /> : <path d="M4.5 2.8v10.4L13 8z" fill="currentColor" />}</svg></button>
          <div className="tr">
            <svg viewBox={`0 0 ${tempo.c.length * 10} 26`} preserveAspectRatio="none" aria-hidden="true">
              <polyline points={tempo.tot.map((v, i) => `${i * 10 + 5},${24 - (v / tempo.tMax) * 20}`).join(" ")} />
            </svg>
            <div className="ms">{tempo.c.map((c, i) => <button key={c} className={i === mes ? "on" : mes != null && i < mes ? "foi" : ""} onClick={() => { setToca(false); setMes(i); if (!d3) d3vai(true); }} aria-label={compLabel(c)} title={compLabel(c)}><i /></button>)}</div>
            <div className="rt"><small>{compLabel(tempo.c[0])}</small><b>{mesC ? compLabel(mesC) : "12 meses"}</b><small>{compLabel(tempo.c[tempo.c.length - 1])}</small></div>
          </div>
          {mesC ? <button className="x" onClick={doze}>Voltar aos 12 meses</button> : <span className="dc">Mês a mês do SUS</span>}
        </div>
      ) : null}
      {!par && !cheia ? <small className="m3-dica">{toque ? "Dois dedos para mover, aproximar e girar" : "Role para aproximar · arraste para mover · botão direito para girar e inclinar"}</small> : null}
    </div>
  );
  return <div className={`m3-slot ${cheia ? "vazio" : ""}`} ref={slot}>{host ? createPortal(mapa, host) : null}</div>;
}
