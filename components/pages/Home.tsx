"use client";
/**
 * Tela inicial (logo depois do login). Três respostas, nesta ordem:
 *  1. onde entro (especialidades) e como a Lonora chega ao número (painel grafite, com os números reais da especialidade);
 *  2. qual pergunta eu quero responder (perguntas da indústria ligadas à tela que responde);
 *  3. como leio o número e de onde ele vem (fato, projeção, estimativa e bases com a data da leitura).
 * Congressos aparecem por data, nunca como indicação.
 */
import { ligada } from "@/lib/intel/ativas";
import { logout } from "../logout";
import { todayBR } from "@/lib/crawler/dates";
import React, { useEffect, useRef, useState } from "react";
import { supa, readAll } from "@/lib/supa";
import type { Area } from "../store";
import { Brain, Marca } from "../Brand";
import { useMe } from "../me";
import { FAMILIES } from "../lonora";
import { THEMES } from "@/lib/intel/themes";
import { NATURE, Nature, type NatureK } from "../Nature";
import { Bridge, useStep, type BridgeStat } from "./Bridge";
import { br } from "../Live";
import "./home.css";

export const AREA_META: Record<Area, { label: string; color: string; sub: string; c1: string; c2: string }> = {
  vascular: { label: "Vascular", color: "#E5484D", sub: "Cirurgia vascular, angiologia e endovascular", c1: "#ff8a8f", c2: "#c2272d" },
  urologia: { label: "Urologia", color: "#2F7CF6", sub: "Urologia, uro-oncologia, endourologia e andrologia", c1: "#7fb2ff", c2: "#1b5fd1" },
  cardiologia: { label: "Cardiologia", color: "#8B5CF6", sub: "Clínica, hemodinâmica, arritmia e imagem", c1: "#bba0ff", c2: "#6a3fe0" },
  oncologia: { label: "Oncologia", color: "#12A594", sub: "Clínica, radioterapia, cirurgia oncológica e mastologia", c1: "#6fe0cf", c2: "#0b7f71" },
  endocrinologia: { label: "Endocrinologia", color: "#F59E0B", sub: "Diabetes, obesidade, tireoide e osteometabolismo", c1: "#ffd27a", c2: "#c46f00" },
  ortopedia: { label: "Ortopedia", color: "#EC4899", sub: "Trauma, joelho, quadril, coluna, mão e ombro", c1: "#ff9fcd", c2: "#c0256e" },
  hematologia: { label: "Hematologia", color: "#4D9F0C", sub: "Hemoterapia, TMO, terapia celular e hemostasia", c1: "#a6e36b", c2: "#3b7d07" },
};
const ORDER: Area[] = ["vascular", "urologia", "cardiologia", "oncologia", "endocrinologia", "ortopedia", "hematologia"].filter(ligada) as Area[];
type Cg = { id: string; area: Area | null; name: string; start_date: string | null; end_date: string | null };
type Stat = { next: number; running: boolean; first?: Cg };
type Deep = { people?: number; talks?: number; hosp?: number; spec?: number; q12?: number };
type Run = { motor: string; finished_at: string | null; status: string | null };

/** só leitura que terminou conta como "lida": erro e execução interrompida não. */
const good = (r: Run) => !!r.finished_at && (r.status === "ok" || r.status === "parcial");
const LAST = "lonora.ultima-area";
const lastArea = () => { try { return localStorage.getItem(LAST) as Area | null; } catch { return null; } };
const days = (iso: string) => Math.round((Date.parse(iso + "T12:00:00Z") - Date.parse(todayBR() + "T12:00:00Z")) / 864e5);
const when = (c: Cg) => { const d = c.start_date ? days(c.start_date) : null; return d == null ? "" : d > 1 ? `em ${d} dias` : d === 1 ? "amanhã" : d === 0 ? "começa hoje" : "acontecendo agora"; };
const dm = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "long" });
const count = async (q: PromiseLike<{ count: number | null; error: unknown }>) => { try { const r = await q; return r.error ? undefined : r.count ?? undefined; } catch { return undefined; } };

