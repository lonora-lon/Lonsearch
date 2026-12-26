"use client";
import { estadoProg, ROTULO } from "@/lib/intel/estadoProg";
import { todayBR } from "@/lib/crawler/dates";
import { safeHref } from "../ui";
import { useMe } from "../me";
import { Menu } from "../Pop";
import { useMemo, useRef, useState } from "react";
import type { ProgramFile } from "../store";

export type Phase = "todos" | "passados" | "acontecendo" | "futuros";
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const today = () => todayBR();

export function phaseOf(c: { start_date: string | null; end_date: string | null }): Exclude<Phase, "todos"> {
  const t = today(), s = c.start_date || "", e = c.end_date || s;
  if (!s) return "futuros";
  if (e < t) return "passados";
  if (s <= t) return "acontecendo";
  return "futuros";
}

export function dateLabel(s?: string | null, e?: string | null) {
  if (!s) return "Data a definir";
  const [y1, m1, d1] = s.split("-").map(Number);
  const [y2, m2, d2] = (e || s).split("-").map(Number);
  if (y1 === y2 && m1 === m2) return d1 === d2 ? `${d1} ${MES[m1 - 1]} ${y1}` : `${d1}–${d2} ${MES[m1 - 1]} ${y1}`;
  if (y1 === y2) return `${d1} ${MES[m1 - 1]} – ${d2} ${MES[m2 - 1]} ${y1}`;
  return `${d1} ${MES[m1 - 1]} ${y1} – ${d2} ${MES[m2 - 1]} ${y2}`;
}

export function placeLabel(c: { city?: string | null; state?: string | null; venue?: string | null }) {
  const cs = [c.city, c.state].filter(Boolean).join("/");
  return cs || "Local a definir";
}

const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Busca + fase + ano — mesmo filtro nas duas abas. */
export function useListFilter<T extends { name: string; start_date: string | null; end_date: string | null; city?: string | null; state?: string | null }>(rows: T[], initial: Phase = "todos") {
  const [q, setQ] = useState("");
  const [phase, setPhase] = useState<Phase>(initial);
  const [year, setYear] = useState<string>("todos");
  const years = useMemo(() => {
    const ys = new Set<string>();
    for (const r of rows) if (r.start_date) ys.add(r.start_date.slice(0, 4));
    return [...ys].sort();
  }, [rows]);
  const list = useMemo(() => {
    const t = strip(q.trim());
    const order = { acontecendo: 0, futuros: 1, passados: 2 } as const;
    return rows
      .filter((r) => phase === "todos" || phaseOf(r) === phase)
      .filter((r) => year === "todos" || (r.start_date || "").startsWith(year))
      .filter((r) => !t || strip(`${r.name} ${r.city || ""} ${r.state || ""}`).includes(t))
      .sort((a, b) => {
        const pa = phaseOf(a), pb = phaseOf(b);
        if (pa !== pb) return order[pa] - order[pb];
        const da = a.start_date || "9999", db = b.start_date || "9999";
        return pa === "passados" ? db.localeCompare(da) : da.localeCompare(db);
      });
  }, [rows, q, phase, year]);
  const counts = useMemo(() => {
    const base = rows.filter((r) => year === "todos" || (r.start_date || "").startsWith(year));
    const c = { todos: base.length, passados: 0, acontecendo: 0, futuros: 0 } as Record<Phase, number>;
    for (const r of base) c[phaseOf(r)]++;
    return c;
  }, [rows, year]);
  return { q, setQ, phase, setPhase, year, setYear, years, list, counts };
}

export function FilterBar({ f, placeholder }: { f: ReturnType<typeof useListFilter<any>>; placeholder: string }) {
  const PH: [Phase, string][] = [["todos", "Todos"], ["passados", "Passados"], ["acontecendo", "Acontecendo"], ["futuros", "Futuros"]];
  return (
    <div className="lx-bar">
      <label className="lx-search">
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>
        <input value={f.q} onChange={(e) => f.setQ(e.target.value)} placeholder={placeholder} />
        {f.q ? <button onClick={() => f.setQ("")} aria-label="Limpar">×</button> : null}
      </label>
      <div className="lx-filters">
        <div className="seg">
          {PH.filter(([k]) => k === "todos" || k === f.phase || f.counts[k] > 0).map(([k, l]) => (
            <button key={k} className={f.phase === k ? "on" : ""} onClick={() => f.setPhase(k)}>
              {l}<span className="lx-n">{f.counts[k]}</span>
            </button>
          ))}
        </div>
        <div className="seg lx-years">
          <button className={f.year === "todos" ? "on" : ""} onClick={() => f.setYear("todos")}>Todos os anos</button>
          {f.years.map((y: string) => <button key={y} className={f.year === y ? "on" : ""} onClick={() => f.setYear(y)}>{y}</button>)}
        </div>
      </div>
    </div>
  );
}

export const KIND: Record<string, { l: string; c: string }> = {
  pdf: { l: "PDF", c: "#E5484D" },
  imagem: { l: "IMG", c: "#8B5CF6" },
  planilha: { l: "XLS", c: "#16A34A" },
  documento: { l: "DOC", c: "#2F7CF6" },
  pagina: { l: "WEB", c: "#64748B" },
  dados: { l: "JSON", c: "#0EA5A4" },
};

