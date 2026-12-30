"use client";
/**
 * Território 3 (30/12/2026). O Thiago reprovou o mapa em deck.gl ("parece dos anos 2000; o usuário fica perdido").
 * O que mudou de verdade:
 * - O mapa responde a UMA pergunta por vez (a mesma escolhida na página): volume, crescimento, hospitais que importam, palco × mercado
 *   ou qualquer outra das perguntas. Não existe mais "modo" técnico: a pergunta decide cor, pontos, fios e legenda.
 * - Um caminho só, sempre à vista: Brasil › estado › hospital (trilha no canto). Toque no estado: a câmera desce, o estado sobe e só
 *   o que é dele acende. Toque no hospital: a ficha curta abre com o que dá para fazer agora.
 * - Cena em Three.js: estados em relevo de "argila" com borda arredondada, paredes claras com sombra de contato (oclusão feita na cor),
 *   sombra suave, luz de estúdio gerada no navegador (sem baixar arquivo), chão com grão e grade quase invisíveis, países vizinhos e
 *   oceanos para situar. Halos suaves e feixes finos nos hospitais em destaque; luz correndo nos fios. Sem mapa de terceiros.
 * - Leveza: a cena para quando sai da tela ou a aba fica escondida; no celular, sombra menor e menos brilho; um dedo continua rolando a página.
 * Os números são os da página (val/ficha da lista ao lado). Sem WebGL, o mapa em SVG.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { type LO, isBid, compLabel } from "../lonora";
import type { LS } from "../store";
import { UF_NAMES, emUF } from "@/lib/intel/themes";
import { BR_PATHS, BR_CENTER } from "@/lib/intel/brMap";
import { VIZINHOS } from "@/lib/intel/vizinhos";
import { normTxt, today } from "../ui";
import { Tm } from "../Tempo";
import { Descoberta, BASE_N } from "../Selo";
import type { NoPalco } from "./Palco";
import BrazilMapSvg, { type Linha } from "./BrazilMap";
import { NF } from "../../lib/intel/nf";
import "./mapa4.css";

const fmtN = (n: number) => NF.format(Math.round(n));
const pctS = (g: number) => `${g > 0 ? "+" : g < 0 ? "−" : ""}${NF.format(Math.round(Math.abs(g) * 100))}%`;
// ── geografia: o mesmo contorno do IBGE (lib/intel/brMap.ts), de volta para longitude/latitude, e daí para a cena ──
const K0 = 0.965926, MINX = -71.46238, MINY = -5.2718, S0 = 26.423183;
const geo = (x: number, y: number): [number, number] => [(x / S0 + MINX) / K0, -(y / S0 + MINY)];
const KX = Math.cos((14 * Math.PI) / 180);
/** longitude/latitude → plano da cena (x para o leste, y para o norte; a cena usa z = −y) */
const P = (lng: number, lat: number): [number, number] => [(lng + 52) * KX, lat + 14];
type Ring = [number, number][];
type UfPoly = { u: string; rings: Ring[] };
const dentro = (p: [number, number], r: Ring) => { let o = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) o = !o; } return o; };
const POLYS: UfPoly[] = (() => {
  const out: UfPoly[] = [];
  for (const [u, d] of Object.entries(BR_PATHS)) {
    const subs: Ring[] = d.split(/M/).filter((s) => s.trim()).map((s) => [...s.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map((m) => P(...geo(+m[1], +m[2])))).filter((r) => r.length > 2);
    const buraco = subs.map((r, i) => subs.some((o, j) => j !== i && o.length > r.length && dentro(r[0], o)));
    subs.forEach((r, i) => { if (!buraco[i]) out.push({ u, rings: [r, ...subs.filter((h, j) => buraco[j] && dentro(h[0], r))] }); });
  }
  return out;
})();
const CENTRO: Record<string, [number, number]> = Object.fromEntries(Object.entries(BR_CENTER).map(([u, [x, y]]) => [u, P(...geo(x, y))]));
const CAIXA = (ufs: string[]) => { let w = 1e9, s = 1e9, e = -1e9, n = -1e9; for (const p of POLYS) if (!ufs.length || ufs.includes(p.u)) for (const [x, y] of p.rings[0]) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; } return { cx: (w + e) / 2, cy: (s + n) / 2, r: Math.max(e - w, (n - s) * 1.15) }; };
const PEQ = new Set(["DF", "SE", "AL", "RN", "PB", "ES", "RJ", "SC", "PE"]);
const ROTULOS: [string, number, number, string][] = [["Venezuela", -66, 7.2, "p"], ["Colômbia", -73.5, 3.5, "p"], ["Peru", -75.5, -9.5, "p"], ["Bolívia", -64.5, -16.8, "p"], ["Paraguai", -58.3, -23.2, "p"], ["Argentina", -64, -31, "p"], ["Uruguai", -56, -32.9, "p"], ["Guiana", -59, 5.2, "p"], ["Suriname", -55.9, 4.2, "p"], ["Oceano Atlântico", -33.5, -12, "o"], ["Oceano Pacífico", -80, -21, "o"]];

// ── cores: gelo → azul-noite (volume), água × laranja (crescimento); o resto da paleta da Lonora ──
const C = (h: string) => new THREE.Color(h);
const GELO = C("#EDF2F7"), NOITE = C("#0F4C7A"), MEIO = C("#5FA8D3"), AGUA = C("#1FC8B0"), LARANJA = C("#F59A4A"), ROXO = C("#8B6CF0"), PISCINA = C("#1EA8E0"), PAREDE = C("#F7F9FB"), PAPEL = C("#E9EEF3");
const rampa = (t: number) => { t = Math.max(0, Math.min(1, t)); return t < 0.55 ? GELO.clone().lerp(MEIO, t / 0.55) : MEIO.clone().lerp(NOITE, (t - 0.55) / 0.45); };
const dupla = (g: number, mx: number) => { const t = Math.min(1, Math.abs(g) / (mx || 1)); return GELO.clone().lerp(g >= 0 ? AGUA : LARANJA, 0.18 + 0.72 * t); };
const css = (c: THREE.Color) => `#${c.getHexString()}`;

