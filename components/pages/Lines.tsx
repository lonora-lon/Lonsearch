"use client";
/**
 * Minhas linhas (M20 · M21): a empresa cadastra as linhas que fabrica/representa e a Lonora classifica cada aula
 * das programações (sem IA). A tela mostra o que a programação discute sobre a linha — fato documentado, nunca
 * preferência, prescrição ou recomendação de congresso. Privado: uma empresa não vê as linhas da outra.
 */
import { buscar } from "@/lib/intel/busca";
import { parte } from "@/lib/intel/conta";
import { GUARDA_CLIENTE } from "@/lib/guarda";
import { useEffect, useMemo, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { type LO, FAMILIES } from "../lonora";
import { useMe } from "../me";
import { today } from "../ui";
import { UF_NAMES } from "@/lib/intel/themes";
import { Head, Src, LineChart } from "./Lonora";
import { Nature } from "../Nature";
import { Capa } from "../Folha";
import { type Line, type Decision, type LineTalk, type Klass, KLASS_L, lineTalks, gridSize, isLeadRole } from "../lines";
import { NF } from "../../lib/intel/nf";

const fmtN = (n: number) => NF.format(Math.round(n));
const pctS = parte;
async function priv(action: string, body: Record<string, unknown> = {}) {
  const r = await fetch("/api/priv", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...body }) });
  return r.json().catch(() => ({ error: "falha" }));
}
const K_COLOR: Record<string, string> = { direta: "#1FC8B0", relacionada: "#1EA8E0", revisao: "#8B6CF0", recusada: "#F59A4A" };

/** Rosca fina com vários trechos (composição), centro com o total. */
function Donut({ parts, total, label, size = 132 }: { parts: { k: string; v: number; c: string }[]; total: number; label: string; size?: number }) {
  const r = size / 2 - 6, C = 2 * Math.PI * r; let acc = 0;
  const sum = parts.reduce((a, p) => a + p.v, 0) || 1;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="ln-donut">
      <circle cx={size / 2} cy={size / 2} r={r} className="bg" />
      {parts.filter((p) => p.v > 0).map((p) => { const len = (p.v / sum) * C; const el = <circle key={p.k} cx={size / 2} cy={size / 2} r={r} className="seg" style={{ stroke: p.c }} strokeDasharray={`${Math.max(0, len - 2)} ${C}`} strokeDashoffset={-acc} transform={`rotate(-90 ${size / 2} ${size / 2})`} />; acc += len; return el; })}
      <text x="50%" y="46%" textAnchor="middle" className="n">{fmtN(total)}</text>
      <text x="50%" y="62%" textAnchor="middle" className="l">{label}</text>
    </svg>
  );
}

type Org = { id: string; name: string; areas: string[] };

