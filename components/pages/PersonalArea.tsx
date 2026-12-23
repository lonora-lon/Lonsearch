"use client";
/**
 * Personal das áreas sem linha de produto (oncologia, endocrinologia, hematologia): a farmacêutica também entra e já lê o dia.
 * Só o que a base tem para essas áreas: congressos, programações, quem falou e temas. Sem nota de médico e sem indicação de congresso.
 */
import { naoAula } from "@/lib/intel/naoAula";
import { useMemo } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { useMe } from "../me";
import { AREA_META } from "./Home";
import { useIntel, LegalNote } from "./Intel";
import { temaPorId, lidos } from "../livro";
import { today, fmtRange, buildSeries } from "../ui";
import { isLead } from "./Talks";
import { Pergunte, Sec, Pt, Rings, s1, short, inDays } from "./Personal";
import { Gente, tituloAula, type Pessoa } from "../Quem";
import "./personal.css";

const f = (n: number) => Math.round(n).toLocaleString("pt-BR");
const mes = (d: string) => new Date(d + "T12:00").toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
export function PersonalArea({ ls, nav }: { ls: LS; nav: Nav }) {
  const { me } = useMe(), I = useIntel(ls), t = today(), A = AREA_META[ls.area].label, area = A.toLowerCase();
  const D = useMemo(() => {
    const ok = ls.congresses.filter((c) => c.status !== "descartado" && c.start_date), lim = new Date(Date.parse(t) + 365 * 864e5).toISOString().slice(0, 10);
    const fut = ok.filter((c) => (c.end_date || c.start_date!) >= t && c.start_date! <= lim).sort((a, b) => a.start_date!.localeCompare(b.start_date!));
    const prev = buildSeries(ls.congresses).filter((s) => s.predicted && s.predicted >= t && s.predicted <= lim).sort((a, b) => a.predicted!.localeCompare(b.predicted!));
    // aulas (mesa e moderação não contam) por tema, cada pessoa com a aula mais recente dela no tema
    const aulas = I.tagged.filter(({ t: x }) => !isLead(x.role) && x.role !== "convidado" && !naoAula(x.talk)), T = temaPorId(ls.area);
    const th = new Map<string, { n: number; who: Map<string, Pessoa> }>();
    const pes = (x: any, n: number): Pessoa => ({ id: x.person_id, name: x.medico, talk: tituloAula(x.talk, x.session), cid: x.congress_id, cong: short(x.c.name), year: (x.c.start_date || "").slice(0, 4), theme: false, n });
    for (const { t: x, th: ids } of aulas) for (const id of ids) { const o = th.get(id) || { n: 0, who: new Map() }; const a = o.who.get(x.person_id); if (!a || a.year < (x.c.start_date || "").slice(0, 4)) o.who.set(x.person_id, pes(x, 1)); th.set(id, o); }
    for (const { th: ids } of I.dist) for (const id of ids) { const o = th.get(id); if (o) o.n++; } // aula distinta: com dois nomes, conta uma
    const temas = [...th.entries()].filter(([id]) => T.get(id)).map(([id, o]) => ({ id, l: T.get(id)!.label, n: o.n, who: [...o.who.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) })).sort((a, b) => b.n - a.n);
    const by = new Map<string, any[]>(); for (const { t: x } of aulas) by.set(x.congress_id, [...(by.get(x.congress_id) || []), x]);
    const lidas = [...by.entries()].map(([id, l]) => ({ c: ls.byId.get(id)!, l })).filter((x) => x.c && x.l.length >= 10).sort((a, b) => (b.c.start_date || "").localeCompare(a.c.start_date || "")).slice(0, 3)
      .map((x) => { const m = new Map<string, Pessoa>(); for (const y of x.l) if (!m.has(y.person_id)) m.set(y.person_id, pes(y, 1)); return { ...x, who: [...m.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) }; });
    return { fut, prev, temas, aulas: I.dist.length, pes: new Set(aulas.map(({ t: x }) => x.person_id)).size, lidas, cong: lidos(ls).size };
  }, [ls.congresses, I, t]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = (me?.user?.name || "").split(" ")[0], hour = Number(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" }));
  const nx = D.fut[0], n = nx ? Math.round((Date.parse(nx.start_date!) - Date.parse(t)) / 864e5) : 0, top = D.temas[0], perfil = (id: string) => nav.go("perfis", id);
  const cor = ["#38BDF8", "#2DD4BF", "#A78BFA", "#FDBA74"], maxT = Math.max(1, ...D.temas.map((x) => x.n));
  return (
    <div className="page fade-in ps">
      <section className="ps-cover">
        <div className="ps-aur" aria-hidden="true"><i /><i /><i /></div>
        <div className="ps-lead">
          <h1>{hour < 5 || hour >= 18 ? "Boa noite" : hour < 12 ? "Bom dia" : "Boa tarde"}{first ? `, ${first}` : ""}.</h1>
          <p>{D.fut.length ? <><b className="p">{s1(D.fut.length, "congresso", "congressos")}</b> de {area} {D.fut.length === 1 ? "tem" : "têm"} data marcada nos próximos 12 meses.</> : <>A agenda de {area} dos próximos 12 meses ainda não tem data anunciada.</>}</p>
          <ul className="ps-pts">
            {nx ? <li className="k-e"><Pt k="e" /><span><b>O próximo é <b className="l">{n <= 0 ? "agora" : inDays(n)}</b></b><small>{short(nx.name)}{nx.city ? `, ${nx.city}/${nx.state}` : ""}</small></span></li> : null}
            {top ? <li className="k-p"><Pt k="p" /><span><b><b className="r">{top.l}</b> é o tema mais falado</b><small>{s1(top.n, "aula", "aulas")} de {s1(top.who.length, "médico", "médicos")}, nas programações lidas</small></span></li> : null}
            {D.pes ? <li className="k-c"><Pt k="c" /><span><b><b className="a">{s1(D.pes, "médico", "médicos")}</b> com aula registrada</b><small>{s1(D.aulas, "aula", "aulas")} em {s1(D.cong, "congresso lido", "congressos lidos")}, com tema, data e fonte</small></span></li> : null}
          </ul>
        </div>
        {D.temas.length > 1 ? <Rings list={D.temas.slice(0, 4).map((x, i) => ({ v: x.n / D.aulas, l: `das aulas foram sobre ${x.l.charAt(0).toLowerCase() + x.l.slice(1)}`, s: `${f(x.n)} de ${f(D.aulas)}`, c: cor[i] }))} /> : null}
      </section>
      <Pergunte area={ls.area} go={(q) => nav.go("pergunte", q)} />

      {D.fut.length + D.prev.length ? <Sec className="ps-gr" t={<>Próximos <em className="gc">congressos</em></>} s="Em ordem de data. Toque em um para ver a ficha." more={{ l: "Agenda completa", go: () => nav.go("congressos") }}>
        <div className="ps-lin">
          {D.fut.slice(0, 6).map((c) => { const d = c.start_date!, k = Math.round((Date.parse(d) - Date.parse(t)) / 864e5); return <button key={c.id} className="ps-ln" onClick={() => nav.go("ficha", c.id)}><span className="d"><b>{d.slice(8, 10)}</b><small>{mes(d)} {d.slice(0, 4)}</small></span><span className="n"><b>{c.name}</b><small>{[c.city, c.state].filter(Boolean).join("/") || "Local a confirmar"}</small><small className="q">{ls.gradeIds.has(c.id) ? <span className="tx-cur">Programação lida, aula por aula</span> : "A programação ainda não saiu; os robôs conferem todo dia"}</small></span><em>{k <= 0 ? "Acontecendo" : k === 1 ? "Amanhã" : `Em ${k} dias`}</em><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg></button>; })}
        </div>
        {D.prev.length ? <p className="ps-note">Previstos pelo histórico, ainda sem data anunciada: {D.prev.slice(0, 4).map((x) => `${short(x.label || x.last.name)} (${mes(x.predicted!)} ${x.predicted!.slice(0, 4)})`).join(", ")}{D.prev.length > 4 ? ` e mais ${D.prev.length - 4}` : ""}.</p> : null}
      </Sec> : null}

      {D.temas.length ? <Sec className="ps-gr" t={<>Do que se fala, e <em className="gc">quem fala</em></>} s="Os temas mais presentes nas programações lidas. Os nomes vêm de A a Z, com a aula de cada um." more={{ l: "Todos os temas", go: () => nav.go("temas") }}>
        <div className="ps-tm">{D.temas.slice(0, 6).map((x, i) => <article key={x.id}><header><b>{x.l}</b><span>{s1(x.n, "aula", "aulas")} de {s1(x.who.length, "médico", "médicos")}</span></header><i className="bar"><u style={{ width: `${Math.max(3, (x.n / maxT) * 100)}%`, background: cor[i % 4] }} /></i><Gente list={x.who} go={perfil} max={2} /></article>)}</div>
      </Sec> : null}

      {D.lidas.length ? <Sec t="Programações lidas mais recentes" s="Quem deu aula em cada uma." more={{ l: "Todas as programações", go: () => nav.go("programacoes") }}>
        <div className="ps-tm">{D.lidas.map((x) => <article key={x.c.id}><header><b>{x.c.name}</b><span>{[fmtRange(x.c.start_date, x.c.end_date), [x.c.city, x.c.state].filter(Boolean).join("/")].filter(Boolean).join(" · ")}. {s1(x.l.length, "participação", "participações")} de {s1(x.who.length, "médico", "médicos")}</span></header><Gente list={x.who} go={perfil} max={3} semCong /></article>)}</div>
      </Sec> : null}
      <p className="ps-note">Em {area}, a Lonora acompanha congressos, programações, palestrantes e temas.{me?.role === "dono" ? " Hospitais, SUS e editais existem nas áreas com linhas de dispositivos: vascular, cardiologia, urologia e ortopedia." : ""}</p>
      <LegalNote />
    </div>
  );
}
export default PersonalArea;
