"use client";
import { useState } from "react";
import type { LS, SourceRow } from "../store";
import { admin } from "../store";
import type { Nav } from "../App";
import { ago, Icon, safeHref } from "../ui";

const LAYERS: { k: string; l: string; d: string }[] = [
  { k: "sociedade", l: "Agendas das sociedades", d: "Calendários oficiais das sociedades nacionais e regionais" },
  { k: "agregador", l: "Diretórios e calendários", d: "DIREVE (BVS/OPAS) e calendários editoriais de congressos · histórico desde 2021" },
  { k: "plataforma", l: "Plataformas de inscrição", d: "Busca por termos na Sympla e similares" },
  { k: "oficial", l: "Sites oficiais", d: "Monitoramento direto de datas e programação" },
  { k: "noticias", l: "Notícias", d: "Google Notícias → Radar de pistas" },
  { k: "web", l: "Busca web", d: "Opcional · requer chave da Brave Search" },
  { k: "sentinela", l: "Sentinela", d: "Detecta o site da próxima edição antes da divulgação" },
];
const KINDS = [
  { v: "site", l: "Site oficial de congresso", layer: "oficial", ph: "https://www.congresso2027.com.br" },
  { v: "tribe", l: "Agenda WordPress (The Events Calendar)", layer: "sociedade", ph: "https://sbacvxx.com.br" },
  { v: "sympla", l: "Sympla · termos de busca", layer: "plataforma", ph: "vascular, angiologia, …" },
  { v: "rss", l: "Notícias · termos de busca", layer: "noticias", ph: "congresso vascular, …" },
];

export default function Sources({ ls }: { ls: LS; nav: Nav }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="page fade-in">
      <div className="page-head">
        <div><h1>Fontes</h1><p>{ls.sources.filter((s) => s.enabled).length} fontes ativas em 6 camadas · leitura por regras, sem IA</p></div>
        <button className="btn btn-black" style={{ height: 38, padding: "0 18px", fontSize: 13 }} onClick={() => setAdding(!adding)}>{adding ? "Fechar" : "Adicionar fonte"}</button>
      </div>
      {adding && <AddSource area={ls.area} onDone={() => setAdding(false)} />}
      {LAYERS.map((ly) => {
        const list = ls.sources.filter((s) => s.layer === ly.k);
        if (!list.length) return null;
        return (
          <div key={ly.k} style={{ marginBottom: 20 }}>
            <div className="row" style={{ marginBottom: 8, gap: 10 }}><span className="label">{ly.l}</span><span className="faint" style={{ fontSize: 12.5 }}>{ly.d}</span></div>
            <div className="card" style={{ padding: 6 }}>{list.sort((a, b) => a.name.localeCompare(b.name)).map((s) => <SourceItem key={s.id} s={s} />)}</div>
          </div>
        );
      })}
    </div>
  );
}

