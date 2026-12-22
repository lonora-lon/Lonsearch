"use client";

export function Spark({ values, w = 120, h = 32 }: { values: number[]; w?: number; h?: number }) {
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 3 - (v / max) * (h - 6)}`).join(" ");
  return (
    <svg width={w} height={h}><polyline points={pts} fill="none" stroke="#0b0b14" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>
  );
}
