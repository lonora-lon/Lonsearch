"use client";
/**
 * Kit "vivo" da Lonora: medidores e linhas finíssimas com movimento, e a regra única de números:
 * RESULTADO ZERO NÃO APARECE. Quem chama diz o que entra no lugar (outro fato ou a lacuna dita com honestidade).
 */
import React, { useEffect, useMemo, useRef, useState } from "react";

const still = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
export const br = (n: number, dig = 0) => n.toLocaleString("pt-BR", { maximumFractionDigits: dig, minimumFractionDigits: 0 });

/** "3 congressos", "1 congresso" ou nada quando é zero. */
export const cnt = (n: number | null | undefined, one: string, many: string) => (n ? `${br(n)} ${n === 1 ? one : many}` : null);
/** Junta só os fatos que existem: nunca "0 mesas", nunca separador solto. */
export const facts = (...p: (string | null | undefined | false)[]) => p.filter(Boolean).join(" · ");

/** Dia da palestra: "qui, 20/11". Sem dia lido = vazio (nunca "Invalid Date"). */
export function dayLabel(d?: string | null, year = false): string {
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return "";
  const x = new Date(d + "T12:00:00"); if (isNaN(x.getTime())) return "";
  return x.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", ...(year ? { year: "numeric" as const } : {}) }).replace(".", "");
}

