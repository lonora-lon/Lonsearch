"use client";
import { Arc, facts } from "./Live";
import { useContext } from "react";
import { naoAula } from "@/lib/intel/naoAula";
import { LoCtx, talkOf, parte } from "./lonora";
import { today, sameBrand } from "./ui";
import type { Appearance, Congress } from "./store";

/**
 * Trajetória documentada do palestrante na linha escolhida (arquivo de métricas, bloco A). Só fatos das programações
 * públicas, sem nota, posição ou "influência": quantas aulas dele são do tema, quando foi a última e em que papel.
 */
type T = Appearance & { c: Congress };
const LEAD = /moderador|coordenador|presidente|secret/;
const DEB = /debatedor/;
const SAT = /sat[eé]lite|simp[oó]sio (da )?ind[uú]stria|simp[oó]sio patrocinad|industry symposium/i;
const nrm = (s?: string | null) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const pc = (a: number, b: number) => (b ? parte(a / b) : "");
const fmtM = (d: string) => new Date(d + "T12:00").toLocaleDateString("pt-BR", { month: "short", year: "numeric" }).replace(".", "");

export function PersonFocus({ talks }: { talks: T[] }) {
  const lo = useContext(LoCtx);
  const fam = lo?.fam;
  if (!fam || !talks.length) return null;
  // aula distinta da pessoa (o mesmo título no mesmo horário lido duas vezes conta 1)
  const uniq = new Map<string, T>();
  for (const t of talks) { const k = `${t.congress_id}|${nrm(t.talk)}|${t.day || ""}|${t.start_time || ""}|${LEAD.test(t.role || "") ? "mesa" : DEB.test(t.role || "") ? "deb" : "aula"}`; if (!uniq.has(k)) uniq.set(k, t); }
  const all = [...uniq.values()].filter((t) => t.c.status !== "descartado");
  const aulas = all.filter((t) => !LEAD.test(t.role || "") && !DEB.test(t.role || "") && !naoAula(t.talk));
  const isF = (t: T) => talkOf(fam, t.talk, t.session);
  const famAll = all.filter(isF);
  const famA = aulas.filter(isF);
  const direct = famA.filter((t) => fam.talk.test(t.talk || "")).length;
  if (!famAll.length) return null; // sem participação no tema: nada a mostrar (o resto do perfil segue abaixo)
  const td = today();
  const cut = new Date(Date.parse(td) - 3 * 365 * 864e5).toISOString().slice(0, 10);
  const past = famAll.filter((t) => (t.c.start_date || "") <= td);
  const recent = past.filter((t) => (t.c.start_date || "") >= cut);
  const eds = [...new Map(recent.map((t) => [t.c.id, t.c])).values()];
  const brands: Congress[] = []; for (const c of eds) if (!brands.some((b) => sameBrand(b, c))) brands.push(c);
  const last = past.map((t) => t.c.start_date || "").sort().pop();
  const next = famAll.map((t) => t.c.start_date || "").filter((d) => d > td).sort()[0];
  const sat = famAll.filter((t) => SAT.test(`${t.session || ""} ${t.talk || ""}`)).length;
  const lead = famAll.filter((t) => LEAD.test(t.role || "")).length;
  const deb = famAll.filter((t) => DEB.test(t.role || "")).length;
  const spk = famAll.length - lead - deb;
  const bar = (n: number, cls: string) => (n ? <i className={cls} style={{ flex: n }} /> : null);
  return (
    <div className="ix-box pf">
      <div className="ix-box-h">Trajetória em {fam.short.toLowerCase()} · programações públicas</div>
      <div className="pf-g">
        {famA.length && aulas.length < 5 ? <div><span>Aulas sobre o tema</span><b>{famA.length}<small> de {aulas.length} lida{aulas.length === 1 ? "" : "s"}</small></b><small>{facts(direct ? `${direct} com o tema no título` : null, famA.length - direct ? `${famA.length - direct} pelo tema da sessão` : null)}</small></div> : famA.length ? <div className="pf-foc"><Arc v={(famA.length / Math.max(1, aulas.length)) * 100} size={62} tone="roxo"><b style={{ fontSize: 14 }}>{pc(famA.length, aulas.length)}</b></Arc><div><span>Foco no tema</span><b>{famA.length}<small> de {aulas.length} aula{aulas.length === 1 ? "" : "s"} distinta{aulas.length === 1 ? "" : "s"}</small></b><small>{facts(direct ? `${direct} com o tema no título` : null, famA.length - direct ? `${famA.length - direct} pelo tema da sessão` : null)}</small></div></div>
          : <div><span>Presença no tema</span><b>{famAll.length}<small> participaç{famAll.length === 1 ? "ão" : "ões"} em debate ou mesa</small></b><small>conduz a conversa sobre o tema, sem palestra própria lida até aqui</small></div>}
        <div><span>{eds.length ? "Últimos 3 anos" : "Recência"}</span>{eds.length ? <b>{eds.length}<small> ediç{eds.length === 1 ? "ão" : "ões"} de {brands.length} congresso{brands.length === 1 ? "" : "s"}</small></b> : <b>{fmtM(next || last || "")}<small>{next ? " próxima participação" : " última participação"}</small></b>}<small>{facts(last ? `última participação em ${fmtM(last)}` : null, next ? `próxima anunciada em ${fmtM(next)}` : null)}</small></div>
      </div>
      {famAll.length < 3 ? null : <div className="pf-role" aria-label="Papel na grade">
        <div className="pf-bar">{bar(spk, "a")}{bar(deb, "b")}{bar(lead, "c")}</div>
        <div className="pf-leg">{spk ? <span><i className="a" />Palestrante {spk} ({pc(spk, famAll.length)})</span> : null}{deb ? <span><i className="b" />Debatedor {deb} ({pc(deb, famAll.length)})</span> : null}{lead ? <span><i className="c" />Mesa e moderação {lead} ({pc(lead, famAll.length)})</span> : null}{sat ? <span><i className="d" />Em simpósio satélite {sat}</span> : null}</div>
      </div>}
      <p className="ix-note">Contagem das programações publicadas que a Lonora leu; não mede qualidade nem influência. Palestra com o mesmo título e horário conta uma vez; debate e mesa ficam fora do foco.</p>
    </div>
  );
}