function SourceItem({ s }: { s: SourceRow }) {
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState(s.kind === "sympla" || s.kind === "rss" || s.kind === "brave" ? s.query || "" : s.url || "");
  const field = s.kind === "sympla" || s.kind === "rss" || s.kind === "brave" ? "query" : "url";
  const fail = (e: any) => alert(`Não foi possível salvar: ${e?.message || e}`);
  const toggle = () => admin([{ action: "update", table: "ls_sources", payload: { id: s.id, enabled: !s.enabled } }]).catch(fail);
  const save = async () => {
    if (field === "url" && !/^https?:\/\/[^\s]+\.[^\s]+/i.test(val.trim())) return alert("Informe um endereço começando com http:// ou https://");
    try { await admin([{ action: "update", table: "ls_sources", payload: { id: s.id, [field]: val.trim() } }]); setEdit(false); } catch (e) { fail(e); }
  };
  const del = async () => { if (confirm(`Remover a fonte "${s.name}"?`)) await admin([{ action: "remove", table: "ls_sources", payload: { id: s.id } }]).catch(fail); };
  const st = s.last_status;
  return (
    <div className="list-row" style={{ cursor: "default", alignItems: "flex-start", opacity: s.enabled ? 1 : 0.55 }}>
      <button className={`switch ${s.enabled ? "on" : ""}`} onClick={toggle} aria-label="Ativar" style={{ marginTop: 2 }} />
      <div className="grow">
        <div className="row" style={{ gap: 8 }}>
          <b>{s.name}</b>
          {st && <span className={`pill ${st === "ok" ? "ok" : st === "erro" ? "err" : st === "vazio" ? "" : "warn"}`}>{st === "ok" ? "OK" : st === "erro" ? "Erro" : st === "vazio" ? "Sem novidade" : st}</span>}
        </div>
        {edit ? (
          <div className="row" style={{ marginTop: 8 }}>
            <input className="input grow" value={val} onChange={(e) => setVal(e.target.value)} />
            <button className="btn btn-sm" onClick={save}>Salvar</button>
            <button className="btn btn-sm btn-ghost" onClick={() => setEdit(false)}>Cancelar</button>
          </div>
        ) : (
          <div className="muted ellipsis" style={{ fontSize: 12, marginTop: 3, maxWidth: 760 }}>{s.query || s.url || (s.kind === "domain" ? "Testa automaticamente o domínio do ano seguinte de cada congresso" : "—")}</div>
        )}
        {s.last_error && <div style={{ fontSize: 12.5, color: "var(--err)", marginTop: 4 }}>{s.last_error}</div>}
      </div>
      <div style={{ textAlign: "right", fontSize: 12.5 }} className="muted">
        <div>{s.last_run_at ? ago(s.last_run_at) : "nunca rodou"}</div>
        <div className="faint">{s.last_found ? `${s.last_found} ${s.last_found === 1 ? "achado" : "achados"}` : s.last_status === "erro" ? "nova tentativa amanhã" : "conferida, sem evento novo"}{s.last_ms ? ` · ${(s.last_ms / 1000).toFixed(1).replace(".", ",")}s` : ""}</div>
      </div>
      <div className="row" style={{ gap: 4 }}>
        {s.url && <a className="btn btn-sm btn-ghost" href={safeHref(s.url)} target="_blank" rel="noreferrer">{Icon.ext}</a>}
        {s.kind !== "domain" && <button className="btn btn-sm btn-ghost" onClick={() => setEdit(!edit)}>Editar</button>}
        <button className="btn btn-sm btn-ghost" onClick={del}>Remover</button>
      </div>
    </div>
  );
}

function AddSource({ onDone, area }: { onDone: () => void; area: string }) {
  const [kind, setKind] = useState("site");
  const [name, setName] = useState("");
  const [val, setVal] = useState("");
  const [busy, setBusy] = useState(false);
  const k = KINDS.find((x) => x.v === kind)!;
  const isQuery = kind === "sympla" || kind === "rss";
  const save = async () => {
    setBusy(true);
    try {
      if (!isQuery && !/^https?:\/\/[^\s]+\.[^\s]+/i.test(val.trim())) { alert("Informe um endereço começando com http:// ou https://"); return; }
      // a fonte nova pertence à área aberta no painel (antes caía sempre em vascular)
      await admin([{ action: "insert", table: "ls_sources", payload: { area, name: name || val.replace(/^https?:\/\/(www\.)?/, "").split("/")[0], kind, layer: k.layer, [isQuery ? "query" : "url"]: val.trim(), config: { trusted: kind === "site" || kind === "tribe", ...(kind === "site" && name ? { name } : {}) }, enabled: true } }]);
      onDone();
    } catch (e: any) { alert(`Não foi possível adicionar: ${e?.message || e}`); } finally { setBusy(false); }
  };
  return (
    <div className="card card-pad fade-in" style={{ marginBottom: 20 }}>
      <div className="grid" data-g="add" style={{ alignItems: "end", gap: 12 }}>
        <label className="field"><span className="label">Tipo</span><select className="select" value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select></label>
        <label className="field"><span className="label">{kind === "site" ? "Nome do congresso" : "Nome"}</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === "site" ? "Ex.: Meeting SBACV 2027" : "Opcional"} /></label>
        <label className="field"><span className="label">{isQuery ? "Termos (separados por vírgula)" : "Endereço"}</span><input className="input" value={val} onChange={(e) => setVal(e.target.value)} placeholder={k.ph} /></label>
        <button className="btn btn-black" style={{ height: 34, padding: "0 18px", fontSize: 13 }} disabled={!val || busy} onClick={save}>Adicionar</button>
      </div>
      <p className="faint" style={{ fontSize: 12.5, margin: "10px 0 0" }}>A fonte entra na próxima busca. Para ver na hora, use “Buscar agora”.</p>
    </div>
  );
}
