"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { readAll, supa } from "@/lib/supa";
import type { Area } from "./store";
import { todayBR } from "@/lib/crawler/dates";

/** Famílias de dispositivos por área (taxonomia M01 no worker/motores.py — mesmos ids).
 *  proc: como chamar os procedimentos; device: o produto nas compras; sci: tema na ciência; talk: palestras da família. */
export type Family = { id: string; short: string; label: string; trade?: string; proc: string; device: string; sci: string; talk: RegExp; prices?: [string, RegExp][]; habs?: string[]; trial?: RegExp };
/** Especialidades (CBO) do CNES por área — o que conta como "especialista" no hospital. */
export const AREA_CBO: Partial<Record<Area, Record<string, string>>> = {
  vascular: { "225203": "Cirurgia vascular", "225115": "Angiologia", "225355": "Radiologia intervencionista" },
  cardiologia: { "225120": "Cardiologia", "225210": "Cirurgia cardiovascular" },
  urologia: { "225285": "Urologia" },
  ortopedia: { "225270": "Ortopedia e traumatologia", "225260": "Neurocirurgia" },
  oncologia: { "225121": "Oncologia clínica", "225290": "Cirurgia oncológica", "225330": "Radioterapia", "225255": "Mastologia" },
  endocrinologia: { "225155": "Endocrinologia" },
  hematologia: { "225185": "Hematologia" },
};
/** Equipamentos do CNES que importam para a indústria de dispositivos (rótulo do DATASUS). */
export const KEY_EQUIP = /hemodin|arco cir|tom[oó]grafo|resson[aâ]ncia|litotri|rob[oó]tic|angi[oó]graf|videolaparosc|acelerador|ultrass.*doppler|endosc/i;
export const FAMILIES: Partial<Record<Area, Family[]>> = {
  vascular: [
    { id: "aorta", trade: "EVAR · TEVAR · cirurgia aberta", prices: [["Endoprótese", /^(?!.*(bal[aã]o|v[aá]lv)).*(endopr[oó]tese|stent.?graft|endograft)/i], ["Extensão ilíaca", /extens[aã]o|il[ií]ac/i]], habs: ["0805", "0806", "0801", "0802"],  short: "Aorta", label: "Aorta · aneurisma e dissecção", proc: "procedimentos de aorta", device: "endoprótese de aorta", sci: "aorta, aneurisma e endopróteses", talk: /aort|aneurism|\bevar\b|\btevar\b|endopr[oó]tese|disseca[cç]|endoleak/i },
    { id: "dap", trade: "angioplastia periférica · stent · balão", prices: [["Stent periférico", /stent/i], ["Balão farmacológico", /bal[aã]o.*farmac|farmac.*bal[aã]o/i], ["Cateter balão", /bal[aã]o/i]], habs: ["0805", "0806", "0801", "0802"],  short: "Arterial periférica", label: "Doença arterial periférica", proc: "procedimentos arteriais periféricos", device: "stent e balão periféricos", sci: "doença arterial periférica e isquemia de membros", talk: /arterial perif|\bdap\b|\bdaop\b|claudica|isquemia cr[ií]tica|femoropopl|infrapopl|bal[aã]o farmacol|revasculariza/i },
    { id: "varizes", trade: "termoablação · laser · espuma", prices: [["Cateter de radiofrequência", /radiofreq/i], ["Fibra/laser endovenoso", /laser|fibra/i], ["Esclerosante", /polidocanol|espuma|escleros/i]], habs: ["0805", "0806"],  short: "Varizes", label: "Varizes e doença venosa", proc: "procedimentos de varizes", device: "termoablação e escleroterapia", sci: "varizes e insuficiência venosa", talk: /varizes|safena|termoabla|radiofrequ|laser endovenoso|espuma|escleroter|insufici[eê]ncia venosa/i },
  ],
  cardiologia: [
    { id: "coronaria", trade: "angioplastia coronária · stent farmacológico", prices: [["Stent farmacológico", /farmac/i], ["Stent coronário", /^(?!.*revestid).*stent/i], ["Cateter balão", /bal[aã]o/i]], habs: ["0801", "0802", "0803", "0807"],  short: "Coronária", label: "Angioplastia coronária e stents", proc: "procedimentos coronários", device: "stent e balão coronários", sci: "intervenção coronária e stents", talk: /coron[aá]ri|angioplastia|\bstent|infarto|\bicp\b|revasculariza/i },
    { id: "valvas", trade: "TAVI · troca valvar cirúrgica", prices: [["Válvula transcateter", /transcateter|tavi/i], ["Bioprótese valvar", /biopr[oó]tese|biol[oó]gic/i], ["Prótese valvar", /v[aá]lv|pr[oó]tese/i]], habs: ["0801", "0802", "0803"],  short: "Valvas", label: "Valvas cardíacas e TAVI", proc: "procedimentos valvares", device: "prótese valvar", sci: "valvopatias e TAVI", talk: /valv|\btavi\b|\btavr\b|mitral|estenose a[oó]rtica|transcateter/i },
    { id: "ritmo", trade: "marcapasso · CDI · ablação", prices: [["Cardiodesfibrilador", /^(?=.*implant).*(desfibril|\bcdi\b)/i], ["Ressincronizador", /ressincron/i], ["Marcapasso", /marca.?passo|gerador/i], ["Cateter de ablação", /abla/i], ["Eletrodo", /eletrodo/i]], habs: ["0807", "0810", "0801", "0802"],  short: "Ritmo", label: "Marcapasso, CDI e ablação", proc: "procedimentos de ritmo", device: "marcapasso, CDI e cateter de ablação", sci: "arritmias e dispositivos implantáveis", talk: /marca.?passo|\bcdi\b|desfibrilador|abla[cç][aã]o|ressincroniza|fibrila[cç][aã]o atrial|arritm/i },
  ],
  urologia: [
    { id: "litiase", trade: "ureteroscopia · nefrolitotripsia · LECO", prices: [["Fibra laser", /holmium|fibra|laser/i], ["Cateter duplo J", /duplo.?j/i], ["Cesta extratora", /cesta/i], ["Ureteroscópio", /ureterosc/i]], habs: [],  short: "Litíase", label: "Cálculo urinário e endourologia", proc: "procedimentos de cálculo urinário", device: "material de endourologia", sci: "litíase e endourologia", talk: /c[aá]lculo|lit[ií]ase|litotri|ureteroscop|nefrolito|endourolog/i },
    { id: "prostata", trade: "RTU · enucleação a laser", prices: [["Alça de ressecção", /al[cç]a/i], ["Ressectoscópio", /ressectosc/i], ["Laser", /laser/i]], habs: [],  short: "Próstata", label: "Próstata (HPB e câncer)", proc: "procedimentos de próstata", device: "material para ressecção prostática", sci: "cirurgia da próstata", talk: /pr[oó]stat|\bhpb\b|\brtu\b|enuclea/i },
  ],
  ortopedia: [
    { id: "quadril", trade: "artroplastia de quadril", prices: [["Haste femoral", /haste/i], ["Componente acetabular", /acet[aá]bul/i], ["Cabeça femoral", /cabe[cç]a/i], ["Prótese total", /pr[oó]tese/i]], habs: ["2501", "2502", "2514"],  short: "Quadril", label: "Prótese de quadril", proc: "artroplastias de quadril", device: "prótese de quadril", sci: "artroplastia de quadril", talk: /quadril|acet[aá]bul|artroplastia total do quadril/i },
    { id: "joelho", trade: "artroplastia de joelho", prices: [["Componente tibial", /tibial/i], ["Componente femoral", /femoral/i], ["Prótese total", /pr[oó]tese/i]], habs: ["2501", "2502", "2515"],  short: "Joelho", label: "Prótese de joelho", proc: "artroplastias de joelho", device: "prótese de joelho", sci: "artroplastia de joelho", talk: /joelho|artroplastia total do joelho|\batj\b/i },
    { id: "coluna", trade: "artrodese · parafuso pedicular", prices: [["Parafuso pedicular", /pedicular|parafuso/i], ["Cage intersomático", /cage|intersom/i], ["Placa cervical", /placa/i]], habs: ["2501", "2502", "2503", "2511", "1604"],  short: "Coluna", label: "Coluna (artrodese e descompressão)", proc: "cirurgias de coluna", device: "implante de coluna", sci: "cirurgia de coluna", talk: /coluna|lombar|cervical|artrodese|discectomia|vertebr/i },
  ],
};

