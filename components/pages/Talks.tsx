"use client";
import { naoAula } from "@/lib/intel/naoAula";
import { Capa, fatos } from "../Folha";
import { useMore, MoreBtn } from "../More";
import { facts, cnt, dayLabel } from "../Live";
import { safeHref } from "../ui";
import { PersonHospitals, PersonWorks } from "./Lonora";
import { PersonFocus } from "../PersonFocus";
import { useMemo, useState } from "react";
import { useMe } from "../me";
import type { useLS, Appearance, Congress } from "../store";
import type { Nav } from "../App";
import { AREA_META } from "./Home";
import { dateLabel, placeLabel, DownloadButton } from "./lists";

type LS = ReturnType<typeof useLS>;
const tidy = (s?: string | null) => (s || "").replace(/[\u3164\u115F\u1160\u00A0]+/g, " ").replace(/\s{2,}/g, " ").trim();
const strip = (s: string) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const ROLE: Record<string, string> = { convidado: "Na lista oficial", palestrante: "Palestrante", moderador: "Moderador", coordenador: "Coordenador", debatedor: "Debatedor", presidente: "Presidente", secretario: "Secretário", "secretário": "Secretário", apresentador: "Apresentador", conferencista: "Conferencista" };
const roleLabel = (r: string) => ROLE[r] || (r ? r[0].toUpperCase() + r.slice(1) : "Palestrante");
export const isLead = (r: string) => /moderador|coordenador|presidente|debatedor|secret/.test(r);

/** Linha da base: palestra + congresso + médico. */
export type Talk = Appearance & { c: Congress; medico: string };

export function useTalks(ls: LS, listed = false): Talk[] {
  return useMemo(() => {
    const ppl = new Map(ls.people.map((p) => [p.id, p.name]));
    const out: Talk[] = [];
    for (const a of listed ? [...ls.apps, ...ls.listed] : ls.apps) {
      const c = ls.byId.get(a.congress_id);
      if (!c || c.status === "descartado" || !ppl.has(a.person_id)) continue;
      out.push({ ...a, talk: tidy(a.talk), session: a.session ? tidy(a.session) : null, c, medico: ppl.get(a.person_id) || "—" });
    }
    return out.sort((x, y) => (y.c.start_date || "").localeCompare(x.c.start_date || "") || (x.day || "").localeCompare(y.day || "") || (x.start_time || "").localeCompare(y.start_time || ""));
  }, [ls.apps, ls.listed, listed, ls.people, ls.byId]);
}

