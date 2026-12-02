"use client";
import React, { useEffect, useState } from "react";

function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setM(true)); return () => cancelAnimationFrame(t); }, []);
  return m;
}

export function Bars({ data, onPick, active, colorOf, names }: { data: { k: string; v: number }[]; onPick?: (k: string) => void; active?: string; colorOf?: (k: string) => string; names?: (k: string) => string[] }) {
  const m = useMounted();
  const max = Math.max(1, ...data.map((x) => x.v));
  if (!data.length) return <div className="empty">Sem dados</div>;
  return (
    <div>
      {data.map((x) => (
        <div key={x.k} className={`bar-row ${active && active !== x.k ? "dim" : ""}`} onClick={() => onPick?.(x.k)}>
          <span className="ellipsis" style={{ fontSize: 12, color: "var(--ink-2)", fontWeight: 500 }}>{x.k}</span>
          <div className="bar-track"><div className="bar-fill" style={{ width: m ? `${(x.v / max) * 100}%` : 0, ...(colorOf && (!active || active === x.k) ? { background: colorOf(x.k) } : {}) }} /></div>
          <b style={{ fontSize: 12, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{x.v}</b>
          {names && x.v > 0 && (
            <div className="bar-names">{names(x.k).slice(0, 3).join(" · ")}{names(x.k).length > 3 ? ` · +${names(x.k).length - 3}` : ""}</div>
          )}
        </div>
      ))}
    </div>
  );
}

export function Columns({ data, highlight, onPick }: { data: { k: string; v: number; sub?: string }[]; highlight?: string; onPick?: (k: string) => void }) {
  const m = useMounted();
  const max = Math.max(1, ...data.map((x) => x.v));
  return (
    <div className="cols">
      {data.map((x) => (
        <div key={x.k} className="col" onClick={() => onPick?.(x.k)} style={{ cursor: onPick ? "pointer" : "default" }}>
          <b>{x.v || ""}</b>
          <div className={`col-bar ${highlight === x.k ? "hot" : ""}`} style={{ height: m ? `${Math.max(2, (x.v / max) * 120)}px` : 2 }} />
          <small>{x.k}</small>
          {x.sub && <small style={{ marginTop: -4, opacity: .7 }}>{x.sub}</small>}
        </div>
      ))}
    </div>
  );
}

const PALETTE = ["#0b0b14", "#5d6676", "#8e98a6", "#b9c1ca", "#d8dde2", "#e9ecef"];

export function Donut({ data, size = 140, center, colors, onPick }: { data: { k: string; v: number }[]; size?: number; center?: React.ReactNode; colors?: (k: string, i: number) => string; onPick?: (k: string) => void }) {
  const m = useMounted();
  const total = data.reduce((a, b) => a + b.v, 0) || 1;
  const r = size / 2 - 12, c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="row" style={{ gap: 22, alignItems: "center" }}>
      <div style={{ position: "relative", width: size, height: size, flex: "none" }}>
        <svg className="donut" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(15,23,42,.06)" strokeWidth="14" />
          {data.map((x, i) => {
            const len = (x.v / total) * c;
            const off = acc; acc += len;
            return (
              <circle key={x.k} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colors ? colors(x.k, i) : PALETTE[i % PALETTE.length]} strokeWidth="14"
                strokeDasharray={m ? `${Math.max(0, len - 2)} ${c}` : `0 ${c}`} strokeDashoffset={m ? -off : 0} transform={`rotate(-90 ${size / 2} ${size / 2})`} strokeLinecap="butt"
                style={{ cursor: onPick ? "pointer" : "default" }} onClick={() => onPick?.(x.k)} />
            );
          })}
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>{center}</div>
      </div>
      <div className="legend grow">
        {data.map((x, i) => (
          <div key={x.k} onClick={() => onPick?.(x.k)} style={{ cursor: onPick ? "pointer" : "default" }}>
            <span className="region-dot" style={{ background: colors ? colors(x.k, i) : PALETTE[i % PALETTE.length] }} />
            <span className="ellipsis">{x.k}</span>
            <b>{x.v}</b>
            <span className="faint" style={{ width: 34, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{Math.round((x.v / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Ring({ value, label, size = 120 }: { value: number; label: string; size?: number }) {
  const m = useMounted();
  const r = size / 2 - 10, c = 2 * Math.PI * r;
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg className="donut" width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(15,23,42,.06)" strokeWidth="10" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#0b0b14" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${m ? (value / 100) * c : 0} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
        <div><b style={{ fontSize: 22, letterSpacing: "-0.03em" }}>{Math.round(value)}%</b><div className="faint" style={{ fontSize: 10.5 }}>{label}</div></div>
      </div>
    </div>
  );
}

export function Spark({ values, w = 120, h = 32 }: { values: number[]; w?: number; h?: number }) {
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 3 - (v / max) * (h - 6)}`).join(" ");
  return (
    <svg width={w} height={h}><polyline points={pts} fill="none" stroke="#0b0b14" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>
  );
}
