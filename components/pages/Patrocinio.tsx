"use client";
/**
 * Vou patrocinar — a preparação de um patrocínio, do primeiro contato ao fechamento.
 * 1 o que se sabe (seis perguntas) · 2 o que perguntar ao organizador · 3 a decisão da empresa · 4 o plano com datas · 5 depois do evento.
 * Fatos da Lonora e texto da empresa nunca se misturam. Nada de nota, retorno ou "vale a pena". Salva sozinho.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { type LO, famIds, talkOf } from "../lonora";
import { Head, useCI, useSignals, Wait, When } from "./Lonora";
import { AREA_META } from "./Home";
import { lessons, type CI } from "../congressIntel";
import { useQuem, Gente } from "../Quem";
import { Instead, dayLabel, facts } from "../Live";
import { emp } from "../empresa";
import { useMe } from "../me";
import { today, fmtRange, safeHref } from "../ui";
import { Gem } from "../Gem";
import { REGRAS } from "@/lib/intel/regras";
import { usePats, gravaPat, apagaPat, relerPats, congressoDe, rede, leitura, temaDe, fotoDe, mudancas, proxima, dataDo, PERG, PLANO, SIT, type Conta, type Dados, type Pat, type Patch, type Resp, type Sit } from "../patrocinio";
import "./patrocinio.css";

const fmtN = (n: number) => Math.round(n).toLocaleString("pt-BR");
const dia = (d: string) => new Date(d + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "").replace(" de ", " ");
const onde = (c: { venue?: string | null; city?: string | null; state?: string | null }) => [c.venue, [c.city, c.state].filter(Boolean).join("/")].filter(Boolean).join(" · ");

/** carteira da empresa: null para o dono (não é cliente), lista para o cliente */
function useCarteira() {
  const { me } = useMe(), cli = me?.role === "cliente", [l, setL] = useState<Conta[] | null | undefined>(undefined);
  useEffect(() => { if (!me) return; if (!cli) { setL(null); return; } let on = true; fetch("/api/priv", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "accounts_list" }) }).then((r) => r.json()).then((j) => on && setL(j.results || [])).catch(() => on && setL([])); return () => { on = false; }; }, [me, cli]);
  return l;
}

