"use client";
/**
 * A espera que já entrega (23/12/2026, ordem do Thiago: "zero frustração"). Enquanto a página chega, ela já aparece no formato final e conta o que
 * já chegou: o próximo congresso, quem está nas programações, os hospitais. Nunca "Carregando", nunca "está demorando", nunca um botão para a pessoa resolver:
 * a Lonora pede de novo sozinha e a página abre sozinha. Da segunda vez em diante, abre com a última leitura guardada (lib/cofre.ts).
 */
import { useEffect, useState } from "react";
import { Fios } from "./Fios";
import { Num } from "./Live";
import { todayBR } from "@/lib/crawler/dates";
import type { LS } from "./store";

export function useSinal() {
  const [on, setOn] = useState(true), [t, setT] = useState(0);
  useEffect(() => {
    const f = () => setOn(navigator.onLine !== false); f(); const a = setTimeout(() => setT(1), 7000), b = setTimeout(() => setT(2), 20000);
    window.addEventListener("online", f); window.addEventListener("offline", f); return () => { clearTimeout(a); clearTimeout(b); window.removeEventListener("online", f); window.removeEventListener("offline", f); };
  }, []);
  return !on ? "Você está sem internet agora. Quando o sinal voltar, a página abre sozinha." : t === 2 ? "Continua chegando. Não precisa fazer nada: a página abre sozinha." : t === 1 ? "Cruzando as bases da sua linha. Nas próximas vezes, abre na hora." : "";
}
/** a linha que acompanha a abertura (30/12/2026, pedido do Thiago): anda com o que já chegou e, entre uma base e outra, continua andando devagar; nunca volta e nunca para em 100% antes de a página abrir */
// a abertura passa por mais de uma tela de espera: a linha continua de onde parou (zera só depois de 4 s sem espera)
const PG = { t0: 0, v: 0, fim: 0 };
export function Progresso({ real }: { real: number }) {
  const [t0] = useState(() => { const n = Date.now(); if (n - PG.fim > 4000) { PG.t0 = n; PG.v = 0.04; } return PG.t0; }), [v, setV] = useState(() => PG.v);
  useEffect(() => { let raf = 0; const go = () => { const s = (Date.now() - t0) / 1000, alvo = Math.min(0.96, Math.max(0.85 * real, 0) + 0.15 * (1 - Math.exp(-s / 3)) + 0.06 * (1 - Math.exp(-s / 12))); setV((x) => { const y = Math.max(x, x + (alvo - x) * 0.08); PG.v = y; return y; }); raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go); return () => { cancelAnimationFrame(raf); PG.fim = Date.now(); }; }, [real, t0]);
  return <div className="ab-pg" role="progressbar" aria-label="Abrindo a página" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)}><span><i style={{ transform: `scaleX(${v})` }} /></span><small>{Math.round(v * 100)}%</small></div>;
}
export function Abrindo({ titulo, area, ls, steps, bases = [] }: { titulo?: string; area?: string; ls?: LS; steps?: Record<string, number>; bases?: string[] }) {
  const msg = useSinal(), hoje = todayBR();
  const fut = ls?.ready ? ls.congresses.filter((c) => c.status !== "descartado" && (c.start_date || "") >= hoje).sort((a, b) => a.start_date!.localeCompare(b.start_date!)) : [], px = fut[0];
  const dias = px ? Math.round((Date.parse(px.start_date! + "T12:00Z") - Date.parse(hoje + "T12:00Z")) / 864e5) : 0;
  const got = (ls?.ready ? 1 : 0) + (ls?.peopleReady ? 1 : 0) + bases.filter((b) => b in (steps || {})).length, tot = 2 + bases.length;
  const h = steps?.["Produção SUS"], f = [
    { k: "Congressos no calendário", v: fut.length, s: "com data anunciada" },
    { k: "Palestrantes", v: ls?.peopleReady ? ls.people.length : 0, s: "nas programações lidas" },
    ...(bases.length ? [{ k: "Produção no SUS", v: h && h > 0 ? h : 0, s: "registros oficiais lidos" }] : []),
  ];
  return (
    <div className="page ab" role="status" aria-live="polite">
      <section className="fo-capa ab-c">
        <div className="fo-luz" aria-hidden="true"><i /><i /><i /></div>
        <span className="ab-l" aria-hidden="true"><i style={{ transform: `scaleX(${ls ? Math.max(0.06, got / tot) : 0.3})` }} /></span>
        {area ? <span className="fo-k">{area}</span> : null}
        <h2>{px ? <>{titulo || "Lonora"}<small className="fade-in">Enquanto a página abre: o próximo é {px.name}{dias > 0 ? <>, <b className="a">em {dias} {dias === 1 ? "dia" : "dias"}</b></> : <>, <b className="a">hoje</b></>}{px.city ? ` (${px.city})` : ""}.</small></> : <>{titulo || "Abrindo a Lonora"}<i className="ab-t" /></>}</h2>
        <Fios n={3} />
        {ls ? <ol className="ab-f" style={{ ["--n" as any]: f.length }}>{f.map((x) => <li key={x.k}><small>{x.k}</small>{x.v ? <><b><Num v={x.v} ms={700} /></b><span>{x.s}</span></> : <><i className="ab-n" /><i className="ab-s" /></>}</li>)}</ol> : null}
      </section>
      <Progresso real={ls ? got / tot : steps ? Math.min(1, Object.keys(steps).length / 14) : 0} />
      <p className={`ab-m ${msg ? "on" : ""}`}>{msg || " "}</p>
      <div className="ab-r" aria-hidden="true">{[72, 58, 66, 50].map((w, i) => <div key={i} style={{ ["--w" as any]: `${w}%`, ["--i" as any]: i }}><i /><span><i /><i /></span></div>)}</div>
    </div>
  );
}