export default function Home({ allowed }: { allowed?: Area[] | null } = {}) {
  const { me } = useMe();
  const areas = ORDER.filter((a) => !allowed || allowed.includes(a));
  const [cur, setCur] = useState<Area>(() => { const l = lastArea(); return l && areas.includes(l) ? l : areas[0] || "vascular"; });
  const [auto, setAuto] = useState(true);
  const [st, setSt] = useState<Partial<Record<Area, Stat>>>({});
  const [deep, setDeep] = useState<Partial<Record<Area, Deep>>>({});
  const [vol, setVol] = useState<Record<string, number> | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [robot, setRobot] = useState<string | null>(null);
  const [step, setStep] = useStep();
  const asked = useRef(new Set<Area>());

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.hidden) return;
      const today = todayBR();
      const [cs, rs, mr] = await Promise.all([
        readAll<Cg>("ls_congresses", "id,area,name,start_date,end_date", (q: any) => q.neq("status", "descartado").or(`end_date.gte.${today},start_date.gte.${today}`)).catch(() => null),
        supa().from("ls_runs").select("area,status,started_at,finished_at").order("started_at", { ascending: false }).limit(40),
        supa().from("lo_motor_runs").select("motor,finished_at,status").order("id", { ascending: false }).limit(300),
      ]);
      if (!alive) return;
      const recent = new Date(Date.now() - 20 * 60000).toISOString();
      if (cs) {
        const out: Partial<Record<Area, Stat>> = {};
        for (const a of ORDER) {
          const fut = cs.filter((c) => (c.area || "vascular") === a).sort((x, y) => (x.start_date || "9").localeCompare(y.start_date || "9"));
          out[a] = { next: fut.length, first: fut[0], running: (rs.data || []).some((r: any) => (r.area || "vascular") === a && r.status === "running" && r.started_at > recent) };
        }
        setSt(out);
      }
      setRobot((rs.data || []).filter((r: any) => r.status === "success" || r.status === "partial").map((r: any) => r.finished_at).filter(Boolean).sort().pop() || null);
      setRuns((mr.data as Run[]) || []);
    };
    load();
    const t = setInterval(load, 60000);
    // foto diária por linha: volume SUS de 12 meses (um código pertence a uma linha só, então a soma não repete)
    supa().from("lo_pulse").select("family,day,stats").order("day", { ascending: false }).limit(120).then(({ data }) => {
      if (!alive || !data?.length) return;
      const v: Record<string, number> = {}; for (const r of data as any[]) if (v[r.family] == null) v[r.family] = Number(r.stats?.q12) || 0;
      setVol(v);
    });
    return () => { alive = false; clearInterval(t); };
  }, []);

  useEffect(() => {
    if (asked.current.has(cur)) return; asked.current.add(cur);
    const n = { count: "exact" as const, head: true };
    Promise.all([
      count(supa().from("ls_v_people").select("id", n).eq("area", cur).is("merged_into", null).eq("opt_out", false).gt("congress_count", 0)),
      count(supa().from("ls_v_apps").select("id", n).eq("area", cur)),
      count(supa().from("lo_r_staff_hosp").select("cnes", n).eq("area", cur).gt("speakers", 0)),
      Promise.resolve(supa().from("lo_r_staff_people").select("n").eq("area", cur).eq("uf", "BR").maybeSingle()).then((r) => (r.data as any)?.n as number | undefined).catch(() => undefined),
    ]).then(([people, talks, hosp, spec]) => setDeep((d) => ({ ...d, [cur]: { people, talks, hosp, spec } })));
  }, [cur]);

  // passeia pelas especialidades até a pessoa escolher uma
  useEffect(() => {
    if (!auto || areas.length < 2 || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setCur((c) => areas[(areas.indexOf(c) + 1) % areas.length]), 17000);
    return () => clearInterval(t);
  }, [auto, areas.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (a: Area) => { setAuto(false); setCur(a); };
  const enter = (a: Area) => { try { localStorage.setItem(LAST, a); } catch {} };

  const h = Number(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" }));
  const hello = h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const first = (me?.user?.name || "").split(" ")[0];
  const m = AREA_META[cur], s = st[cur], d = deep[cur];
  const fams = FAMILIES[cur] || [];
  const q12 = vol ? fams.reduce((n, f) => n + (vol[f.id] || 0), 0) : undefined;
  const stats: (BridgeStat | null)[] = [
    s ? { n: s.next, l: s.next === 1 ? "congresso com data anunciada" : s.next ? "congressos com data anunciada" : "agenda em leitura", sub: s.first ? `O próximo no calendário: ${s.first.name}${s.first.start_date ? `, ${dm(s.first.start_date)}` : ""}.` : null } : null,
    d ? { n: d.people, l: "palestrantes nas programações lidas", sub: d.talks ? `${br(d.talks)} participações lidas em ${m.label}, cada uma com o link da programação.` : null } : null,
    d ? { n: d.hosp, l: "hospitais da base onde eles atuam", sub: d.hosp ? "O número é do estabelecimento, nunca da pessoa." : null } : null,
    fams.length ? (vol ? { n: q12, l: "procedimentos da especialidade pelo SUS, em 12 meses", sub: `Soma das ${fams.length} linhas de ${m.label}. Planos de saúde, editais e estudos entram separados, sem somar fontes.` } : null)
      : d ? { n: d.spec, l: "especialistas no cadastro do CNES", sub: null } : null,
  ];
  const lastAt = [robot, ...runs.filter(good).map((r) => r.finished_at)].filter(Boolean).sort().pop();
  const mins = lastAt ? Math.max(0, Math.round((Date.now() - Date.parse(lastAt)) / 60000)) : null;
  const ago = mins == null ? "" : mins < 2 ? "agora" : mins < 60 ? `há ${mins} min` : mins < 2880 ? `há ${Math.round(mins / 60)} h` : `há ${Math.round(mins / 1440)} dias`;
  const running = Object.values(st).some((x) => x?.running);

  return (
    <div className="hq">
      <section className="hq-top">
        <div className="hq-left">
          <header className="hq-bar">
            <span className="hq-logo"><Marca h={36} />{me?.org?.name ? <small>{me.org.name}</small> : null}</span>
            <button className="hq-out" onClick={() => logout()}>Sair</button>
          </header>
          <div className="hq-hi">
            <h1>{first ? <>{hello}, <em className="gc">{first}.</em></> : <em className="gc">{hello}.</em>}</h1>
            <p>Aqui você vê <b>quais congressos vêm aí</b>, <b>quem fala neles</b>, <b>em que hospital essa pessoa atende</b> e <b>quanto esse hospital faz da sua linha</b>.</p>
          </div>
          <div className="hq-pick">
            <div className="hq-pick-h"><b>{areas.length > 1 ? "Escolha a especialidade" : "Sua especialidade"}</b><span className={`hq-live ${running ? "run" : ""}`}><i />{running ? "lendo as fontes agora" : ago ? `última leitura ${ago}` : "leituras em dia"}</span></div>
            {areas.map((a) => {
              const x = st[a], am = AREA_META[a];
              return (
                <a key={a} href={`#/${a}/personal`} className={`hq-area ${cur === a ? "on" : ""}`} style={{ ["--ac" as any]: am.color }} onMouseEnter={() => pick(a)} onFocus={() => pick(a)} onClick={() => enter(a)}>
                  <i className={x?.running ? "run" : ""} />
                  <span><b>{am.label}</b><small>{x?.first ? <>{x.first.name}</> : am.sub}</small></span>
                  <em>{x?.first ? <><b>{when(x.first)}</b><small>{br(x.next)} {x.next === 1 ? "congresso marcado" : "congressos marcados"}</small></> : null}</em>
                  <Arrow />
                  {auto && cur === a && areas.length > 1 ? <u key={cur} /> : null}
                </a>
              );
            })}
          </div>
        </div>

        <div className="hq-right">
          <div className="hq-aur" aria-hidden="true"><i /><i /><i /></div>
          <div className="hq-r-h">
            <span className="hq-tag" style={{ ["--ac" as any]: m.color }}><i />{m.label}</span>
            <h2>{fams.length ? "Do congresso ao mercado," : "Do congresso ao hospital,"}{" "}<br />em quatro ligações.</h2>
          </div>
          <Bridge last={fams.length ? null : { t: "Especialistas da área", d: "O cadastro público mostra quantos especialistas existem no país e em que serviços eles atendem." }} stats={stats} color={m.color} step={step} setStep={(i, u) => { if (u) setAuto(false); setStep(i, u); }} />
          <div className="hq-go">
            <a className="hq-cta" href={`#/${cur}/personal`} onClick={() => enter(cur)}>Abrir {m.label}<Arrow /></a>
            <a className="hq-ghost" href="#perguntas" onClick={(e) => { e.preventDefault(); setAuto(false); document.getElementById("hq-perguntas")?.scrollIntoView({ behavior: "smooth" }); }}>Começar por uma pergunta</a>
          </div>
        </div>
      </section>

      <Questions areas={areas} cur={cur} pick={pick} enter={enter} client={me?.role === "cliente"} />
      <HowToRead />
      <Bases runs={runs} robot={robot} />

      <footer className="hq-foot">
        <span><Brain size={16} stroke={1.5} /> Dados públicos e oficiais, com curadoria da nossa equipe. As contas seguem regras fixas, sem IA. Sem nota de médico e sem indicação de congresso.</span>
        <span><a href={`#/${cur}/metodo`} hidden={!fams.length}>Como calculamos</a><a href="/privacidade" target="_blank" rel="noreferrer">Privacidade</a><a href="/seguranca" target="_blank" rel="noreferrer">Segurança</a><a href="#" onClick={(e) => { e.preventDefault(); logout(); }}>Sair da conta</a></span>
      </footer>
    </div>
  );
}

const Arrow = () => <svg className="ar" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
const ic = (c: React.ReactNode) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{c}</svg>;

/** p = tela · c = tela para o cliente quando p está fora do menu dele (null = não mostra) · f = tela para especialidade sem linha de produto (sem f = não mostra) */
type Q = { q: string; p: string; c?: string | null; f?: string };
const GROUPS: { t: string; tone: string; i: React.ReactNode; qs: Q[] }[] = [
  { t: "Congressos", tone: "roxo", i: ic(<><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>), qs: [
    { q: "Quais congressos vêm aí e quais já têm a minha linha na programação?", p: "eventos", f: "congressos" },
    { q: "Quanto da programação fala do meu tema?", p: "eventos" },
    { q: "Entre dois congressos, o que um acrescenta ao outro?", p: "eventos" },
    { q: "Quais programações já foram lidas?", p: "programacoes", f: "programacoes" },
  ] },
  { t: "Palestrantes", tone: "roxo", i: ic(<><circle cx="12" cy="8" r="3.6" /><path d="M5 20c.6-3.6 3.4-5.6 7-5.6s6.4 2 7 5.6" /></>), qs: [
    { q: "Este médico fala mesmo do meu tema ou foi uma aula isolada?", p: "perfis", c: "eventos", f: "medicos" },
    { q: "Em que hospital ele atende e quanto esse hospital faz da minha linha?", p: "perfis", c: "eventos" },
    { q: "Ele continua falando do tema ou faz tempo que não aparece?", p: "perfis", c: "eventos" },
    { q: "Que aulas sobre o meu assunto já aconteceram?", p: "palestras", c: null, f: "palestras" },
  ] },
  { t: "Hospitais", tone: "agua", i: ic(<><path d="M4 21V8l8-5 8 5v13" /><path d="M9 21v-6h6v6M12 8v4M10 10h4" /></>), qs: [
    { q: "Quais hospitais mais fazem a minha linha e quais estão crescendo?", p: "hospitais" },
    { q: "Quais deles atendem particular e plano de saúde?", p: "hospitais" },
    { q: "Que equipamentos, leitos e especialistas cada um tem?", p: "hospitais" },
    { q: "Quem do hospital sobe ao palco, e quando?", p: "palco" },
  ] },
  { t: "Território", tone: "pisc", i: ic(<><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.4" /></>), qs: [
    { q: "Em que estados o meu mercado está crescendo?", p: "mapa" },
    { q: "Como levo o retrato do meu mercado para a reunião?", p: "leitura" },
    { q: "Onde há volume e quase não há congresso?", p: "mapa" },
    { q: "Que registros da Anvisa e importações mexem com a minha linha?", p: "regulacao" },
  ] },
  { t: "Compras públicas", tone: "lar", i: ic(<><path d="M5 4h11l3 3v13H5Z" /><path d="M9 11h6M9 15h6" /></>), qs: [
    { q: "Que editais com a minha linha estão abertos agora?", p: "compras" },
    { q: "Que preços o setor público homologou?", p: "compras" },
    { q: "Quais atas vencem nos próximos meses?", p: "compras" },
  ] },
  { t: "Hoje", tone: "agua", i: ic(<><path d="M3 13h4l3-8 4 14 3-6h4" /></>), qs: [
    { q: "O que mudou desde a última vez que entrei?", p: "alertas" },
    { q: "O que merece a minha atenção agora, nas minhas contas e estados?", p: "personal" },
    { q: "Que sinais do mercado apareceram?", p: "descobertas", c: "briefing" },
    { q: "Que estudos e publicações saíram sobre o meu tema?", p: "ciencia", c: null },
  ] },
];

function Questions({ areas, cur, pick, enter, client }: { areas: Area[]; cur: Area; pick: (a: Area) => void; enter: (a: Area) => void; client: boolean }) {
  const hasFam = !!FAMILIES[cur]?.length;
  const target = (x: Q): string | null => {
    let p: string | null = hasFam ? x.p : x.f || null;
    if (p && hasFam && client && x.c !== undefined) p = x.c;
    if (p === "perfis" && !THEMES[cur]) p = "medicos";
    if (client && !hasFam && (p === "medicos" || p === "palestras")) p = "programacoes";
    return p;
  };
  const list = GROUPS.map((g) => ({ ...g, qs: g.qs.map((x) => ({ q: x.q, to: target(x) })).filter((x) => x.to) })).filter((g) => g.qs.length);
  return (
    <section className="hq-sec" id="hq-perguntas">
      <div className="hq-sec-h">
        <div><h2>Comece por <em className="gc">uma pergunta</em></h2><p>São as perguntas que a indústria faz antes de um congresso ou de um edital. Cada uma abre direto na tela que responde.</p></div>
        {areas.length > 1 ? <div className="hq-tabs" role="group" aria-label="Especialidade das perguntas">{areas.map((a) => <button key={a} className={a === cur ? "on" : ""} aria-pressed={a === cur} style={{ ["--ac" as any]: AREA_META[a].color }} onClick={() => pick(a)}><i />{AREA_META[a].label}</button>)}</div> : null}
      </div>
      <div className={`hq-qs n${Math.min(3, list.length)}`}>
        {list.map((g) => (
          <article key={g.t} className={`hq-q t-${g.tone}`}>
            <h3>{g.i}{g.t}</h3>
            {g.qs.map((x) => <a key={x.q} href={`#/${cur}/${x.to}`} onClick={() => enter(cur)}><span>{x.q}</span><Arrow /></a>)}
          </article>
        ))}
      </div>
    </section>
  );
}

function HowToRead() {
  const D: { k: NatureK; ex: string; g: React.ReactNode }[] = [
    { k: "fato", ex: "Exemplo: internações pagas pelo SUS em um hospital, mês a mês.", g: <><path className="ln" pathLength={1} d="M6,58 C40,50 52,30 84,34 S140,18 194,14" /><circle className="pl" cx="194" cy="14" r="6" /><circle className="pt" cx="194" cy="14" r="2.4" /></> },
    { k: "projecao", ex: "Exemplo: o volume provável dos próximos 6 meses, com o método aberto.", g: <><path className="bd" d="M96,34 C130,24 160,14 194,4 L194,40 C160,40 130,40 96,34Z" /><path className="ln" pathLength={1} d="M6,54 C36,48 60,36 96,34" /><path className="ds" d="M96,34 C130,32 160,26 194,22" /></> },
    { k: "estimativa", ex: "Exemplo: o particular informado por quem declara. O real é igual ou maior.", g: <><path className="fl" d="M6,56H194" />{[20, 50, 80, 110, 140, 170].map((x, i) => <path key={x} className="up" style={{ animationDelay: `${-i * 0.3}s` }} d={`M${x},56V${[40, 34, 42, 28, 32, 22][i]}`} />)}</> },
  ];
  return (
    <section className="hq-sec hq-read">
      <div className="hq-sec-h"><div><h2>Como ler <em className="gc">cada número</em></h2><p>Os números da Lonora são de três tipos, sempre com a fonte. Assim você sabe o que pode afirmar em uma reunião.</p></div></div>
      <div className="hq-nats">{D.map((x) => (
        <article key={x.k} className={`k-${x.k}`}><svg viewBox="0 0 200 64" aria-hidden="true">{x.g}</svg><Nature k={x.k} /><p>{NATURE[x.k].d}</p><small>{x.ex}</small></article>
      ))}</div>
    </section>
  );
}

const BASES: { l: string; d: string; m: string }[] = [
  { l: "SUS · internações", d: "volume e valor por hospital", m: "M02" }, { l: "SUS · ambulatório", d: "procedimentos sem internação", m: "M16" },
  { l: "CNES", d: "hospitais, equipamentos e especialistas", m: "M04" }, { l: "ANS", d: "internações pagas por planos", m: "M06 " },
  { l: "PNCP", d: "editais, atas e preços públicos", m: "M05 " }, { l: "Anvisa e Conitec", d: "registros e incorporação", m: "M15" },
  { l: "Comex Stat", d: "importação e exportação", m: "M17" }, { l: "CIHA", d: "particular e convênio informados", m: "M22b" },
  { l: "OpenAlex e PubMed", d: "publicações científicas", m: "M09" }, { l: "ClinicalTrials.gov", d: "estudos clínicos no Brasil", m: "M10" },
];
function Bases({ runs, robot }: { runs: Run[]; robot: string | null }) {
  const at = (pre: string) => runs.filter((r) => r.motor.startsWith(pre) && good(r)).map((r) => r.finished_at!).sort().pop();
  const f = (t?: string | null) => (t ? new Date(t).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" }) : null);
  const today = f(new Date().toISOString());
  const say = (t?: string | null) => { const x = f(t); return x ? (x === today ? "lida hoje" : `lida em ${x}`) : "leitura mensal"; };
  return (
    <section className="hq-sec hq-src">
      <div className="hq-sec-h"><div><h2>De onde <em className="gc">vem</em></h2><p>Bases oficiais e científicas, mais os sites dos congressos. A data é a da última leitura da Lonora.</p></div></div>
      <ul>
        <li><i className="ok" /><span><b>Sites dos congressos</b><small>agenda e programação oficial</small></span><em>{robot ? say(robot) : "leitura diária"}</em></li>
        {BASES.map((b) => <li key={b.l}><i className={at(b.m) ? "ok" : ""} /><span><b>{b.l}</b><small>{b.d}</small></span><em>{say(at(b.m))}</em></li>)}
      </ul>
    </section>
  );
}
