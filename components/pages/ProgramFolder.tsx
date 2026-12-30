"use client";
import { todayBR } from "@/lib/crawler/dates";
import { lidos, carimbo } from "../livro";
import { safeHref } from "../ui";
import { useState } from "react";
import type { useLS, ProgramFile, Investigation } from "../store";
import type { Nav } from "../App";
import { AREA_META } from "./Home";
import { useMe } from "../me";
import { estadoBusca, ROTULO_BUSCA, FRASE_BUSCA } from "@/lib/intel/estadoProg";
import { Check } from "../Selo";
import { useListFilter, FilterBar, dateLabel, placeLabel, KIND, sizeLabel, downloadUrl, hostOf } from "./lists";

type LS = ReturnType<typeof useLS>;
const TYPE: Record<string, string> = { final: "Final", preliminar: "Preliminar", pre_congresso: "Pré-congresso", anais: "Anais", programacao: "Programação" };
const COMP: Record<string, string> = { completa: "Completa", parcial: "Parcial", desconhecida: "" };

function InvestigationBox({ inv }: { inv?: Investigation }) {
  const [open, setOpen] = useState(false);
  if (!inv) return <div className="lx-inv">Na fila da próxima busca de programações.</div>;
  const st = inv.strategies || [];
  const nav = (inv.stats?.navegador || []) as { url: string; why: string }[];
  const motivos = new Map<string, number>();
  for (const r of inv.rejected || []) { const k = r.motivo.replace(/\s*\(.*$/, "").replace(/:.*/, ""); motivos.set(k, (motivos.get(k) || 0) + 1); }
  return (
    <div className="lx-inv">
      <div>
        <b>Investigado em {new Date(inv.started_at).toLocaleDateString("pt-BR")}</b> · {inv.stats?.paginas ?? 0} páginas e {inv.stats?.documentos ?? 0} documentos analisados
        {inv.result === "revisar" ? " · há candidato em verificação" : " · ainda sem documento que prove ser desta edição; volta à fila na próxima busca"}
      </div>
      <div>Caminhos tentados: {st.map((s) => `${s.nome} (${s.status})`).join(" · ") || "busca agendada para o próximo ciclo"}</div>
      {nav.length ? <div>Enviado ao robô de navegador: {nav.map((n) => n.why).join(", ")}</div> : null}
      {open ? (
        <>
          {inv.queries?.length ? <div><b>Consultas e índices</b><ul>{inv.queries.slice(0, 12).map((q, i) => <li key={i}>{q}</li>)}</ul></div> : null}
          {motivos.size ? <div><b>Por que descartou</b><ul>{[...motivos].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([m, n]) => <li key={m}>{m} · {n}×</li>)}</ul></div> : null}
          {(inv.rejected || []).length ? <div><b>Exemplos</b><ul>{(inv.rejected || []).slice(0, 6).map((r, i) => <li key={i}>{r.motivo} — <a href={safeHref(r.url)} target="_blank" rel="noreferrer">{hostOf(r.url)}</a></li>)}</ul></div> : null}
        </>
      ) : null}
      <div><button className="lx-more" onClick={() => setOpen((o) => !o)}>{open ? "Menos detalhes" : "Ver investigação completa"}</button></div>
    </div>
  );
}

/** nome do arquivo como o site gravou: letra que chegou quebrada (o losango com interrogação) é refeita quando a palavra é conhecida, ou sai */
const tituloArq = (t: string) => { const s = t.replace(/PR\uFFFD/g, "PRÉ").replace(/pr\uFFFD/gi, "pré").replace(/PROGRAMA\uFFFD{1,2}O/g, "PROGRAMAÇÃO").replace(/programa\uFFFD{1,2}o/gi, "programação").replace(/CIENT\uFFFDFIC/g, "CIENTÍFIC").replace(/\uFFFD+/g, "").replace(/\s+/g, " ").trim(); return s.length > 5 && s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s; };

