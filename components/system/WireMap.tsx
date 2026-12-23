"use client";
/** Mapa vivo dos motores (22/12/2026): tela inteira, fundo noite, nada na frente. Cada ponto é uma peça real, cada fio um caminho do dado; a luz corre onde a leitura está em dia, e corre mais forte onde há leitura agora. A explicação mora numa faixa própria, embaixo. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Brain } from "../Brand";
import { EDGES, NODES, STATE_L, type Live, type State } from "./nodes";
import "./mapa.css";

const COR: Record<State, string> = { ok: "#5EE3D0", run: "#7CD3FB", warn: "#FDC68C", err: "#F59A4A", idle: "#8b97b3", plan: "#C3B1FC" };
const FIO = ["#8B6CF0", "#7B7CF2", "#5B90EE", "#1EA8E0", "#1FC8B0", "#1FC8B0", "#1FC8B0"];
const TIT = ["De onde vem", "Quem dá a hora", "Motores e robôs", "Onde fica guardado", "Regras que cruzam", "Guardião confere", "Onde aparece"];
/** ordem dentro de cada coluna que cruza menos fios: cada peça perto da média de quem se liga a ela */
const ORDEM = (() => {
  const cols = TIT.map((_, c) => NODES.filter((x) => x.col === c).map((x) => x.id)), pos = new Map<string, number>();
  const grava = () => cols.forEach((l) => l.forEach((id, i) => pos.set(id, (i + 0.5) / l.length))); grava();
  for (let k = 0; k < 14; k++) { const ida = k % 2 === 0; for (const c of ida ? [1, 2, 3, 4, 5, 6] : [5, 4, 3, 2, 1, 0]) { const m = new Map(cols[c].map((id) => { const v = EDGES.filter((e) => e[ida ? 1 : 0] === id).map((e) => pos.get(e[ida ? 0 : 1])!); return [id, v.length ? v.reduce((a, b) => a + b, 0) / v.length : pos.get(id)!]; })); cols[c].sort((a, b) => m.get(a)! - m.get(b)!); grava(); } }
  return cols.map((l) => l.map((id) => NODES.find((x) => x.id === id)!));
})();
const curto = (l: string) => (({ "Testa as contas antes de publicar": "Testa as contas", "Segura o dado estranho": "Segura dado estranho", "Refaz as contas por outro caminho": "Refaz as contas", "Abre as telas e compara": "Compara as telas", "Ambulatório e fora do SUS": "Ambulatório e particular", "Congressos e programações": "Congressos", "Fato · Projeção · Estimativa": "Fato ou projeção" } as Record<string, string>)[l] || l).replace(/^(Motor|Robô) que /, "").replace(/^./, (c) => c.toUpperCase());