/**
 * A palestra é desta família? Vale o título da palestra; o tema da sessão só decide quando o título não fala de
 * nenhuma família da área (ex.: "Complicações tardias" numa sessão de aneurisma). Uma palestra sobre claudicação
 * numa sessão "Aortoilíaca" conta para doença arterial periférica, não para aorta.
 */
export function talkOf(fam: Family | undefined, talk: string | null | undefined, session?: string | null) {
  if (!fam) return false;
  const t = talk || "";
  if (fam.talk.test(t)) return true;
  const sibs = Object.values(FAMILIES).find((l) => l?.some((f) => f.id === fam.id)) || [];
  if (sibs.some((f) => f.id !== fam.id && f.talk.test(t))) return false;
  return !!session && fam.talk.test(session);
}

export type HospRow = { cnes: string; uf: string | null; munic: string | null; q12: number; qprev: number; v12: number; endo12: number; open12: number; last_comp: string; ref_comp: string };
export type Est = { cnes: string; name: string | null; legal_name: string | null; cnpj: string | null; owner_cnpj: string | null; uf: string | null; city: string | null; kind: string | null; management: string | null; raw?: { lat?: number | null; lng?: number | null; bairro?: string | null } | null };
export type MonthRow = { comp: string; uf: string | null; rule: string; qty: number; value: number };
export type Proc = { code: string; name: string; include: boolean; rule: string | null; competence: string | null };
export type PriceRow = { n?: number; unit: number; qty?: number | null; at?: string | null; descricao?: string; unidade?: string };
export type Purchase = { prices?: PriceRow[] | null; result_at?: string | null; valid_until?: string | null; id: string; orgao_cnpj: string | null; orgao_name: string | null; unit_name: string | null; uf: string | null; city: string | null; title: string | null; modality: string | null; status: string | null; value_est: number | null; published_at: string | null; opens_at: string | null; closes_at: string | null; url: string | null; items: { n?: number; descricao: string; qtd?: number; unidade?: string; valor_unit_est?: number; valor_total_est?: number; situacao?: string }[] | null };
export type Work = { id: string; doi: string | null; pmid: string | null; title: string | null; year: number | null; venue: string | null; type: string | null; cited_by: number | null; institutions: { name: string; ror?: string }[] | null; authors: { name: string; br?: boolean; inst?: string[] }[] | null; url: string | null };
export type Capacity = { cnes: string; comp: string; habs: { c: string; d: string }[]; equip: Record<string, { n: number; sus: number; d: string }>; beds: { total?: number; sus?: number; uti?: number; by?: Record<string, number> } };
export type StaffCount = { cnes: string; cbo: string; n: number; n_sus: number; speakers: number };
export type StaffPeople = { uf: string; n: number; n_sus: number; hosp: number };
export type StaffHosp = { cnes: string; n: number; n_sus: number; speakers: number };
export type StaffLink = { cnes: string; person_id: string; name: string; cbo_name: string };
export type Trial = { id: string; nct: string; title: string; phase: string | null; status: string | null; start_date: string | null; completion_date: string | null; conditions: string[] | null; sites: { facility?: string; city?: string; state?: string }[] | null; url: string | null };
export type MotorRun = { id: number; motor: string; started_at: string; finished_at: string | null; status: string; accepted: number; rejected: number; notes: any };
export type Quar = { id: number; motor: string; ref: string | null; reason: string; at: string };
export type Hospital = HospRow & { name: string; city: string | null; est?: Est; growth: number | null };

