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
    const f = () => setOn(navigator.onLine !== false); f(); const a = setTimeout(() => setT(1), 4500), b = setTimeout(() => setT(2), 18000);
    window.addEventListener("online", f); window.addEventListener("offline", f); return () => { clearTimeout(a); clearTimeout(b); window.removeEventListener("online", f); window.removeEventListener("offline", f); };
  }, []);
  return !on ? "Você está sem internet agora. Quando o sinal voltar, a página abre sozinha." : t === 2 ? "Continua chegando. Não precisa fazer nada: a página abre sozinha." : t === 1 ? "A primeira vez leva alguns segundos. Nas próximas, abre na hora." : "";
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
      <p className={`ab-m ${msg ? "on" : ""}`}>{msg || " "}</p>
      <div className="ab-r" aria-hidden="true">{[72, 58, 66, 50].map((w, i) => <div key={i} style={{ ["--w" as any]: `${w}%`, ["--i" as any]: i }}><i /><span><i /><i /></span></div>)}</div>
    </div>
  );
}