export function LoPatrocinio({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ci = useCI(ls, lo), S = useSignals(ls, lo), pats = usePats(), carteira = useCarteira();
  if (!lo.ready) return <Wait lo={lo} />;
  if (!nav.sel) return <Lista ls={ls} lo={lo} nav={nav} ci={ci} />;
  if (lo.done === false || carteira === undefined || (!pats.ok && !pats.err)) return <div className="page"><Wait lo={lo} /></div>;
  const p = pats.l.find((x) => x.area === ls.area && x.ref === nav.sel) || pats.l.find((x) => x.area === ls.area && congressoDe(x, ci, ls)?.c.id === nav.sel) || null;
  const x = ci.find((y) => y.c.id === nav.sel) || (p ? congressoDe(p, ci, ls) : null);
  if (!x && !p) return <div className="page fade-in"><Head ls={ls} lo={lo} title="Vou patrocinar" /><Instead act={{ l: "Ver os congressos", go: () => nav.go("eventos") }}>Este congresso saiu da base ou o endereço está incompleto. Escolha outro na lista.</Instead></div>;
  return <Ficha key={p?.ref || nav.sel} ls={ls} lo={lo} nav={nav} x={x} p={p} talks={S.I.talks as any[]} contas={carteira} erro={pats.err} />;
}

/* ───────────── Lista: o que a empresa está preparando ───────────── */
function Lista({ ls, lo, nav, ci }: { ls: LS; lo: LO; nav: Nav; ci: CI[] }) {
  const pats = usePats(), t = today(), [q, setQ] = useState("");
  const l = pats.l.filter((x) => x.area === ls.area).map((p) => { const x = congressoDe(p, ci, ls); return { p, x, d: x?.c.start_date || p.start_date || "", fim: x?.c.end_date || x?.c.start_date || p.start_date || "" }; });
  const vem = l.filter((a) => a.fim >= t).sort((a, b) => a.d.localeCompare(b.d)), foi = l.filter((a) => a.fim < t).sort((a, b) => b.d.localeCompare(a.d));
  const nq = q.trim().toLowerCase(), usados = new Set(l.map((a) => a.x?.c.id));
  const prox = ci.filter((x) => x.future && (x.daysTo ?? 999) <= 400 && !usados.has(x.c.id) && (!nq || `${x.c.name} ${x.c.city || ""} ${x.c.state || ""}`.toLowerCase().includes(nq))).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
  const card = ({ p, x, d }: (typeof l)[number]) => {
    const resp = Object.values(p.data.perg || {}).filter((v) => v.ok || v.r).length, n = proxima(p, x?.c || p, t);
    return <button key={p.id} className="pt-card" onClick={() => nav.go("patrocinio", p.ref)}>
      <span className={`pt-sit s-${p.data.status || "avaliando"}`}><i />{SIT[p.data.status || "avaliando"]}</span>
      <b>{x?.c.name || p.name}</b><small>{d ? (x?.predicted ? `data prevista: ${dia(d)}` : fmtRange(d, x?.c.end_date)) : "data a confirmar"}{x ? ` · ${onde({ city: x.c.city, state: x.c.state }) || "local a confirmar"}` : ""}</small>
      <span className="pt-card-f">{facts(resp ? `${resp} ${resp === 1 ? "pergunta tratada" : "perguntas tratadas"}` : null, n ? `próximo passo em ${dia(n.d)}: ${n.t.charAt(0).toLowerCase()}${n.t.slice(1)}` : null) || "Abra para continuar"}</span>
    </button>;
  };
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Meus patrocínios" sub="Cada congresso que a sua empresa avalia, com os fatos, as respostas do organizador, a decisão e o plano. Só a sua empresa vê." />
      {pats.err ? <Instead tone="laranja" act={{ l: "Tentar de novo", go: relerPats }}>{pats.err}</Instead> : null}
      {vem.length ? <div className="pt-cards">{vem.map(card)}</div> : pats.ok ? <Instead>Escolha um congresso abaixo. A Lonora monta a página sozinha, e você completa só se quiser.</Instead> : null}
      <div className="ix-box" style={{ marginTop: 18 }}>
        <div className="ix-box-h">Começar por um congresso</div>
        <input className="pt-busca" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, cidade ou estado" aria-label="Buscar congresso" />
        {prox.slice(0, nq ? 40 : 12).map((x) => <div key={x.c.id} className="ix-li ix-li-row pt-esc"><a onClick={() => nav.go("eventos", x.c.id)}><b>{x.c.name}</b><small>{x.predicted ? "data prevista" : fmtRange(x.c.start_date, x.c.end_date)} · {onde({ city: x.c.city, state: x.c.state }) || "local a confirmar"}</small></a><button className="lo-more" onClick={() => nav.go("patrocinio", x.c.id)}>Vou patrocinar</button></div>)}
        {!prox.length ? <p className="ix-empty">{nq ? "Não encontramos congresso com esse nome. Tente a cidade ou parte do nome." : "Os próximos congressos aparecem aqui quando forem anunciados."}</p> : null}
        <p className="ix-note">Em ordem de data. A Lonora não indica congressos; quem escolhe é a sua empresa.</p>
      </div>
      {foi.length ? <><h2 className="lo-h2">Já aconteceram</h2><div className="pt-cards">{foi.map(card)}</div></> : null}
    </div>
  );
}