export type SignalRow = { id: string; sig: string; tone: string; k: string | null; k_prev: string | null; kl: string | null; title: string; body: string | null; chips: any; go: any; uf: string | null; cnes: string | null; w: number; status: string; first_seen: string; last_seen: string };
export type Digest = { id: string; edition: number; week_start: string; stats: any; items: any; created_at: string };
export type PulseRow = { day: string; stats: any };
export type LoRaw = { signals: SignalRow[]; digests: Digest[]; pulse: PulseRow[]; ready: boolean; error?: string; hosp: HospRow[]; est: Est[]; month: MonthRow[]; procs: Proc[]; buys: Purchase[]; works: Work[]; runs: MotorRun[]; quar: Quar[]; cap: Capacity[]; staff: StaffCount[]; people: StaffPeople[]; staffH: StaffHosp[]; links: StaffLink[]; trials: Trial[]; ans?: AnsRow[]; ansFiles?: string[] };
export type AnsRow = { uf: string; comp: string; rule: string; events: number; value: number };
const EMPTY: LoRaw = { signals: [], digests: [], pulse: [], ready: false, hosp: [], est: [], month: [], procs: [], buys: [], works: [], runs: [], quar: [], cap: [], staff: [], people: [], staffH: [], links: [], trials: [] };

/** Nome oficial vindo TODO EM MAIÚSCULAS (PNCP) → grafia de nome próprio, com acentos comuns e siglas preservadas. */
const ACC: Record<string, string> = { SAUDE: "Saúde", MUNICIPIO: "Município", MUNICIPAL: "Municipal", FUNDACAO: "Fundação", SERVICOS: "Serviços", CONCEICAO: "Conceição", UNIVERSITARIO: "Universitário", UNIVERSITARIA: "Universitária", CLINICAS: "Clínicas", GESTAO: "Gestão", URGENCIA: "Urgência", EMERGENCIA: "Emergência", SAO: "São", JOAO: "João", JOSE: "José", MARIO: "Mário", CEARA: "Ceará", PARANA: "Paraná", PIAUI: "Piauí", GOIAS: "Goiás", AMAPA: "Amapá", MARANHAO: "Maranhão", RONDONIA: "Rondônia", PARAIBA: "Paraíba", PUBLICA: "Pública", PUBLICO: "Público", ASSISTENCIA: "Assistência", ADMINISTRACAO: "Administração", ESTADUAL: "Estadual", HOSPITALAR: "Hospitalar", CARDIOLOGIA: "Cardiologia", ORTOPEDIA: "Ortopedia", TRAUMATOLOGIA: "Traumatologia", ONCOLOGIA: "Oncologia", REGIAO: "Região", SECRETARIA: "Secretaria", ASSOCIACAO: "Associação", MISERICORDIA: "Misericórdia", BENEFICENCIA: "Beneficência", BENEFICENTE: "Beneficente", INSTITUICAO: "Instituição", CONSORCIO: "Consórcio", INTERMUNICIPAL: "Intermunicipal", MEDICO: "Médico", MEDICA: "Médica", MEDICINA: "Medicina", CIRURGICO: "Cirúrgico", BELEM: "Belém", MACEIO: "Maceió", GOIANIA: "Goiânia", VITORIA: "Vitória", BRASILIA: "Brasília", FLORIANOPOLIS: "Florianópolis", CUIABA: "Cuiabá", JOINVILLE: "Joinville", LONDRINA: "Londrina", MARINGA: "Maringá", RIBEIRAO: "Ribeirão", PETROPOLIS: "Petrópolis", NITEROI: "Niterói", UBERLANDIA: "Uberlândia", TECNOLOGIA: "Tecnologia", CIENCIAS: "Ciências", ACADEMICO: "Acadêmico", CRITICO: "Crítico" };
const SMALL = new Set(["DE", "DA", "DO", "DAS", "DOS", "E", "EM", "NA", "NO", "PARA", "A", "O", "AS", "OS"]);
const KEEP = new Set(["SUS", "EBSERH", "FMS", "HC", "SA", "S/A", "LTDA", "ME", "EPP", "UF", "HU", "HCPA", "INCOR", "INCA", "UNICAMP", "USP", "UNIFESP", "UFPE", "UFMG", "UFRJ", "UFPR", "UFRGS", "UFSC", "UFBA", "UFC", "UNB", "PB", "PE", "RN", "RS", "SC", "SP", "RJ", "MG", "ES", "BA", "CE", "PI", "MA", "PA", "AM", "AC", "RO", "RR", "AP", "TO", "GO", "MT", "MS", "DF", "AL", "SE", "PR", "II", "III", "IV", "FHEMIG", "HEMOPE", "IMIP", "GHC", "FUNPEC", "IAMSPE", "HSPE", "HCFMUSP", "HCFMRP"]);
export function niceName(s?: string | null): string {
  const t = String(s || "").trim();
  if (!t || /[a-zà-ú]/.test(t)) return t; // já vem com minúsculas: respeita a grafia da fonte
  const parts = t.split(/(\s+|-|\/)/);
  return parts.map((w, i) => {
    const core = w.replace(/[^A-ZÀ-Ú0-9.]/g, ""), word = core.replace(/\./g, "");
    if (!/[A-ZÀ-Ú]/.test(word)) return w;
    const fix = (x: string) => w.replace(core, x);
    if (KEEP.has(word) || (parts[i - 1] === "/" && word.length <= 2)) return w; // siglas e "S/A"
    if (i > 0 && SMALL.has(word)) return fix(core.toLowerCase());
    if (ACC[word]) return fix(ACC[word]);
    return fix(core.charAt(0) + core.slice(1).toLowerCase());
  }).join("");
}

