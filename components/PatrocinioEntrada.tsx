"use client";
import React from "react";
import type { CI } from "./congressIntel";
import { type Pat, passoDe, PASSOS, feito, SIT } from "./patrocinio";
import { today } from "./ui";
import "./pages/patrocinio.css";

/** Portas do "Vou patrocinar": as mesmas peças no Personal e na página. Ordem sempre por data, nunca por preferência. */
const mes = (d: string) => new Date(d + "T12:00").toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
const lugar = (c: { city?: string | null; state?: string | null }) => [c.city, c.state].filter(Boolean).join("/") || "local a confirmar";
const falta = (n: number | null | undefined, prev?: unknown) => (n == null ? "" : n <= 0 ? "agora" : prev ? "previsto" : n === 1 ? "amanhã" : `em ${n} dias`);
export function Linha({ x, go }: { x: CI; go: () => void }) {
  const d = x.c.start_date || "";
  return <button className="pt-ln" onClick={go}><span className="d">{x.predicted ? <b className="p">{mes(d)}</b> : <b>{d.slice(8, 10)}</b>}<small>{x.predicted ? d.slice(0, 4) : `${mes(d)}${d.slice(0, 4) !== today().slice(0, 4) ? ` ${d.slice(2, 4)}` : ""}`}</small></span><span className="n"><b>{x.c.name}</b><small>{lugar(x.c)}</small></span><em>{falta(x.daysTo, x.predicted)}</em><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg></button>;
}
/** o que a empresa já começou: mostra só o passo de agora */
export function EmCurso({ p, x, go }: { p: Pat; x: CI | null; go: () => void }) {
  const t = today(), c = x?.c || p, a = passoDe(p.data, c, t), ini = c.start_date || "", n = ini ? Math.round((Date.parse(ini) - Date.parse(t)) / 864e5) : null, fim = (("end_date" in c && c.end_date) || ini) as string, l = PASSOS.filter((k) => (fim < t ? k.n > 0 : k.n <= 0));
  return <button className="pt-cur" onClick={go}><span className="pt-luz" aria-hidden="true"><i /><i /><i /></span>
    <span className="t"><b>{x?.c.name || p.name}</b><em>{fim < t ? "encerrado" : falta(n, x?.predicted)}</em></span>
    <span className="a">{p.data.status === "nao" ? SIT.nao : a ? <><small>Agora</small>{a.t}</> : <><small>Tudo pronto</small>{fim < t ? "Guardado para a próxima edição" : "Agora é só ir"}</>}</span>
    <span className="tr" aria-hidden="true">{l.map((k) => <i key={k.k} className={feito(p.data, k.k) ? "ok" : a?.k === k.k ? "aq" : ""} />)}</span></button>;
}