/* ───────────── Ficha ───────────── */
/** junta o que foi digitado e salva sozinho; ao sair da tela ou fechar o aplicativo, salva o que faltava */
function useSalvar(area: string, ref: string, name: string, start: string | null, p: Pat | null, foto: () => Pat["facts"]) {
  const [d, setD] = useState<Dados>(p?.data || {}), [st, setSt] = useState<{ s: "nada" | "salvando" | "ok" | "erro"; t?: string }>({ s: p ? "ok" : "nada", t: p?.updated_at });
  const fila = useRef<Patch>({}), tm = useRef<any>(null), tem = useRef(!!p), indo = useRef(false), vivo = useRef(true);
  const envia = async () => {
    clearTimeout(tm.current); if (indo.current || !Object.keys(fila.current).length) return;
    const vai = fila.current; fila.current = {}; indo.current = true; if (vivo.current) setSt({ s: "salvando" });
    const nova = tem.current ? undefined : foto() || undefined, e = await gravaPat({ area, ref, name, start_date: start, patch: vai, facts: nova }); indo.current = false;
    if (e) { fila.current = junta(vai, fila.current); if (vivo.current) setSt({ s: "erro", t: e }); return; }
    tem.current = true; if (vivo.current) setSt({ s: "ok", t: new Date().toISOString() });
    if (Object.keys(fila.current).length) envia();
  };
  const env = useRef(envia); env.current = envia;
  useEffect(() => { vivo.current = true; const h = () => { if (document.visibilityState === "hidden") env.current(); }; document.addEventListener("visibilitychange", h); return () => { vivo.current = false; document.removeEventListener("visibilitychange", h); env.current(); }; }, []);
  const put = (x: Patch, ja?: boolean) => { setD((a) => junta(a as Patch, x) as Dados); fila.current = junta(fila.current, x); clearTimeout(tm.current); tm.current = setTimeout(() => env.current(), ja ? 0 : 900); if (st.s !== "salvando") setSt({ s: "salvando" }); };
  return { d, put, st, denovo: () => env.current() };
}
function junta(a: Patch, b: Patch): Patch {
  const o: any = { ...a, ...b };
  for (const g of ["perg", "plano"] as const) if (a[g] || b[g]) { const m: any = { ...(a[g] || {}) }; for (const [k, v] of Object.entries(b[g] || {})) m[k] = v === null ? null : { ...(m[k] || {}), ...v }; o[g] = m; }
  if (a.depois || b.depois) o.depois = { ...(a.depois || {}), ...(b.depois || {}) };
  return o;
}