export function fileName(c: { name: string; start_date: string | null }, f: ProgramFile) {
  const ext = (f.storage_path.split(".").pop() || "pdf").toLowerCase();
  const base = `Programação - ${c.name}`.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  return `${base}.${ext}`;
}
/** cópia de trabalho: só para a equipe Lonora. O cliente abre o arquivo na página de quem publicou (Lei 9.610/1998). */
export const downloadUrl = (c: { name: string; start_date: string | null }, f: ProgramFile) =>
  `${f.public_url}?download=${encodeURIComponent(fileName(c, f))}`;

export const sizeLabel = (b?: number | null) => (!b ? "" : b > 1_000_000 ? `${(b / 1_000_000).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1000))} KB`);

const DL = <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 2.5v8M4.5 7.5 8 11l3.5-3.5M3 13.5h10" /></svg>;

/**
 * Coluna "Programação". Quem manda é a AULA LIDA, nunca o arquivo guardado (erro de 26/12/2026: 41 programações lidas apareciam como "não publicada",
 * porque as que a equipe confere entram sem arquivo). Sem aula lida, a tela não afirma que o congresso não publicou: diz que está em pesquisa.
 */
export function DownloadButton({ c, files, read = true, aulas = 0, abrir }: { c: { name: string; start_date: string | null; end_date?: string | null }; files: ProgramFile[]; /** aulas lidas (20+): sem isso o arquivo não é chamado de programação */ read?: boolean; aulas?: number; abrir?: () => void }) {
  const { isOwner } = useMe();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const sit = estadoProg(aulas, c.end_date || c.start_date, todayBR());
  if (aulas && abrir) return <button className="lx-dl" onClick={abrir} title="Abrir aula por aula"><span>{ROTULO[sit]}</span></button>;
  if (!files.length) return aulas ? null : <span className="lx-dl-none">{ROTULO[sit]}</span>;
  if (!isOwner) { const u = safeHref(files[0].source_url) || safeHref(files[0].found_on || ""); return u ? <a className="lx-dl" href={safeHref(u)} target="_blank" rel="noreferrer" title="Abrir a programação na página de quem publicou"><span>Ver na fonte ↗</span></a> : <span className="lx-dl-none">fonte fora do ar</span>; }
  if (files.length === 1) return <a className="lx-dl" href={downloadUrl(c, files[0])} title={`Baixar programação (${KIND[files[0].kind]?.l || "arquivo"})`}>{DL}<span>{files[0].status !== "aprovado" ? "A conferir" : read ? "Programação" : "Arquivo"}</span></a>;
  return (
    <div className="lx-dl-wrap">
      <button ref={btn} className="lx-dl" aria-expanded={open} onClick={() => setOpen((o) => !o)} title="Baixar programação">{DL}<span>{!files.some((f) => f.status === "aprovado") ? "A conferir" : read ? "Programação" : "Arquivos"}</span><b>{files.length}</b></button>
      {open ? (
        <Menu anchor={btn} onClose={() => setOpen(false)} width={320} className="lx-menu">
          {files.map((f) => (
            <a key={f.id} href={downloadUrl(c, f)} onClick={() => setOpen(false)}>
              <span className="lx-kind" style={{ background: KIND[f.kind]?.c }}>{KIND[f.kind]?.l || "ARQ"}</span>
              <span className="lx-menu-t">{f.title && f.title.length > 3 ? f.title : "Programação"}<small>{sizeLabel(f.bytes)} · {new Date(f.captured_at).toLocaleDateString("pt-BR")}</small></span>
            </a>
          ))}
        </Menu>
      ) : null}
    </div>
  );
}

export const hostOf = (u?: string | null) => { try { return new URL(u!).hostname.replace(/^www\./, ""); } catch { return ""; } };

/** "Programação conferida" só quando há aula lida; senão, o que a equipe conferiu foi o cadastro */
export function Origins({ c, read = true }: { read?: boolean; c: { sources?: string[] | null; raw?: any; ticket_url?: string | null; official_url?: string | null } }) {
  const og: { s: string; u?: string }[] = Array.isArray(c.raw?.origins) && c.raw.origins.length
    ? c.raw.origins
    : (c.sources || []).map((s, i) => ({ s, u: i === 0 ? c.ticket_url || c.official_url || undefined : undefined }));
  const short = (s: string) => s.replace(/^Programação conferida pela equipe$/, read ? "Conferida pela equipe" : "Cadastro conferido").replace(/^Google Notícias.*$/, "Notícias").replace(/ · agenda de eventos médicos$/, "").replace(/ · diretório de eventos em saúde \(BVS\)$/, "").replace(/^Calendário de congressos médicos \(bip\)$/, "Calendário bip").replace(/ · agenda de eventos$/, "").replace(/ · congressos$/, "");
  const uniq = og.filter((o, i) => og.findIndex((x) => short(x.s) === short(o.s)) === i);
  return (
    <div className="lx-origins">
      {uniq.slice(0, 3).map((o, i) => o.u
        ? <a key={i} href={safeHref(o.u)} target="_blank" rel="noreferrer" title={`${short(o.s)} · ${hostOf(o.u)}`}>{short(o.s)}<svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4.5 2.5h-2v7h7v-2M7 2h3v3M10 2 5.5 6.5" /></svg></a>
        : <span key={i} title={short(o.s)}>{short(o.s)}</span>)}
      {uniq.length > 3 ? <span title={uniq.slice(3).map((o) => o.s).join(", ")}>+{uniq.length - 3}</span> : null}
    </div>
  );
}