/** Planilha (CSV com BOM, separador ;) — abre direto no Excel. */
export function exportCsv(name: string, head: string[], rows: (string | number | null | undefined)[][], opt?: { raw?: boolean }) {
  // raw: formato de importação de CRM (vírgula, cabeçalho com nomes de campo da API)
  const sep = opt?.raw ? "," : ";";
  // texto vindo de sites pode começar com = + - @ e virar fórmula no Excel: prefixa apóstrofo (números ficam como estão)
  const esc = (v: any) => { let s = String(v ?? ""); if (typeof v !== "number" && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[;,"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = "﻿" + [head, ...rows].map((r) => r.map(esc).join(sep)).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = name.replace(/[\\/:*?"<>|]+/g, "-") + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const ExportBtn = ({ onClick, n }: { onClick: () => void; n: number }) => (
  <button className="lx-xls" onClick={onClick} disabled={!n} title="Baixar planilha (abre no Excel)">
    <span className="lx-kind" style={{ background: "#16A34A" }}>XLS</span>{n ? `Exportar ${n.toLocaleString("pt-BR")} linha${n === 1 ? "" : "s"}` : "Exportar"}
  </button>
);

const Origin = (_: { o?: string | null }) => null; // a origem técnica (importação × leitura) não aparece na tela

function Search({ q, setQ, ph }: { q: string; setQ: (v: string) => void; ph: string }) {
  return (
    <label className="lx-search">
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={ph} />
      {q ? <button onClick={() => setQ("")} aria-label="Limpar">×</button> : null}
    </label>
  );
}

function Pick({ value, set, opts, all }: { value: string; set: (v: string) => void; opts: [string, string][]; all: string }) {
  return (
    <select className="lx-select" value={value} onChange={(e) => set(e.target.value)}>
      <option value="">{all}</option>
      {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}

/* ───────────── Grade de um congresso (planilha) ───────────── */
export function ProgramGrid({ ls, nav, id }: { ls: LS; nav: Nav; id: string }) {
  const all = useTalks(ls), client = useMe().me?.role === "cliente"; // cliente consulta aqui e abre o original: a programação é do congresso
  const c = ls.byId.get(id);
  const rows = useMemo(() => all.filter((t) => t.congress_id === id).sort((a, b) => (a.day || "").localeCompare(b.day || "") || (a.start_time || "99").localeCompare(b.start_time || "99")), [all, id]);
  const [q, setQ] = useState(""), [day, setDay] = useState(""), [role, setRole] = useState("");
  const days = [...new Set(rows.map((r) => r.day).filter(Boolean))] as string[];
  const roles = [...new Set(rows.map((r) => r.role))];
  const list = rows.filter((r) => (!day || r.day === day) && (!role || r.role === role) && (!q || strip(`${r.medico} ${r.talk} ${r.session || ""}`).includes(strip(q))));
  if (!c) return <div className="page"><div className="lx-empty">Congresso não encontrado.</div></div>;
  const doctors = new Set(rows.map((r) => r.person_id)).size;
  const link = c.program_url || rows.find((r) => r.source_url)?.source_url;
  return (
    <div className="page fade-in lx-page-fill">
      <div className="page-head">
        <div>
          <button className="lx-back" onClick={() => nav.go("programacoes")}>‹ Programações</button>
          <div className="lx-eyebrow" style={{ color: AREA_META[ls.area].c2 }}>{dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}</div>
          <h1>{c.name}</h1>
          <p>{rows.length} atividades · {doctors} médicos{link ? <> · <a href={safeHref(link)} target="_blank" rel="noreferrer">programação original ↗</a></> : null}</p>
        </div>
        <div className="lx-actions">
          <DownloadButton c={c} files={ls.filesBy.get(c.id) || []} read={ls.gradeIds.has(c.id)} />
          {client ? null : <ExportBtn n={list.length} onClick={() => exportCsv(`Programação · ${c.name}`, ["Congresso", "Data", "Local", "Dia", "Hora", "Sessão", "Tema", "Médico", "Papel", "Origem", "Link da programação"], list.map((r) => [c.name, dateLabel(c.start_date, c.end_date), placeLabel(c), r.day, r.start_time, r.session, r.talk, r.medico, roleLabel(r.role), r.origin === "ia" ? "Programação importada" : "Programação lida no site", r.source_url || link]))} />}
        </div>
      </div>
      <div className="lx-bar">
        <Search q={q} setQ={setQ} ph="Buscar médico, tema ou sessão" />
        <div className="lx-filters">
          {days.length > 1 ? <div className="seg"><button className={!day ? "on" : ""} onClick={() => setDay("")}>Todos os dias</button>{days.map((d) => <button key={d} className={day === d ? "on" : ""} onClick={() => setDay(d)}>{d}</button>)}</div> : null}
          <Pick value={role} set={setRole} all="Todos os papéis" opts={roles.map((r) => [r, roleLabel(r)])} />
        </div>
      </div>
      <div className="lx-table lx-scroll">
        <div className="lx-row lx-grid lx-headrow"><span>Dia</span><span>Hora</span><span>Tema</span><span>Médico</span><span>Papel</span></div>
        {!rows.length ? <div className="lx-empty">{!ls.peopleReady ? "Carregando…" : <>A programação deste congresso ainda não foi lida (só o arquivo original está disponível).</>}</div> : null}
        {list.map((r) => (
          <div key={r.id} className="lx-row lx-grid">
            <span className="lx-date">{dayLabel(r.day) || "dia na programação"}</span>
            <span className="lx-date">{r.start_time || "—"}</span>
            <span className="lx-talk">{r.talk || "—"}{r.session && r.session !== r.talk ? <small>{r.session}</small> : null}</span>
            <span><a className="lx-person" onClick={() => nav.go("medicos", r.person_id)}>{r.medico}</a></span>
            <span><span className={`lx-role ${isLead(r.role) ? "lead" : ""}`}>{roleLabel(r.role)}</span></span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───────────── Base geral de palestras ───────────── */
export function TalksBase({ ls, nav }: { ls: LS; nav: Nav }) {
  const all = useTalks(ls), client = useMe().me?.role === "cliente";
  const [q, setQ] = useState(""), [year, setYear] = useState(""), [cong, setCong] = useState(""), [role, setRole] = useState("");
  const [limit, setLimit] = useState(() => (typeof window !== "undefined" && window.innerWidth <= 640 ? 24 : 80));
  const years = [...new Set(all.map((t) => (t.c.start_date || "").slice(0, 4)).filter(Boolean))].sort().reverse();
  const congs = useMemo(() => [...new Map(all.filter((t) => !year || (t.c.start_date || "").startsWith(year)).map((t) => [t.c.id, t.c])).values()], [all, year]);
  const roles = [...new Set(all.map((t) => t.role))];
  const list = useMemo(() => {
    const s = strip(q.trim());
    return all.filter((t) => (!year || (t.c.start_date || "").startsWith(year)) && (!cong || t.c.id === cong) && (!role || t.role === role) && (!s || strip(`${t.medico} ${t.talk} ${t.session || ""} ${t.c.name}`).includes(s)));
  }, [all, q, year, cong, role]);
  const nCong = new Set(list.map((t) => t.congress_id)).size, nDoc = new Set(list.map((t) => t.person_id)).size;
  return (
    <div className="page fade-in lx-page-fill">
      <div className="page-head">
        <div>
          <div className="lx-eyebrow" style={{ color: AREA_META[ls.area].c2 }}>{AREA_META[ls.area].label}</div>
          <h1>Palestras</h1>
          <p>{list.length.toLocaleString("pt-BR")} participações de {nDoc.toLocaleString("pt-BR")} médicos em {nCong.toLocaleString("pt-BR")} congressos, com quem falou, sobre o quê e onde</p>
        </div>
        {client ? null : <ExportBtn n={list.length} onClick={() => exportCsv(`Palestras · ${AREA_META[ls.area].label}`, ["Congresso", "Data", "Local", "Médico", "Tema", "Sessão", "Papel", "Dia", "Hora", "Origem", "Link da programação"], list.map((t) => [t.c.name, t.c.start_date, placeLabel(t.c), t.medico, t.talk, t.session, roleLabel(t.role), t.day, t.start_time, t.origin === "ia" ? "Programação importada" : "Programação lida no site", t.source_url || t.c.program_url]))} />}
      </div>
      <div className="lx-bar">
        <Search q={q} setQ={(v) => { setQ(v); setLimit(300); }} ph="Buscar médico, tema (ex.: aorta) ou congresso" />
        <div className="lx-filters">
          <div className="seg lx-years"><button className={!year ? "on" : ""} onClick={() => { setYear(""); setCong(""); }}>Todos os anos</button>{years.map((y) => <button key={y} className={year === y ? "on" : ""} onClick={() => { setYear(y); setCong(""); }}>{y}</button>)}</div>
          <Pick value={cong} set={setCong} all="Todos os congressos" opts={congs.map((c) => [c.id, c.name.length > 60 ? c.name.slice(0, 58) + "…" : c.name])} />
          <Pick value={role} set={setRole} all="Todos os papéis" opts={roles.map((r) => [r, roleLabel(r)])} />
        </div>
      </div>
      <div className="lx-table lx-scroll">
        <div className="lx-row lx-base lx-headrow"><span>Data</span><span>Congresso</span><span>Médico</span><span>Tema</span><span>Papel</span></div>
        {!list.length ? <div className="lx-empty">{!ls.peopleReady ? "Carregando palestras…" : all.length ? "Esse filtro não encontra palestra. Limpe a busca ou troque o período." : "As programações desta área entram aqui assim que forem lidas."}</div> : null}
        {list.slice(0, limit).map((t) => (
          <div key={t.id} className="lx-row lx-base">
            <span className="lx-date">{dateLabel(t.c.start_date, t.c.end_date)}</span>
            <span className="lx-talk"><a className="lx-person" onClick={() => nav.go("programacoes", t.c.id)}>{t.c.name}</a><small>{placeLabel(t.c)}</small></span>
            <span><a className="lx-person" onClick={() => nav.go("medicos", t.person_id)}>{t.medico}</a></span>
            <span className="lx-talk">{t.talk || t.session || "sem título na programação"}</span>
            <span><span className={`lx-role ${isLead(t.role) ? "lead" : ""}`}>{roleLabel(t.role)}</span></span>
          </div>
        ))}
        {list.length > limit ? <div className="lx-empty"><button className="lx-more" onClick={() => setLimit((l) => l + 160)}>Mostrar mais · {(list.length - limit).toLocaleString("pt-BR")} na lista</button></div> : null}
      </div>
    </div>
  );
}

/* ───────────── Médicos: lista factual + perfil (sem posição/nota — LGPD e CFM) ───────────── */
export function Doctors({ ls, nav }: { ls: LS; nav: Nav }) {
  const mo = useMore(ls.area);
  const all = useTalks(ls, true);
  const client = useMe().me?.role === "cliente"; // cliente: só ordem alfabética (sem lista por contagem de pessoas)
  const [q, setQ] = useState(""), [sort0, setSort] = useState<"az" | "palestras" | "congressos" | "moderacoes">("az");
  const sort = client ? "az" : sort0;
  const stats = useMemo(() => {
    const m = new Map<string, { id: string; name: string; talks: number; lead: number; congs: Set<string>; last: string }>();
    for (const t of all) {
      const x = m.get(t.person_id) || { id: t.person_id, name: t.medico, talks: 0, lead: 0, congs: new Set<string>(), last: "" };
      if (isLead(t.role)) x.lead++; else if (t.role !== "convidado" && !naoAula(t.talk)) x.talks++;
      x.congs.add(t.congress_id);
      if ((t.c.start_date || "") > x.last) x.last = t.c.start_date || "";
      m.set(t.person_id, x);
    }
    return [...m.values()];
  }, [all]);
  const list = useMemo(() => {
    const s = strip(q.trim());
    const key = (x: (typeof stats)[0]) => (sort === "az" ? 0 : sort === "congressos" ? x.congs.size * 1e4 + x.talks + x.lead : sort === "palestras" ? x.talks * 1e4 + x.congs.size : x.lead * 1e4 + x.congs.size);
    return stats.filter((x) => !s || strip(x.name).includes(s)).sort((a, b) => key(b) - key(a) || a.name.localeCompare(b.name, "pt-BR"));
  }, [stats, q, sort]);
  const sel = nav.sel && stats.find((x) => x.id === nav.sel) ? nav.sel : list[0]?.id;
  const me = stats.find((x) => x.id === sel);
  const mine = all.filter((t) => t.person_id === sel);
  const byCong = [...new Map(mine.map((t) => [t.congress_id, t.c])).values()].sort((a, b) => (b.start_date || "").localeCompare(a.start_date || ""));
  return (
    <div className="page fade-in lx-page-fill">
      <div className="page-head">
        <div>
          <div className="lx-eyebrow" style={{ color: AREA_META[ls.area].c2 }}>{AREA_META[ls.area].label}</div>
          <h1>Palestrantes</h1>
          <p>{stats.length.toLocaleString("pt-BR")} médicos em {new Set(ls.apps.map((a) => a.congress_id)).size} congressos · {all.length.toLocaleString("pt-BR")} participações</p>
        </div>
        <ExportBtn n={list.length} onClick={() => client ? exportCsv(`Palestrantes · ${AREA_META[ls.area].label}`, ["Palestrante", "Último congresso"], list.map((x) => [x.name, x.last])) : exportCsv(`Médicos · ${AREA_META[ls.area].label}`, ["Médico", "Congressos", "Palestras", "Moderações/mesas", "Último congresso"], list.map((x) => [x.name, x.congs.size, x.talks, x.lead, x.last]))} />
      </div>
      <div className="lx-md">
        <div className="lx-md-list">
          <Search q={q} setQ={setQ} ph="Buscar médico" />
          {client ? null : <div className="seg lx-sort" title="Contagem de participações, uso interno: não é avaliação de ninguém">
            {([["az", "A–Z"], ["congressos", "Congressos"], ["palestras", "Palestras"], ["moderacoes", "Mesas"]] as const).map(([k, l]) => <button key={k} className={sort === k ? "on" : ""} onClick={() => setSort(k)}>{l}</button>)}
          </div>}
          <div className="lx-md-scroll">
            {list.slice(0, mo.n).map((x) => (
              <button key={x.id} className={`lx-doc ${x.id === sel ? "on" : ""}`} onClick={() => nav.go("medicos", x.id)}>
                <span className="lx-doc-n">{x.name}<small>{facts(cnt(x.congs.size, "congresso", "congressos"), cnt(x.talks, "palestra", "palestras"), cnt(x.lead, "mesa", "mesas"))}</small></span>
              </button>
            ))}
            <MoreBtn total={list.length} m={mo} />
            {!list.length ? <div className="lx-empty">{!ls.peopleReady ? "Carregando…" : "Ninguém com esse nome nas programações lidas. Confira a grafia."}</div> : null}
          </div>
        </div>
        <div className="lx-md-detail">
          {!me ? <div className="lx-empty">{!ls.peopleReady ? "Carregando médicos…" : "Ainda não há programações lidas nesta área."}</div> : (
            <>
              <Capa nome k="Participações públicas em congressos" t={me.name} acts={<ExportBtn n={mine.length} onClick={() => exportCsv(`Médico · ${me.name}`, ["Médico", "Congresso", "Data", "Local", "Tema", "Sessão", "Papel", "Dia", "Hora", "Origem", "Link da programação"], mine.map((t) => [me.name, t.c.name, t.c.start_date, placeLabel(t.c), t.talk, t.session, roleLabel(t.role), t.day, t.start_time, t.origin === "ia" ? "Programação importada" : "Programação lida no site", t.source_url || t.c.program_url]))} />}
                p={(() => { const al = ls.people.find((p) => p.id === me.id)?.aliases; return al?.length ? <p>Também citado como {al.join(", ")}</p> : null; })()}
                list={fatos({ k: "Esteve em", v: me.congs.size, u: me.congs.size === 1 ? "congresso" : "congressos" }, { k: "Deu", v: me.talks, u: me.talks === 1 ? "aula" : "aulas" }, { k: "Conduziu", v: me.lead, u: me.lead === 1 ? "mesa" : "mesas", s: "como moderador, debatedor ou presidente" }, byCong[0] ? { k: "Última participação", v: (byCong[0].start_date || "").slice(0, 4), s: byCong[0].name.split(/\s[–—-]\s/)[0] } : null)} />
              <div className="lx-md-scroll">
                <div style={{ marginBottom: 12 }}><PersonFocus talks={mine} /><PersonHospitals id={me.id} /><PersonWorks name={me.name} /></div>
                {byCong.map((c) => (
                  <div key={c.id} className="lx-pc">
                    <div className="lx-pc-h">
                      <a className="lx-person" onClick={() => nav.go("programacoes", c.id)}><b>{c.name}</b></a>
                      <small>{dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}</small>
                    </div>
                    {mine.filter((t) => t.congress_id === c.id).map((t) => (
                      <div key={t.id} className="lx-pc-t">
                        <span className={`lx-role ${isLead(t.role) ? "lead" : ""}`}>{roleLabel(t.role)}</span>
                        <span className="lx-talk">{t.talk || t.session || "tema não informado na programação"}{dayLabel(t.day) || t.start_time ? <small>{facts(dayLabel(t.day), t.start_time)}</small> : null}</span>
                        <Origin o={t.origin} />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