/** Carga das bases da família (navegador ou motor de sinais em Node). */
export async function loadLonoraRaw(area: Area, fam: Family, onCore?: (core: LoRaw) => void): Promise<LoRaw> {
  const f = (q: any) => q.eq("family", fam.id);
  const cbos = Object.keys(AREA_CBO[area] || {});
  const since = new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10);
  const memP = Promise.all([
    readAll<SignalRow>("lo_signals", "id,sig,tone,k,k_prev,kl,title,body,chips,go,uf,cnes,w,status,first_seen,last_seen", (q: any) => q.eq("family", fam.id).eq("status", "ativo")).catch(() => [] as SignalRow[]),
    readAll<Digest>("lo_digests", "id,edition,week_start,stats,items,created_at", (q: any) => q.eq("family", fam.id).order("week_start", { ascending: false })).catch(() => [] as Digest[]),
    readAll<PulseRow>("lo_pulse", "day,stats", (q: any) => q.eq("family", fam.id).gte("day", since).order("day")).catch(() => [] as PulseRow[]),
  ]);
  // bases principais primeiro (com nova tentativa no hook); as secundárias nunca travam a tela: se demorarem, entram vazias
  const soft = <T,>(p: PromiseLike<T[]>) => Promise.resolve(p).catch(() => [] as T[]);
  const [[signals, digests, pulse], [hosp, est, month, procs]] = await Promise.all([memP, Promise.all([
    readAll<HospRow>("lo_r_hospital", "cnes,uf,munic,q12,qprev,v12,endo12,open12,last_comp,ref_comp", f),
    readAll<Est>("lo_r_est_prod", "cnes,name,legal_name,cnpj,owner_cnpj,uf,city,kind,management,raw"),
    readAll<MonthRow>("lo_r_month", "comp,uf,rule,qty,value", f),
    readAll<Proc>("lo_procedures", "code,name,include,rule,competence", f),
  ])]);
  onCore?.({ ...EMPTY, signals, digests, pulse, ready: true, hosp, est, month, procs });
  const [buys, works, runs, quar, cap, staff, links, trials, people, staffH, estLinked, ans, ansFiles] = await Promise.all([
    soft(readAll<Purchase>("lo_purchases", "id,orgao_cnpj,orgao_name,unit_name,uf,city,title,modality,status,value_est,published_at,opens_at,closes_at,url,items,prices,result_at,valid_until", f)),
    soft(readAll<Work>("lo_works", "id,doi,pmid,title,year,venue,type,cited_by,institutions,authors,url", f)),
    soft(supa().from("lo_motor_runs").select("id,motor,started_at,finished_at,status,accepted,rejected,notes").order("id", { ascending: false }).limit(80).then((x) => (x.data as MotorRun[]) || [])),
    soft(supa().from("lo_quarantine").select("id,motor,ref,reason,at").order("id", { ascending: false }).limit(300).then((x) => (x.data as Quar[]) || [])),
    soft(readAll<Capacity>("lo_capacity", "cnes,comp,habs,equip,beds")),
    cbos.length ? soft(readAll<StaffCount>("lo_r_staff_count", "cnes,cbo,n,n_sus,speakers", (q: any) => q.in("cbo", cbos))) /* AUDIT-OK: até 4 CBOs */ : Promise.resolve([] as StaffCount[]),
    cbos.length ? soft(readAll<StaffLink>("lo_staff", "cnes,person_id,name,cbo_name", (q: any) => q.in("cbo", cbos).not("person_id", "is", null).eq("opt_out", false))) /* AUDIT-OK: até 4 CBOs */ : Promise.resolve([] as StaffLink[]),
    soft(readAll<Trial>("lo_trials", "id,nct,title,phase,status,start_date,completion_date,conditions,sites,url", f)),
    // pessoas distintas (uma pessoa em 3 hospitais conta 1): Brasil, UF e hospital
    soft(readAll<StaffPeople>("lo_r_staff_people", "uf,n,n_sus,hosp", (q: any) => q.eq("area", area))),
    soft(readAll<StaffHosp>("lo_r_staff_hosp", "cnes,n,n_sus,speakers", (q: any) => q.eq("area", area))),
    // onde atuam palestrantes ligados fora dos hospitais com produção SUS (para a rede palestrante → hospital)
    soft(readAll<Est>("lo_r_est_linked", "cnes,name,legal_name,cnpj,owner_cnpj,uf,city,kind,management,raw", (q: any) => q.eq("area", area))),
    // mercado privado (ANS · D-TISS): por estado e mês, e quais arquivos UF_mês já foram lidos (para só mostrar janela completa)
    soft(readAll<AnsRow>("lo_v_ans_uf", "uf,comp,rule,events,value", f)),
    soft(readAll<{ file: string }>("lo_ans_files", "file").then((r) => r.map((x) => x.file))),
  ]);

  return { signals, digests, pulse, ready: true, hosp, est: [...est, ...estLinked], month, procs, buys: buys.filter((b) => !isService(b)).map((b) => ({ ...b, orgao_name: niceName(b.orgao_name), unit_name: niceName(b.unit_name) })), works, runs, quar, cap, staff, people, staffH, links, trials, ans, ansFiles };
}

