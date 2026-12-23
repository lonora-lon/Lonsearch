"use client";
import { useEffect, useState } from "react";
import { itemClaro } from "@/lib/intel/itemClaro";
import { type LO, famIds, brl, itemOk, daTela, niceName } from "./lonora";
import { readAll } from "@/lib/supa";
import { safeHref } from "./ui";
import { useMore, MoreBtn } from "./More";
import { Nature } from "./Nature";
import { UF_NAMES } from "@/lib/intel/themes";
import { todayBR } from "@/lib/crawler/dates";

type Doc = { id: string; family: string; kind: "pca" | "ata" | "contrato"; orgao_name: string | null; uf: string | null; city: string | null; title: string | null; value: number | null; published_at: string | null; valid_from: string | null; valid_until: string | null; url: string | null };
const K = { pca: ["Planos de compra", "O que o órgão pretende comprar, antes do edital. Plano pode mudar e não garante licitação."], ata: ["Atas", "Preço registrado, com prazo de vigência. Ata não é compra feita."], contrato: ["Contratos", "Contratação assinada. Aditivo pode prorrogar a data."] } as const;
const dt = (d: string) => new Date(`${d.slice(0, 10)}T12:00`).toLocaleDateString("pt-BR");

/** Antes e depois do edital: plano anual de contratações, atas e contratos da linha. Nunca o nome de quem vendeu. */
export function Planos({ lo, inScope }: { lo: LO; inScope: (u?: string | null) => boolean }) {
  const ids = famIds(lo.fam).join(), [all, setAll] = useState<Doc[]>([]), [k, setK] = useState<Doc["kind"] | null>(null), mo = useMore(`${ids}|${k}`);
  useEffect(() => { if (!ids) return; let on = true; setAll([]); readAll<Doc>("lo_purchase_docs", "id,family,kind,orgao_name,uf,city,title,value,published_at,valid_from,valid_until,url", (q: any) => q.in("family", ids.split(",")) /* AUDIT-OK: linhas da área */).then((r) => on && setAll(r)).catch(() => {}); return () => { on = false; }; }, [ids]);
  const t = todayBR(), seen = new Set<string>();
  const docs = all.filter((d) => itemOk(d.family, d.title) && daTela(d.family, d.title) && inScope(d.uf) && (d.kind === "pca" ? (d.published_at || "") >= `${Number(t.slice(0, 4)) - 1}` : !d.valid_until || d.valid_until >= t)).filter((d) => { const c = d.id.split(":").slice(2).join(":") + d.kind; return seen.has(c) ? false : (seen.add(c), true); });
  if (!docs.length) return null; // a base ainda não trouxe documento desta linha: o quadro só aparece com conteúdo
  const has = (["pca", "ata", "contrato"] as const).filter((x) => docs.some((d) => d.kind === x)), cur = k && has.includes(k) ? k : has[0];
  const list = docs.filter((d) => d.kind === cur).sort((a, b) => (cur === "pca" ? (b.published_at || "").localeCompare(a.published_at || "") : (a.valid_until || "9").localeCompare(b.valid_until || "9")));
  return (
    <div className="ix-box" style={{ marginBottom: 16 }}>
      <div className="ix-box-h">Antes e depois do edital <Nature k="fato" /><span className="lo-seg" style={{ marginLeft: "auto" }}>{has.map((x) => <button key={x} className={cur === x ? "on" : ""} onClick={() => setK(x)}>{K[x][0]} · {docs.filter((d) => d.kind === x).length}</button>)}</span></div>
      {list.slice(0, Math.min(mo.n, mo.n === 80 ? 12 : mo.n)).map((d) => <a key={d.id} className="ix-li" href={safeHref(d.url)} target="_blank" rel="noreferrer"><b>{niceName(d.orgao_name) || "Órgão público"}</b><small>{[d.city ? `${d.city}/${d.uf}` : d.uf ? UF_NAMES[d.uf] : "", d.value ? brl(d.value) : "", d.valid_until ? `vigência até ${dt(d.valid_until)}` : d.published_at ? `publicado em ${dt(d.published_at)}` : "", itemClaro(d.title, 160)].filter(Boolean).join(" · ")}</small></a>)}
      {list.length > 12 && mo.n === 80 ? <button className="lo-more" onClick={mo.more}>Ver mais {list.length - 12}</button> : <MoreBtn total={list.length} m={mo} />}
      <p className="ix-note">{K[cur][1]} Fonte: Portal Nacional de Contratações Públicas. O valor é o do documento inteiro e pode incluir outros itens.</p>
    </div>
  );
}