/** Número que sobe até o valor (e anda até o novo valor quando o dado muda). */
export function Num({ v, dig = 0, pre = "", suf = "", ms = 900 }: { v: number; dig?: number; pre?: string; suf?: string; ms?: number }) {
  const [x, setX] = useState(v); const from = useRef(0), first = useRef(true);
  useEffect(() => {
    if (still() || !isFinite(v)) { setX(v); return; }
    const a = first.current ? v * 0.72 : from.current; first.current = false;
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => { const k = Math.max(0, Math.min(1, (t - t0) / ms)), e = 1 - Math.pow(1 - k, 4), val = a + (v - a) * e; from.current = val; setX(k === 1 ? v : val); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [v, ms]);
  return <span className="lv-num">{pre}{br(x, dig)}{suf}</span>;
}

/** Arco finíssimo com brilho que percorre a linha. `v` de 0 a 100. */
export function Arc({ v, size = 64, tone = "piscina", children, label }: { v: number; size?: number; tone?: "agua" | "piscina" | "roxo" | "laranja" | "mix"; children?: React.ReactNode; label?: string }) {
  const r = size / 2 - 3, c = 2 * Math.PI * r, k = Math.max(0, Math.min(100, v)) / 100;
  const id = useMemo(() => "a" + Math.random().toString(36).slice(2, 8), []);
  const [m, setM] = useState(false); useEffect(() => { const t = requestAnimationFrame(() => setM(true)); return () => cancelAnimationFrame(t); }, []);
  const col = { agua: "var(--p-agua)", piscina: "var(--p-pisc)", roxo: "var(--p-roxo)", laranja: "var(--p-lar)", mix: `url(#${id})` }[tone];
  return (
    <span className={`lv-arc t-${tone}`} style={{ width: size, height: size }} role={label ? "img" : undefined} aria-label={label ? `${label}: ${Math.round(v)}%` : undefined}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {tone === "mix" ? <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--p-roxo)" /><stop offset=".5" stopColor="var(--p-pisc)" /><stop offset="1" stopColor="var(--p-agua)" /></linearGradient></defs> : null}
        <circle cx={size / 2} cy={size / 2} r={r} className="tr" />
        <circle cx={size / 2} cy={size / 2} r={r} className="fl" stroke={col} strokeDasharray={`${m ? k * c : 0} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        {k > 0.04 ? <g className="cm"><circle cx={size / 2} cy={3} r="1.9" fill={tone === "mix" ? "var(--p-agua)" : col} /></g> : null}
      </svg>
      <span className="in">{children}</span>
    </span>
  );
}

/** Linha fina que se desenha, com o último ponto pulsando. */
export function Wave({ values, w = 120, h = 30, tone = "piscina", area = true }: { values: number[]; w?: number; h?: number; tone?: "agua" | "piscina" | "roxo" | "laranja"; area?: boolean }) {
  const id = useMemo(() => "w" + Math.random().toString(36).slice(2, 8), []);
  if (values.length < 3 || !values.some((x) => x > 0)) return null;
  const max = Math.max(...values), min = Math.min(...values), sp = max - min || 1;
  const P = values.map((v, i) => [4 + (i / (values.length - 1)) * (w - 10), h - 5 - ((v - min) / sp) * (h - 11)] as const);
  let d = `M${P[0][0]},${P[0][1]}`; for (let i = 1; i < P.length; i++) { const [x0, y0] = P[i - 1], [x1, y1] = P[i], mx = (x0 + x1) / 2; d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`; }
  const [lx, ly] = P[P.length - 1];
  return (
    <svg className={`lv-wave t-${tone}`} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".16" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
      {area ? <path d={`${d} L${lx},${h} L${P[0][0]},${h} Z`} fill={`url(#${id})`} className="ar" /> : null}
      <path d={d} className="ln" pathLength={1} /><circle cx={lx} cy={ly} r="5" className="pl" /><circle cx={lx} cy={ly} r="1.9" className="pt" />
    </svg>
  );
}

/** Barra finíssima com reflexo correndo. */
export function Thread({ v, tone = "piscina" }: { v: number; tone?: "agua" | "piscina" | "roxo" | "laranja" }) {
  const [m, setM] = useState(false); useEffect(() => { const t = requestAnimationFrame(() => setM(true)); return () => cancelAnimationFrame(t); }, []);
  return <span className={`lv-thread t-${tone}`} aria-hidden="true"><i style={{ width: `${m ? Math.max(1.5, Math.min(100, v)) : 0}%` }} /></span>;
}

export type Fact = { v?: number | null; txt?: React.ReactNode; l: React.ReactNode; tone?: "agua" | "piscina" | "roxo" | "laranja"; pre?: string; suf?: string; dig?: number; gauge?: number | null; wave?: number[]; go?: () => void; tip?: string };
/** Faixa de números vivos: recebe candidatos em ordem de importância e mostra só os que têm resultado (até `max`). */
export function Facts({ list, max = 4 }: { list: (Fact | null | undefined | false)[]; max?: number }) {
  const ok = (list.filter(Boolean) as Fact[]).filter((f) => (f.txt != null && f.txt !== "") || (f.v != null && isFinite(f.v) && Math.abs(f.v) > 0)).slice(0, max);
  if (!ok.length) return null;
  return (
    <div className="lv-facts" style={{ ["--n" as any]: ok.length }}>
      {ok.map((f, i) => {
        const T: any = f.go ? "button" : "div";
        return (
          <T key={i} className={`lv-fact t-${f.tone || "piscina"}`} onClick={f.go} title={f.tip}>
            {f.gauge != null && f.gauge > 0 ? <Arc v={f.gauge} size={40} tone={f.tone || "piscina"} /> : <i className="dt" />}
            <span className="tx"><b>{f.txt ?? <Num v={f.v!} pre={f.pre} suf={f.suf} dig={f.dig} />}</b><small>{f.l}</small></span>
            {f.wave ? <Wave values={f.wave} w={86} h={30} tone={f.tone || "piscina"} /> : null}
          </T>
        );
      })}
    </div>
  );
}

/** Carga ao vivo: cada base aparece quando chega. Enquanto não chegou, ninguém lê "zero" como se fosse fato. */
/** Espera curta. Passou de 15 s, a tela explica e oferece recarregar: ninguém fica olhando um "Carregando…" sem fim. */
export function Waiting({ children = "Carregando…" }: { children?: React.ReactNode }) {
  const [slow, setSlow] = useState(false); useEffect(() => { const t = setTimeout(() => setSlow(true), 15000); return () => clearTimeout(t); }, []);
  return <div style={{ display: "grid", justifyItems: "center", gap: 4 }}><span className="live"><span className="dot on" />{children}</span>{slow ? <div className="lv-slow" role="status"><span>Está demorando mais que o normal. A Lonora continua tentando sozinha.</span><button className="lo-btn-ghost" onClick={() => location.reload()}>Recarregar agora</button></div> : null}</div>;
}
export function LiveLoading({ steps, bases, title }: { steps: Record<string, number>; bases: string[]; title: string }) {
  const got = bases.filter((b) => b in steps).length, k = Math.round((got / Math.max(1, bases.length)) * 100);
  const total = Object.values(steps).reduce((a, b) => a + Math.max(0, b), 0);
  // nunca fica girando sem explicação: depois de 20 s a tela diz o que está havendo e oferece recarregar
  const [slow, setSlow] = useState(false); useEffect(() => { const t = setTimeout(() => setSlow(true), 20000); return () => clearTimeout(t); }, []);
  return (
    <div className="page lv-load" aria-live="polite">
      <Arc v={Math.max(4, k)} size={132} tone="mix"><b>{total ? <Num v={total} ms={600} /> : "···"}</b><small>{total ? "registros lidos" : "abrindo as bases"}</small></Arc>
      <h2>{title}</h2>
      <ul>{bases.map((b) => <li key={b} className={b in steps ? (steps[b] < 0 ? "no" : "ok") : ""}><i />{b}{b in steps ? <em>{steps[b] < 0 ? "sem resposta" : br(steps[b])}</em> : <em className="w" />}</li>)}</ul>
      {slow ? <div className="lv-slow" role="status"><span>O banco está demorando mais que o normal. A Lonora continua tentando sozinha.</span><button className="lo-btn-ghost" onClick={() => location.reload()}>Recarregar agora</button></div> : null}
    </div>
  );
}

/** Quando não há resultado: diz o que isso quer dizer e oferece o próximo caminho útil (nunca "0" nem caixa vazia). */
export function Instead({ children, act, tone = "roxo" }: { children: React.ReactNode; act?: { l: string; go: () => void } | null; tone?: "agua" | "piscina" | "roxo" | "laranja" }) {
  return <div className={`lv-instead t-${tone}`}><span className="rd" aria-hidden="true"><i /><i /><i /></span><p>{children}</p>{act ? <button onClick={act.go}>{act.l} →</button> : null}</div>;
}