/** Mercado privado (ANS): janela de 12 meses FECHADOS (termina 3 meses antes do último mês publicado, porque os
 *  prestadores enviam dados atrasados) e só se todos os 27 estados de cada mês foram lidos. Sem isso, não aparece. */
export const ANS_LAG = 3;
export function ansSummary(rows: AnsRow[] = [], files: string[] = []) {
  const comps = [...new Set(files.map((f) => f.slice(3)))].sort();
  const last = comps[comps.length - 1];
  if (!last) return null;
  const shift = (c: string, k: number) => { const d = new Date(Date.UTC(Number(c.slice(0, 4)), Number(c.slice(4)) - 1 - k, 1)); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  const to = shift(last, ANS_LAG), win = Array.from({ length: 12 }, (_, i) => shift(to, 11 - i));
  const have = new Set(files);
  const UFS = ["AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT","PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO"];
  const missing = win.reduce((a, c) => a + UFS.filter((u) => !have.has(`${u}_${c}`)).length, 0);
  const inWin = new Set(win);
  const byUf = new Map<string, { events: number; value: number }>();
  const byRule = new Map<string, number>();
  let events = 0, value = 0;
  for (const r of rows) if (inWin.has(r.comp)) {
    // "*" = internação contada uma vez na família (totais e estados); as linhas por tipo servem só ao detalhe
    if (r.rule !== "*") { byRule.set(r.rule, (byRule.get(r.rule) || 0) + (Number(r.events) || 0)); continue; }
    const v = byUf.get(r.uf) || { events: 0, value: 0 }; v.events += Number(r.events) || 0; v.value += Number(r.value) || 0; byUf.set(r.uf, v);
    events += Number(r.events) || 0; value += Number(r.value) || 0;
  }
  return { ready: missing === 0 && events > 0, missing, from: win[0], to, last, win, byUf, byRule, events, value };
}

/** Cruzamentos derivados das bases (puros: valem no navegador e no motor de sinais). */
export function deriveLonora(state: LoRaw, area: Area, fam: Family | undefined, fams: Family[]) {
  // comparação de 12 meses só vale com 24 meses de série carregada (o motor carrega do mais recente para trás)
  const comps = [...new Set(state.month.map((m) => m.comp))].sort();
  const full = comps.length >= 24;
  const em = new Map(state.est.map((e) => [e.cnes, e]));
  const hospitals: Hospital[] = state.hosp.map((h) => {
    const e = em.get(h.cnes);
    return { ...h, est: e, name: e?.name || e?.legal_name || `Hospital · CNES ${h.cnes}`, city: e?.city || null, uf: e?.uf || h.uf, growth: full && h.qprev >= MIN_PREV ? (h.q12 - h.qprev) / h.qprev : null };
  }).sort((a, b) => b.q12 - a.q12 || a.name.localeCompare(b.name, "pt-BR"));
  /** Compras públicas ligadas a um hospital pelo CNPJ (do próprio hospital ou da mantenedora). */
  const buysByCnpj = new Map<string, Purchase[]>();
  for (const b of state.buys) if (b.orgao_cnpj) { const l = buysByCnpj.get(b.orgao_cnpj) || []; l.push(b); buysByCnpj.set(b.orgao_cnpj, l); }
  // mantenedora só conta quando mantém UM hospital da base (uma Secretaria de Saúde compra para a rede inteira, não para cada hospital)
  const ownerN = new Map<string, number>(); for (const h of hospitals) if (h.est?.owner_cnpj) ownerN.set(h.est.owner_cnpj, (ownerN.get(h.est.owner_cnpj) || 0) + 1);
  const buyCnpjOf = (h: Hospital) => [h.est?.cnpj, h.est?.owner_cnpj && ownerN.get(h.est.owner_cnpj) === 1 ? h.est.owner_cnpj : null].filter(Boolean) as string[];
  const buysOf = (h: Hospital) => [...new Set(buyCnpjOf(h).flatMap((c) => buysByCnpj.get(c) || []))];
  const capOf = new Map(state.cap.map((c) => [c.cnes, c]));
  const staffOf = new Map<string, StaffCount[]>(); for (const x of state.staff) staffOf.set(x.cnes, [...(staffOf.get(x.cnes) || []), x]);
  /** especialistas = PESSOAS distintas (não vínculos): por hospital, por UF e no Brasil */
  const peopleOf = new Map(state.staffH.map((x) => [x.cnes, x]));
  const peopleUF = new Map(state.people.map((x) => [x.uf, x]));
  const peopleBR = peopleUF.get("BR") || { uf: "BR", n: 0, n_sus: 0, hosp: 0 };
  /** palestrante ↔ hospitais (CNES) e hospital ↔ palestrantes — ligação estrita feita no motor M04 */
  const byCnes = new Map<string, StaffLink[]>(), byPerson = new Map<string, Set<string>>();
  for (const l of state.links) {
    if (!(byCnes.get(l.cnes) || []).some((x) => x.person_id === l.person_id)) byCnes.set(l.cnes, [...(byCnes.get(l.cnes) || []), l]);
    byPerson.set(l.person_id, (byPerson.get(l.person_id) || new Set()).add(l.cnes));
  }
  const linksBy = { byCnes, byPerson };
  /** centros brasileiros de estudos clínicos → hospital da base (mesma cidade + palavra distintiva do nome) */
  const trialsOf = new Map<string, Trial[]>();
  const STOP = new Set(["HOSPITAL", "DE", "DA", "DO", "DAS", "DOS", "E", "INSTITUTO", "CENTRO", "CLINICAS", "SAO", "SANTA", "UNIVERSIDADE", "FEDERAL", "ESTADUAL", "MEDICO", "SAUDE", "BRASIL", "DR", "FUNDACAO", "ASSOCIACAO", "GERAL", "PAULO", "RIO", "JANEIRO", "HC", "HOSP"]);
  const toks = (x: string) => new Set(normU(x).split(" ").filter((w) => w.length > 2 && !STOP.has(w)));
  const byCity = new Map<string, Hospital[]>();
  for (const h of hospitals) if (h.city) byCity.set(normU(h.city), [...(byCity.get(normU(h.city)) || []), h]);
  for (const t of state.trials) for (const site of t.sites || []) {
    const cand = byCity.get(normU(site.city || "")) || [];
    const ft = toks(site.facility || "");
    let best: Hospital | null = null, bs = 0;
    for (const h of cand) { const ht = toks(`${h.name} ${h.est?.legal_name || ""}`); let n = 0; for (const w of ft) if (ht.has(w)) n++; if (n > bs) { bs = n; best = h; } }
    // ligação centro ↔ hospital: precisa de 2 palavras distintivas em comum (ou todas, se o centro tiver só 1) e sem empate
    const need = Math.min(2, ft.size);
    const ties = best ? cand.filter((h) => { const ht = toks(`${h.name} ${h.est?.legal_name || ""}`); let n = 0; for (const w of ft) if (ht.has(w)) n++; return n === bs; }).length : 0;
    if (best && need && bs >= need && ties === 1 && !(trialsOf.get(best.cnes) || []).includes(t)) trialsOf.set(best.cnes, [...(trialsOf.get(best.cnes) || []), t]);
  }
  const ans = ansSummary(state.ans, state.ansFiles);
  return { fam, fams, ...state, ans, hospitals, buysOf, comps, full, capOf, staffOf, peopleOf, peopleUF, peopleBR, linksBy, trialsOf, area };
}

// cache da sessão: voltar a uma área/família já aberta é instantâneo (e atualiza em segundo plano)
const CACHE = new Map<string, LoRaw>();
export function useLonora(area: Area, famId?: string) {
  const fams = FAMILIES[area] || [];
  const fam = fams.find((f) => f.id === famId) || fams[0];
  const ck = `${area}:${fam?.id || "-"}`;
  const [state, setState] = useState<LoRaw>(() => CACHE.get(ck) || EMPTY);
  useEffect(() => {
    if (!fam) { setState((s) => ({ ...s, ready: true })); return; }
    const hit = CACHE.get(ck);
    setState(hit || EMPTY);
    let alive = true;
    const load = async (attempt = 0): Promise<void> => {
      try {
        // a tela aparece assim que as bases principais chegam; o resto completa em segundo plano
        const raw = await loadLonoraRaw(area, fam, (core) => { if (alive && !CACHE.has(ck)) setState((s) => (s.ready && s.hosp.length ? s : core)); });
        CACHE.set(ck, raw);
        if (alive) setState(raw);
      } catch (e: any) {
        console.error("lonora", e);
        if (alive && attempt < 4) setTimeout(() => load(attempt + 1), 2000 * (attempt + 1));
        else if (alive) setState((s) => ({ ...s, ready: true, error: "Não consegui carregar os dados agora." }));
      }
    };
    load();
    return () => { alive = false; };
  }, [fam?.id]);
  return useMemo(() => deriveLonora(state, area, fam, fams), [state, area, fam?.id]);
}
export type LO = ReturnType<typeof deriveLonora>;

/** equipamento-chave do CNES por família (o que mede capacidade instalada para AQUELE procedimento) */
export const equipOf = (fam?: Family | null): { re: RegExp; label: string } => {
  const id = fam?.id || "";
  if (["litiase", "prostata"].includes(id)) return { re: /litotri|endosc|uretero|cistosc|laser/i, label: "litotripsia, endoscopia ou laser" };
  if (["quadril", "joelho", "coluna"].includes(id)) return { re: /arco cir|intensificador|v[ií]deo.?artrosc|artrosc/i, label: "arco cirúrgico ou artroscopia" };
  return { re: /hemodin|arco cir|angi/i, label: "hemodinâmica ou arco cirúrgico" };
};
/** base mínima para falar em crescimento (abaixo disso, uma variação de poucos casos vira +1.000%) */
export const MIN_PREV = 30;
export const normU = (s?: string | null) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
/** Edital aberto = data de encerramento de hoje em diante (status "divulgada" sozinho não basta) e não cancelado. */
/** edital de SERVIÇO (credenciar hospital, contratar procedimento): não é mercado de dispositivo, mesmo listando materiais */
export const isService = (b: Purchase) => /presta[çc][ãa]o de servi|credenciamento de (unidade|pessoas|cl[íi]nica|hospita|prestador|estabelec|empresa|entidade)|servi[çc]os? (m[ée]dic|hospitalar|de sa[úu]de|de assist)|forma complementar ao sistema|contrata[çc][ãa]o de (empresa|pessoa|servi)|loca[çc][ãa]o|comodato/i.test(`${b.title || ""}`);
/** valor estimado só dos itens da família no edital (o valor total do edital mistura outros itens) */
export const itemsValue = (b: Purchase) => (b.items || []).reduce((a, it: any) => a + (Number(it.valor_total_est) > 0 ? Number(it.valor_total_est) : 0), 0);
export const isOpen = (b: Purchase) => !!b.closes_at && b.closes_at.slice(0, 10) >= todayBR() && !/encerr|revog|anul|suspen|desert|fracass|homolog/i.test(b.status || "") && !(b.prices && b.prices.length);
export const compLabel = (c?: string | null) => (c && c.length === 6 ? `${["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(c.slice(4)) - 1]}/${c.slice(2, 4)}` : "—");
export const brl = (v?: number | null) => (v == null || isNaN(Number(v)) ? "—" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }));
export const pct = (v: number | null) => (v == null ? "—" : `${v > 0 ? "+" : ""}${Math.round(v * 100)}%`);

/** Troca de família (seletor no topo das telas Lonora). */
/** Dados Lonora da área/família aberta (para cruzar em telas fora do Lonora.tsx, ex.: perfis). */
export const LoCtx = createContext<LO | null>(null);
export const FamCtx = createContext<{ fams: Family[]; fam?: Family; pick: (id: string) => void }>({ fams: [], pick: () => {} });
export const useFam = () => useContext(FamCtx);