type P = { a: string; z: string; c: number; x1: number; y1: number; x2: number; y2: number; f: number; v: number };
/** a fonte pública não tem registro próprio: o estado dela é o de quem a lê (lendo agora > em dia > parcial > sem resposta) */
const lida = (of: (id: string) => State) => (id: string): State => {
  if (id === "r_nav") return "ok"; if (NODES.find((x) => x.id === id)?.col !== 0) return of(id);
  const l = EDGES.filter((e) => e[0] === id).map((e) => (e[1] === "r_nav" ? "ok" : of(e[1]))); return (["run", "ok", "warn", "err"] as State[]).find((s) => l.includes(s)) || "idle";
};
export default function WireMap({ live, stateOf: estado, onClose, chegou = 0, agora, pronto = true }: { /** a leitura do sistema já respondeu? antes disso, nada é dado como parado */ pronto?: boolean; live: Map<string, Live>; stateOf: (id: string) => State; onClose: () => void; /** aumenta a cada registro real que chega */ chegou?: number; agora?: React.ReactNode }) {
  const stateOf = lida(estado), box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), refs = useRef(new Map<string, HTMLElement>()), fechar = useRef(onClose); fechar.current = onClose;
  const [cel, setCel] = useState(() => typeof window !== "undefined" && matchMedia("(max-width: 1080px)").matches), [etapa, setEtapa] = useState(2), painel = useRef<HTMLDivElement>(null);
  useEffect(() => { const m = matchMedia("(max-width: 1080px)"), f = () => setCel(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  const [hot, setHot] = useState(""), [fixo, setFixo] = useState(""), sel = hot || fixo, [cheia, setCheia] = useState(false);
  const est = useRef(stateOf); est.current = stateOf; const cad = useRef<Set<string> | null>(null), cometa = useRef(0);
  useEffect(() => { if (chegou) cometa.current = performance.now(); }, [chegou]);
  const cadeia = useMemo(() => {
    if (!sel) return null; const s = new Set<string>([sel]);
    for (const dir of [0, 1] as const) { let f = [sel]; while (f.length) { const nx: string[] = []; for (const e of EDGES) if (f.includes(e[dir]) && !s.has(e[1 - dir])) { s.add(e[1 - dir]); nx.push(e[1 - dir]); } f = nx; } }
    return s;
  }, [sel]); cad.current = cadeia;
  useEffect(() => {
    const o = document.body.style.overflow; document.body.style.overflow = "hidden"; box.current?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.fullscreenElement) fechar.current(); }, f = () => setCheia(!!document.fullscreenElement);
    document.addEventListener("keydown", k); document.addEventListener("fullscreenchange", f);
    return () => { document.body.style.overflow = o; document.removeEventListener("keydown", k); document.removeEventListener("fullscreenchange", f); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  }, []);
  useLayoutEffect(() => {
    const c = cv.current, b = box.current; if (!c || !b) return; const g = c.getContext("2d")!; const parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const vert = cel; let ps: P[] = [], raf = 0, W = 0, H = 0, D = 1;
    const mede = () => {
      const r = c.getBoundingClientRect(); W = r.width; H = r.height; D = Math.min(2, devicePixelRatio || 1); c.width = W * D; c.height = H * D;
      ps = EDGES.flatMap(([a, z], i) => { const A = refs.current.get(a)?.getBoundingClientRect(), Z = refs.current.get(z)?.getBoundingClientRect(); if (!A || !Z || !W) return []; if (vert) return [{ a, z, c: NODES.find((x) => x.id === a)!.col, x1: A.left + A.width / 2 - r.left, y1: A.bottom - r.top + 3, x2: Z.left + Z.width / 2 - r.left, y2: Z.top - r.top - 3, f: (i * 0.6180339) % 1, v: 0.06 + ((i * 7) % 10) / 260 }]; return [{ a, z, c: NODES.find((x) => x.id === a)!.col, x1: A.right - r.left + 6, y1: A.top + A.height / 2 - r.top, x2: Z.left - r.left + 4, y2: Z.top + Z.height / 2 - r.top, f: (i * 0.6180339) % 1, v: 0.06 + ((i * 7) % 10) / 260 }]; });
      if (parado) pinta(0);
    };
    const pt = (p: P, t: number) => { if (vert) { const m = (p.y2 - p.y1) * 0.5, u = 1 - t; return [u * u * u * p.x1 + 3 * u * u * t * p.x1 + 3 * u * t * t * p.x2 + t * t * t * p.x2, u * u * u * p.y1 + 3 * u * u * t * (p.y1 + m) + 3 * u * t * t * (p.y2 - m) + t * t * t * p.y2]; } const m = (p.x2 - p.x1) * 0.5, u = 1 - t, x = u * u * u * p.x1 + 3 * u * u * t * (p.x1 + m) + 3 * u * t * t * (p.x2 - m) + t * t * t * p.x2; return [x, u * u * u * p.y1 + 3 * u * u * t * p.y1 + 3 * u * t * t * p.y2 + t * t * t * p.y2]; };
    const pinta = (ms: number) => {
      g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); const s = cad.current, cm = (ms - cometa.current) / 2600;
      for (const p of ps) {
        const on = s ? s.has(p.a) && s.has(p.z) : null, st = est.current(p.a), sz = est.current(p.z), corre = st === "run" || sz === "run", m = (p.x2 - p.x1) * 0.5;
        g.beginPath(); g.moveTo(p.x1, p.y1); if (vert) { const n = (p.y2 - p.y1) * 0.5; g.bezierCurveTo(p.x1, p.y1 + n, p.x2, p.y2 - n, p.x2, p.y2); } else g.bezierCurveTo(p.x1 + m, p.y1, p.x2 - m, p.y2, p.x2, p.y2);
        g.strokeStyle = st === "err" || st === "warn" ? COR[st] : FIO[p.c]; g.globalAlpha = on === false ? 0.05 : on ? 0.95 : corre ? 0.8 : st === "plan" || st === "idle" ? 0.16 : 0.34; g.lineWidth = on ? 1.7 : corre ? 1.5 : 1; g.stroke();
        if (parado || on === false || ((st === "plan" || st === "idle") && !on)) continue;
        // a luz: um trecho curto do próprio fio, com cauda
        const v = corre ? p.v * 3.4 : p.v * (on ? 2 : 1), t = (p.f + (ms / 1000) * v) % 1.25; if (t > 1.02) continue;
        g.lineCap = "round"; g.strokeStyle = corre ? "#ffffff" : "#dfe9ff";
        for (let k = 0; k < 7; k++) { const a = Math.max(0, t - k * 0.022), z = Math.max(0, t - (k + 1) * 0.022), A = pt(p, Math.min(1, a)), Z = pt(p, Math.min(1, z)); g.globalAlpha = (1 - k / 7) * (corre || on ? 0.95 : 0.6); g.lineWidth = (corre || on ? 2.6 : 1.8) * (1 - k / 11); g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(Z[0], Z[1]); g.stroke(); }
      }
      // registro real chegando agora: atravessa o caminho dos congressos inteiro
      if (cometa.current && cm >= 0 && cm < 1) { const cam = [["s_web", "r_cong"], ["r_cong", "b_cong"], ["b_cong", "g_time"], ["g_time", "gd_telas"], ["gd_telas", "t_cong"]].map(([a, z]) => ps.find((p) => p.a === a && p.z === z)).filter(Boolean) as P[]; if (cam.length) { const k = cm * cam.length, q = cam[Math.min(cam.length - 1, Math.floor(k))], [x, y] = pt(q, k % 1), h = g.createRadialGradient(x, y, 0, x, y, 26); h.addColorStop(0, "rgba(255,255,255,.95)"); h.addColorStop(0.2, "rgba(124,211,251,.6)"); h.addColorStop(1, "rgba(124,211,251,0)"); g.globalAlpha = 1; g.fillStyle = h; g.beginPath(); g.arc(x, y, 26, 0, 7); g.fill(); } }
      g.globalAlpha = 1; if (!parado) raf = requestAnimationFrame(pinta);
    };
    mede(); const ro = new ResizeObserver(mede); ro.observe(c); ro.observe(b); document.fonts?.ready.then(mede).catch(() => {});
    if (!parado) raf = requestAnimationFrame(pinta); return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [cel]);
  const rot = (s: State) => (!pronto && (s === "idle" || s === "ok") ? "conferindo" : STATE_L[s]);
  const conta = (s: State) => NODES.filter((x) => x.id !== "p_c" && stateOf(x.id) === s).length, nd = NODES.find((x) => x.id === sel), viz = nd ? EDGES.filter(([a, z]) => a === nd.id || z === nd.id).map(([a, z]) => ({ s: a === nd.id ? "→" : "←", o: NODES.find((x) => x.id === (a === nd.id ? z : a))! })) : [];
  const vai = (id: string) => { const n = NODES.find((x) => x.id === id); setFixo(id); setHot(""); if (n) setEtapa(n.col); painel.current?.scrollTo({ top: 0, behavior: "smooth" }); };
  // celular: o mesmo mapa de pé. Em cima, as seis etapas com os fios descendo; embaixo, o que há na etapa tocada, com nome e explicação
  if (cel) return createPortal(
    <div className="mv cel" ref={box} role="dialog" aria-modal="true" aria-label="Mapa vivo dos motores" tabIndex={-1}>
      <div className="mv-luz" aria-hidden="true"><i /><i /><i /></div>
      <header><span className="mv-m"><Brain size={24} stroke={1.2} /><b>Mapa vivo</b></span><button className="mv-x" onClick={onClose}>Fechar</button></header>
      <div className="mv-v">
        <canvas ref={cv} aria-hidden="true" />
        {ORDEM.map((l, c) => <button key={c} className={`mv-e ${etapa === c ? "on" : ""}`} style={{ ["--c" as any]: FIO[c] }} aria-pressed={etapa === c} onClick={() => { setEtapa(c); setFixo(""); painel.current?.scrollTo({ top: 0 }); }}>
          <span>{TIT[c]}</span><span className="ds">{l.map((x) => { const s = stateOf(x.id); return <i key={x.id} ref={(e) => { if (e) refs.current.set(x.id, e); else refs.current.delete(x.id); }} className={`${s} ${sel === x.id ? "sel" : ""} ${cadeia && !cadeia.has(x.id) ? "off" : ""}`} style={{ ["--s" as any]: COR[s] }} />; })}</span></button>)}
      </div>
      <div className="mv-p" ref={painel} aria-live="polite">{nd ? <>
        <button className="mv-volta" onClick={() => setFixo("")}>‹ {TIT[nd.col]}</button>
        <h3>{nd.label}</h3><p className="st" style={{ color: COR[stateOf(nd.id)] }}>{rot(stateOf(nd.id))}{live.get(nd.id)?.lines[0] ? `, ${live.get(nd.id)!.lines[0]}` : ""}</p>
        <p>{nd.what}{nd.rule ? ` ${nd.rule}` : ""}</p>
        {viz.filter((v) => v.s === "←").length ? <><h4>Recebe de</h4><div className="mv-g">{viz.filter((v) => v.s === "←").map((v) => <button key={v.o.id} onClick={() => vai(v.o.id)}>{curto(v.o.label)}</button>)}</div></> : null}
        {viz.filter((v) => v.s === "→").length ? <><h4>Entrega para</h4><div className="mv-g">{viz.filter((v) => v.s === "→").map((v) => <button key={v.o.id} onClick={() => vai(v.o.id)}>{curto(v.o.label)}</button>)}</div></> : null}
      </> : <>
        <h3>{TIT[etapa]}</h3><p className="st">{pronto ? (agora || "Tudo ligado") : "Conferindo cada peça"}. Toque em uma peça para ver o caminho inteiro dela.</p>
        <ul>{ORDEM[etapa].map((x) => { const s = stateOf(x.id); return <li key={x.id}><button onClick={() => vai(x.id)} style={{ ["--s" as any]: COR[s] }}><i className={s} /><span>{curto(x.label)}</span><small>{rot(s)}</small></button></li>; })}</ul>
      </>}</div>
    </div>, document.body);
  return createPortal(
    <div className="mv" ref={box} role="dialog" aria-modal="true" aria-label="Mapa vivo dos motores" tabIndex={-1}>
      <div className="mv-luz" aria-hidden="true"><i /><i /><i /></div>
      <header><span className="mv-m"><Brain size={24} stroke={1.2} /><b>Mapa vivo</b></span>
        <span className="mv-k">{(["run", "ok", "warn", "err", "plan"] as State[]).map((s) => { const n = conta(s); return n ? <span key={s}><i style={{ background: COR[s] }} />{n} {s === "ok" ? "funcionando" : s === "run" ? "lendo agora" : s === "warn" ? (n === 1 ? "continua no próximo ciclo" : "continuam no próximo ciclo") : s === "err" ? "sem resposta da fonte" : "planejado"}</span> : null; })}</span>
        <span className="mv-b"><button onClick={() => (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen?.())?.catch?.(() => {})}>{cheia ? "Sair da tela cheia" : "Tela cheia"}</button><button onClick={onClose}>Fechar</button></span></header>
      <div className="mv-c" onMouseLeave={() => setHot("")} onClick={(e) => { if (!(e.target as HTMLElement).closest("button")) setFixo(""); }}>
        <canvas ref={cv} aria-hidden="true" />
        {ORDEM.map((l, c) => <section key={c} style={{ ["--c" as any]: FIO[c] }}><h3>{TIT[c]}</h3><div>{l.map((x) => { const s = stateOf(x.id); return (
          <button key={x.id} ref={(e) => { if (e) refs.current.set(x.id, e); else refs.current.delete(x.id); }} className={`${s} ${sel === x.id ? "sel" : ""} ${cadeia && !cadeia.has(x.id) ? "off" : ""}`} style={{ ["--s" as any]: COR[s] }} onMouseEnter={() => setHot(x.id)} onFocus={() => setHot(x.id)} onClick={() => { setFixo(fixo === x.id ? "" : x.id); setHot(""); }}><i /><span>{curto(x.label)}</span></button>); })}</div></section>)}
      </div>
      <footer aria-live="polite">{nd ? <>
        <div className="a"><b>{nd.label}</b><span style={{ color: COR[stateOf(nd.id)] }}>{rot(stateOf(nd.id))}{live.get(nd.id)?.lines[0] ? `, ${live.get(nd.id)!.lines[0]}` : ""}</span></div>
        <p>{nd.what}{nd.rule ? ` ${nd.rule}` : ""}</p>
        <div className="l">{viz.slice(0, 9).map((v) => <button key={v.s + v.o.id} onClick={() => { setFixo(v.o.id); setHot(""); }}>{v.s} {curto(v.o.label)}</button>)}</div>
      </> : <><div className="a"><b>{pronto ? agora || "Tudo ligado" : "Conferindo cada peça"}</b><span>Passe o mouse em qualquer ponto para acender o caminho inteiro do dado.</span></div><p>A luz corre da esquerda para a direita: a fonte pública é lida por um motor, conferida, guardada no banco, passa pelas regras, é conferida pelo Guardião e só então chega à tela do cliente.</p></>}</footer>
    </div>, document.body);
}
