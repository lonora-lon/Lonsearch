"use client";
/**
 * Vou patrocinar — a preparação de um patrocínio, do primeiro contato ao fechamento.
 * Ninguém precisa aprender a usar: resumo pronto em três frases e UM passo por vez ("Agora"), com um botão. Todo o resto fica recolhido.
 * Fatos da Lonora e texto da empresa nunca se misturam. Nada de nota, retorno ou "vale a pena". Salva sozinho.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { type LO, famIds, talkOf } from "../lonora";
import { Head, useCI, useSignals, Wait } from "./Lonora";
import { lessons, edYear, type CI } from "../congressIntel";
import { useQuem, Gente } from "../Quem";
import { Instead, dayLabel, facts } from "../Live";
import { emp } from "../empresa";
import { useMe } from "../me";
import { today, fmtRange, safeHref } from "../ui";
import { Gem } from "../Gem";
import { REGRAS } from "@/lib/intel/regras";
import { usePats, gravaPat, apagaPat, relerPats, congressoDe, rede, leitura, temaDe, fotoDe, mudancas, resumo, passoDe, feito, dataDo, PERG, PLANO, PASSOS, SIT, type Conta, type Dados, type Pat, type Patch, type Resp, type Sit } from "../patrocinio";
import { EmCurso, Linha } from "../PatrocinioEntrada";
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

/* ───────────── Entrada: escolher o congresso e pronto ───────────── */
function Lista({ ls, lo, nav, ci }: { ls: LS; lo: LO; nav: Nav; ci: CI[] }) {
  const pats = usePats(), t = today(), [q, setQ] = useState(""), [all, setAll] = useState(false);
  const l = pats.l.filter((x) => x.area === ls.area).map((p) => { const x = congressoDe(p, ci, ls); return { p, x, d: x?.c.start_date || p.start_date || "", fim: x?.c.end_date || x?.c.start_date || p.start_date || "" }; });
  const vem = l.filter((a) => a.fim >= t || passoDe(a.p.data, a.x?.c || a.p, t)).sort((a, b) => a.d.localeCompare(b.d)), foi = l.filter((a) => !vem.includes(a)).sort((a, b) => b.d.localeCompare(a.d));
  const nq = q.trim().toLowerCase(), usados = new Set(l.map((a) => a.x?.c.id));
  const prox = ci.filter((x) => x.future && (x.daysTo ?? 999) <= 400 && !usados.has(x.c.id) && (!nq || `${x.c.name} ${x.c.city || ""} ${x.c.state || ""}`.toLowerCase().includes(nq))).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
  const mostra = nq || all ? prox : prox.slice(0, 8);
  return (
    <div className="page fade-in pt">
      <header className="pt-ent"><h1>Qual congresso você <em className="gc">quer patrocinar?</em></h1><p>Toque no nome. O resumo já vem pronto.</p>
        <label className="pt-bus"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, cidade ou estado" aria-label="Buscar congresso" /></label></header>
      {pats.err ? <Instead tone="laranja" act={{ l: "Tentar de novo", go: relerPats }}>{pats.err}</Instead> : null}
      {vem.length && !nq ? <div className="pt-cards">{vem.map((a) => <EmCurso key={a.p.id} p={a.p} x={a.x} go={() => nav.go("patrocinio", a.p.ref)} />)}</div> : null}
      <div className="pt-lin">{mostra.map((x) => <Linha key={x.c.id} x={x} go={() => nav.go("patrocinio", x.c.id)} />)}</div>
      {!prox.length ? <Instead>{nq ? "Não encontramos congresso com esse nome. Tente a cidade ou parte do nome." : "Os próximos congressos aparecem aqui quando forem anunciados."}</Instead> : null}
      {prox.length > mostra.length ? <button className="lo-btn-ghost pt-tds" onClick={() => setAll(true)}>Ver os {prox.length} congressos</button> : null}
      {foi.length && !nq ? <><div className="pt-mais-h">Já aconteceram</div><div className="pt-cards">{foi.map((a) => <EmCurso key={a.p.id} p={a.p} x={a.x} go={() => nav.go("patrocinio", a.p.ref)} />)}</div></> : null}
      <p className="pt-pe"><Gem size={12} />Em ordem de data. A Lonora não indica congressos; quem escolhe é a sua empresa.</p>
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
  const [dir, setDir] = useState(false), [aberta, setAberta] = useState(""), [secao, setSecao] = useState(""), [copiou, setCopiou] = useState(false), [mandou, setMandou] = useState(false), [ult, setUlt] = useState("");
  const resumoDe = useMemo(() => (x && r ? resumo(x, lo, r) : []), [x, r, lo]);
  const novas = x && r && p ? mudancas(p.facts, x, lo, r) : [];
  const acabou = (c.end_date || c.start_date || "9999") < t, sit: Sit = d.status || "avaliando";
  const perg = [...PERG.map(([k, g, f]) => ({ k, g, q: f(T), meu: false })), ...Object.entries(d.perg || {}).filter(([k, v]) => k.startsWith("x") && v).map(([k, v]) => ({ k, g: "Suas perguntas", q: v!.q || "", meu: true }))];
  const feitas = perg.filter((a) => d.perg?.[a.k]?.ok || d.perg?.[a.k]?.r?.trim()).length;
  const aulas = useMemo(() => { if (!x?.base) return []; const n = new Map<string, string>(talks.map((a) => [a.person_id, a.medico])); return lessons(talks.filter((a) => a.congress_id === x.base!.id) as any).filter((a) => talkOf(lo.fam, a.talk, a.session)).sort((a, b) => `${a.day || ""}${a.start || ""}`.localeCompare(`${b.day || ""}${b.start || ""}`) || a.talk.localeCompare(b.talk, "pt-BR")).map((a) => ({ ...a, who: a.people.map((i) => n.get(i) || "").filter(Boolean).sort((u, v) => u.localeCompare(v, "pt-BR")) })); }, [x, talks, lo.fam]);
  const hora = st.t && st.s === "ok" ? new Date(st.t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
  const salvo = st.s === "ok" ? `Salvo ${new Date(st.t!).toDateString() === new Date().toDateString() ? `às ${hora}` : `em ${new Date(st.t!).toLocaleDateString("pt-BR")}`}` : st.s === "salvando" ? "Salvando…" : st.s === "erro" ? "Não salvou" : "Salva sozinho quando você marcar ou escrever algo";
  const copiar = async () => {
    const txt = msg();
    try { await navigator.clipboard.writeText(txt); setCopiou(true); setTimeout(() => setCopiou(false), 2500); } catch { window.prompt("Copie as perguntas:", txt); }
  };
  if (dir && x) return <Diretor {...{ ls, lo, nav, x, d, L, perg, sit, empresa: me?.org?.name || null, voltar: () => setDir(false) }} />;

  /* ───── o caminho ───── */
  const passo = passoDe(d, c, t), ini = c.start_date || "", comecou = !!ini && t >= ini, dias = ini ? Math.round((Date.parse(ini) - Date.parse(t)) / 864e5) : null;
  const trilho = PASSOS.filter((a) => (acabou ? a.n > 0 : a.n <= 0)), aqui = passo ? trilho.findIndex((a) => a.k === passo.k) : sit === "nao" ? 0 : trilho.length - (acabou ? 0 : 1);
  const faz = (k: string, on = true) => { setUlt(on ? k : ""); setMandou(false); put(k === "dec" ? { status: on ? "vamos" : "avaliando" } : { plano: { [k]: { ok: on } } }, true); };
  const ultimo = PASSOS.find((a) => a.k === ult && feito(d, a.k)), T1 = resumoDe;
  const abre = (k: string) => setAberta(aberta === k ? "" : k);
  const msg = () => { const falta = perg.filter((a) => a.q && !d.perg?.[a.k]?.r?.trim()); return `Olá! Estamos avaliando o patrocínio do ${c.name} e gostaríamos de entender melhor alguns pontos:\n\n${(falta.length ? falta : perg).map((a, i) => `${i + 1}. ${a.q}`).join("\n")}\n\nObrigado!`; };
  const zap = () => { window.open(`https://wa.me/?text=${encodeURIComponent(msg())}`, "_blank", "noopener"); setMandou(true); };
  const mail = () => { window.location.href = `mailto:?subject=${encodeURIComponent(`Patrocínio · ${c.name}`)}&body=${encodeURIComponent(msg())}`; setMandou(true); };
  const copia = async () => { await copiar(); setMandou(true); };
  const ate = passo?.d ? (passo.d < t ? "dá tempo, faça assim que puder" : `até ${new Date(passo.d + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}`) : "";
  const quem = r ? (r.minhas.length ? r.minhas.map((m) => ({ id: m.cnes, n: m.nome, s: `${fmtN(m.n)} ${m.n === 1 ? "palestrante trabalha lá" : "palestrantes trabalham lá"}` })) : r.hosp.map((h) => ({ id: h, n: r.hBy.get(h)!.name, s: facts([r.hBy.get(h)!.city, r.hBy.get(h)!.uf].filter(Boolean).join("/"), `${fmtN(r.hBy.get(h)!.q12)} ${lo.fam?.proc || "procedimentos"} no SUS em 12 meses`) || "" }))).slice(0, 4) : [];
  const apoio = !passo ? "" : passo.k === "m45" ? (r?.minhas.length ? `Estas contas suas ${x?.prevBase ? "tinham" : "têm"} gente no palco.` : quem.length ? "Estes hospitais têm palestrantes do evento." : "Escolha pelas contas que a sua equipe já conhece.") : passo.k === "m30" ? (x?.base && !x.prevBase ? "As aulas do seu tema, por horário." : `A programação ainda não saiu. Assim que a Lonora ler, as aulas aparecem aqui${x?.base ? `; por enquanto, veja as de ${edYear(x)}` : ""}.`) : passo.s;

  return (
    <div className="page fade-in pt">
      <div className="pt-top">
        <button className="lo-btn-ghost" onClick={() => nav.go("patrocinio")}>‹ Outro congresso</button>
        {st.s !== "nada" ? <span className={`pt-salvo s-${st.s}`} role="status"><i />{salvo}{st.s === "erro" ? <button onClick={denovo}>Tentar de novo</button> : null}</span> : null}
        {x ? <button className="lo-btn-ghost pt-dir" onClick={() => { denovo(); setDir(true); window.scrollTo(0, 0); }}>Levar ao diretor</button> : null}
      </div>
      {erro ? <Instead tone="laranja" act={{ l: "Tentar de novo", go: relerPats }}>{erro}</Instead> : null}

      <section className="pt-cena">
        <div className="pt-luz" aria-hidden="true"><i /><i /><i /></div>
        <div className="pt-cena-a">
          <h1>{c.name}</h1>
          <p className="pt-q0">{x?.predicted ? "Data prevista, ainda não oficial" : fmtRange(c.start_date, c.end_date)}{onde(c) ? ` · ${onde(c)}` : ""}</p>
          <p className="pt-res">{x ? T1.map((a, i) => a.f ? <b key={i}>{a.t}</b> : <React.Fragment key={i}>{a.t}</React.Fragment>) : "Este congresso saiu da base. O que a sua equipe escreveu continua guardado aqui."}</p>
          {novas.length ? <div className="pt-mud" role="status"><i /><div><b>Mudou desde a sua última vez</b>{novas.map((a) => <p key={a}>{a}</p>)}</div><button onClick={async () => { const e = await gravaPat({ area: ls.area, ref: p!.ref, name: c.name, start_date: c.start_date, patch: {}, facts: fotoDe(x!, lo, r!) }); if (e) alert(e); }}>Entendi</button></div> : null}
        </div>
        {dias != null ? <div className="pt-dias" aria-label={acabou ? "Evento encerrado" : comecou ? "Acontecendo agora" : `Faltam ${dias} dias`}>{acabou ? <><b className="s">Foi</b><span>{fmtRange(c.start_date, c.end_date)}</span></> : comecou ? <><b className="s">Agora</b><span>acontecendo</span></> : <><b><Conta0 v={dias} /></b><span>{dias === 1 ? "dia" : "dias"}{x?.predicted ? ", pela previsão" : " para o evento"}</span></>}</div> : null}
        <Trilho l={trilho.map((a) => ({ k: a.k, c: a.c, ok: feito(d, a.k) }))} aqui={aqui} fora={sit === "nao"} />
      </section>

      <section className={`pt-agora ${passo ? "" : "fim"}`} key={passo?.k || sit} aria-live="polite">
        {passo ? <>
          <div className="pt-ag-t"><span>Agora{ate ? <em>{ate}</em> : null}</span><h2>{passo.t}</h2><p>{apoio}</p></div>
          {passo.k === "m45" && quem.length ? <div className="pt-ag-l">{quem.map((q) => <button key={q.id} onClick={() => nav.go("hospitais", q.id)}><b>{q.n}</b><small>{q.s}</small></button>)}</div> : null}
          {passo.k === "m30" && aulas.length ? <div className="pt-ag-l">{aulas.slice(0, 4).map((a) => <div key={a.key}><b>{a.talk}</b><small>{facts(a.who.join(", ") || null, dayLabel(a.day || ""), a.start ? a.start.slice(0, 5) : null)}</small></div>)}</div> : null}
          {passo.k === "dia" ? <Campo v={d.depois?.aconteceu || ""} on={(aconteceu) => put({ depois: { aconteceu } })} max={1500} ph="Quem, de onde, o que pediu" l="Anotações do evento" /> : null}
          {passo.k === "d30" ? <div className="pt-ag-c"><Rot t="O que aconteceu"><Campo v={d.depois?.aconteceu || ""} on={(aconteceu) => put({ depois: { aconteceu } })} max={1500} ph="Conversas, pedidos e contas que avançaram" l="O que aconteceu" /></Rot><Rot t="O que manter"><Campo v={d.depois?.manter || ""} on={(manter) => put({ depois: { manter } })} max={1500} ph="O que funcionou" l="O que manter" /></Rot><Rot t="O que mudar"><Campo v={d.depois?.mudar || ""} on={(mudar) => put({ depois: { mudar } })} max={1500} ph="O que fazer diferente na próxima" l="O que mudar" /></Rot></div> : null}
          <div className="pt-ag-b">
            {passo.k === "m60" ? <>{mandou ? <button className="pt-bt" onClick={() => faz("m60")}>{passo.feito}</button> : <button className="pt-bt" onClick={zap}>Mandar pelo WhatsApp</button>}{mandou ? <button className="pt-bl" onClick={zap}>WhatsApp</button> : null}<button className="pt-bl" onClick={mail}>E-mail</button><button className="pt-bl" onClick={copia}>{copiou ? "Copiado" : "Copiar"}</button>{!mandou ? <button className="pt-bl" onClick={() => faz("m60")}>{passo.feito}</button> : null}</>
              : passo.k === "dec" ? <><button className="pt-bt" onClick={() => faz("dec")}>Vamos patrocinar</button><button className="pt-bl" onClick={() => put({ status: "nao" }, true)}>Desta vez não</button></>
              : <button className="pt-bt" onClick={() => faz(passo.k)}>{passo.feito}</button>}
          </div>
        </> : sit === "nao" ? <><div className="pt-ag-t"><span>Decidido</span><h2>Desta vez não.</h2><p>Fica guardado para a próxima edição. Se quiser, anote o motivo.</p></div><Campo v={d.motivo || ""} on={(motivo) => put({ motivo })} max={1500} ph="Por que não desta vez" l="Por que não desta vez" /><div className="pt-ag-b"><button className="pt-bl" onClick={() => put({ status: "avaliando" }, true)}>Mudamos de ideia</button></div></>
          : <div className="pt-ag-t"><span>Tudo pronto</span><h2>{acabou ? "Este patrocínio está fechado." : comecou ? "Bom evento." : "Agora é só ir."}</h2><p>{acabou ? "O que vocês escreveram fica guardado para decidir a próxima edição." : "No dia, este espaço abre para as anotações da equipe."}</p></div>}
        {ultimo && sit !== "nao" ? <p className="pt-desf"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9" /></svg>{ultimo.t.replace(/^E aí, vocês vão patrocinar\?$/, "Vamos patrocinar")}<button onClick={() => faz(ultimo.k, false)}>Desfazer</button></p> : null}
      </section>

      <div className="pt-mais-h">Se quiser ir mais fundo</div>
      <div className="pt-gav">
        {L.length ? <Gav k="prova" t="De onde vem esse resumo" s={`${L.length} respostas, cada uma com a prova`} on={secao} set={setSecao}>
          {L.map((a) => { const det = a.k === "tema" ? aulas.length : a.k === "quem" ? x!.famPeople.length : a.k === "onde" ? r!.hosp.length : a.k === "contas" ? r!.minhas.length || (contas && r!.fora.length) || (contas && !r!.ativas) : 0, on = aberta === a.k; return (
            <div key={a.k} className={`pt-q ${on ? "on" : ""}`}>
              <button disabled={!det} aria-expanded={det ? on : undefined} onClick={() => abre(a.k)}><span className="q">{a.q}</span><span className="a">{a.a}</span>{a.nao ? <span className={`n ${a.k === "tema" ? "h" : ""}`}>{a.nao}</span> : null}{det ? <span className="v">{on ? "Fechar" : "Ver"}</span> : null}</button>
              {on ? <div className="pt-d">{a.k === "tema" ? <Aulas l={aulas} x={x!} T={T} /> : a.k === "quem" ? <><Gente list={Q.pick(x!.famPeople, x!.base!.id)} go={(id) => nav.go("perfis", id)} max={8} semCong /><p className="ix-note">De A a Z, como publicado pelo congresso. Sem avaliação de pessoas.</p></> : a.k === "onde" ? <Hosp ids={r!.hosp} hBy={r!.hBy} nav={nav} proc={lo.fam?.proc || "procedimentos"} /> : a.k === "contas" ? <>
                {r!.minhas.map((m) => <a key={m.cnes} className="ix-li" onClick={() => nav.go("hospitais", m.cnes)}><b>{m.nome}</b><small>{fmtN(m.n)} {m.n === 1 ? "palestrante trabalha lá" : "palestrantes trabalham lá"}</small></a>)}
                {!r!.ativas ? <button className="lo-more" onClick={() => nav.go("portfolio")}>Abrir a carteira</button> : r!.fora.length ? <><p className="pt-dh">Hospitais dessas pessoas fora da sua carteira</p><Hosp ids={r!.fora} hBy={r!.hBy} nav={nav} proc={lo.fam?.proc || "procedimentos"} /></> : null}</> : null}</div> : null}
            </div>
          ); })}
          <p className="pt-lk">{x && !x.predicted ? <button onClick={() => nav.go("eventos", x.c.id)}>Todos os fatos do congresso</button> : null}{safeHref(c.official_url) ? <a href={safeHref(c.official_url)} target="_blank" rel="noreferrer">Site oficial ↗</a> : null}</p>
        </Gav> : null}

        <Gav k="org" t="O que o organizador respondeu" s={feitas ? `${feitas} de ${perg.length} perguntas anotadas` : `${perg.length} perguntas prontas, com espaço para a resposta`} on={secao} set={setSecao}>
          {perg.map((a, i) => { const v = d.perg?.[a.k]; return (
            <div key={a.k} className={`pt-p ${v?.ok || v?.r?.trim() ? "ok" : ""}`}>
              {a.g !== perg[i - 1]?.g ? <span className="g">{a.g}</span> : null}
              <div className="l"><button className="ck" role="checkbox" aria-checked={!!v?.ok} aria-label={a.q || "Sua pergunta"} onClick={() => put({ perg: { [a.k]: { ok: !v?.ok } } }, true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9" /></svg></button>
                <div>{a.meu ? <Campo v={a.q} on={(q) => put({ perg: { [a.k]: { q } } })} max={240} ph="Escreva a sua pergunta" l="Sua pergunta" cls="pq" /> : <span className="t">{a.q}</span>}
                  <Campo v={v?.r || ""} on={(s) => put({ perg: { [a.k]: { r: s } } })} max={800} ph="Resposta" l={`Resposta: ${a.q}`} /></div>
                {a.meu ? <button className="rm" aria-label="Tirar pergunta" onClick={() => put({ perg: { [a.k]: null } }, true)}>×</button> : null}</div>
            </div>
          ); })}
          <p className="pt-lk">{perg.filter((a) => a.meu).length < 12 ? <button onClick={() => put({ perg: { [`x${Date.now().toString(36)}`]: { q: "", ok: false } } })}>+ Incluir uma pergunta sua</button> : null}<button onClick={copiar}>{copiou ? "Copiado" : "Copiar as perguntas"}</button></p>
        </Gav>

        <Gav k="nota" t="Anotações da equipe" s={d.objetivo?.trim() || d.motivo?.trim() || "Opcional. Só a sua empresa vê"} on={secao} set={setSecao}>
          <div className="pt-seg" role="group" aria-label="Situação do patrocínio">{(Object.keys(SIT) as Sit[]).map((k) => <button key={k} className={sit === k && (d.status || p) ? `on s-${k}` : ""} aria-pressed={sit === k && !!(d.status || p)} onClick={() => put({ status: k }, true)}>{SIT[k]}</button>)}</div>
          <Rot t="O que queremos com este congresso"><Campo v={d.objetivo || ""} on={(objetivo) => put({ objetivo })} max={1500} ph="Ex.: conversar com quatro contas que ainda não nos conhecem" l="O que queremos com este congresso" /></Rot>
          <Rot t="Por que decidimos assim"><Campo v={d.motivo || ""} on={(motivo) => put({ motivo })} max={1500} ph="Ex.: o tema cresceu e três contas nossas dão aula" l="Por que decidimos assim" /></Rot>
          <div className="pt-2"><Rot t="Cota ou formato"><Campo v={d.cota || ""} on={(cota) => put({ cota })} max={200} ph="Ex.: estande e simpósio" l="Cota ou formato" /></Rot><Rot t="Quem cuida"><Campo v={d.quem || ""} on={(quem) => put({ quem })} max={200} ph="Da sua equipe" l="Quem cuida" /></Rot></div>
          {(acabou || d.depois?.aconteceu) && passo?.k !== "d30" ? <><Rot t="O que aconteceu"><Campo v={d.depois?.aconteceu || ""} on={(aconteceu) => put({ depois: { aconteceu } })} max={1500} ph="Conversas, pedidos e contas que avançaram" l="O que aconteceu" /></Rot><Rot t="O que manter"><Campo v={d.depois?.manter || ""} on={(manter) => put({ depois: { manter } })} max={1500} ph="O que funcionou" l="O que manter" /></Rot><Rot t="O que mudar"><Campo v={d.depois?.mudar || ""} on={(mudar) => put({ depois: { mudar } })} max={1500} ph="O que fazer diferente na próxima" l="O que mudar" /></Rot></> : null}
          {p ? <button className="pt-del" onClick={async () => { if (!confirm("Apagar tudo deste congresso? Respostas, decisão e datas somem para toda a sua equipe. Não dá para recuperar.")) return; const e = await apagaPat(p.id); if (e) alert(e); else nav.go("patrocinio"); }}>Apagar tudo deste congresso</button> : null}
        </Gav>

        {sit !== "nao" ? <Gav k="datas" t="Todas as datas" s={x?.predicted || !c.start_date ? "Aproximadas, até a data oficial sair" : "Do primeiro contato a 30 dias depois"} on={secao} set={setSecao}>
          <ol className="pt-pl">{PLANO.map(([k, m, n, q]) => { const v = d.plano?.[k], q0 = dataDo(c, n), pass = !!q0 && q0 < t && !v?.ok; return (
            <li key={k} className={v?.ok ? "ok" : passo?.k === k ? "nx" : ""}><button className="ck" role="checkbox" aria-checked={!!v?.ok} aria-label={q} onClick={() => put({ plano: { [k]: { ok: !v?.ok } } }, true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9" /></svg></button>
              <div><small>{m}{q0 ? ` · ${dia(q0)}` : ""}{pass && !acabou ? " · ainda dá para fazer" : ""}</small><b>{q}</b>
                {k === "m30" && x?.base && x.clash.peak > 1 ? <span>{x.prevBase ? "Na edição passada, houve" : "Há"} até {x.clash.peak} aulas do tema ao mesmo tempo.</span> : null}</div></li>
          ); })}</ol>
          {!x?.predicted && c.start_date && PLANO.some(([k, , n]) => dataDo(c, n) >= t && !d.plano?.[k]?.ok) ? <button className="lo-btn-ghost" onClick={() => ics(c, d)}>Levar à agenda</button> : null}
        </Gav> : null}
      </div>
      <p className="pt-pe"><Gem size={12} />Fatos públicos lidos pela Lonora e o que a sua empresa escreve. A Lonora não indica congressos nem promete resultado.</p>
    </div>
  );
}

/** o número chega contando; quem prefere menos movimento vê direto */
function Conta0({ v }: { v: number }) {
  const [n, setN] = useState(v);
  useEffect(() => { if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; let f = 0; const t0 = performance.now(), de = Math.min(365, v + 40); const go = (t: number) => { const k = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - k, 4); setN(Math.round(de + (v - de) * e)); if (k < 1) f = requestAnimationFrame(go); }; f = requestAnimationFrame(go); return () => cancelAnimationFrame(f); }, [v]);
  return <>{n}</>;
}
/** o caminho até o evento: um arco de luz, um ponto por passo. Mostra só ordem e o que já foi feito */
function Trilho({ l, aqui, fora }: { l: { k: string; c: string; ok: boolean }[]; aqui: number; fora: boolean }) {
  const n = Math.max(1, l.length - 1), at = (i: number) => { const u = 0.03 + (i / n) * 0.94; return { x: u * 1000, y: 96 - 4 * u * (1 - u) * 78 }; }, q = Math.max(0, Math.min(l.length - 1, aqui)), a = at(q), arco = "M0,96 Q500,-60 1000,96";
  return (
    <div className={`pt-tri ${fora ? "fora" : ""}`}>
      <svg viewBox="0 -4 1000 112" aria-hidden="true"><defs><linearGradient id="pttg" gradientUnits="userSpaceOnUse" x1="0" x2="1000" y1="0" y2="0"><stop offset="0" stopColor="#A78BFA" /><stop offset=".5" stopColor="#38BDF8" /><stop offset="1" stopColor="#2DD4BF" /></linearGradient></defs>
        <path d={arco} className="b" /><path d={arco} className="f" pathLength={1000} style={{ strokeDasharray: `${a.x} 1000` }} /></svg>
      <ol>{l.map((s, i) => { const o = at(i); return <li key={s.k} className={`${s.ok ? "ok" : ""} ${i === q && !fora ? "aq" : ""}`} aria-current={i === q ? "step" : undefined} style={{ left: `${o.x / 10}%`, top: `${((o.y + 4) / 112) * 100}%` }}><i /><span>{s.c}</span></li>; })}</ol>
    </div>
  );
}
function Gav({ k, t, s, on, set, children }: { k: string; t: string; s: string; on: string; set: (k: string) => void; children: React.ReactNode }) {
  const ab = on === k;
  return <section className={`pt-gv ${ab ? "on" : ""}`}><button className="h" aria-expanded={ab} onClick={() => set(ab ? "" : k)}><span><b>{t}</b><small>{s}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg></button>{ab ? <div className="c">{children}</div> : null}</section>;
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
      <div className="lo-visit-bar no-print"><button className="lo-btn-ghost" onClick={voltar}>‹ Voltar</button><button className="lo-btn-ghost" disabled={busy} title="Guarda esta página como está hoje. Ela não muda mais." onClick={guardar}>{busy ? "Guardando…" : "Guardar como está hoje"}</button><button className="lo-btn" onClick={() => window.print()}>Imprimir ou salvar em PDF</button></div>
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