export function LoLines({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const { me, isOwner } = useMe();
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [orgId, setOrgId] = useState<string>(() => { try { return localStorage.getItem("lonora.linhas.org") || ""; } catch { return ""; } });
  const [lines, setLines] = useState<Line[] | null>(null);
  const [dec, setDec] = useState<Decision[]>([]);
  const [sel, setSel] = useState<string>("todas");
  const [edit, setEdit] = useState<Partial<Line> | null>(null);
  const [kf, setKf] = useState<Klass | "todas" | "contadas">("contadas");
  const [sortC, setSortC] = useState<"data" | "aulas" | "fracao">("data");
  const [q, setQ] = useState("");
  const org = isOwner ? orgId : "";
  useEffect(() => { if (isOwner) fetch("/api/clients", { cache: "no-store" }).then((r) => r.json()).then((j) => setOrgs(j.orgs || [])).catch(() => {}); }, [isOwner]);
  const load = () => { if (isOwner && !org) { setLines([]); setDec([]); return; } priv("lines_list", isOwner ? { org_id: org } : {}).then((j) => { setLines(j.lines || []); setDec(j.decisions || []); }); };
  useEffect(load, [org, me?.role]);
  const mine = (lines || []).filter((l) => l.area === ls.area);
  const cur = sel === "todas" ? null : mine.find((l) => l.id === sel) || null;
  useEffect(() => { if (sel !== "todas" && lines && !mine.some((l) => l.id === sel)) setSel("todas"); }, [lines, ls.area]);

  // classificação de todas as linhas da área (aula única); consolidado conta cada aula uma vez
  const per = useMemo(() => new Map(mine.map((l) => [l.id, lineTalks(l, ls.apps, ls.byId, dec)])), [mine.map((l) => l.id + l.version + l.mode).join(), ls.apps, ls.byId, dec]);
  const talks: (LineTalk & { lines: string[] })[] = useMemo(() => {
    if (cur) return (per.get(cur.id) || []).map((t) => ({ ...t, lines: [cur.name] }));
    const m = new Map<string, LineTalk & { lines: string[] }>();
    for (const l of mine) for (const t of per.get(l.id) || []) {
      const x = m.get(t.key);
      if (!x) m.set(t.key, { ...t, lines: [l.name] });
      else { x.lines.push(l.name); if (t.counted && !x.counted) Object.assign(x, { ...t, lines: x.lines }); }
    }
    return [...m.values()].sort((a, b) => (b.congress.start_date || "").localeCompare(a.congress.start_date || ""));
  }, [per, cur?.id]);
  const grid = useMemo(() => gridSize(ls.apps), [ls.apps]);
  const counted = talks.filter((t) => t.counted);
  const byCong = new Map<string, { c: LineTalk["congress"]; n: number }>();
  for (const t of counted) { const x = byCong.get(t.congress.id) || { c: t.congress, n: 0 }; x.n++; byCong.set(t.congress.id, x); }
  const congRows = [...byCong.values()].map((x) => ({ ...x, g: grid.get(x.c.id) || 0, f: (grid.get(x.c.id) || 0) ? x.n / grid.get(x.c.id)! : 0 }))
    .sort((a, b) => sortC === "aulas" ? b.n - a.n : sortC === "fracao" ? b.f - a.f : (b.c.start_date || "").localeCompare(a.c.start_date || ""));
  const maxN = Math.max(1, ...congRows.map((x) => x.n));
  const years = [...new Set(counted.map((t) => (t.congress.start_date || "").slice(0, 4)).filter(Boolean))].sort();
  const yVals = years.map((y) => counted.filter((t) => (t.congress.start_date || "").startsWith(y)).length);
  const yShare = years.map((y) => { const cs = [...new Set(ls.apps.filter((a) => (ls.byId.get(a.congress_id)?.start_date || "").startsWith(y)).map((a) => a.congress_id))]; const den = cs.reduce((a, c) => a + (grid.get(c) || 0), 0); return den ? counted.filter((t) => (t.congress.start_date || "").startsWith(y)).length / den : 0; });
  const byUf = new Map<string, number>(); for (const t of counted) { const u = t.congress.state; if (u) byUf.set(u, (byUf.get(u) || 0) + 1); }
  const ufRows = [...byUf.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8); const maxU = Math.max(1, ...ufRows.map((x) => x[1]));
  const ev = new Map<string, number>(); for (const t of counted) if (t.klass !== "revisao") ev.set(t.ev, (ev.get(t.ev) || 0) + 1);
  const evRows = [...ev.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8); const maxE = Math.max(1, ...evRows.map((x) => x[1]));
  const speakers = new Map<string, number>(); for (const t of counted) for (const p of t.people) if (!isLeadRole(p.role)) speakers.set(p.id, (speakers.get(p.id) || 0) + 1);
  const pName = new Map(ls.people.map((p) => [p.id, p.name]));
  const spk = [...speakers.entries()].filter(([id]) => pName.has(id)).map(([id, n]) => ({ id, n, name: pName.get(id)! })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const upcoming = [...new Set(counted.filter((t) => (t.congress.end_date || t.congress.start_date || "") >= today()).map((t) => t.congress.id))].length;
  const pend = talks.filter((t) => t.klass === "revisao" && !t.decision).length;
  const comp = { direta: talks.filter((t) => t.klass === "direta" && t.decision !== "recusado").length, relacionada: talks.filter((t) => t.klass === "relacionada" && t.decision !== "recusado").length, revisao: talks.filter((t) => t.klass === "revisao" && t.decision !== "recusado").length, recusada: talks.filter((t) => t.decision === "recusado").length };
  const list = buscar(talks, q, (t) => `${t.title} ${t.congress.name}`).filter((t) => (kf === "todas" ? true : kf === "contadas" ? t.counted : t.klass === kf)).slice(0, 200);

  const decide = async (t: LineTalk, d: "aprovado" | "recusado" | "") => {
    const lid = cur?.id || mine.find((l) => (per.get(l.id) || []).some((x) => x.key === t.key))?.id;
    if (!lid) return;
    const j = await priv("line_decide", { line_id: lid, talk_key: t.key, decision: d, ...(isOwner ? { org_id: org } : {}) });
    if (j.error) { alert(j.error); return; }
    setDec((l) => [...l.filter((x) => !(x.line_id === lid && x.talk_key === t.key)), ...(d ? [{ line_id: lid, talk_key: t.key, decision: d, version: null, decided_at: new Date().toISOString() } as Decision] : [])]);
  };
  const save = async () => {
    if (!edit) return;
    const split = (v: unknown) => (Array.isArray(v) ? v : String(v || "").split(/[,;\n]/)).map((x) => String(x).trim()).filter(Boolean);
    const j = await priv("lines_save", { line: { ...edit, area: ls.area, terms: split(edit.terms), apps: split(edit.apps), excl: split(edit.excl) }, ...(isOwner ? { org_id: org } : {}) });
    if (j.error) { alert(j.error); return; }
    setEdit(null); load(); setSel(j.result.id);
  };
  const fams = FAMILIES[ls.area] || [];
  const preview = edit && (Array.isArray(edit.terms) ? edit.terms.length : String(edit.terms || "").trim()) ? lineTalks({ id: "prev", area: ls.area, family: null, name: "", terms: String(edit.terms || "").split(/[,;\n]/).map((x) => x.trim()).filter(Boolean), apps: String(edit.apps || "").split(/[,;\n]/).map((x) => x.trim()).filter(Boolean), excl: String(edit.excl || "").split(/[,;\n]/).map((x) => x.trim()).filter(Boolean), mode: (edit.mode as any) || "direta", version: 1 }, ls.apps, ls.byId, []) : null;

  if (me?.role !== "cliente" && !isOwner) return null;
  return (
    <div className="page lo-page">
      <Head ls={ls} lo={lo} title="Minhas linhas" sub="Cadastre as linhas que a empresa fabrica ou representa. A Lonora lê cada aula das programações e mostra o que é discutido sobre cada linha." />
      {isOwner ? (
        <div className="ln-org"><span>Empresa</span>
          <select value={orgId} onChange={(e) => { setOrgId(e.target.value); try { localStorage.setItem("lonora.linhas.org", e.target.value); } catch {} }}>
            <option value="">Escolha a empresa cliente…</option>
            {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          <small>Como dono, você configura e valida as linhas de cada cliente. Cada empresa só vê as próprias.</small>
        </div>
      ) : null}
      {isOwner && !org ? (
        <div className="lo-empty ln-pick"><b>Escolha uma empresa cliente</b><span>As linhas, o critério de cada uma e as decisões sobre aulas duvidosas aparecem aqui, separados por empresa.</span></div>
      ) : (
        <>
          <div className="ln-tabs" hidden={!mine.length && !edit}>
            <button className={sel === "todas" ? "on" : ""} onClick={() => setSel("todas")}>Todas as linhas{mine.length ? <em>{mine.length}</em> : null}</button>
            {mine.map((l) => <button key={l.id} className={sel === l.id ? "on" : ""} onClick={() => setSel(l.id)}>{l.name}<em>{(per.get(l.id) || []).filter((t) => t.counted).length}</em></button>)}
            <button className="add" onClick={() => setEdit({ name: "", terms: [], apps: [], excl: [], mode: "direta", family: fams[0]?.id || null })}>+ Nova linha</button>
            {cur ? <button className="add" onClick={() => setEdit({ ...cur, terms: cur.terms.join(", ") as any, apps: cur.apps.join(", ") as any, excl: cur.excl.join(", ") as any })}>Editar critério</button> : null}
          </div>

          {edit ? (
            <div className="ix-box ln-edit">
              <div className="ix-box-h">{edit.id ? "Editar linha" : "Nova linha"} · critério de classificação</div>
              <div className="ln-form">
                <label>Nome da linha<input value={edit.name || ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Ex.: Endopróteses aórticas" /></label>
                {fams.length ? <label>Família de produto<select value={edit.family || ""} onChange={(e) => setEdit({ ...edit, family: e.target.value || null })}><option value="">Sem linha</option>{fams.map((f) => <option key={f.id} value={f.id}>{f.short}</option>)}</select></label> : null}
                <label className="w2">Termos da tecnologia <small>(se o título cita, é menção direta)</small><input value={String(edit.terms || "")} onChange={(e) => setEdit({ ...edit, terms: e.target.value as any })} placeholder="endoprótese, evar, tevar, stent graft" /></label>
                <label className="w2">Aplicações <small>(se o título cita, é relacionada)</small><input value={String(edit.apps || "")} onChange={(e) => setEdit({ ...edit, apps: e.target.value as any })} placeholder="aneurisma de aorta, dissecção, endoleak" /></label>
                <label className="w2">Exclusões <small>(nunca entra)</small><input value={String(edit.excl || "")} onChange={(e) => setEdit({ ...edit, excl: e.target.value as any })} placeholder="carótida, intracraniano" /></label>
                <label>O que conta<select value={edit.mode || "direta"} onChange={(e) => setEdit({ ...edit, mode: e.target.value as any })}><option value="direta">Só menções diretas</option><option value="ampliada">Diretas + aplicações relacionadas</option></select></label>
              </div>
              {preview ? <p className="ln-prev"><b>{fmtN(preview.filter((t) => t.klass === "direta").length)}</b> menções diretas · <b>{fmtN(preview.filter((t) => t.klass === "relacionada").length)}</b> relacionadas · <b>{fmtN(preview.filter((t) => t.klass === "revisao").length)}</b> para revisar, nas programações desta área.</p> : null}
              <div className="ln-act"><button className="lo-btn" onClick={save}>Salvar linha</button><button className="lo-btn-ghost" onClick={() => setEdit(null)}>Cancelar</button>
                {edit.id ? <button className="lo-btn-ghost" onClick={async () => { if (!confirm("Remover a linha e as decisões dela?")) return; await priv("lines_remove", { id: edit.id, ...(isOwner ? { org_id: org } : {}) }); setEdit(null); setSel("todas"); load(); }}>Remover</button> : null}</div>
              <p className="ix-note">Termos casam no começo da palavra e sem acento (“endoprótese” também pega “endopróteses”). Mudar o critério gera uma nova versão; as decisões antigas ficam registradas.</p>
            </div>
          ) : null}

          {!lines ? <div className="ix-box"><p className="ix-empty">Carregando…</p></div> : !mine.length && !edit ? (
            <Capa t={<>Diga à Lonora <b className="r">o que você fabrica</b>. Ela conta quantas aulas falaram disso, <b className="p">em quais congressos</b> e <b className="a">com quem</b>.</>} p={<p>Basta o nome da linha e os termos que identificam a tecnologia. O resultado aparece enquanto você digita, e você decide os casos duvidosos.</p>} acts={<button onClick={() => setEdit({ name: "", terms: [], apps: [], excl: [], mode: "direta", family: fams[0]?.id || null })}>Cadastrar a primeira linha</button>} />
          ) : mine.length ? (
            <>
              <div className="lo-bf-kpis">
                <div className="k"><span>Aulas da {cur ? "linha" : "carteira de linhas"}</span><b>{fmtN(counted.length)}</b><small>aulas únicas · <Nature k="fato" /></small></div>
                <div className="k"><span>Congressos com aulas da linha</span><b>{fmtN(byCong.size)}</b><small>{upcoming ? `${upcoming} ainda por acontecer` : "edições com programação"}</small></div>
                <div className="k"><span>Palestrantes distintos</span><b>{fmtN(spk.length)}</b><small>sem moderação e mesa</small></div>
                <div className="k"><span>Para revisar</span><b>{fmtN(pend)}</b><small>títulos genéricos · decisão sua</small></div>
              </div>

              <div className="ln-grid3">
                <div className="ix-box">
                  <div className="ix-box-h">Como as aulas foram classificadas</div>
                  <div className="ln-comp">
                    <Donut parts={[{ k: "direta", v: comp.direta, c: K_COLOR.direta }, { k: "relacionada", v: comp.relacionada, c: K_COLOR.relacionada }, { k: "revisao", v: comp.revisao, c: K_COLOR.revisao }, { k: "recusada", v: comp.recusada, c: K_COLOR.recusada }]} total={comp.direta + comp.relacionada + comp.revisao + comp.recusada} label="aulas lidas" />
                    <div className="ln-leg">{(["direta", "relacionada", "revisao", "recusada"] as const).map((k) => <span key={k}><i style={{ background: K_COLOR[k] }} />{k === "recusada" ? "Recusadas por você" : KLASS_L[k]}<b>{fmtN(comp[k])}</b></span>)}</div>
                  </div>
                  <p className="ix-note"><b>{fmtN(counted.length)}</b> entram na conta: {cur ? (cur.mode === "ampliada" ? "diretas + relacionadas" : "só menções diretas (relacionadas ficam fora)") : "o de cada linha"}. Em revisão só conta se você confirmar.</p>
                </div>
                <div className="ix-box">
                  <div className="ix-box-h">Aulas da linha por ano <Nature k="fato" /></div>
                  {years.length > 1 ? <LineChart values={yVals} labels={years} height={120} /> : <p className="ix-empty">Uma edição só: a série aparece com mais anos de programação.</p>}
                  {years.length ? <div className="ln-yr">{years.map((y, i) => <span key={y}><b>{pctS(yShare[i])}</b>{y}</span>)}</div> : null}
                  <p className="ix-note">Linha: aulas únicas. Abaixo: fração das aulas do ano (todas as programações da área com título).</p>
                </div>
                <div className="ix-box">
                  <div className="ix-box-h">O que puxou cada aula</div>
                  {evRows.map(([t, n]) => <div key={t} className="ln-bar"><span>{t}</span><i style={{ width: `${(n / maxE) * 100}%` }} /><b>{fmtN(n)}</b></div>)}
                  {!evRows.length ? <p className="ix-empty">Sem menções ainda.</p> : null}
                  <p className="ix-note">Termo do seu critério encontrado no título.</p>
                </div>
              </div>

              <div className="ix-grid2">
                <div className="ix-box">
                  <div className="ix-box-h">Por congresso <Nature k="fato" />
                    <span className="lo-seg" style={{ marginLeft: "auto" }}>{([["data", "Data"], ["aulas", "Aulas"], ["fracao", "Fração da grade"]] as const).map(([k, l]) => <button key={k} className={sortC === k ? "on" : ""} onClick={() => setSortC(k)}>{l}</button>)}</span></div>
                  {congRows.slice(0, 14).map((x) => (
                    <div key={x.c.id} className="ln-cg" onClick={() => nav.go("eventos", x.c.id)}>
                      <span><b>{x.c.name}</b><small>{[(x.c.start_date || "").slice(0, 4), x.c.city && `${x.c.city}/${x.c.state || ""}`].filter(Boolean).join(" · ")}</small></span>
                      <span className="ln-cg-bar"><i style={{ width: `${(x.n / maxN) * 100}%` }} /></span>
                      <b>{fmtN(x.n)}</b><em>{x.g ? `${pctS(x.f)} de ${fmtN(x.g)}` : ""}</em>
                    </div>
                  ))}
                  <p className="ix-note">Número absoluto e fração da grade calculados à parte. A programação não mede público, vendas ou retorno; não é recomendação de congresso.</p>
                </div>
                <div className="ix-box">
                  <div className="ix-box-h">Onde a linha é discutida · estado do congresso</div>
                  {ufRows.map(([u, n]) => <div key={u} className="ln-bar"><span>{UF_NAMES[u] || u}</span><i style={{ width: `${(n / maxU) * 100}%` }} /><b>{fmtN(n)}</b></div>)}
                  <div className="ix-box-h" style={{ marginTop: 16 }}>Palestrantes das aulas · A–Z</div>
                  <div className="lo-names ln-spk">{spk.slice(0, 60).map((p) => <a key={p.id} onClick={() => nav.go("perfis", p.id)}>{p.name}<small>{p.n} {p.n === 1 ? "aula" : "aulas"}</small></a>)}</div>
                  {spk.length > 60 ? <p className="ix-note">e mais {spk.length - 60}.</p> : null}
                  <p className="ix-note">Fato da programação publicada. Não indica preferência, influência, prescrição ou uso de marca.</p>
                </div>
              </div>

              <div className="ix-box">
                <div className="ix-box-h">Aulas · título e critério
                  <span className="lo-seg" style={{ marginLeft: "auto" }}>{([["contadas", "Contadas"], ["revisao", "Para revisar"], ["relacionada", "Relacionadas"], ["todas", "Todas"]] as const).map(([k, l]) => <button key={k} className={kf === k ? "on" : ""} onClick={() => setKf(k)}>{l}</button>)}</span></div>
                <input className="ln-q" placeholder="Buscar título ou congresso" value={q} onChange={(e) => setQ(e.target.value)} />
                {list.map((t) => (
                  <div key={t.key} className={`ln-talk k-${t.klass} ${t.counted ? "" : "off"}`}>
                    <i style={{ background: t.decision === "recusado" ? K_COLOR.recusada : K_COLOR[t.klass] }} />
                    <div><b>{t.title}</b><small>{[t.congress.name, (t.congress.start_date || "").slice(0, 4), t.session, t.people.length && `${t.people.length} ${t.people.length === 1 ? "pessoa" : "pessoas"}`].filter(Boolean).join(" · ")}</small>
                      <em>{KLASS_L[t.klass]} · {t.ev}{!cur && t.lines.length > 1 ? ` · ${t.lines.length} linhas (conta 1 vez)` : !cur ? ` · ${t.lines[0]}` : ""}</em></div>
                    <span className="ln-dec">
                      <button className={t.decision === "aprovado" ? "on ok" : ""} onClick={() => decide(t, t.decision === "aprovado" ? "" : "aprovado")}>Confirmar</button>
                      <button className={t.decision === "recusado" ? "on no" : ""} onClick={() => decide(t, t.decision === "recusado" ? "" : "recusado")}>Recusar</button>
                    </span>
                  </div>
                ))}
                {!list.length ? <p className="ix-empty">Nada nesta seleção.</p> : null}
                {talks.length > 200 ? <p className="ix-note">Mostrando 200 de {fmtN(talks.length)}. Use a busca.</p> : null}
              </div>
            </>
          ) : null}
        </>
      )}
      <Src>Fonte: programações oficiais dos congressos (lidas pelo robô ou importadas). Classificação por dicionário da sua empresa, sem IA; cada decisão fica registrada com a versão do critério.</Src>
    </div>
  );
}

/** Faixa do Briefing (M21): cada linha da empresa com as aulas e os congressos que a discutem. */
export function LinesStrip({ ls, nav }: { ls: LS; nav: Nav }) {
  const { me, lines, decisions } = useMe();
  const mine = lines.filter((l) => l.area === ls.area);
  const rows = useMemo(() => mine.map((l) => { const all = lineTalks(l, ls.apps, ls.byId, decisions), t = all.filter((x) => x.counted); return { l, n: t.length, c: new Set(t.map((x) => x.congress.id)).size, pend: all.filter((x) => x.klass === "revisao" && !x.decision).length }; }), [mine.map((l) => l.id + l.version).join(), ls.apps, decisions]);
  if (me?.role !== "cliente") return null;
  if (!GUARDA_CLIENTE) return null;
  if (!mine.length) return <button className="ln-strip-cta" onClick={() => nav.go("linhas")}><b>Monte a Lonora pelas suas linhas.</b><span>Cadastre o que a empresa vende e veja quantas aulas das programações discutem cada linha →</span></button>;
  return (
    <div className="ln-strip">
      <div className="ln-strip-h">Suas linhas nas programações <Nature k="fato" /></div>
      <div className="ln-strip-g">{rows.map((r) => <button key={r.l.id} onClick={() => nav.go("linhas")}><b>{r.l.name}</b><span><em>{fmtN(r.n)}</em> aulas · <em>{fmtN(r.c)}</em> congressos{r.pend ? ` · ${r.pend} para revisar` : ""}</span></button>)}</div>
    </div>
  );
}
