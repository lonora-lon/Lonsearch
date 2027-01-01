"use client";
import { useContext, useEffect, useRef, useState } from "react";
import { Sheet } from "./Pop";
import { useFam, LoCtx, type Family } from "./lonora";
import { usePrefs, PERFIS, type Perfil } from "./prefs";
import { UF_NAMES, noLugar } from "@/lib/intel/themes";
// estilo em app/layout.tsx (vem com a casa, nunca depois da tela)
const ufName = (u: string) => UF_NAMES[u] || u;

/**
 * O RECORTE é um só (arquivo mãe, pp. 48–50): linhas de produto + estados + perfil. Várias linhas ou "Todas"
 * são consolidadas com contagem distinta (hospital, edital e palestra entram uma vez só). Combinações salvas por equipe
 * (Diretoria, Vendas, Marketing…) guardam tudo junto, neste navegador. "Ajustar recorte" abre este mesmo painel.
 */
type Saved = { name: string; ids: string[]; ufs?: string[]; perfil?: Perfil };
export const openRecorte = () => window.dispatchEvent(new Event("lonora:recorte"));
const KEY = () => `lonora.recortes.${(typeof location !== "undefined" ? location.hash.split("/")[1] : "") || "vascular"}`;
const readSaved = (): Saved[] => { try { const j = JSON.parse(localStorage.getItem(KEY()) || "[]"); return Array.isArray(j) ? j : []; } catch { return []; } };