function Ficha({ ls, lo, nav, x, p, talks, contas, erro }: { ls: LS; lo: LO; nav: Nav; x: CI | null; p: Pat | null; talks: any[]; contas: Conta[] | null; erro: string }) {
  const { me } = useMe(), t = today(), Q = useQuem(ls, lo, talks), T = temaDe(lo);
  const c = x?.c || { id: p!.ref, name: p!.name, start_date: p!.start_date, end_date: p!.start_date, city: null, state: null, venue: null, official_url: null } as any;
  const r = useMemo(() => (x ? rede(x, lo, contas) : null), [x, lo, contas]), L = useMemo(() => (x && r ? leitura(x, lo, r, contas) : []), [x, r, lo, contas]);
  const { d, put, st, denovo } = useSalvar(ls.area, p?.ref || c.id, c.name, c.start_date || null, p, () => (x && r ? fotoDe(x, lo, r) : null));
  const [dir, setDir] = useState(false), [aberta, setAberta] = useState<string>(""), [copiou, setCopiou] = useState(false);
  const novas = x && r && p ? mudancas(p.facts, x, lo, r) : [];
  const acabou = (c.end_date || c.start_date || "9999") < t, sit: Sit = d.status || "avaliando";
  const perg = [...PERG.map(([k, g, f]) => ({ k, g, q: f(T), meu: false })), ...Object.entries(d.perg || {}).filter(([k, v]) => k.startsWith("x") && v).map(([k, v]) => ({ k, g: "Suas perguntas", q: v!.q || "", meu: true }))];
  const feitas = perg.filter((a) => d.perg?.[a.k]?.ok || d.perg?.[a.k]?.r?.trim()).length;
  const aulas = useMemo(() => { if (!x?.base) return []; const n = new Map<string, string>(talks.map((a) => [a.person_id, a.medico])); return lessons(talks.filter((a) => a.congress_id === x.base!.id) as any).filter((a) => talkOf(lo.fam, a.talk, a.session)).sort((a, b) => `${a.day || ""}${a.start || ""}`.localeCompare(`${b.day || ""}${b.start || ""}`) || a.talk.localeCompare(b.talk, "pt-BR")).map((a) => ({ ...a, who: a.people.map((i) => n.get(i) || "").filter(Boolean).sort((u, v) => u.localeCompare(v, "pt-BR")) })); }, [x, talks, lo.fam]);
  const hora = st.t && st.s === "ok" ? new Date(st.t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
  const salvo = st.s === "ok" ? `Salvo ${new Date(st.t!).toDateString() === new Date().toDateString() ? `às ${hora}` : `em ${new Date(st.t!).toLocaleDateString("pt-BR")}`}` : st.s === "salvando" ? "Salvando…" : st.s === "erro" ? "Não salvou" : "Salva sozinho quando você marcar ou escrever algo";
  const copiar = async () => {
    const falta = perg.filter((a) => a.q && !d.perg?.[a.k]?.r?.trim());
    const txt = `Olá! Estamos avaliando o patrocínio do ${c.name} e gostaríamos de entender melhor alguns pontos:\n\n${falta.map((a, i) => `${i + 1}. ${a.q}`).join("\n")}\n\nObrigado!`;
    try { await navigator.clipboard.writeText(txt); setCopiou(true); setTimeout(() => setCopiou(false), 2500); } catch { window.prompt("Copie as perguntas:", txt); }
  };
  if (dir && x) return <Diretor {...{ ls, lo, nav, x, d, L, perg, sit, empresa: me?.org?.name || null, voltar: () => setDir(false) }} />;

  return (
    <div className="page fade-in pt">
      <div className="pt-top">
        <button className="lo-btn-ghost" onClick={() => nav.go("patrocinio")}>‹ Meus patrocínios</button>
        <span className={`pt-salvo s-${st.s}`} role="status"><i />{salvo}{st.s === "erro" ? <button onClick={denovo}>Tentar de novo</button> : null}</span>
        {x ? <button className="lo-btn" onClick={() => { denovo(); setDir(true); window.scrollTo(0, 0); }}>Página para o diretor</button> : null}
      </div>
      <header className="pt-hero">
        <div className="pt-hero-a">
          <span className="lx-eyebrow lo-eyebrow">{AREA_META[ls.area].label} · {lo.fam?.label}</span>
          <h1>{c.name}</h1>
          <p className="pt-l">{x ? <When status={x.status} days={x.daysTo} date={x.c.start_date} /> : null}<span>{x?.predicted ? "data ainda não oficial" : fmtRange(c.start_date, c.end_date)}{onde(c) ? ` · ${onde(c)}` : ""}</span></p>
          <p className="pt-lk">{x && !x.predicted ? <button onClick={() => nav.go("eventos", x.c.id)}>Ver todos os fatos do congresso</button> : null}{safeHref(c.official_url) ? <a href={safeHref(c.official_url)} target="_blank" rel="noreferrer">Site oficial ↗</a> : null}</p>
        </div>
        <div className="pt-hero-b"><span>Onde a sua empresa está</span><div className="pt-seg" role="group" aria-label="Situação do patrocínio">{(Object.keys(SIT) as Sit[]).map((k) => <button key={k} className={sit === k && (d.status || p) ? `on s-${k}` : ""} aria-pressed={sit === k && !!(d.status || p)} onClick={() => put({ status: k }, true)}>{SIT[k]}</button>)}</div></div>
      </header>
      {erro ? <Instead tone="laranja" act={{ l: "Tentar de novo", go: relerPats }}>{erro}</Instead> : null}
      {novas.length ? <div className="pt-mud" role="status"><div><b>Mudou desde que você começou</b>{novas.map((a) => <p key={a}>{a}</p>)}</div><button className="lo-btn-ghost" onClick={async () => { const e = await gravaPat({ area: ls.area, ref: p!.ref, name: c.name, start_date: c.start_date, patch: {}, facts: fotoDe(x!, lo, r!) }); if (e) alert(e); }}>Entendi</button></div> : null}

      <div className="pt-g">
        <div className="pt-c">
          <section className="pt-s">
            <h2>O que se sabe</h2><p className="pt-sub">Fatos de fontes públicas. Toque em uma pergunta para ver a prova.</p>
            {!x ? <Instead tone="laranja">Este congresso saiu da base. O que a sua equipe escreveu continua aqui.</Instead> : null}
            {L.map((a) => { const det = a.k === "tema" ? aulas.length : a.k === "quem" ? x!.famPeople.length : a.k === "onde" ? r!.hosp.length : a.k === "contas" ? r!.minhas.length || (contas && r!.fora.length) || (contas && !r!.ativas) : 0, on = aberta === a.k; return (
              <div key={a.k} className={`pt-q ${on ? "on" : ""}`}>
                <button disabled={!det} aria-expanded={det ? on : undefined} onClick={() => setAberta(on ? "" : a.k)}><span className="q">{a.q}</span><span className="a">{a.a}</span>{a.nao ? <span className={`n ${a.k === "tema" ? "h" : ""}`}>{a.nao}</span> : null}{det ? <span className="v">{on ? "Fechar" : "Ver"}</span> : null}</button>
                {on ? <div className="pt-d">{a.k === "tema" ? <Aulas l={aulas} x={x!} T={T} /> : a.k === "quem" ? <><Gente list={Q.pick(x!.famPeople, x!.base!.id)} go={(id) => nav.go("perfis", id)} max={8} semCong /><p className="ix-note">De A a Z, como publicado pelo congresso. Sem avaliação de pessoas.</p></> : a.k === "onde" ? <Hosp ids={r!.hosp} hBy={r!.hBy} nav={nav} proc={lo.fam?.proc || "procedimentos"} /> : a.k === "contas" ? <>
                  {r!.minhas.map((m) => <a key={m.cnes} className="ix-li" onClick={() => nav.go("hospitais", m.cnes)}><b>{m.nome}</b><small>{fmtN(m.n)} {m.n === 1 ? "palestrante trabalha lá" : "palestrantes trabalham lá"}</small></a>)}
                  {!r!.ativas ? <button className="lo-more" onClick={() => nav.go("portfolio")}>Abrir a carteira</button> : r!.fora.length ? <><p className="pt-dh">Hospitais dessas pessoas fora da sua carteira</p><Hosp ids={r!.fora} hBy={r!.hBy} nav={nav} proc={lo.fam?.proc || "procedimentos"} /></> : null}</> : null}</div> : null}
              </div>
            ); })}
          </section>

          <section className="pt-s">
            <div className="pt-sh"><div><h2>O que perguntar ao organizador</h2><p className="pt-sub">{feitas ? `${feitas} de ${perg.length} já tratadas. ` : ""}Marque o que já perguntou e anote o que ouviu.</p></div><button className="lo-btn-ghost" onClick={copiar}>{copiou ? "Copiado ✓" : "Copiar as perguntas"}</button></div>
            {perg.map((a, i) => { const v = d.perg?.[a.k]; return (
              <div key={a.k} className={`pt-p ${v?.ok || v?.r?.trim() ? "ok" : ""}`}>
                {a.g !== perg[i - 1]?.g ? <span className="g">{a.g}</span> : null}
                <div className="l"><button className="ck" role="checkbox" aria-checked={!!v?.ok} aria-label={a.q || "Sua pergunta"} onClick={() => put({ perg: { [a.k]: { ok: !v?.ok } } }, true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9" /></svg></button>
                  <div>{a.meu ? <Campo v={a.q} on={(q) => put({ perg: { [a.k]: { q } } })} max={240} ph="Escreva a sua pergunta" l="Sua pergunta" cls="pq" /> : <span className="t">{a.q}</span>}
                    <Campo v={v?.r || ""} on={(s) => put({ perg: { [a.k]: { r: s } } })} max={800} ph="Resposta do organizador" l={`Resposta: ${a.q}`} /></div>
                  {a.meu ? <button className="rm" aria-label="Tirar pergunta" onClick={() => put({ perg: { [a.k]: null } }, true)}>×</button> : null}</div>
              </div>
            ); })}
            {perg.filter((a) => a.meu).length < 12 ? <button className="pt-mais" onClick={() => put({ perg: { [`x${Date.now().toString(36)}`]: { q: "", ok: false } } })}>+ Incluir uma pergunta sua</button> : null}
          </section>
        </div>

        <div className="pt-c">
          <section className="pt-s">
            <h2>A nossa decisão</h2><p className="pt-sub">Escrever é opcional. Só a sua empresa vê.</p>
            <Rot t="O que queremos com este congresso"><Campo v={d.objetivo || ""} on={(objetivo) => put({ objetivo })} max={1500} ph="Ex.: conversar com quatro contas que ainda não nos conhecem" l="O que queremos com este congresso" /></Rot>
            <Rot t="Por que decidimos assim"><Campo v={d.motivo || ""} on={(motivo) => put({ motivo })} max={1500} ph="Ex.: o tema cresceu e três clientes nossos dão aula" l="Por que decidimos assim" /></Rot>
            <div className="pt-2"><Rot t="Cota ou formato"><Campo v={d.cota || ""} on={(cota) => put({ cota })} max={200} ph="Ex.: estande e simpósio" l="Cota ou formato" /></Rot><Rot t="Quem cuida"><Campo v={d.quem || ""} on={(quem) => put({ quem })} max={200} ph="Da sua equipe" l="Quem cuida" /></Rot></div>
          </section>

          {sit !== "nao" ? <section className="pt-s">
            <div className="pt-sh"><div><h2>O plano</h2><p className="pt-sub">{x?.predicted || !c.start_date ? "Datas aproximadas, até a data oficial sair." : "Datas contadas a partir do evento."}</p></div>{!x?.predicted && c.start_date && PLANO.some(([k, , n]) => dataDo(c, n) >= t && !d.plano?.[k]?.ok) ? <button className="lo-btn-ghost" onClick={() => ics(c, d)}>Levar à agenda</button> : null}</div>
            <ol className="pt-pl">{PLANO.map(([k, m, n, q]) => { const v = d.plano?.[k], q0 = dataDo(c, n), pass = !!q0 && q0 < t && !v?.ok, prox = !v?.ok && q0 >= t && !PLANO.some(([k2, , n2]) => n2 < n && dataDo(c, n2) >= t && !d.plano?.[k2]?.ok); return (
              <li key={k} className={v?.ok ? "ok" : prox ? "nx" : ""}><button className="ck" role="checkbox" aria-checked={!!v?.ok} aria-label={q} onClick={() => put({ plano: { [k]: { ok: !v?.ok } } }, true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9" /></svg></button>
                <div><small>{m}{q0 ? ` · ${dia(q0)}` : ""}{pass && !acabou ? " · a data passou, dá para fazer agora" : ""}</small><b>{q}</b>
                  {k === "m45" && r?.minhas.length ? <span>{r.minhas.length === 1 ? "Conta com gente no evento" : "Contas com gente no evento"}: {r.minhas.slice(0, 4).map((a) => a.nome).join(", ")}{r.minhas.length > 4 ? ` e mais ${r.minhas.length - 4}` : ""}.</span> : null}
                  {k === "m30" && x?.base && x.clash.peak > 1 ? <span>{x.prevBase ? "Na edição passada, houve" : "Há"} até {x.clash.peak} aulas do tema ao mesmo tempo.</span> : null}</div></li>
            ); })}</ol>
          </section> : null}

          <section className="pt-s">
            <h2>Depois do evento</h2>
            {acabou || d.depois?.aconteceu ? <>
              <p className="pt-sub">{d.objetivo ? <>Vocês queriam: “{d.objetivo}”</> : "O registro que ajuda a decidir a próxima edição."}</p>
              <Rot t="O que aconteceu"><Campo v={d.depois?.aconteceu || ""} on={(aconteceu) => put({ depois: { aconteceu } })} max={1500} ph="Conversas, pedidos e contas que avançaram" l="O que aconteceu" /></Rot>
              <Rot t="O que manter"><Campo v={d.depois?.manter || ""} on={(manter) => put({ depois: { manter } })} max={1500} ph="O que funcionou" l="O que manter" /></Rot>
              <Rot t="O que mudar"><Campo v={d.depois?.mudar || ""} on={(mudar) => put({ depois: { mudar } })} max={1500} ph="O que fazer diferente na próxima" l="O que mudar" /></Rot>
            </> : <p className="pt-sub">Quando o evento terminar, este espaço abre para registrar o que aconteceu e o que levar para a próxima edição.</p>}
          </section>
          {p ? <button className="pt-del" onClick={async () => { if (!confirm("Apagar esta preparação? Respostas, decisão e plano somem para toda a sua equipe. Não dá para recuperar.")) return; const e = await apagaPat(p.id); if (e) alert(e); else nav.go("patrocinio"); }}>Apagar esta preparação</button> : null}
        </div>
      </div>
      <p className="pt-pe"><Gem size={12} />A Lonora mostra fatos públicos e guarda o que a sua empresa escreve. Não avalia nem indica congressos, e não promete resultado.</p>
    </div>
  );
}

const Rot = ({ t, children }: { t: string; children: React.ReactNode }) => <div className="pt-r"><span>{t}</span>{children}</div>;
/** campo que cresce com o texto */
function Campo({ v, on, max, ph, l, cls }: { v: string; on: (s: string) => void; max: number; ph: string; l: string; cls?: string }) {
  const el = useRef<HTMLTextAreaElement>(null);
  const mede = () => { const e = el.current; if (!e) return; e.style.height = "auto"; e.style.height = `${e.scrollHeight + 2}px`; };
  useEffect(mede, [v]);
  useEffect(() => { let w = 0; const o = new ResizeObserver(([a]) => { const n = Math.round(a.contentRect.width); if (n !== w) { w = n; requestAnimationFrame(mede); } }); if (el.current) o.observe(el.current); return () => o.disconnect(); }, []);
  return <textarea ref={el} rows={1} className={`pt-i ${cls || ""}`} value={v} maxLength={max} placeholder={ph} aria-label={l} onChange={(e) => on(e.target.value)} />;
}
function Aulas({ l, x, T }: { l: { key: string; talk: string; day: string | null; start: string | null; who: string[] }[]; x: CI; T: string }) {
  const [all, setAll] = useState(false);
  return <>{(all ? l : l.slice(0, 8)).map((a) => <div key={a.key} className="pt-a"><b>{a.talk}</b><small>{facts(a.who.join(", ") || null, dayLabel(a.day || ""), a.start ? a.start.slice(0, 5) : null)}</small></div>)}
    {l.length > 8 ? <button className="lo-more" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver as ${l.length} aulas`}</button> : null}
    <p className="ix-note">Como contamos: {facts(x.famDirect ? `${fmtN(x.famDirect)} com o tema no título` : null, x.famRelated ? `${fmtN(x.famRelated)} em sessão ${T}` : null)}. Mesa, moderação e debate não contam como aula.</p></>;
}
function Hosp({ ids, hBy, nav, proc }: { ids: string[]; hBy: Map<string, any>; nav: Nav; proc: string }) {
  const [all, setAll] = useState(false);
  return <>{(all ? ids.slice(0, 80) : ids.slice(0, 6)).map((c) => { const h = hBy.get(c)!; return <a key={c} className="ix-li" onClick={() => nav.go("hospitais", c)}><b>{h.name}</b><small>{facts([h.city, h.uf].filter(Boolean).join("/"), `${fmtN(h.q12)} ${proc} no SUS em 12 meses`)}</small></a>; })}
    {ids.length > 6 ? <button className="lo-more" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver os ${Math.min(80, ids.length)} hospitais`}</button> : null}</>;
}

/* ───────────── Uma página para o diretor: sem nome de médico, pronta para imprimir ou congelar ───────────── */
function Diretor({ ls, lo, nav, x, d, L, perg, sit, empresa, voltar }: { ls: LS; lo: LO; nav: Nav; x: CI; d: Dados; L: Resp[]; perg: { k: string; q: string }[]; sit: Sit; empresa: string | null; voltar: () => void }) {
  const [busy, setBusy] = useState(false), resp = perg.filter((a) => a.q && d.perg?.[a.k]?.r?.trim()), hoje = new Date().toLocaleDateString("pt-BR", { dateStyle: "long" });
  const quando = x.predicted ? "data ainda não oficial" : fmtRange(x.c.start_date, x.c.end_date), nossos = [["O que queremos", d.objetivo], ["Por que decidimos assim", d.motivo], ["Cota ou formato", d.cota], ["Quem cuida", d.quem], ["O que aconteceu", d.depois?.aconteceu], ["O que manter", d.depois?.manter], ["O que mudar", d.depois?.mudar]].filter(([, v]) => v?.trim()) as [string, string][];
  const guardar = async () => {
    setBusy(true); const sec = (h: string, src: string, rows: [string, string, string?][]) => ({ h, src, rows });
    const r = await emp("report_save", { kind: "patrocinio", title: `Patrocínio · ${x.c.name}`.slice(0, 200), filters: { area: ls.area, linhas: famIds(lo.fam), estados: [], congresso: x.c.id }, rules: REGRAS, snapshot: { titulo: x.c.name, empresa, bases: [["Programação usada", x.basisLabel], ["Congresso", quando]], secoes: [
      sec("Situação", "Informada pela empresa", [["Patrocínio", SIT[sit]]]), sec("O que se sabe", "Programações públicas, CNES e SIH/SUS", L.map((a) => [a.q, "", [a.a, a.nao].filter(Boolean).join(" ")])),
      ...(nossos.length ? [sec("A nossa decisão", "Escrito pela empresa", nossos.map(([a, b]) => [a, "", b]))] : []), ...(resp.length ? [sec("Respostas do organizador", "Anotadas pela empresa", resp.map((a) => [a.q, "", d.perg![a.k].r!]))] : []) ] } });
    setBusy(false); if (r.result) nav.go("relatorios", r.result.id); else alert(r.error || "Não consegui guardar agora.");
  };
  return (
    <div className="page fade-in em-rel">
      <div className="lo-visit-bar no-print"><button className="lo-btn-ghost" onClick={voltar}>‹ Voltar à preparação</button><button className="lo-btn-ghost" disabled={busy} title="Guarda esta página como está hoje. Ela não muda mais." onClick={guardar}>{busy ? "Guardando…" : "Guardar como está hoje"}</button><button className="lo-btn" onClick={() => window.print()}>Imprimir ou salvar em PDF</button></div>
      <article className="em-folha pt-folha">
        <header><div className="lx-eyebrow lo-eyebrow"><Gem size={12} />{facts(empresa, hoje)}</div><h1>{x.c.name}</h1><p>{facts(quando, onde(x.c) || null, lo.fam?.label)}</p><span className={`pt-sit s-${sit}`}><i />{SIT[sit]}</span></header>
        {nossos.length ? <section className="pt-f1">{nossos.map(([a, b]) => <div key={a}><small>{a}</small><p>{b}</p></div>)}</section> : null}
        <section><h2>O que se sabe</h2>{L.map((a) => <div key={a.k} className="pt-fq"><b>{a.q}</b><p>{a.a}{a.nao ? <small> {a.nao}</small> : null}</p></div>)}</section>
        {resp.length ? <section><h2>O que o organizador respondeu</h2>{resp.map((a) => <div key={a.k} className="pt-fq"><b>{a.q}</b><p>{d.perg![a.k].r}</p></div>)}</section> : null}
        <footer><p>Fatos: programações públicas de congressos, cadastro nacional de hospitais (CNES) e internações do SUS (SIH), lidos pela Lonora. Decisão e respostas: escritas pela empresa. Conteúdo informativo, sem indicação de congresso nem promessa de resultado.</p></footer>
      </article>
    </div>
  );
}

/** arquivo de agenda com os passos que ainda vêm pela frente */
function ics(c: { id: string; name: string; start_date?: string | null; end_date?: string | null }, d: Dados) {
  const e = (s: string) => s.replace(/\\/g, "\\\\").replace(/[,;]/g, (m) => `\\${m}`).replace(/\r?\n/g, "\\n"), z = (s: string) => s.replace(/-/g, ""), t = today(), agora = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
  // linha de até 75 bytes, como a norma pede
  const dobra = (s: string) => { const o: string[] = []; let a = "", n = 0; for (const ch of s) { const b = new TextEncoder().encode(ch).length; if (n + b > 73) { o.push(a); a = " "; n = 1; } a += ch; n += b; } return [...o, a].join("\r\n"); };
  const l = PLANO.filter(([k, , n]) => dataDo(c, n) >= t && !d.plano?.[k]?.ok).map(([k, m, n, q]) => { const q0 = dataDo(c, n), fim = new Date(Date.parse(n === 0 ? c.end_date || q0 : q0) + 864e5).toISOString().slice(0, 10); return ["BEGIN:VEVENT", `UID:${k}-${c.id.replace(/\W/g, "")}@lonora`, `DTSTAMP:${agora}`, `DTSTART;VALUE=DATE:${z(q0)}`, `DTEND;VALUE=DATE:${z(fim)}`, `SUMMARY:${e(`${m}: ${q}`)}`, `DESCRIPTION:${e(c.name)}`, "TRANSP:TRANSPARENT", "END:VEVENT"].map(dobra).join("\r\n"); });
  const u = URL.createObjectURL(new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lonora//Patrocinio//PT", "CALSCALE:GREGORIAN", ...l, "END:VCALENDAR", ""].join("\r\n")], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a"); a.href = u; a.download = `Plano ${c.name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 _-]/g, "").slice(0, 60).trim()}.ics`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