export default function ProgramFolder({ ls, nav }: { ls: LS; nav: Nav }) {
  const [tab, setTab] = useState<"com" | "sem" | "ver">("com");
  const { me } = useMe();
  const client = me?.role === "cliente"; // cliente vê o resultado; o controle de qualidade da busca é interno
  const all = ls.congresses.filter((c) => c.status !== "descartado");
  const nTalks = new Map<string, number>();
  for (const a of ls.apps) nTalks.set(a.congress_id, (nTalks.get(a.congress_id) || 0) + 1);
  const fb = tab === "ver" ? ls.filesAllBy : ls.filesBy; // dentro do congresso só entra arquivo que provou ser desta edição; o resto fica em "A conferir", só para o dono
  const has = (id: string) => (ls.filesBy.get(id) || []).length > 0 || ls.gradeIds.has(id);
  const withFiles = all.filter((c) => has(c.id));
  const without = all.filter((c) => !has(c.id));
  const conferir = client ? [] : all.filter((c) => (ls.filesAllBy.get(c.id) || []).length > 0);
  // os anos vêm de todos os congressos: 2027 aparece mesmo antes de ter programação confirmada (Thiago, 29/12/2026)
  const f = useListFilter(tab === "com" ? withFiles : tab === "ver" ? conferir : without, "todos", all);
  const rodando = ls.runs.some((r) => r.status === "running" && Date.now() - Date.parse(r.started_at) < 8 * 60 * 1000);
  const busca = (id: string) => estadoBusca(rodando, (ls.filesAllBy.get(id) || []).length > 0 || ls.invBy.get(id)?.result === "revisar");
  const noAno = f.year === "todos" ? null : { cad: all.filter((c) => (c.start_date || "").startsWith(f.year)).length, prog: withFiles.filter((c) => (c.start_date || "").startsWith(f.year)).length };
  const fileCount = withFiles.reduce((n, c) => n + (ls.filesBy.get(c.id) || []).length, 0);

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div>
          <div className="lx-eyebrow" style={{ color: AREA_META[ls.area].c2 }}>{AREA_META[ls.area].label}</div>
          <h1>Programações</h1>
          <p>{fileCount} {client ? "programações localizadas" : "arquivos"} de {withFiles.length} congressos{client ? ", com o endereço de quem publicou" : ", no formato original"} · <span {...carimbo("lidos")}>{lidos(ls).size}</span> já lidas aula por aula{(() => { const fut = without.filter((c) => (c.end_date || c.start_date || "") >= todayBR()).length, pas = without.length - fut; return `${fut ? ` · ${fut} aguardando programação` : ""}${pas ? ` · ${pas} já realizados, com programação em pesquisa` : ""}`; })()}</p>
        </div>
        {client ? null : <div className="seg">
          <button className={tab === "com" ? "on" : ""} onClick={() => setTab("com")}><Check size={12} />Programação disponível<span className="lx-n">{withFiles.length}</span></button>
          <button className={tab === "sem" ? "on" : ""} onClick={() => setTab("sem")}>Aguardando programação<span className="lx-n">{without.length}</span></button>
          {conferir.length ? <button className={tab === "ver" ? "on" : ""} onClick={() => setTab("ver")}>Em verificação<span className="lx-n">{conferir.length}</span></button> : null}
        </div>}
        {client ? <div className="seg">
          <button className={tab === "com" ? "on" : ""} onClick={() => setTab("com")}><Check size={12} />Programação disponível<span className="lx-n">{withFiles.length}</span></button>
          <button className={tab === "sem" ? "on" : ""} onClick={() => setTab("sem")}>Aguardando programação<span className="lx-n">{without.length}</span></button>
        </div> : null}
      </div>

      <FilterBar f={f} placeholder="Buscar congresso, cidade ou estado" />

      <div className="lx-folder">
        {noAno && tab === "com" ? <div className="lx-ano"><b>{f.year}</b> · {noAno.cad} {noAno.cad === 1 ? "congresso cadastrado" : "congressos cadastrados"}{noAno.prog ? <>, <span className="ok"><Check size={12} />{noAno.prog} com programação disponível</span></> : <>; a programação de {f.year} entra aqui assim que for confirmada.</>}{noAno.cad > noAno.prog ? <> <button onClick={() => setTab("sem")}>Ver os {noAno.cad - noAno.prog} aguardando programação</button></> : null}</div> : null}
        {f.list.length === 0 ? <div className="lx-empty">{tab === "com" ? (noAno && noAno.cad ? `Os congressos de ${f.year} estão em “Aguardando programação”.` : "Limpe a busca ou troque o ano para ver as programações.") : "Todos os congressos destes filtros já têm programação disponível."}</div> : null}
        {f.list.map((c) => {
          const files = fb.get(c.id) || [];
          return (
            <div key={c.id} className="lx-frow" style={tab === "sem" ? { gridTemplateColumns: "1fr" } : undefined}>
              <div className="lx-fcong">
                <svg className="lx-folder-ico" viewBox="0 0 24 20"><path d="M2 4.5A2.5 2.5 0 0 1 4.5 2h4.6l2.2 2.4h8.2A2.5 2.5 0 0 1 22 6.9v8.6A2.5 2.5 0 0 1 19.5 18h-15A2.5 2.5 0 0 1 2 15.5Z" /></svg>
                <div>
                  <b>{c.name}</b>
                  <small>{dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}</small>
                  {tab === "ver" ? <span className="lx-tag at" style={{ marginTop: 6, display: "block", width: "fit-content" }}>Em verificação · só aparece nas telas depois de provar que é desta edição</span> : tab === "sem" ? <span className={`lx-tag ${busca(c.id) === "verificacao" ? "at" : ""}`} style={{ marginTop: 6, display: "block", width: "fit-content" }}>{ROTULO_BUSCA[busca(c.id)]}</span> : !ls.gradeIds.has(c.id) ? <span className="lx-tag" style={{ marginTop: 6, display: "block", width: "fit-content" }}>Arquivo localizado · aulas ainda não lidas</span> : null}
                  {nTalks.get(c.id) && tab !== "ver" ? <button className="lx-grid-btn" onClick={() => nav.go("programacoes", c.id)}>Ver programação em planilha · {nTalks.get(c.id)} atividades</button> : null}
                </div>
              </div>
              {tab === "sem" ? (client ? <div className="lx-inv">{FRASE_BUSCA[busca(c.id)]}{c.official_url && safeHref(c.official_url) ? <> <a href={safeHref(c.official_url)} target="_blank" rel="noreferrer">Abrir o site do congresso ↗</a></> : null}</div> : <InvestigationBox inv={ls.invBy.get(c.id)} />) : (
                <div className="lx-files">
                  {!files.length ? <div className="lx-inv">Programação disponível no link original. {c.program_url ? <a href={safeHref(c.program_url)} target="_blank" rel="noreferrer">Abrir link original ↗</a> : null}</div> : null}
                  {files.map((x: ProgramFile) => (
                    <a key={x.id} className="lx-file" {...(client ? { href: safeHref(x.source_url) || safeHref(x.found_on || ""), target: "_blank", rel: "noreferrer", title: "Abrir na página de quem publicou" } : { href: downloadUrl(c, x), title: "Baixar" })}>
                      <span className="lx-kind" style={{ background: KIND[x.kind]?.c }}>{KIND[x.kind]?.l || "ARQ"}</span>
                      <span className="lx-file-t">
                        {x.title && x.title.length > 3 && !/^https?:/.test(x.title) ? tituloArq(x.title) : "Programação científica"}
                        <small>{sizeLabel(x.bytes)} · {new Date(x.captured_at).toLocaleDateString("pt-BR")} · {x.method && !client ? `${x.method} · ` : ""}{hostOf(x.source_url).includes("archive.org") ? "Internet Archive" : hostOf(x.source_url)}</small>
                        {x.score != null && !client ? (
                          <span className="lx-score">
                            <b className={x.score < 70 ? "mid" : ""}>{x.score}</b>
                            {x.status === "revisar" ? <span className="lx-tag">A conferir</span> : null}
                            {x.doc_type && TYPE[x.doc_type] ? <span className="lx-tag">{TYPE[x.doc_type]}</span> : null}
                            {x.completeness && COMP[x.completeness] ? <span className="lx-tag">{COMP[x.completeness]}</span> : null}
                            {x.generated ? <span className="lx-tag">PDF gerado pelo robô</span> : null}
                          </span>
                        ) : null}
                      </span>
                      <span className="lx-file-dl"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 2.5v8M4.5 7.5 8 11l3.5-3.5M3 13.5h10" /></svg></span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
