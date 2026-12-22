"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { admin, type useLS } from "../store";
import { readAll } from "@/lib/supa";

type LS = ReturnType<typeof useLS>;
type Pair = { a: string; b: string; reason: string | null; status: string; created_at: string };

const words = (n: string) => n.trim().split(/\s+/).length;

/** Fila de nomes parecidos que a regra não teve certeza para unir sozinha. Vale para todas as áreas. */
export function NamesReview({ ls }: { ls: LS }) {
  const [pairs, setPairs] = useState<Pair[] | null>(null);
  const [busy, setBusy] = useState<string>("");
  const [done, setDone] = useState(0);
  const [allCongs, setAllCongs] = useState<Map<string, { name: string; start_date: string | null; state: string | null; area: string }>>(new Map());
  const load = useCallback(async () => setPairs(await readAll<Pair>("ls_people_pairs", "a,b,reason,status,created_at", (q) => q.eq("status", "sugerido"))), []);
  useEffect(() => { load(); readAll<any>("ls_congresses", "id,name,start_date,state,area").then((r) => setAllCongs(new Map(r.map((c) => [c.id, c])))); }, [load]);
  const pById = useMemo(() => new Map(ls.peopleAll.map((p) => [p.id, p])), [ls.peopleAll]);
  const congsOf = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const a of ls.appsAll) { const s = m.get(a.person_id) || new Set(); s.add(a.congress_id); m.set(a.person_id, s); }
    return m;
  }, [ls.appsAll]);
  const congName = allCongs; // congressos de todas as áreas (pessoa pode aparecer em mais de uma)
  // pares cujas duas fichas ainda existem e estão ativas
  const weight = (p: Pair) => (pById.get(p.a)?.appearance_count || 0) + (pById.get(p.b)?.appearance_count || 0);
  const list = (pairs || []).filter((p) => pById.has(p.a) && pById.has(p.b)).sort((x, y) => weight(y) - weight(x)); // quem mais aparece primeiro
  const decide = async (p: Pair, same: boolean) => {
    const k = p.a + p.b; setBusy(k);
    try {
      if (same) {
        const A = pById.get(p.a)!, B = pById.get(p.b)!;
        // fica a ficha com o nome mais completo
        const [src, dst] = words(A.name) > words(B.name) || (words(A.name) === words(B.name) && A.name.length >= B.name.length) ? [B, A] : [A, B];
        await admin([{ action: "merge_people", payload: { src: src.id, dst: dst.id } }]);
        await ls.reloadPeople();
      } else {
        await admin([{ action: "upsert", table: "ls_people_pairs", payload: { a: p.a, b: p.b, status: "diferente", decided_at: new Date().toISOString() } }]);
      }
      setPairs((x) => (x || []).filter((y) => !(y.a === p.a && y.b === p.b)));
      setDone((n) => n + 1);
    } finally { setBusy(""); }
  };
  const Card = ({ id }: { id: string }) => {
    const p = pById.get(id)!;
    const cs = [...(congsOf.get(id) || [])].map((c) => congName.get(c)).filter(Boolean).sort((a, b) => (b!.start_date || "").localeCompare(a!.start_date || ""));
    return (
      <div className="nm-side">
        <b>{p.name}</b>
        <small>{p.congress_count} congresso{p.congress_count === 1 ? "" : "s"} · {p.appearance_count} participaç{p.appearance_count === 1 ? "ão" : "ões"}{p.aliases?.length ? ` · também: ${p.aliases.join(", ")}` : ""}</small>
        <span className="nm-congs">{cs.slice(0, 3).map((c) => `${c!.name} (${(c!.start_date || "").slice(0, 4)}${c!.state ? ` · ${c!.state}` : ""} · ${c!.area})`).join(" · ") || "carregando congressos…"}</span>
      </div>
    );
  };
  return (
    <div className="page fade-in">
      <div className="page-head">
        <div>
          <div className="lx-eyebrow">Robô · todas as áreas</div>
          <h1>Nomes a revisar</h1>
          <p>O robô já unifica sozinho quando tem certeza (ex.: "Julio Peclat" = "Julio Cesar Peclat de Oliveira"). Aqui ficam só os casos em dúvida. Ao confirmar, a ficha fica com o nome mais completo e guarda as outras grafias.</p>
        </div>
      </div>
      {pairs === null ? <div className="lx-empty">Carregando…</div> : (
        <>
          <p className="nm-count">{list.length ? <><b>{list.length}</b> par{list.length === 1 ? "" : "es"} para revisar</> : "Tudo decidido por aqui"}{done ? ` · ${done} resolvido${done === 1 ? "" : "s"} agora` : ""}</p>
          <div className="nm-list">
            {list.slice(0, 120).map((p) => (
              <div key={p.a + p.b} className="nm-pair">
                <div className="nm-sides"><Card id={p.a} /><span className="nm-x">=?</span><Card id={p.b} /></div>
                <div className="nm-foot">
                  <span className="nm-why">{(p.reason || "").replace(/^.*\(/, "").replace(/\)$/, "")}</span>
                  <div className="nm-btns">
                    <button className="nm-no" disabled={busy === p.a + p.b} onClick={() => decide(p, false)}>Pessoas diferentes</button>
                    <button className="nm-yes" disabled={busy === p.a + p.b} onClick={() => decide(p, true)}>{busy === p.a + p.b ? "Unindo…" : "Mesma pessoa"}</button>
                  </div>
                </div>
              </div>
            ))}
            {!list.length ? <div className="lx-empty">Todos os nomes foram revisados.</div> : null}
          </div>
        </>
      )}
    </div>
  );
}
