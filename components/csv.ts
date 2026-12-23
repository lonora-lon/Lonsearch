"use client";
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