// texturas feitas no navegador: grão do papel com grade quase invisível, ponto macio do halo e degradê do feixe
const textura = (w: number, h: number, pinta: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = w; c.height = h; pinta(c.getContext("2d")!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const chao = () => { const t = textura(512, 512, (g) => { g.fillStyle = "#EEF2F6"; g.fillRect(0, 0, 512, 512); const d = g.getImageData(0, 0, 512, 512); for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - 0.5) * 7; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0); g.strokeStyle = "rgba(40,70,110,.07)"; g.lineWidth = 1; for (let k = 0; k <= 512; k += 128) { g.beginPath(); g.moveTo(k + 0.5, 0); g.lineTo(k + 0.5, 512); g.stroke(); g.beginPath(); g.moveTo(0, k + 0.5); g.lineTo(512, k + 0.5); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 14); t.anisotropy = 4; return t; };
const halo = () => textura(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.55)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const anel = () => textura(128, 128, (g) => { g.strokeStyle = "rgba(255,255,255,1)"; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.stroke(); });
const feixe = () => textura(4, 128, (g) => { const r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, "rgba(255,255,255,0)"); r.addColorStop(1, "rgba(255,255,255,1)"); g.fillStyle = r; g.fillRect(0, 0, 4, 128); });

// ── tipos ──
export type Parada = { u: string; k: string; t: React.ReactNode };
export type Meses = { comps: string[]; v: Map<string, number>; gap: Map<string, string[]> };
type Q = "vol" | "cresc" | "hosp" | "palco" | string;
type Hosp = { cnes: string; name: string; city: string | null; uf: string | null; q12: number; qprev: number; growth: number | null; x: number; y: number };
type Fio = { k: string; cnes: string; cid: string; a: [number, number]; b: [number, number]; n: number; nomes: string[]; hosp: string; cong: string; ano: string; ja: boolean; ufC: string | null; ufH: string | null };
type Palco = { cid: string; p: [number, number]; cong: string; lugar: string; ano: string; ja: boolean; hosp: number; n: number; uf: string | null };
type Props = {
  ls: LS; lo: LO; q: Q; val: (u: string) => number | null; show: (x: number | null) => string; max: number; diverging: boolean; layer: string; periodo?: string; ficha?: (u: string) => Linha[];
  sel?: string; foco?: string[]; onPick: (u: string) => void; onHosp: (cnes: string) => void; onCong: (id: string) => void; onCompras?: () => void;
  palco?: NoPalco[]; paradas?: Parada[]; meses?: Meses; topo?: React.ReactNode;
  /** só para o SVG de reserva */ color?: (x: number | null) => string; talks?: any[]; ci?: any[];
};
const temGL = () => { try { const c = document.createElement("canvas"); return !!c.getContext("webgl2"); } catch { return false; } };
export default function BrazilMap3(props: Props) {
  const [gl] = useState(() => (typeof window === "undefined" ? true : temGL()));
  if (!gl) return <BrazilMapSvg {...(props as any)} color={props.color || (() => "#fff")} />;
  return <Cena {...props} />;
}

const D = 0.42, BT = 0.05; // altura da placa do estado e da borda arredondada

function Cena({ ls, lo, q, val, show, max, diverging, layer, periodo, ficha, sel, foco, onPick, onHosp, onCong, onCompras, palco, paradas = [], meses, topo }: Props) {
  const box = useRef<HTMLDivElement>(null), cvRef = useRef<HTMLCanvasElement>(null), slot = useRef<HTMLDivElement>(null), rot = useRef<HTMLDivElement>(null);
  const [cheia, setCheia] = useState(false), [hc, setHc] = useState<string | null>(null), [tip, setTip] = useState<{ x: number; y: number; t: React.ReactNode } | null>(null);
  const [colunas, setColunas] = useState(false), [mes, setMes] = useState<number | null>(null), [toca, setToca] = useState(false), [tour, setTour] = useState<number | null>(null), [pausa, setPausa] = useState(false);
  const [dica, setDica] = useState(false), [pronta, setPronta] = useState(false), [cima, setCima] = useState(false);
  const calmo = typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const toque = typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const destaque = tour != null ? paradas[tour]?.u : undefined;
  const alvoUF = destaque || sel;
  const naArea = (u?: string | null) => (alvoUF ? u === alvoUF : foco?.length ? !!u && foco.includes(u) : true);
  const focoK = `${alvoUF || ""}|${(foco || []).join()}`;
  // a mesma caixa do mapa muda de lugar entre a página e a tela inteira: a cena não recomeça
  const [host] = useState(() => (typeof document === "undefined" ? null : Object.assign(document.createElement("div"), { className: "m4-host" })));
  useLayoutEffect(() => { if (!host) return; const alvo = cheia ? document.body : slot.current; if (alvo && host.parentElement !== alvo) alvo.appendChild(host); document.documentElement.classList.toggle("m4-cheia-on", cheia); return () => document.documentElement.classList.remove("m4-cheia-on"); }, [cheia, host]);
  useEffect(() => () => { host?.remove(); }, [host]);
  useEffect(() => { try { if (!localStorage.getItem("lonora.mapa.dica")) setDica(true); } catch { /* sem armazenamento: sem dica */ } }, []);
  const tirarDica = () => { if (!dica) return; setDica(false); try { localStorage.setItem("lonora.mapa.dica", "1"); } catch { /* ok */ } };

  // ── dados da pergunta ──
  const hosp = useMemo<Hosp[]>(() => lo.hospitals.filter((h) => h.q12 > 0 && h.est?.raw?.lat && h.est?.raw?.lng).map((h) => { const [x, y] = P(Number(h.est!.raw!.lng), Number(h.est!.raw!.lat)); return { cnes: h.cnes, name: h.name, city: h.city, uf: h.uf, q12: h.q12, qprev: h.qprev, growth: h.growth, x, y }; }).sort((a, b) => b.q12 - a.q12), [lo.hospitals]);
  const hMax = useMemo(() => Math.max(1, ...hosp.map((h) => h.q12)), [hosp]);
  const abertos = useMemo(() => { const m = new Map<string, number>(); for (const h of lo.hospitals) { const n = lo.buysOf(h).filter(isBid).length; if (n) m.set(h.cnes, n); } return m; }, [lo]);
  const cidade = useMemo(() => { const m = new Map<string, [number, number, number]>(); for (const h of hosp) { const k = `${normTxt(h.city || "")}|${h.uf}`, o = m.get(k) || [0, 0, 0]; o[0] += h.x; o[1] += h.y; o[2]++; m.set(k, o); } return m; }, [hosp]);
  const ondeFica = (city?: string | null, uf?: string | null): [number, number] | undefined => { const c = cidade.get(`${normTxt(city || "")}|${uf}`); return c ? [c[0] / c[2], c[1] / c[2]] : uf ? CENTRO[uf] : undefined; };
  // palco × mercado: fio do congresso ao hospital onde atende quem deu aula da linha (dado da página, noPalco)
  const rede = useMemo(() => {
    if (!palco?.length) return { f: [] as Fio[], palcos: [] as Palco[], tema: true };
    const tema = palco.some((h) => h.falas.some((x) => x.tema)), hBy = new Map(hosp.map((h) => [h.cnes, h])), by = new Map<string, Fio & { g: Set<string> }>();
    for (const h of palco) { const hh = hBy.get(h.cnes); if (!hh) continue;
      for (const x of h.falas) { if (tema && !x.tema) continue; const c = ls.byId.get(x.cid); if (!c) continue; const a = ondeFica(c.city, c.state); if (!a) continue;
        const k = `${x.cid}>${h.cnes}`; let o = by.get(k);
        if (!o) by.set(k, (o = { k, cnes: h.cnes, cid: x.cid, a, b: [hh.x, hh.y], n: 0, nomes: [], g: new Set(), hosp: h.nome, cong: x.cong, ano: x.ano, ja: x.ja, ufC: c.state || null, ufH: h.uf }));
        o.n++; if (!o.g.has(x.pid)) { o.g.add(x.pid); o.nomes.push(x.nome); } } }
    const f = [...by.values()].map(({ g, ...r }) => ({ ...r, nomes: [...r.nomes].sort((a, b) => a.localeCompare(b, "pt-BR")) }));
    const pm = new Map<string, Palco>(); for (const x of f) { const o = pm.get(x.cid); if (o) { o.hosp++; o.n += x.n; } else { const c = ls.byId.get(x.cid); pm.set(x.cid, { cid: x.cid, p: x.a, cong: x.cong, lugar: [c?.city, c?.state].filter(Boolean).join("/"), ano: x.ano, ja: x.ja, hosp: 1, n: x.n, uf: x.ufC }); } }
    return { f, palcos: [...pm.values()], tema };
  }, [palco, hosp, cidade, ls.byId]); // eslint-disable-line react-hooks/exhaustive-deps
  const fiosVis = useMemo(() => { const l = rede.f.filter((x) => (alvoUF ? x.ufH === alvoUF || x.ufC === alvoUF : !foco?.length || (x.ufH && foco.includes(x.ufH)) || (x.ufC && foco.includes(x.ufC)))).sort((a, b) => b.n - a.n); return alvoUF ? l.slice(0, 40) : l.slice(0, 16); }, [rede, focoK]); // eslint-disable-line react-hooks/exhaustive-deps
  const tempo = useMemo(() => {
    if (!meses?.comps.length) return null;
    const c = meses.comps, us = Object.keys(UF_NAMES), tot = c.map((m) => us.reduce((a, u) => a + (meses.gap.get(u)?.includes(m) ? 0 : meses.v.get(`${u}|${m}`) || 0), 0));
    let mx = 1; for (const m of c) for (const u of us) if (!meses.gap.get(u)?.includes(m)) mx = Math.max(mx, meses.v.get(`${u}|${m}`) || 0);
    return { c, tot, mx, tMax: Math.max(1, ...tot) };
  }, [meses]);
  const mesC = q === "vol" && mes != null && tempo ? tempo.c[mes] : null;
  const vMes = (u: string) => (mesC && !meses!.gap.get(u)?.includes(mesC) ? meses!.v.get(`${u}|${mesC}`) || 0 : null);
  // hospitais em destaque (halo e feixe): os que respondem à pergunta, no lugar em foco
  const chaves = useMemo(() => {
    const l = hosp.filter((h) => naArea(h.uf));
    if (q === "cresc") { const vs = l.map((h) => h.q12).sort((a, b) => a - b), med = vs[Math.floor(vs.length * 0.75)] || 0; return l.filter((h) => h.q12 >= med && h.growth != null && h.growth > 0.1).sort((a, b) => (b.growth || 0) - (a.growth || 0)).slice(0, 5); }
    if (q === "palco") { const n = new Map<string, number>(); for (const f of fiosVis) n.set(f.cnes, (n.get(f.cnes) || 0) + f.n); return l.filter((h) => n.has(h.cnes)).sort((a, b) => (n.get(b.cnes)! - n.get(a.cnes)!) || b.q12 - a.q12).slice(0, 5); }
    if (q === "pncp") return l.filter((h) => abertos.has(h.cnes)).slice(0, 5);
    return l.slice(0, q === "hosp" ? 6 : 4);
  }, [hosp, q, focoK, fiosVis, abertos]); // eslint-disable-line react-hooks/exhaustive-deps
  // cor de cada estado na pergunta
  const corUF = (u: string): THREE.Color => {
    if (!naArea(u) && (alvoUF || foco?.length)) return PAPEL.clone();
    if (mesC) { const m = vMes(u); return m == null ? PAPEL.clone() : rampa(Math.sqrt(m / tempo!.mx)); }
    const v = val(u); if (v == null || v === 0) return GELO.clone();
    if (diverging) return dupla(v, max);
    return rampa(Math.sqrt(Math.min(1, Math.abs(v) / (max || 1))) * (q === "hosp" || q === "palco" ? 0.7 : 1));
  };
  const corH = (h: Hosp): THREE.Color => (q === "vol" || q === "hosp" || q === "palco" ? C("#18B4A0") : q === "cresc" ? (h.growth != null && h.growth >= 0.15 ? AGUA : h.growth != null && h.growth <= -0.15 ? LARANJA : C("#9FB3C8")) : q === "pncp" ? (abertos.has(h.cnes) ? C("#10203A") : C("#B9C7D6")) : AGUA);

  // ── a cena (criada uma vez) ──
  const G = useRef<any>(null);
  useEffect(() => {
    const cv = cvRef.current, el = box.current; if (!cv || !el) return;
    const leve = toque || (navigator.hardwareConcurrency || 8) <= 4;
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: "high-performance" });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, leve ? 1.5 : 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.VSMShadowMap;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02; r.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; (scene as any).environmentIntensity = 0.5;
    const cam = new THREE.PerspectiveCamera(28, 1, 0.5, 600); cam.position.set(-4, 58, 52);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd9e2ec, 0.9));
    const sol = new THREE.DirectionalLight(0xffffff, 1.5); sol.position.set(-22, 46, 26); sol.castShadow = true;
    sol.shadow.mapSize.set(leve ? 1024 : 2048, leve ? 1024 : 2048); Object.assign(sol.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 140 }); sol.shadow.radius = leve ? 6 : 10; (sol.shadow as any).blurSamples = leve ? 8 : 16; sol.shadow.bias = -0.0004;
    scene.add(sol); scene.add(sol.target);
    // chão com grão e grade; recebe a sombra
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), new THREE.MeshStandardMaterial({ map: chao(), roughness: 1, metalness: 0 })); piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true; scene.add(piso);
    // vizinhos: placa baixa, cinza-gelo
    const viz = new THREE.Group(); const matV = new THREE.MeshStandardMaterial({ color: C("#E2E8EF"), roughness: 0.95 }), linV = new THREE.LineBasicMaterial({ color: C("#C9D3DE"), transparent: true, opacity: 0.9 });
    for (const v of VIZINHOS) { const pts = v.r.map(([a, b]) => new THREE.Vector2(...P(a, b))); const sh = new THREE.Shape(pts); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }); const m = new THREE.Mesh(g, matV); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; viz.add(m); const ln = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p.x, p.y, 0.081))), linV); ln.rotation.x = -Math.PI / 2; viz.add(ln); }
    scene.add(viz);
    // estados: placa com borda arredondada; parede clara que escurece perto do chão (oclusão de contato feita na cor)
    const ufs = new Map<string, { g: THREE.Group; cap: THREE.MeshStandardMaterial; s: number; lift: number; to: { s: number; lift: number } }>();
    const matP = new THREE.MeshStandardMaterial({ color: PAREDE, roughness: 0.62, metalness: 0, vertexColors: true });
    const borda = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
    for (const p of POLYS) {
      let o = ufs.get(p.u); if (!o) { const g = new THREE.Group(); scene.add(g); o = { g, cap: new THREE.MeshStandardMaterial({ color: GELO, roughness: 0.48, metalness: 0, vertexColors: true, envMapIntensity: 0.6 }), s: 1, lift: 0, to: { s: 1, lift: 0 } }; ufs.set(p.u, o); }
      const sh = new THREE.Shape(p.rings[0].map(([x, y]) => new THREE.Vector2(x, y))); for (const h of p.rings.slice(1)) sh.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
      const geom = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: true, bevelThickness: BT, bevelSize: 0.045, bevelSegments: 3, curveSegments: 1 });
      const pos = geom.attributes.position, cor = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { const t = Math.max(0, Math.min(1, (pos.getZ(i) + BT) / (D + 2 * BT))), k = 0.8 + 0.2 * Math.pow(t, 0.7); cor[i * 3] = cor[i * 3 + 1] = cor[i * 3 + 2] = k; }
      geom.setAttribute("color", new THREE.BufferAttribute(cor, 3));
      const m = new THREE.Mesh(geom, [o.cap, matP]); m.castShadow = true; m.receiveShadow = true; m.userData.uf = p.u;
      const ln = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(p.rings[0].map(([x, y]) => new THREE.Vector3(x, y, D + BT + 0.004))), borda);
      const grp = new THREE.Group(); grp.add(m); grp.add(ln); grp.rotation.x = -Math.PI / 2; grp.position.y = BT; o.g.add(grp);
    }
    const ctl = new OrbitControls(cam, cv); ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.screenSpacePanning = false; ctl.minDistance = 7; ctl.maxDistance = 120; ctl.maxPolarAngle = (62 * Math.PI) / 180; ctl.zoomSpeed = 0.9; ctl.rotateSpeed = 0.55;
    ctl.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }; ctl.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    // grupos que mudam com a pergunta
    const camadas = new THREE.Group(); scene.add(camadas);
    const texH = halo(), texA = anel(), texF = feixe();
    if (toque) cv.style.touchAction = "pan-y"; // um dedo continua rolando a página
    const g: any = { r, scene, cam, ctl, ufs, camadas, sol, texH, texA, texF, leve, anim: [] as any[], parts: null as any, vivo: true, sujo: true, tw: [] as any[] };
    G.current = g;
    const tam = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); for (const m of g.linhas || []) m.resolution.set(w, h); g.sujo = true; };
    const ro = new ResizeObserver(tam); ro.observe(el); tam();
    // laço: anda só com a cena na tela e a aba à vista
    let raf = 0, visto = true; const io = new IntersectionObserver(([e]) => { visto = e.isIntersecting; }, { threshold: 0.02 }); io.observe(el);
    ctl.addEventListener("change", () => { g.sujo = true; });
    const passo = (t: number) => {
      raf = requestAnimationFrame(passo); if (!visto || document.hidden) return;
      ctl.update();
      // transições (câmera, altura dos estados)
      if (g.tw.length) { g.tw = g.tw.filter((w: any) => { const k = Math.min(1, (t - w.t0) / w.d), e = 1 - Math.pow(1 - k, 3); w.f(e); return k < 1; }); g.sujo = true; }
      for (const [, o] of ufs) { const ds = o.to.s - o.s, dl = o.to.lift - o.lift; if (Math.abs(ds) > 1e-3 || Math.abs(dl) > 1e-3) { o.s += ds * (calmo ? 1 : 0.14); o.lift += dl * (calmo ? 1 : 0.14); o.g.scale.y = o.s; o.g.position.y = o.lift; g.sujo = true; g.alturaMudou = true; } }
      if (g.alturaMudou && g.reposiciona) { g.reposiciona(); g.alturaMudou = false; }
      for (const a of g.anim) { a(t); g.sujo = true; }
      if (g.sujo) { r.render(scene, cam); g.sujo = false; g.rotulos?.(); }
    };
    raf = requestAnimationFrame(passo);
    setPronta(true);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); ctl.dispose(); r.dispose(); pm.dispose(); scene.traverse((o: any) => { o.geometry?.dispose?.(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m: any) => m?.dispose?.()); }); G.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── câmera: vai até o lugar em foco (Brasil, região, estado) ──
  const topoDe = (u?: string | null) => { const o = u ? G.current?.ufs.get(u) : null; return o ? o.lift + (D + 2 * BT) * o.s : D + 2 * BT; };
  const vai = (ufs: string[], ms = 1100, polar?: number) => {
    const g = G.current, el = box.current; if (!g || !el) return; const b = CAIXA(ufs), asp = el.clientWidth / Math.max(1, el.clientHeight);
    const dist = Math.max(8, (b.r / (2 * Math.tan((14 * Math.PI) / 180))) * (asp < 1.25 ? 1.25 / asp : 1) * (ufs.length ? 1.18 : 0.69));
    const fi = polar ?? (cima ? 0.01 : ((ufs.length ? 42 : 36) * Math.PI) / 180), az = ufs.length ? -0.1 : -0.06;
    const esq = el.clientWidth > 760 ? 1 : 0, alvo = new THREE.Vector3(b.cx - (ufs.length ? b.r * 0.12 : 3.6) * esq, 0, -b.cy + (ufs.length ? b.r * (esq ? 0.05 : 0.22) : esq ? -0.4 : 4.5)) /* no celular, a legenda fica embaixo: o mapa sobe */ /* a legenda mora à esquerda: o mapa vai para a direita */, pos = new THREE.Vector3(alvo.x + dist * Math.sin(fi) * Math.sin(az), dist * Math.cos(fi), alvo.z + dist * Math.sin(fi) * Math.cos(az));
    const t0 = g.ctl.target.clone(), p0 = g.cam.position.clone(), d = calmo ? 1 : ms;
    g.tw = g.tw.filter((w: any) => !w.cam); g.tw.push({ cam: true, t0: performance.now(), d, f: (e: number) => { g.ctl.target.lerpVectors(t0, alvo, e); g.cam.position.lerpVectors(p0, pos, e); } });
  };
  useEffect(() => { if (!pronta) return; vai(alvoUF ? [alvoUF] : foco || [], tour != null ? 1500 : 1100); }, [pronta, focoK, cima]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!pronta) return; const id = setTimeout(() => vai(alvoUF ? [alvoUF] : foco || [], 600), 80); return () => clearTimeout(id); }, [cheia]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── cores e alturas dos estados ──
  useEffect(() => {
    const g = G.current; if (!g) return;
    for (const [u, o] of g.ufs as Map<string, any>) {
      const c0 = o.cap.color.clone(), c1 = corUF(u); g.tw.push({ t0: performance.now(), d: calmo ? 1 : 520, f: (e: number) => o.cap.color.lerpColors(c0, c1, e) });
      o.to.lift = alvoUF === u ? 0.32 : 0; o.to.s = colunas ? 0.55 : 1;
    }
    g.sujo = true;
  }, [pronta, q, layer, max, diverging, focoK, mesC, colunas]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── o que fica por cima: hospitais, destaques, colunas, fios, palcos ──
  useEffect(() => {
    const g = G.current; if (!g) return; const L: THREE.Group = g.camadas;
    L.children.slice().forEach((c: any) => { L.remove(c); c.traverse?.((o: any) => { o.geometry?.dispose?.(); if (o.material && !o.material.__fixo) o.material.dispose?.(); }); });
    g.anim = []; g.linhas = []; g.pick = []; g.reposiciona = null;
    const vis = hosp.filter((h) => naArea(h.uf)).slice(0, alvoUF ? 100000 : foco?.length ? 1500 : 900), fora = hosp.filter((h) => !naArea(h.uf));
    const W = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), S3 = new THREE.Vector3();
    const reps: (() => void)[] = [];
    if (colunas && (q === "vol" || q === "hosp" || q === "cresc")) {
      // concentração: hexágonos de cerca de 90 km que somam os hospitais
      const HX = 0.81, m = new Map<string, { x: number; y: number; v: number; n: number; top: Hosp; uf: string | null }>();
      for (const h of vis) { const qq = ((Math.sqrt(3) / 3) * h.x - h.y / 3) / HX, rr = ((2 / 3) * h.y) / HX, ss = -qq - rr; let a = Math.round(qq), b = Math.round(rr); const c = Math.round(ss); if (Math.abs(a - qq) > Math.abs(b - rr) && Math.abs(a - qq) > Math.abs(c - ss)) a = -b - c; else if (Math.abs(b - rr) > Math.abs(c - ss)) b = -a - c; const k = `${a},${b}`; const o = m.get(k); if (o) { o.v += h.q12; o.n++; if (h.q12 > o.top.q12) o.top = h; } else m.set(k, { x: HX * (Math.sqrt(3) * a + (Math.sqrt(3) / 2) * b), y: HX * 1.5 * b, v: h.q12, n: 1, top: h, uf: h.uf }); }
      const l = [...m.values()], mx = Math.max(1, ...l.map((x) => x.v));
      const geo6 = new THREE.CylinderGeometry(HX * 0.86, HX * 0.86, 1, 6, 1); geo6.translate(0, 0.5, 0);
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0, envMapIntensity: 0.7 });
      const im = new THREE.InstancedMesh(geo6, mat, l.length); im.castShadow = true; im.receiveShadow = true;
      const alt = l.map((x) => 0.06 + Math.pow(x.v / mx, 0.72) * 7.5); let cresce = calmo ? 1 : 0;
      const poe = () => l.forEach((x, i) => { M4.compose(W.set(x.x, topoDe(x.uf), -x.y), Q4.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 6), S3.set(1, alt[i] * cresce, 1)); im.setMatrixAt(i, M4); im.setColorAt(i, rampa(0.25 + 0.75 * Math.sqrt(x.v / mx)).lerp(ROXO, Math.max(0, Math.sqrt(x.v / mx) - 0.6) * 1.2)); });
      poe(); im.instanceMatrix.needsUpdate = true; L.add(im); im.userData = { tipo: "hex", l }; g.pick.push(im);
      if (!calmo) g.anim.push(() => { if (cresce < 1) { cresce = Math.min(1, cresce + 0.035); poe(); im.instanceMatrix.needsUpdate = true; } });
      reps.push(() => { poe(); im.instanceMatrix.needsUpdate = true; });
    } else {
      // hospitais: discos finos no topo do estado; tamanho = volume
      const geoD = new THREE.CylinderGeometry(1, 1, 0.035, 20); geoD.translate(0, 0.018, 0);
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0, envMapIntensity: 0.8 });
      const im = new THREE.InstancedMesh(geoD, mat, Math.max(1, vis.length)); im.count = vis.length;
      const poe = () => vis.forEach((h, i) => { const rr = 0.035 + Math.sqrt(h.q12 / hMax) * (alvoUF ? 0.12 : 0.34); M4.compose(W.set(h.x, topoDe(h.uf), -h.y), Q4.identity(), S3.set(rr, 1, rr)); im.setMatrixAt(i, M4); im.setColorAt(i, corH(h)); });
      poe(); im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; L.add(im); im.userData = { tipo: "hosp", l: vis }; g.pick.push(im);
      reps.push(() => { poe(); im.instanceMatrix.needsUpdate = true; });
      if (false && fora.length) { const im2 = new THREE.InstancedMesh(geoD, new THREE.MeshStandardMaterial({ color: C("#C5D0DC"), roughness: 0.6 }), fora.length); fora.forEach((h, i) => { M4.compose(W.set(h.x, topoDe(h.uf), -h.y), Q4.identity(), S3.set(0.04 + Math.sqrt(h.q12 / hMax) * 0.12, 1, 0.04 + Math.sqrt(h.q12 / hMax) * 0.12)); im2.setMatrixAt(i, M4); }); L.add(im2); }
    }
    // destaques: halo macio, anel que respira e um feixe fino
    const corD = q === "cresc" ? AGUA : q === "palco" ? ROXO : q === "pncp" ? C("#10203A") : PISCINA;
    chaves.forEach((h, i) => {
      const y0 = () => topoDe(h.uf) + 0.04;
      const hs = new THREE.Sprite(new THREE.SpriteMaterial({ map: g.texH, color: corD, transparent: true, opacity: 0.55, depthWrite: false })); hs.scale.setScalar(alvoUF ? 1.1 : 2); hs.scale.z = 1;
      const an = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: g.texA, color: corD, transparent: true, opacity: 0.8, depthWrite: false })); an.rotation.x = -Math.PI / 2;
      const alt = 1.4 + (1 - i / 6) * 2.2, fx = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, alt, 8, 1, true), new THREE.MeshBasicMaterial({ map: g.texF, color: corD, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
      const pon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), new THREE.MeshStandardMaterial({ color: corD, roughness: 0.3, emissive: corD, emissiveIntensity: 0.35 }));
      const pp = () => { const y = y0(); hs.position.set(h.x, y + 0.05, -h.y); an.position.set(h.x, y + 0.01, -h.y); fx.position.set(h.x, y + alt / 2, -h.y); pon.position.set(h.x, y + 0.11, -h.y); };
      pp(); reps.push(pp); L.add(hs, an, fx, pon); pon.userData = { tipo: "chave", h }; g.pick.push(pon);
      if (!calmo) { const f0 = i * 0.9; g.anim.push((t: number) => { const k = ((t / 2200 + f0) % 1 + 1) % 1; an.scale.setScalar(0.5 + k * 2.4); (an.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - k); }); }
    });
    // palco × mercado: fios do congresso ao hospital (só os fortes no Brasil; os do estado ao descer), com luz correndo
    if (q === "palco" && fiosVis.length) {
      const fMax = Math.max(1, ...fiosVis.map((x) => x.n)), curvas: THREE.QuadraticBezierCurve3[] = [];
      const el = box.current!;
      for (const f of fiosVis) {
        const a = new THREE.Vector3(f.a[0], topoDe(f.ufC) + 0.05, -f.a[1]), b = new THREE.Vector3(f.b[0], topoDe(f.ufH) + 0.05, -f.b[1]), dd = a.distanceTo(b);
        const mid = a.clone().add(b).multiplyScalar(0.5); mid.y += Math.max(0.6, dd * 0.32);
        const cv = new THREE.QuadraticBezierCurve3(a, mid, b); curvas.push(cv);
        const pts = cv.getPoints(48), pos: number[] = [], col: number[] = []; pts.forEach((p, i) => { pos.push(p.x, p.y, p.z); const c = ROXO.clone().lerp(PISCINA, i / 48); col.push(c.r, c.g, c.b); });
        const lg = new LineGeometry(); lg.setPositions(pos); lg.setColors(col);
        const lm = new LineMaterial({ linewidth: 0.8 + Math.sqrt(f.n / fMax) * 1.6, vertexColors: true, transparent: true, opacity: 0.85, worldUnits: false }); lm.resolution.set(el.clientWidth, el.clientHeight); g.linhas.push(lm);
        const ln = new Line2(lg, lm); ln.computeLineDistances(); L.add(ln);
      }
      // luz correndo: um ponto por fio
      if (!calmo) {
        const n = curvas.length, gp = new THREE.BufferGeometry(), arr = new Float32Array(n * 3); gp.setAttribute("position", new THREE.BufferAttribute(arr, 3));
        const pm = new THREE.Points(gp, new THREE.PointsMaterial({ size: 7, sizeAttenuation: false, map: g.texH, color: C("#7B5CF0"), transparent: true, depthWrite: false })); L.add(pm);
        const v = new THREE.Vector3(); g.anim.push((t: number) => { curvas.forEach((c, i) => { c.getPoint((((t / 2600) + i * 0.618) % 1 + 1) % 1, v); arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z; }); gp.attributes.position.needsUpdate = true; });
      }
      // palcos: anel roxo onde o congresso aconteceu
      const pals = rede.palcos.filter((p) => fiosVis.some((f) => f.cid === p.cid));
      pals.forEach((p) => { const y = topoDe(p.uf) + 0.06; const m = new THREE.Mesh(new THREE.TorusGeometry((alvoUF ? 0.14 : 0.2) + Math.min(0.2, Math.sqrt(p.hosp) * 0.04), 0.016, 8, 48), new THREE.MeshStandardMaterial({ color: ROXO, roughness: 0.3, emissive: ROXO, emissiveIntensity: 0.25 })); m.rotation.x = -Math.PI / 2; m.position.set(p.p[0], y, -p.p[1]); m.userData = { tipo: "palco", p }; L.add(m); g.pick.push(m); });
    }
    g.reposiciona = () => reps.forEach((f) => f());
    g.sujo = true;
  }, [pronta, q, focoK, colunas, chaves, fiosVis, hosp, abertos]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── rótulos (HTML: letra nítida, a mesma do sistema) ──
  const rotulos = useMemo(() => [
    ...Object.entries(CENTRO).map(([u, [x, y]]) => ({ k: u, t: u, x, y, uf: u, cls: PEQ.has(u) ? "uf peq" : "uf" })),
    ...ROTULOS.map(([t, lng, lat, c]) => { const [x, y] = P(lng, lat); return { k: t, t, x, y, uf: null as string | null, cls: c === "o" ? "oc" : "pa" }; }),
  ], []);
  useEffect(() => {
    const g = G.current, cont = rot.current; if (!g || !cont) return;
    const v = new THREE.Vector3(), els = [...cont.children] as HTMLElement[];
    g.rotulos = () => {
      const w = cont.clientWidth, h = cont.clientHeight, dist = g.cam.position.distanceTo(g.ctl.target);
      rotulos.forEach((r, i) => { const e = els[i]; if (!e) return; v.set(r.x, r.uf ? topoDe(r.uf) + 0.02 : 0.1, -r.y).project(g.cam); const fora = v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1, some = r.cls.includes("peq") && dist > 40 && r.uf !== alvoUF;
        e.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -50%)`; e.style.opacity = fora || some ? "0" : r.uf && (alvoUF || foco?.length) && !naArea(r.uf) ? "0.45" : "1";
        if (r.uf) { const c = corUF(r.uf); e.classList.toggle("inv", c.getHSL({ h: 0, s: 0, l: 0 }).l < 0.5); } });
    };
    g.sujo = true;
  }, [pronta, rotulos, focoK, q, layer, max, mesC]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── passar o mouse e tocar ──
  const ray = useRef(new THREE.Raycaster()), ptr = useRef(new THREE.Vector2()), desceu = useRef<{ x: number; y: number } | null>(null);
  const acha = (cx: number, cy: number) => {
    const g = G.current, el = box.current; if (!g || !el) return null; const b = el.getBoundingClientRect(); ptr.current.set(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1); ray.current.setFromCamera(ptr.current, g.cam);
    const hits = ray.current.intersectObjects([...g.pick], false); if (hits.length) { const h = hits[0], d = h.object.userData; if (d.tipo === "hosp") return { tipo: "hosp", h: d.l[h.instanceId!] as Hosp }; if (d.tipo === "hex") return { tipo: "hex", x: d.l[h.instanceId!] }; return d; }
    const es = ray.current.intersectObjects([...g.ufs.values()].map((o: any) => o.g), true); const u = es.find((x) => x.object.userData.uf)?.object.userData.uf; return u ? { tipo: "uf", u } : null;
  };
  const linhasUF = (u: string): Linha[] => (mesC ? (vMes(u) == null ? [{ k: `${compLabel(mesC)}: mês ainda não publicado pelo DATASUS`, v: "" }] : [{ k: `${lo.fam?.proc} pelo SUS em ${compLabel(mesC)}`, v: fmtN(vMes(u)!) }]) : ficha ? ficha(u).slice(0, 4) : [{ k: layer, v: show(val(u)) }]);
  const mover = (e: React.PointerEvent) => {
    if (e.pointerType === "touch") return; const a: any = acha(e.clientX, e.clientY), b = box.current!.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    cvRef.current!.style.cursor = a ? "pointer" : "grab";
    if (!a) { setTip(null); return; }
    let t: React.ReactNode = null;
    if (a.tipo === "uf") t = <><b>{UF_NAMES[a.u]}</b><span>{(() => { const l = linhasUF(a.u)[0]; return l ? <>{l.k.charAt(0).toUpperCase() + l.k.slice(1)}{l.v ? <>: <em>{l.v}</em></> : null}</> : null; })()}</span><small>{alvoUF === a.u ? "Você está aqui" : "Toque para descer até o estado"}</small></>;
    else if (a.tipo === "hosp" || a.tipo === "chave") { const h: Hosp = a.h; t = <><b>{h.name}</b><span><em>{fmtN(h.q12)}</em> {lo.fam?.proc} em 12 meses</span><small>{[h.city, h.uf].filter(Boolean).join("/")} · toque para ver a ficha</small></>; }
    else if (a.tipo === "hex") t = <><b>{a.x.n === 1 ? "1 hospital nesta área" : `${fmtN(a.x.n)} hospitais nesta área`}</b><span><em>{fmtN(a.x.v)}</em> {lo.fam?.proc} em 12 meses, somados</span><small>O maior: {a.x.top.name}</small></>;
    else if (a.tipo === "palco") { const p: Palco = a.p; t = <><b>{p.cong}</b><span><Tm>{p.ja ? `edição de ${p.ano}` : `programação de ${p.ano}`}</Tm>{p.lugar ? ` · ${p.lugar}` : ""}</span><small>Médicos de {p.hosp === 1 ? "1 hospital" : `${fmtN(p.hosp)} hospitais`} deram {p.n === 1 ? "1 aula" : `${fmtN(p.n)} aulas`} da linha · toque para abrir</small></>; }
    setTip({ x: Math.min(x + 14, b.width - 300), y: y > b.height - 120 ? y - 96 : y + 16, t });
  };
  const tocar = (e: React.PointerEvent) => {
    const d0 = desceu.current; desceu.current = null; if (!d0 || Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > 6) return; // arrastou: não é toque
    tirarDica(); if (tour != null) { setTour(null); return; }
    const a: any = acha(e.clientX, e.clientY); setTip(null);
    if (!a) { if (hc) setHc(null); return; }
    if (a.tipo === "uf") { setHc(null); if (a.u !== sel) onPick(a.u); }
    else if (a.tipo === "hosp" || a.tipo === "chave") setHc(a.h.cnes);
    else if (a.tipo === "hex") setHc(a.x.top.cnes);
    else if (a.tipo === "palco") { if (cheia) setCheia(false); onCong(a.p.cid); }
  };

  // ── linha do tempo e Mostre-me ──
  useEffect(() => { if (!toca || !tempo) return; const id = setInterval(() => setMes((m) => { const n = m == null ? 0 : m + 1; if (n >= tempo.c.length - 1) { setToca(false); return tempo.c.length - 1; } return n; }), calmo ? 1400 : 950); return () => clearInterval(id); }, [toca, tempo, calmo]);
  useEffect(() => { if (q !== "vol") { setToca(false); setMes(null); } if (q !== "vol" && q !== "hosp" && q !== "cresc") setColunas(false); setHc(null); }, [q]);
  useEffect(() => { if (tour == null || pausa) return; const id = setTimeout(() => setTour((i) => (i == null ? null : i + 1 < paradas.length ? i + 1 : null)), 7000); return () => clearTimeout(id); }, [tour, pausa, paradas.length]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key !== "Escape") return; if (tour != null) setTour(null); else if (hc) setHc(null); else if (cheia) setCheia(false); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [tour, cheia, hc]);
  useEffect(() => { setHc(null); }, [sel]);
  useEffect(() => { const c = cvRef.current; if (c && toque) c.style.touchAction = cheia ? "none" : "pan-y"; }, [cheia]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── a ficha curta do hospital (o que dá para fazer agora) ──
  const fichaH = (() => {
    if (!hc) return null; const h = lo.hospitals.find((x) => x.cnes === hc); if (!h) return null;
    const ab = abertos.get(h.cnes) || 0, fal = (palco || []).find((x) => x.cnes === h.cnes), quem = fal ? [...new Map(fal.falas.filter((x) => !rede.tema || x.tema).map((x) => [x.pid, x.nome])).values()].sort((a, b) => a.localeCompare(b, "pt-BR")) : [], congs = fal ? [...new Map(fal.falas.filter((x) => !rede.tema || x.tema).map((x) => [x.cid, `${x.cong} (${x.ja ? `edição de ${x.ano}` : `programação de ${x.ano}`})`])).values()] : [];
    return (
      <div className="m4-hc" role="dialog" aria-label={h.name}>
        <button className="x" onClick={() => setHc(null)} aria-label="Fechar">×</button>
        <small>{[h.city, h.uf].filter(Boolean).join("/")}</small>
        <h4>{h.name}</h4>
        <ul>
          <li><b>{fmtN(h.q12)}</b> {lo.fam?.proc} pelo SUS em 12 meses{h.growth != null ? (h.growth === 0 ? <>, estável em um ano</> : <>, <b>{pctS(h.growth)}</b> em um ano</>) : null}</li>
          {ab ? <li><b>{ab === 1 ? "1 edital aberto" : `${fmtN(ab)} editais abertos`}</b> com itens da linha, prazo correndo</li> : null}
          {quem.length ? <li><b>{quem.length === 1 ? "1 médico" : `${fmtN(quem.length)} médicos`}</b> daqui deram aula da linha: {quem.length <= 3 ? quem.join(", ").replace(/, ([^,]*)$/, " e $1") : `${quem.slice(0, 3).join(", ")} e mais ${quem.length - 3}`}<span className="cg"><Tm>Em {congs.slice(0, 2).join("; ")}{congs.length > 2 ? ` e mais ${congs.length - 2}` : ""}</Tm></span></li> : null}
        </ul>
        <div className="vl"><Descoberta de={[BASE_N.SUS, ab ? BASE_N.PNCP : "", quem.length ? BASE_N.Congressos : "", quem.length ? BASE_N.CNES : ""]} /></div>
        <div className="a">
          <button className="p" onClick={() => { if (cheia) setCheia(false); onHosp(h.cnes); }}>Abrir o hospital</button>
          {ab && onCompras ? <button onClick={() => { if (cheia) setCheia(false); onCompras(); }}>Ver os editais</button> : null}
        </div>
      </div>
    );
  })();

  // ── legenda: o que cada coisa é e por que ajuda ──
  const proc = lo.fam?.proc || "procedimentos";
  const leg = (() => {
    const ramp = <span className="rp"><i className={diverging ? "dv" : mesC ? "" : ""} /><span><small>{diverging ? "caiu" : "menos"}</small><small>{diverging ? "cresceu" : "mais"}</small></span></span>;
    if (mesC) return { t: `${proc.charAt(0).toUpperCase()}${proc.slice(1)} pelo SUS em ${compLabel(mesC)}`, p: "A mesma escala em todos os meses: dá para ver o mercado se mexendo.", it: [ramp] };
    if (colunas) return { t: "Onde o volume se concentra", p: "Cada coluna soma os hospitais de uma área de cerca de 90 km; a altura é o volume. Toque para ver o maior.", it: [] };
    if (q === "palco") return { t: "Do palco ao hospital", p: alvoUF ? `Fios do congresso até o hospital onde atende quem deu aula da linha, ${emUF(alvoUF)}.` : "Os 16 fios com mais aulas da linha nos congressos dos últimos 24 meses. Toque num estado para ver todos os dele.", it: [<span key="a" className="k"><i className="o" />congresso</span>, <span key="b" className="k"><i style={{ background: "#1EA8E0" }} />hospital onde o médico atende</span>, <span key="c" className="k"><i style={{ background: "#8B6CF0" }} className="g" />os que mais aparecem</span>] };
    if (q === "hosp") return { t: "Os hospitais que importam", p: "Cada ponto é um hospital com produção da linha; o tamanho é o volume. Os que brilham são os maiores. Toque num ponto para ver a ficha.", it: [<span key="a" className="k"><i style={{ background: "#1FC8B0" }} />hospital</span>, <span key="b" className="k"><i style={{ background: "#1EA8E0" }} className="g" />maiores do lugar</span>] };
    if (q === "cresc") return { t: "Onde está crescendo", p: "Estado em água cresceu, em laranja caiu, nos 12 meses contra os 12 anteriores. Os pontos que brilham são hospitais grandes que mais cresceram.", it: [ramp, <span key="a" className="k"><i style={{ background: "#1FC8B0" }} />hospital crescendo</span>, <span key="b" className="k"><i style={{ background: "#F59A4A" }} />caindo</span>] };
    if (q === "pncp") return { t: layer, p: "Os pontos escuros são hospitais com edital aberto agora; os que brilham, os maiores entre eles.", it: [ramp] };
    return { t: layer, p: q === "vol" ? "Quanto mais escuro o estado, mais procedimentos. Os pontos são hospitais; os que brilham são os maiores. Toque num estado para descer." : "Quanto mais escuro o estado, maior o número. Toque num estado para descer.", it: [ramp, <span key="a" className="k"><i style={{ background: "#1FC8B0" }} />hospital</span>] };
  })();
  const valor = colunas ? { de: [BASE_N.SUS, BASE_N.CNES], f: "Hospital por hospital, somado por área: o mapa de concentração que nenhum painel público mostra." }
    : q === "palco" ? { de: [BASE_N.Congressos, BASE_N.CNES, BASE_N.SUS], f: "Aula por aula, ligada ao hospital e ao volume dele. Cruzar isso à mão levaria semanas." }
    : q === "hosp" ? { de: [BASE_N.SUS, BASE_N.PNCP, BASE_N.Congressos], f: "Volume, edital aberto e quem dá aula, no mesmo toque. Antes, três bases e muitas planilhas." }
    : q === "vol" || q === "cresc" ? { de: [BASE_N.SUS], f: mesC ? "Os 24 meses do SUS lado a lado, estado por estado, já conferidos." : "O volume real do SUS, hospital por hospital, somado e conferido para você." }
    : null;
  const par = tour != null ? paradas[tour] : null;
  const hN = hc ? lo.hospitals.find((x) => x.cnes === hc)?.name : null;
  const mapa = (
    <div className={`m4 ${cheia ? "cheia" : ""} ${pronta ? "ok" : ""}`} ref={box} onMouseLeave={() => setTip(null)}>
      <canvas ref={cvRef} className="m4-cv" onPointerDown={(e) => { desceu.current = { x: e.clientX, y: e.clientY }; }} onPointerUp={tocar} onPointerMove={mover} onWheel={tirarDica} onContextMenu={(e) => e.preventDefault()} role="img" aria-label={`Mapa ${alvoUF ? `de ${UF_NAMES[alvoUF]}` : "do Brasil"}: ${layer}`} />
      <div className="m4-rot" ref={rot} aria-hidden="true">{rotulos.map((r) => <span key={r.k} className={r.cls}>{r.t}</span>)}</div>
      <div className="m4-vin" aria-hidden="true" />
      {/* trilha: onde a pessoa está e como voltar */}
      <nav className="m4-trilha" aria-label="Onde você está">
        <button className={!sel && !hc ? "on" : ""} onClick={() => { setHc(null); if (sel) onPick(sel); }}>Brasil</button>
        {sel ? <><i>›</i><button className={!hc ? "on" : ""} onClick={() => setHc(null)}>{UF_NAMES[sel]}</button></> : null}
        {hN ? <><i>›</i><span className="on">{hN}</span></> : null}
        {paradas.length && !par ? <button className="mm" onClick={() => { tirarDica(); setPausa(false); setTour(0); }}>Ver as descobertas</button> : null}
      </nav>
      {cheia && topo && !par ? <div className="m4-topo">{topo}</div> : null}
      <div className="m4-ctl" role="group" aria-label="Controles do mapa">
        <button onClick={() => setCheia(!cheia)} aria-label={cheia ? "Voltar ao tamanho da página" : "Abrir em tela inteira"} title={cheia ? "Voltar (Esc)" : "Tela inteira"}><svg viewBox="0 0 16 16">{cheia ? <path d="M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4" /> : <path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" />}</svg></button>
        <button onClick={() => { const g = G.current; if (!g) return; const d = g.cam.position.clone().sub(g.ctl.target).multiplyScalar(0.72); g.cam.position.copy(g.ctl.target).add(d); g.sujo = true; }} aria-label="Aproximar"><svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" /></svg></button>
        <button onClick={() => { const g = G.current; if (!g) return; const d = g.cam.position.clone().sub(g.ctl.target).multiplyScalar(1.35); g.cam.position.copy(g.ctl.target).add(d); g.sujo = true; }} aria-label="Afastar"><svg viewBox="0 0 16 16"><path d="M3 8h10" /></svg></button>
        <button className={cima ? "on" : ""} onClick={() => setCima(!cima)} aria-label={cima ? "Ver em perspectiva" : "Ver de cima"} title={cima ? "Ver em perspectiva" : "Ver de cima"}><svg viewBox="0 0 16 16">{cima ? <path d="M2 11l6 3 6-3M2 7.5l6 3 6-3L8 4.5z" /> : <><rect x="3" y="3" width="10" height="10" rx="1.5" /><path d="M3 8h10M8 3v10" /></>}</svg></button>
        <button onClick={() => vai(alvoUF ? [alvoUF] : foco || [], 900)} aria-label="Centralizar" title="Centralizar"><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="2.2" /><path d="M8 1.5v2.5M8 12v2.5M1.5 8H4M12 8h2.5" /></svg></button>
      </div>
      {tip && !par ? <div className="m4-tip" style={{ left: tip.x, top: tip.y }}>{tip.t}</div> : null}
      {dica && pronta && !par ? <div className="m4-dica"><i /><span>{toque ? "Toque num estado para descer até ele. Dois dedos movem e aproximam." : "Toque num estado para descer até ele. Role para aproximar e arraste para mover."}</span><button onClick={tirarDica}>Entendi</button></div> : null}
      {fichaH && !par ? fichaH : null}
      {par ? (
        <div className="m4-tour" onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)} role="dialog" aria-label="Descobertas">
          <div className="h"><span>{par.k}</span><small>{tour! + 1} de {paradas.length}</small></div>
          <p key={tour}>{par.t}</p>
          <div className="a"><span className="dots">{paradas.map((_, i) => <i key={i} className={i === tour ? "on" : i < tour! ? "foi" : ""} />)}</span>
            <button onClick={() => setTour((i) => (i ? i - 1 : 0))} disabled={!tour}>Anterior</button>
            <button className="p" onClick={() => setTour((i) => (i != null && i + 1 < paradas.length ? i + 1 : null))}>{tour! + 1 < paradas.length ? "Próxima" : "Concluir"}</button>
            <button onClick={() => { const u = par.u; setTour(null); setCheia(false); onPick(u); }}>Ver o estado</button>
            <button onClick={() => setTour(null)}>Encerrar</button></div>
          {!pausa && !calmo ? <i className="t" key={`t${tour}`} /> : null}
        </div>
      ) : null}
      {!par && !fichaH ? (
        <div className={`m4-leg ${q === "vol" && tempo ? "tempo" : ""}`}>
          <b>{leg.t}</b>{periodo && !mesC && !colunas ? <small className="pe">{periodo}</small> : null}
          <p>{leg.p}</p>
          {valor ? <div className="vl"><Descoberta de={valor.de} /><span>{valor.f}</span></div> : null}
          {leg.it.length ? <div className="it">{leg.it}</div> : null}
          {(q === "vol" || q === "hosp" || q === "cresc") ? <button className={`cl ${colunas ? "on" : ""}`} onClick={() => setColunas(!colunas)} aria-pressed={colunas}>{colunas ? "Voltar aos estados" : "Ver em colunas"}</button> : null}
        </div>
      ) : null}
      {q === "vol" && tempo && !par ? (
        <div className="m4-tempo" role="group" aria-label="Mês a mês do SUS">
          <button className="pl" onClick={() => { tirarDica(); if (toca) { setToca(false); return; } if (mes == null || mes >= tempo.c.length - 1) setMes(0); setToca(true); }} aria-label={toca ? "Pausar" : "Ver mês a mês"}><svg viewBox="0 0 16 16">{toca ? <path d="M4.5 3h2.2v10H4.5zM9.3 3h2.2v10H9.3z" /> : <path d="M4.5 2.8v10.4L13 8z" />}</svg></button>
          <div className="tr">
            <svg viewBox={`0 0 ${tempo.c.length * 10} 24`} preserveAspectRatio="none" aria-hidden="true"><polyline points={tempo.tot.map((v, i) => `${i * 10 + 5},${22 - (v / tempo.tMax) * 18}`).join(" ")} /></svg>
            <div className="ms">{tempo.c.map((c, i) => <button key={c} className={i === mes ? "on" : mes != null && i < mes ? "foi" : ""} onClick={() => { setToca(false); setMes(i); }} aria-label={compLabel(c)} title={compLabel(c)}><i /></button>)}</div>
            <div className="rt"><small>{compLabel(tempo.c[0])}</small><b>{mesC ? compLabel(mesC) : "Mês a mês do SUS: aperte o play"}</b><small>{compLabel(tempo.c[tempo.c.length - 1])}</small></div>
          </div>
          {mesC ? <button className="x" onClick={() => { setToca(false); setMes(null); }}>Voltar aos 12 meses</button> : null}
        </div>
      ) : null}
      {!pronta ? <div className="m4-abre"><i /></div> : null}
    </div>
  );
  return <div className={`m4-slot ${cheia ? "vazio" : ""}`} ref={slot}>{host ? createPortal(mapa, host) : null}</div>;
}
