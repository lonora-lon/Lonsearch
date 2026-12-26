"use client";
import { buscar } from "@/lib/intel/busca";
import { useMemo, useState } from "react";
import type { LS } from "../store";
import { Sheet } from "../Pop";
import { fmtRange, normTxt } from "../ui";
import type { Leitura, Linha } from "@/lib/acervo";

const COLS: [keyof Linha, string, string][] = [["dia", "Dia", "92px"], ["hora", "Hora", "66px"], ["sessao", "Sessão", "160px"], ["tema", "Tema", "minmax(220px, 1fr)"], ["nome", "Nome", "180px"], ["papel", "Papel", "112px"], ["clinica", "Clínica impressa", "150px"]];
const PAPEIS = ["palestrante", "moderador", "coordenador", "debatedor", "presidente", "secretario"];
/** o que pede olhar humano antes de aprovar */
const duvida = (l: Linha) => (l.nome.trim().split(/\s+/).length < 2 ? "nome incompleto" : l.tema.trim().length < 6 ? "tema curto" : /^\W|\d{2}[:h]\d{2}/.test(l.tema) ? "tema com horário" : l.tema.length > 180 ? "tema longo" : !l.hora ? "sem hora" : "");

/** Revisão da grade lida do acervo: a equipe corrige, tira o que está errado, escolhe o congresso e só então publica. */
export function AcervoLeitor({ ls, id, nome, onClose, onDone }: { ls: LS; id: string; nome: string; onClose: () => void; onDone: () => void }) {
  const [L, setL] = useState<Leitura | null>(null), [rows, setRows] = useState<Linha[]>([]), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [cid, setCid] = useState(""), [q, setQ] = useState(""), [so, setSo] = useState(false), [n, setN] = useState(60);
  const api = (b: Record<string, unknown>) => fetch("/api/acervo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, nome, ...b }) }).then((r) => r.json()).catch(() => ({ error: "Sem conexão. Tente de novo." }));
  const ler = async () => { setBusy("Lendo o arquivo…"); setErr(""); const r = await api({ action: "ler" }); setBusy(""); if (r.error) setErr(r.error); else { setL(r); setRows(r.linhas); } };
  // congressos sem grade lida, os de nome mais parecido com o do arquivo primeiro
  const cs = useMemo(() => { const w = normTxt(`${nome} ${q}`).split(/[^a-z0-9]+/).filter((x) => x.length > 2); return buscar(ls.congresses.filter((c) => c.status !== "descartado" && !ls.gradeIds.has(c.id)), q, (c) => `${c.name} ${c.city} ${c.start_date}`).map((c) => { const t = normTxt(`${c.name} ${(c.start_date || "").slice(0, 4)} ${c.city || ""}`); return { c, k: w.filter((x) => t.includes(x)).length }; }).sort((a, b) => b.k - a.k || (b.c.start_date || "").localeCompare(a.c.start_date || "")).slice(0, 40).map((x) => x.c); }, [ls.congresses, ls.gradeIds, nome, q]);
  const set = (i: number, k: keyof Linha, v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const dv = rows.filter(duvida).length, ver = rows.map((r, i) => ({ r, i })).filter((x) => !so || duvida(x.r)), alvo = ls.congresses.find((c) => c.id === cid);
  const gravar = async () => { if (!alvo || !confirm(`Publicar ${rows.length} linhas em ${alvo.name}?\n\nElas passam a contar em todas as telas.`)) return; setBusy("Publicando…"); setErr(""); const r = await api({ action: "gravar", congress_id: cid, congresso: alvo.name, linhas: rows }); setBusy(""); if (!r.ok) setErr(r.error || "Não consegui publicar."); else { alert(`Pronto: ${r.gravadas} participações de ${r.pessoas} pessoas publicadas.${r.ignoradas ? ` ${r.ignoradas} linhas ficaram fora (repetidas, sem nome completo ou com pedido de exclusão).` : ""}`); onDone(); ls.reloadPeople(); } };
  return (
    <Sheet label={`Ler ${nome}`} onClose={onClose} width={1180} className="em-ac">
      <h2>{nome}</h2>
      {!L ? <div className="em-ac-0"><p>A Lonora lê planilha, PDF com texto, Word, PowerPoint e página salva, sem inteligência artificial. Ela propõe a grade; você corrige e aprova. Nada entra no sistema antes disso.</p><button className="lo-btn" disabled={!!busy} onClick={ler}>{busy || "Ler o arquivo"}</button></div> : <>
        <p className="em-ac-s">{rows.length ? <><b>{rows.length}</b> linhas de {new Set(rows.map((r) => normTxt(r.nome))).size} pessoas{dv ? <> · <b>{dv}</b> pedem conferência</> : null}</> : "Não encontrei linhas com tema e nome neste arquivo."} {L.aviso}</p>
        {rows.length ? <>
          <div className="em-ac-c"><label>Congresso<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome, cidade ou ano" /></label><label className="g">Só congressos sem grade lida<select value={cid} onChange={(e) => setCid(e.target.value)}><option value="">Escolha o congresso</option>{cs.map((c) => <option key={c.id} value={c.id}>{c.name} · {fmtRange(c.start_date, c.end_date)}</option>)}</select></label>
            {dv ? <button className="lo-btn-ghost" onClick={() => setSo(!so)}>{so ? "Ver todas" : "Só as que pedem conferência"}</button> : null}</div>
          <div className="em-ac-t"><div className="h" style={{ gridTemplateColumns: `${COLS.map((c) => c[2]).join(" ")} 34px` }}>{COLS.map((c) => <span key={c[0]}>{c[1]}</span>)}<span /></div>
            {ver.slice(0, n).map(({ r, i }) => <div key={i} className={duvida(r) ? "d" : ""} title={duvida(r)} style={{ gridTemplateColumns: `${COLS.map((c) => c[2]).join(" ")} 34px` }}>{COLS.map(([k, l]) => k === "papel" ? <select key={k} aria-label={l} value={r.papel} onChange={(e) => set(i, k, e.target.value)}>{PAPEIS.map((p) => <option key={p}>{p}</option>)}</select> : <input key={k} aria-label={l} value={r[k]} onChange={(e) => set(i, k, e.target.value)} />)}<button aria-label="Tirar linha" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>×</button></div>)}
            {ver.length > n ? <button className="lo-more" onClick={() => setN(n + 120)}>Mostrar mais {ver.length - n}</button> : null}</div>
          <div className="em-ac-f"><small>O arquivo original fica privado. Só os fatos aprovados (dia, tema, nome e papel) aparecem no sistema.</small><button className="lo-btn" disabled={!cid || !!busy || rows.length < 6} onClick={gravar}>{busy || "Aprovar e publicar"}</button></div></> : null}
      </>}
      {err ? <p className="em-err">{err}</p> : null}
    </Sheet>
  );
}
