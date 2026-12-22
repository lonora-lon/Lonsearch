"use client";
/** Quem paga além do SUS: cadastro do CNES (quem declara atender particular/plano), CIHA (piso informado) e ANS (pessoas com plano).
 *  Carregado só pelas telas que usam, uma vez por sessão. Fontes diferentes nunca são somadas. */
import { useEffect, useMemo, useState } from "react";
import { readAll, supa } from "@/lib/supa";
import type { LO } from "./lonora";

export type PF = { part: boolean; plano: boolean };
let flagsP: Promise<Map<string, PF>> | null = null;
const loadFlags = () => (flagsP ??= readAll<{ cnes: string; int_part: boolean; int_plano: boolean }>("lo_payer_flags", "cnes,int_part,int_plano", (q: any) => q.or("int_part.eq.true,int_plano.eq.true"))
  .then((r) => new Map(r.map((x) => [x.cnes, { part: x.int_part, plano: x.int_plano }]))).catch((e) => { flagsP = null; throw e; }));
/** hospitais que declaram internação particular ou por plano no CNES */
export function usePayerFlags() {
  const [m, setM] = useState<Map<string, PF> | null>(null);
  useEffect(() => { let on = true; loadFlags().then((x) => on && setM(x)).catch(() => {}); return () => { on = false; }; }, []);
  return m;
}
let benP: Promise<{ by: Map<string, number>; period: string }> | null = null;
/** pessoas com plano de assistência médica por estado (ANS) */
export function useBenef() {
  const [b, setB] = useState<{ by: Map<string, number>; period: string } | null>(null);
  useEffect(() => {
    let on = true;
    benP ??= Promise.resolve(supa().from("lo_ans_benef").select("uf,period,benef_med").order("period", { ascending: false }).order("uf").limit(200)).then(({ data, error }) => {
      if (error || !data?.length) { benP = null; throw new Error("sem beneficiários"); }
      const period = data[0].period as string;
      return { period, by: new Map(data.filter((x: any) => x.period === period).map((x: any) => [x.uf as string, Number(x.benef_med)])) };
    });
    benP.then((x) => on && setB(x)).catch(() => {});
    return () => { on = false; };
  }, []);
  return b;
}
const shift = (c: string, k: number) => { const d = new Date(Date.UTC(Number(c.slice(0, 4)), Number(c.slice(4)) - 1 - k, 1)); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
/** CIHA: registros da linha fora do SUS por estado, em 12 meses corridos. Piso: só o que o hospital informou. */
export function useCiha(lo: LO, on: boolean) {
  const codes = useMemo(() => lo.procs.filter((p) => p.include && !p.code.startsWith("0702")).map((p) => p.code).sort(), [lo.procs]);
  const [r, setR] = useState<{ key: string; by: Map<string, { part: number; plano: number }>; part: number; plano: number; from: string; to: string } | null>(null);
  const key = codes.join(",");
  useEffect(() => {
    if (!on || !codes.length) return; let alive = true;
    (async () => {
      const { data } = await supa().from("lo_ciha_production").select("comp").order("comp", { ascending: false }).limit(1);
      const to = data?.[0]?.comp as string | undefined; if (!to) return;
      const from = shift(to, 11);
      const rows = await readAll<{ uf: string; payer: string; qty: number }>("lo_ciha_production", "uf,payer,qty", (q: any) => q.in("proc", codes) /* AUDIT-OK: códigos das linhas do recorte */.in("payer", ["particular", "plano"]).gte("comp", from));
      const by = new Map<string, { part: number; plano: number }>(); let part = 0, plano = 0;
      for (const x of rows) { const v = by.get(x.uf) || { part: 0, plano: 0 }; if (x.payer === "particular") { v.part += x.qty; part += x.qty; } else { v.plano += x.qty; plano += x.qty; } by.set(x.uf, v); }
      if (alive) setR({ key, by, part, plano, from, to });
    })().catch(() => {});
    return () => { alive = false; };
  }, [key, on]);
  return r && r.key === key ? r : null;
}
