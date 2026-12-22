"use client";
import { tidyLog } from "@/lib/crawler/tidy";
import { useEffect, useRef, useState } from "react";
import type { LS, LogRow } from "../store";

import { triggerRun } from "../App";


import { hm } from "../ui";

const LV: Record<string, string> = { success: "var(--ok)", error: "var(--err)", warn: "var(--warn)", info: "#a3acb7" };

export function Console({ logs, height = 360, follow = true }: { logs: LogRow[]; height?: number | string; follow?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (follow && ref.current) ref.current.scrollTop = ref.current.scrollHeight; }, [logs.length, follow]);
  return (
    <div ref={ref} className="console" style={{ height }}>
      {!logs.length && <div className="empty">Sem registros. Clique em “Buscar agora” para acompanhar ao vivo.</div>}
      {logs.map((l) => (
        <div key={l.id} className={`log ${l.level} ${l.fresh ? "fresh" : ""}`}>
          <time>{hm(l.at)}</time>
          <span className="lv" style={{ background: LV[l.level] || LV.info }} />
          <span className="st">{l.stage}</span>
          <span className="msg">{tidyLog(l.message)}</span>
        </div>
      ))}
    </div>
  );
}

export function RunButton({ ls }: { ls: LS }) {
  const [busy, setBusy] = useState(false);
  const running = !!ls.running;
  return (
    <button className="btn btn-black" disabled={busy || running} onClick={async () => { setBusy(true); await triggerRun(ls.area); setTimeout(() => setBusy(false), 3000); }}>
      {running ? "Buscando…" : busy ? "Iniciando…" : "Buscar agora"}
    </button>
  );
}