/** Lista de marcação (usada no seletor e no primeiro acesso). */
export function LineChecklist({ fams, draft, setDraft }: { fams: Family[]; draft: string[]; setDraft: (ids: string[]) => void }) {
  const all = draft.length === fams.length;
  const toggle = (id: string) => setDraft(draft.includes(id) ? draft.filter((x) => x !== id) : [...draft, id]);
  return (
    <div className="fp-list">
      <button type="button" className={`fp-all ${all ? "on" : ""}`} onClick={() => setDraft(all ? [] : fams.map((f) => f.id))}>
        <i aria-hidden>{all ? "✓" : ""}</i><b>Todas da área</b><small>{fams.length} linhas · visão consolidada</small>
      </button>
      <div className="fp-grid">
        {fams.map((f) => {
          const on = draft.includes(f.id);
          return (
            <button type="button" key={f.id} className={on ? "on" : ""} onClick={() => toggle(f.id)} aria-pressed={on} aria-label={f.label}>
              <i aria-hidden>{on ? "✓" : ""}</i><span><b>{f.short}</b>{f.trade ? <small>{f.trade}</small> : null}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const VIU = "lonora.escolha.viu";
/** regiões do IBGE: tocar no nome marca todos os estados dela */
const REGIOES: [string, string[]][] = [["Norte", ["AC", "AM", "AP", "PA", "RO", "RR", "TO"]], ["Nordeste", ["AL", "BA", "CE", "MA", "PB", "PE", "PI", "RN", "SE"]], ["Centro-Oeste", ["DF", "GO", "MS", "MT"]], ["Sudeste", ["ES", "MG", "RJ", "SP"]], ["Sul", ["PR", "RS", "SC"]]];
const Ajuste = () => <svg className="aj" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.6" /><circle cx="8" cy="17" r="2.6" /></svg>;
const enumera = (l: string[], max: number) => (l.length <= max ? l.join(", ").replace(/, ([^,]*)$/, " e $1") : `${l.slice(0, max).join(", ")} e mais ${l.length - max}`);
/** o ícone vivo do botão: um ponto com anel que pulsa; parado, continua legível (seta e texto) */
function Vivo() { return <svg className="fp-vivo" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle className="a" cx="9" cy="9" r="8" /><circle className="b" cx="9" cy="9" r="3.4" /></svg>; }
/** o que abre primeiro na Personal para cada trabalho (components/prefs.ts, ORDEM) */
const PRIMEIRO: Record<Perfil, string> = { vendas: "Abre pelos hospitais e por quem deles fala nos congressos", marketing: "Abre pelos congressos e pelos temas da sua linha", inteligencia: "Abre pelo mercado e pelo território", direcao: "Abre pelo crescimento e pela cobertura do território", licitacoes: "Abre pelos prazos dos editais e pelas contas que compram" };
/** grande = a faixa que abre a Personal: a escolha em duas perguntas, sempre à vista. Nas outras telas, o mesmo painel em um botão. */
export function FamPicker({ grande }: { grande?: boolean }) {
  const { fams, fam, sel, setSel } = useFam();
  const lo = useContext(LoCtx);
  const { prefs, save, loaded } = usePrefs();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(sel);
  const [ufs, setUfs] = useState<string[]>([]);
  const [perfil, setPerfil] = useState<Perfil>("marketing");
  const [saved, setSaved] = useState<Saved[]>([]);
  const [nomear, setNomear] = useState(false);
  const [name, setName] = useState(""), [viu, setViu] = useState(true), foco = useRef<"" | "ufs">("");
  useEffect(() => { try { setViu(!!localStorage.getItem(VIU)); } catch {} }, []);
  useEffect(() => { if (!open) return; try { localStorage.setItem(VIU, "1"); } catch {} setViu(true); if (foco.current) setTimeout(() => document.getElementById("fp-ufs")?.scrollIntoView({ block: "center", behavior: "smooth" }), 120); }, [open]);
  const abre = (f: "" | "ufs" = "") => { foco.current = f; setOpen(true); };
  useEffect(() => { const on = () => setOpen(true); window.addEventListener("lonora:recorte", on); return () => window.removeEventListener("lonora:recorte", on); }, []);
  useEffect(() => { if (open) { setNomear(false); setDraft(sel); setUfs(prefs?.ufs || []); setPerfil(prefs?.perfil || "marketing"); setSaved(readSaved()); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!fams.length) return null;
  const allUFs = [...new Set((lo?.hospitals || []).map((h) => h.uf).filter(Boolean) as string[])].sort();
  const n = sel.length, all = n === fams.length;
  const lineLabel = all ? "Todas as linhas" : n === 1 ? fam?.short : n === 2 ? fams.filter((f) => sel.includes(f.id)).map((f) => f.short).join(" + ") : `${fams.find((f) => f.id === sel[0])?.short} e mais ${n - 1}`;
  const pu = prefs?.ufs || [], tudo = all && fams.length > 1 && !pu.length;
  const ufLabel = !pu.length ? "Brasil" : pu.length <= 3 ? pu.join(", ") : `${pu.length} estados`;
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  const changed = !same(draft, sel) || !same(ufs, pu) || perfil !== (prefs?.perfil || "marketing");
  const apply = () => { if (!draft.length) return; setSel(draft); save({ ...(prefs || { tour: true }), perfil, ufs }); setOpen(false); };
  const store = (l: Saved[]) => { setSaved(l); try { localStorage.setItem(KEY(), JSON.stringify(l)); } catch {} };
  const saveAs = () => { const nm = name.trim().slice(0, 40); if (!nm || !draft.length) return; store([...saved.filter((s) => s.name.toLowerCase() !== nm.toLowerCase()), { name: nm, ids: draft, ufs, perfil }]); setName(""); };
  const load = (s: Saved) => { setDraft(s.ids.filter((id) => fams.some((f) => f.id === id))); setUfs(s.ufs || []); if (s.perfil) setPerfil(s.perfil); };
  const noSus = fams.filter((f) => draft.includes(f.id) && f.id === "lipedema");
  const ambu = fams.filter((f) => draft.includes(f.id) && (f.id === "diag_vasc" || f.id === "diag_cardio"));
  return (
    <div className="fp">
      {grande ? (
        !loaded ? (
          /* enquanto não se sabe quem é, a faixa fica no formato, sem texto: nunca um "Comece por aqui" que some em seguida */
          <section className="fp-g fp-espera" aria-hidden="true" />
        ) : tudo ? (
          /* Primeiro acesso: três escolhas numeradas, o que falta à vista e um botão que se mexe (Thiago, 29/12/2026) */
          <section className={`fp-g fp-ini tudo ${!viu ? "chama" : ""}`} aria-label="Comece por aqui">
            <div className="fp-ini-t"><b>Comece por aqui</b><span>Três escolhas, menos de um minuto. A partir daí, cada tela fala só do seu mercado.</span></div>
            <ol className="fp-ini-s">
              <li><button type="button" onClick={() => abre()}><i>1</i><span><small>Suas linhas</small><b>{fams.length > 1 ? "Quais produtos você acompanha" : fam?.short}</b></span></button></li>
              <li><button type="button" onClick={() => abre("ufs")}><i>2</i><span><small>Seus estados</small><b>Onde você atua</b></span></button></li>
              <li><button type="button" onClick={() => abre()}><i>3</i><span><small>O seu trabalho</small><b>{prefs?.perfil ? PERFIS[prefs.perfil].l : "O que vem primeiro para você"}</b></span></button></li>
            </ol>
            <button type="button" className="fp-g-go fp-ini-go" onClick={() => abre()} aria-haspopup="dialog"><Vivo />Configurar meu mercado<span aria-hidden="true">→</span></button>
          </section>
        ) : (
          <section className={`fp-g ${!viu ? "chama" : ""}`} aria-label="Suas linhas, seus estados e o seu trabalho">
            <div className="fp-g-t"><b>O seu mercado</b><span>Todas as telas seguem esta escolha.</span></div>
            <button type="button" className="fp-g-c" onClick={() => abre()} aria-haspopup="dialog"><small>Suas linhas</small><b>{all && fams.length > 1 ? `Todas as ${fams.length} linhas` : enumera(fams.filter((f) => sel.includes(f.id)).map((f) => f.short), 3)}</b></button>
            <button type="button" className="fp-g-c" onClick={() => abre("ufs")} aria-haspopup="dialog"><small>{pu.length === 1 ? "Seu estado" : "Seus estados"}</small><b>{pu.length ? enumera(pu.map(ufName), 3) : "Brasil inteiro"}</b></button>
            <button type="button" className="fp-g-c" onClick={() => abre()} aria-haspopup="dialog"><small>O seu trabalho</small><b>{PERFIS[prefs?.perfil || "marketing"].l}</b></button>
            <button type="button" className="fp-g-go" onClick={() => abre()} aria-haspopup="dialog"><Ajuste />Alterar linhas e estados</button>
          </section>
        )
      ) : <button type="button" className={`fp-btn ${tudo ? "chama" : ""}`} onClick={() => abre()} aria-expanded={open} aria-haspopup="dialog" title="Escolher linhas e estados">
        <Ajuste /><span className="fp-k">Vendo</span>
        <b>{fams.length > 1 ? lineLabel : fam?.short}<em> · {ufLabel}</em></b>
        <span className="fp-al">{tudo ? "Escolher" : "Alterar"}</span>
      </button>}
      {open ? (
        <Sheet label="O seu mercado na Lonora" onClose={() => setOpen(false)} width={900} className="fx-sheet">
          <header className="fx-top">
            <span className="fx-k">Personalize a sua leitura</span>
            <h2>O seu mercado na Lonora</h2>
            <p>Três escolhas decidem o que cada tela mostra primeiro. Nada fica escondido: o restante continua a um toque.</p>
            <div className="fx-res" aria-live="polite">
              <span><small>Linhas</small><b>{!draft.length ? "Nenhuma marcada" : draft.length === fams.length && fams.length > 1 ? `Todas as ${fams.length}` : enumera(fams.filter((f) => draft.includes(f.id)).map((f) => f.short), 2)}</b></span>
              <span><small>Território</small><b>{ufs.length ? enumera(ufs.map(ufName), 2) : "Brasil inteiro"}</b></span>
              <span><small>Trabalho</small><b>{PERFIS[perfil].l}</b></span>
            </div>
            <span className="fx-fio" aria-hidden="true" />
          </header>
          <div className="fx-body">
            {saved.length ? (
              <div className="fx-salvas">
                <span>Suas combinações</span>
                {saved.map((s) => (
                  <span key={s.name} className="fx-chip">
                    <button type="button" onClick={() => load(s)}>{s.name}<small>{s.ids.length} {s.ids.length === 1 ? "linha" : "linhas"}{s.ufs?.length ? ` · ${s.ufs.length} ${s.ufs.length === 1 ? "estado" : "estados"}` : ""}</small></button>
                    <button type="button" className="x" aria-label={`Apagar ${s.name}`} onClick={() => store(saved.filter((x) => x.name !== s.name))}>×</button>
                  </span>
                ))}
              </div>
            ) : null}
            {fams.length > 1 ? (
              <section className="fx-s">
                <div className="fx-sh"><i>1</i><div><b>Linhas de produto</b><small>Os produtos que você acompanha. Juntas, as linhas contam cada hospital, edital e aula uma vez só.</small></div><em>{draft.length} de {fams.length}</em></div>
                <button type="button" role="switch" aria-checked={draft.length === fams.length} className={`fx-todas ${draft.length === fams.length ? "on" : ""}`} onClick={() => setDraft(draft.length === fams.length ? [] : fams.map((f) => f.id))}>
                  <span><b>Todas as linhas da área</b><small>Visão consolidada de {fams.length} linhas</small></span><u aria-hidden="true"><s /></u>
                </button>
                <div className="fx-linhas">
                  {fams.map((f) => { const on = draft.includes(f.id); return (
                    <button type="button" key={f.id} className={on ? "on" : ""} aria-pressed={on} onClick={() => setDraft(on ? draft.filter((x) => x !== f.id) : [...draft, f.id])}>
                      <i aria-hidden="true"><svg viewBox="0 0 12 12" width="10" height="10"><path d="M2.5 6.2 5 8.6l4.6-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></i>
                      <span><b>{f.short}</b>{f.trade ? <small>{f.trade}</small> : null}</span>
                    </button>
                  ); })}
                </div>
              </section>
            ) : null}
            <section className="fx-s" id="fp-ufs">
              <div className="fx-sh"><i>{fams.length > 1 ? 2 : 1}</i><div><b>Território</b><small>Onde a sua equipe atua. Toque no nome da região para marcar todos os estados dela.</small></div><em>{ufs.length ? `${ufs.length} ${ufs.length === 1 ? "estado" : "estados"}` : "Brasil inteiro"}</em></div>
              <button type="button" className={`fx-br ${!ufs.length ? "on" : ""}`} onClick={() => setUfs([])}>Brasil inteiro</button>
              <div className="fx-reg">
                {REGIOES.map(([nome, l]) => { const us = l.filter((u) => allUFs.includes(u)); if (!us.length) return null; const tod = us.every((u) => ufs.includes(u)); return (
                  <div key={nome} className="fx-rg">
                    <button type="button" className={`fx-rn ${tod ? "on" : ""}`} onClick={() => setUfs(tod ? ufs.filter((u) => !us.includes(u)) : [...new Set([...ufs, ...us])])}>{nome}</button>
                    <div className="fx-uf">{us.map((u) => <button type="button" key={u} className={ufs.includes(u) ? "on" : ""} aria-pressed={ufs.includes(u)} aria-label={ufName(u)} onClick={() => setUfs(ufs.includes(u) ? ufs.filter((x) => x !== u) : [...ufs, u])}>{u}</button>)}</div>
                  </div>
                ); })}
              </div>
            </section>
            <section className="fx-s">
              <div className="fx-sh"><i>{fams.length > 1 ? 3 : 2}</i><div><b>O seu trabalho</b><small>Define a ordem da Personal e por onde cada tela começa.</small></div><em>{PERFIS[perfil].l}</em></div>
              <div className="fx-perf" role="radiogroup" aria-label="O seu trabalho">
                {(Object.keys(PERFIS) as Perfil[]).map((k) => <button type="button" role="radio" aria-checked={perfil === k} key={k} className={perfil === k ? "on" : ""} onClick={() => setPerfil(k)}><i aria-hidden="true" /><b>{PERFIS[k].l}</b><small>{PERFIS[k].d}</small><em>{PRIMEIRO[k]}</em></button>)}
              </div>
            </section>
            {draft.length > 1 || noSus.length || ambu.length ? (
              <div className="fx-notas">
                {draft.length > 1 ? <p>Com mais de uma linha, os planos de saúde (ANS) ficam fora da soma: uma internação pode ter procedimentos de duas linhas e contaria duas vezes.</p> : null}
                {noSus.length ? <p>Lipedema não tem procedimento próprio na tabela do SUS: aparece em congressos, ciência e estudos, não no volume do SUS.</p> : null}
                {ambu.length ? <p>{ambu.map((f) => f.short).join(" e ")}: são exames ambulatoriais; o volume aparece na produção ambulatorial de cada hospital, não nas internações.</p> : null}
              </div>
            ) : null}
          </div>
          <footer className="fx-f">
            <p>{draft.length ? <>A Personal vai abrir {PRIMEIRO[perfil].replace(/^Abre /, "").replace("da sua linha", draft.length > 1 ? "das suas linhas" : "da sua linha")}, {ufs.length ? noLugar(ufs) : "no Brasil inteiro"}.</> : "Marque pelo menos uma linha para continuar."}</p>
            <div className="fx-acoes">
              {nomear ? <span className="fx-nome"><input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { saveAs(); setNomear(false); } }} placeholder="Nome, ex.: Vendas Sul" maxLength={40} /><button type="button" disabled={!name.trim() || !draft.length} onClick={() => { saveAs(); setNomear(false); }}>Guardar</button></span>
                : <button type="button" className="fx-sec" disabled={!draft.length} onClick={() => setNomear(true)}>Salvar combinação</button>}
              <button type="button" className="fx-ok" disabled={!draft.length} onClick={() => (changed ? apply() : setOpen(false))}>{changed ? "Aplicar às telas" : "Concluído"}</button>
            </div>
          </footer>
        </Sheet>
      ) : null}
    </div>
  );
}
