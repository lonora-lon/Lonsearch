"use client";
/**
 * Planilha (CSV com BOM, separador ;) — abre direto no Excel.
 * TODA planilha leva o contexto dentro do arquivo (Lorrayne, 30/12/2026: "ponha a competência dentro do arquivo;
 * não quero depender da memória de quem baixou"). `ctx` é obrigatório: sem ele o código nem compila.
 * Linhas de cima: o que é, linha, lugar, período, fonte e data em que foi gerado (data de geração ≠ período dos dados).
 */
export type Ctx = { linha?: string | null; lugar?: string | null; periodo?: string | null; fonte: string; nota?: string | null };
export function exportCsv(name: string, head: string[], rows: (string | number | null | undefined)[][], ctx: Ctx | "crm") {
  const raw = ctx === "crm"; // formato de importação de CRM (vírgula, cabeçalho com nomes de campo da API, sem linhas de contexto)
  const sep = raw ? "," : ";";
  // texto vindo de sites pode começar com = + - @ e virar fórmula no Excel: prefixa apóstrofo (números ficam como estão)
  const esc = (v: any) => { let s = String(v ?? ""); if (typeof v !== "number" && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[;,"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const topo: (string | null | undefined)[][] = raw ? [] : [
    [`Lonora · ${name}`],
    ...(ctx.linha ? [["Linha", ctx.linha]] : []),
    ...(ctx.lugar ? [["Lugar", ctx.lugar]] : []),
    ...(ctx.periodo ? [["Período dos dados", ctx.periodo]] : []),
    ["Fonte", ctx.fonte],
    ...(ctx.nota ? [["Atenção", ctx.nota]] : []),
    ["Gerado em", hoje],
    [],
  ];
  const csv = "﻿" + [...topo, head, ...rows].map((r) => r.map(esc).join(sep)).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const parte = raw ? [] : [ctx.lugar, ctx.periodo].filter(Boolean);
  a.download = [name, ...parte].join(" · ").replace(/[\\/:*?"<>|]+/g, "-") + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
