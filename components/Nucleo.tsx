"use client";
/**
 * O núcleo do Radar (23/12/2026): as bases entram por um lado, se apertam em um ponto de luz, atravessam o anel e saem do outro como sinais.
 * A mesma linguagem do encontro (site e abertura): fio fino, plano, sem volume 3D. O anel é dado: cada arco é a parte de um tipo de sinal.
 * O movimento para fora da tela e para quem prefere menos movimento.
 */
import { useEffect, useRef } from "react";
import { Tm } from "./Tempo";
import "./nucleo.css";
import { NF } from "../lib/intel/nf";

export type Entra = { id: string; nome: string; cor: string; valor: string; frase: string; semana?: string; dica?: string; go: () => void };
export type Sai = { id: string; nome: string; cor: string; n: number; ex: string; go: () => void };
const rgb = (h: string) => { const v = parseInt(h.slice(1), 16); return `${v >> 16},${(v >> 8) & 255},${v & 255}`; };
const Go = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
const TAU = Math.PI * 2, sm = (x: number) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };

export function Nucleo({ entra, sai, total, titulo, nota, go }: { entra: Entra[]; sai: Sai[]; total: number; titulo: React.ReactNode; nota: React.ReactNode; go: () => void }) {
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), mio = useRef<HTMLButtonElement>(null);
  const sig = entra.map((e) => e.id).join() + "|" + sai.map((s) => s.id + s.n).join();
  useEffect(() => {
    const b = box.current, c = cv.current, g = c?.getContext("2d"), m = mio.current; if (!b || !c || !g || !m) return;
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, em = false, vis = true, raf = 0, ini = 0, C = { x: 0, y: 0, r: 0 };
    type P = { a: [number, number]; z: [number, number]; cor: string; ent: boolean; i: number; g: CanvasGradient };
    let fios: P[] = [];
    const mede = () => {
      const r = b.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); em = W < 900;
      const q = m.getBoundingClientRect(); C = { x: q.left - r.left + q.width / 2, y: q.top - r.top + q.height / 2, r: q.width / 2 };
      const no: [number, number][] = em ? [[C.x, C.y - C.r - 9], [C.x, C.y + C.r + 9]] : [[C.x - C.r - 9, C.y], [C.x + C.r + 9, C.y]];
      const faz = (sel: string, ent: boolean, cores: string[]) => [...b.querySelectorAll<HTMLElement>(sel)].map((el, i, l) => {
        const e = el.getBoundingClientRect(), cor = rgb(cores[i]); let p: [number, number];
        if (em) { const lis = el.parentElement!.getBoundingClientRect(); p = [r.width * (0.12 + (0.76 * (i + 0.5)) / l.length), ent ? lis.bottom - r.top + 6 : lis.top - r.top - 6]; } else p = [ent ? e.right - r.left + 16 : e.left - r.left - 16, e.top - r.top + e.height / 2];
        const a = ent ? p : no[1], z = ent ? no[0] : p, gr = g.createLinearGradient(a[0], a[1], z[0], z[1]);
        for (const [k, o] of ent ? [[0, 0.1], [0.3, 0.42], [1, 0.5]] : [[0, 0.5], [0.7, 0.42], [1, 0.1]]) gr.addColorStop(k, `rgba(${(ent ? k === 1 : k === 0) ? "214,226,255" : cor},${o})`);
        return { a, z, cor, ent, i, g: gr } as P;
      });
      fios = [...faz(".nu-e > li", true, entra.map((e) => e.cor)), ...faz(".nu-s > li", false, sai.map((s) => s.cor))];
    };
    const pt = (f: P, u: number): [number, number] => { const v = 1 - u, [ax, ay] = f.a, [zx, zy] = f.z, k = 0.56; const [bx, by, cx, cy] = em ? [ax, ay + (zy - ay) * k, zx, zy - (zy - ay) * k] : [ax + (zx - ax) * k, ay, zx - (zx - ax) * k, zy]; return [v * v * v * ax + 3 * v * v * u * bx + 3 * v * u * u * cx + u * u * u * zx, v * v * v * ay + 3 * v * v * u * by + 3 * v * u * u * cy + u * u * u * zy]; };
    const CICLO = 6.4, ent0 = (i: number) => i * 0.34, saiT = 3.1, S = 34;
    const cena = (t: number) => {
      g.clearRect(0, 0, W, H); g.globalCompositeOperation = "lighter"; const k = t % CICLO, abre = calmo ? 1 : sm(t / 1.6);
      for (const f of fios) {
        const N = em ? 6 : 11, lar = em ? 13 : 21, gira = Math.sin(t * 0.32 + f.i * 1.3 + (f.ent ? 0 : 2));
        g.strokeStyle = f.g; g.lineWidth = 0.8;
        for (let j = 0; j < N; j++) { const o = ((j + 0.5) / N) * 2 - 1; g.globalAlpha = 0.5 + 0.5 * Math.abs(o) ** 5; g.beginPath(); for (let s = 0; s <= S; s++) { const u = (s / S) * (f.ent ? abre : 1), [x, y] = pt(f, u), w = Math.sin(Math.PI * Math.min(1, u)) ** 0.9 * lar * (o * (0.55 + 0.45 * gira) + 0.16 * Math.sin(o * 2.4 + u * 4 + t * 0.5)); if (!f.ent && u > abre) break; em ? (s ? g.lineTo(x + w, y) : g.moveTo(x + w, y)) : s ? g.lineTo(x, y + w) : g.moveTo(x, y + w); } g.stroke(); }
        g.globalAlpha = 1;
        // a luz que corre: entra uma por vez, atravessa, e sai em leque
        const q = calmo ? -1 : (k - (f.ent ? ent0(f.i) : saiT + f.i * 0.12)) / (f.ent ? 1.35 : 1.25);
        if (q > 0 && q < 1.18) for (let s = 0; s < 22; s++) { const u = sm(q) - s * 0.011; if (u < 0 || u > 1) continue; const a = pt(f, u), z = pt(f, Math.max(0, u - 0.012)); g.strokeStyle = `rgba(${s < 6 ? "255,255,255" : f.cor},${((1 - s / 22) * 0.95 * (1 - sm((q - 1) / 0.18))).toFixed(3)})`; g.lineWidth = 1.9 * (1 - s / 28); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(z[0], z[1]); g.stroke(); }
      }
      // os dois pontos de encontro
      const bate = (x: number) => (x < 0 ? 0 : Math.exp(-x * 2.6)); let e1 = 0; for (let i = 0; i < entra.length; i++) e1 = Math.max(e1, bate(k - ent0(i) - 1.3)); const e2 = bate(k - saiT);
      if (fios.length) [[fios[0].z, calmo ? 0.4 : e1], [fios[entra.length]?.a, calmo ? 0.4 : e2]].forEach(([p, e]: any) => { if (!p) return; const R = 20 + e * 26, h = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], R); h.addColorStop(0, `rgba(196,214,255,${0.34 + 0.5 * e})`); h.addColorStop(0.3, `rgba(124,150,255,${0.12 + 0.18 * e})`); h.addColorStop(1, "rgba(110,120,255,0)"); g.fillStyle = h; g.beginPath(); g.arc(p[0], p[1], R, 0, TAU); g.fill(); g.fillStyle = `rgba(255,255,255,${0.75 + 0.25 * e})`; g.beginPath(); g.arc(p[0], p[1], 1.9 + e * 1.3, 0, TAU); g.fill(); });
      // o anel: a parte de cada tipo de sinal, em traço fino
      const som = sai.reduce((a, x) => a + x.n, 0) || 1, folga = sai.length > 1 ? 0.055 : 0; let ang = -Math.PI / 2; g.lineCap = "round";
      g.strokeStyle = "rgba(255,255,255,.075)"; g.lineWidth = 1; for (const r of [C.r - 1, C.r - 13]) { g.beginPath(); g.arc(C.x, C.y, r, 0, TAU); g.stroke(); }
      for (const x of sai) { const w = (x.n / som) * TAU, v = Math.max(0.01, w - folga) * abre; g.strokeStyle = `rgba(${rgb(x.cor)},.95)`; g.lineWidth = 2.6; g.beginPath(); g.arc(C.x, C.y, C.r - 1, ang + folga / 2, ang + folga / 2 + v); g.stroke(); ang += w; }
      if (!calmo) { const a = t * 0.42; g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1.1; g.beginPath(); g.arc(C.x, C.y, C.r - 13, a, a + 0.5); g.stroke(); const o = k - saiT; if (o > 0 && o < 1.6) { g.strokeStyle = `rgba(190,208,255,${(0.34 * (1 - o / 1.6)).toFixed(3)})`; g.lineWidth = 1; g.beginPath(); g.arc(C.x, C.y, C.r + 4 + sm(o / 1.6) * 34, 0, TAU); g.stroke(); } }
      g.lineCap = "butt"; g.globalCompositeOperation = "source-over";
    };
    const passo = (n: number) => { raf = 0; if (!ini) ini = n; cena((n - ini) / 1000); if (vis && !calmo) raf = requestAnimationFrame(passo); };
    const vai = () => { if (!raf) raf = requestAnimationFrame(passo); };
    mede(); vai(); const ro = new ResizeObserver(() => { mede(); vai(); }); ro.observe(b);
    const io = new IntersectionObserver(([x]) => { vis = x.isIntersecting; if (vis) vai(); }); io.observe(b);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="nu">
      <div className="fo-luz" aria-hidden="true"><i /><i /><i /></div>
      <header><h2>{titulo}</h2><p>{nota}</p></header>
      <div className="nu-m" ref={box}>
        <canvas ref={cv} aria-hidden="true" />
        <ul className="nu-e" aria-label="O que entra">{entra.map((e) => <li key={e.id}><button onClick={e.go} title={e.dica}><small><i style={{ background: e.cor }} />{e.nome}</small><b>{e.valor}</b><span>{e.frase}{e.semana ? <em>{e.semana}</em> : null}</span></button></li>)}</ul>
        <button className="nu-c" ref={mio} onClick={go} aria-label={`${total} sinais de mercado: ver todos`}><span><b>{NF.format(total)}</b><small>{total === 1 ? "sinal hoje" : "sinais hoje"}</small></span></button>
        <ul className="nu-s" aria-label="O que sai">{sai.map((s) => <li key={s.id}><button onClick={s.go}><small><i style={{ background: s.cor }} />{s.nome}</small><b>{s.n}</b><span><Tm>{s.ex}</Tm></span></button></li>)}</ul>
      </div>
      <footer><button className="nu-v" onClick={go}>Ver todos os sinais <Go /></button></footer>
    </section>
  );
}
