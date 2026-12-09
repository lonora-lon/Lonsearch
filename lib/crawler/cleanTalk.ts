/**
 * Limpeza de títulos de palestra e sessão (sem IA, regras fixas):
 * 1) letras quebradas (�) — refaz a palavra só quando uma única grafia acentuada existe no vocabulário;
 * 2) ruído de diagramação ("Coffee Break com Visita à Exposição", "Sessão 4. 11:30 - 12:30 -");
 * 3) simpósio satélite: o nome da empresa sai da tela (regra Lonora: sem patrocinador nem concorrente).
 */
import { COMPANIES } from "./sponsors";

const ACC_L = "áàâãéêíóôõúç";
// vocabulário mínimo para o robô (a limpeza em lote usa também o vocabulário da própria base)
const BASE = `não são é à às também após através área áreas análise básico clínico clínica clínicos clínicas cirúrgico cirúrgica cirurgião
crônica crônico câncer cardíaca cardíaco cardíacas coronária coronárias periférica periférico doença aórtica aórtico válvula válvulas
endovascular sessão sessões discussão simpósio simpósios fórum conferência atualização atualizações abordagem diagnóstico prognóstico
tratamento terapêutica terapêutico experiência evidência evidências técnica técnicas prática práticas avançado avançada próximo próxima
último última única único médico médica médicos ciência ciências história histórias cenário cenários exposição apresentação abertura
inovação inovações intervenção intervenções indicação indicações complicações complicação reconstrução revascularização trombose
insuficiência hipertensão arritmias arritmia síndrome síndromes metabólica metabólico diabético diabética pé pés cardiologia mecânica
oncológica oncológico hemodinâmica epidemiológico epidemiológica caso casos fazer faço então já até quando lá cá só há têm vêm
estética ética anatomia anatômica fisiopatologia farmacológica farmacológico robótica robótico imagem imagens ecocardiograma ecografia
ressonância tomografia angiotomografia mês meses lição lições questão questões opção opções função funções relação relações gestão
população situação reunião conclusão decisão mulher saúde públicas pública público punção punções estação estações navegação tumescência
emergência urgência cirurgia endoprótese prótese próteses angioplastia infecção lesão lesões úlcera úlceras linfático linfática venoso
venosa rádio uretra próstata cálculo cálculos renal rins bexiga ortopédica ortopédico coluna quadril joelho hematológica hematológico
satélite súbita súbito também crítica crítico controvérsias controvérsia polêmica polêmicas além percutânea percutâneas percutâneo percutâneos série séries técnico período óbito óbitos três você vários várias íntima ínfimo hemorrágico isquêmico isquêmica
`;

export function buildVocab(texts: Iterable<string>) {
  const v = new Map<string, number>();
  const add = (w: string) => { const k = w.toLowerCase(); v.set(k, (v.get(k) || 0) + 1); };
  for (const w of BASE.split(/\s+/)) if (w) v.set(w, 50);
  for (const t of texts) for (const w of (t || "").match(/[\p{L}]+/gu) || []) if (/[^\x00-\x7f]/.test(w)) add(w);
  return v;
}
const DEFAULT_VOCAB = buildVocab([]);

function fixWord(w: string, vocab: Map<string, number>) {
  const n = (w.match(/�/g) || []).length;
  if (!n || n > 4) return w;
  const upper = w.replace(/�/g, "") === w.replace(/�/g, "").toUpperCase() && /[A-Z]/.test(w);
  let cands = [""];
  for (const ch of w) {
    if (ch !== "�") { cands = cands.map((c) => c + ch); continue; }
    const nx: string[] = []; for (const c of cands) for (const a of ACC_L) nx.push(c + a); cands = nx;
  }
  let best = "", bs = 0, tie = false;
  for (const c of cands) { const s = vocab.get(c.toLowerCase()) || 0; if (s > bs) { best = c; bs = s; tie = false; } else if (s && s === bs) tie = true; }
  if (!bs || tie) return w;
  if (upper) return best.toUpperCase();
  const cap = /^[A-ZÀ-Ý]/.test(w);
  const low = best.toLowerCase();
  return cap ? low[0].toUpperCase() + low.slice(1) : low;
}

export function fixMojibake(text: string, vocab: Map<string, number> = DEFAULT_VOCAB) {
  if (!text || !text.includes("�")) return text;
  text = text.replace(/\bSA?T�LITE\b/g, "SATÉLITE").replace(/\bSa?t�lite\b/g, "Satélite");
  // palavra isolada "�": "é" depois de não/quando/que/o/ela…, senão "à" (crase: "relacionadas à trombose", "visita à exposição")
  let out = text.replace(/(^|[\s(—-])(\S*)(\s+)�(?=\s)/g, (m, pre, prev, sp) => {
    const e = /^(n[aã�]o|quando|que|isso|qual|o|ele|ela|onde|como|tamb[eé�]m|j[aá�])$/i.test(prev);
    const up = prev && prev === prev.toUpperCase() && /[A-Z]/.test(prev);
    return `${pre}${prev}${sp}${e ? (up ? "É" : "é") : up ? "À" : "à"}`;
  });
  out = out.replace(/^�(?=\s)/, "À");
  return out.replace(/[\p{L}�]+/gu, (w) => (w.includes("�") ? fixWord(w, vocab) : w));
}

const NOISE: RegExp[] = [
  /coffee[ -]?break( com visita (à|a|�) exposi(ção|cao|��o))?/gi,
  /\bsess(ão|ao|�o)\s+[\w]+\.\s*\d{1,2}[:h]\d{2}\s*[-–]\s*\d{1,2}[:h]\d{2}\s*[-–]\s*/gi,
  /\b\d{1,2}[:h]\d{2}\s*[-–]\s*\d{1,2}[:h]\d{2}\s*[-–]\s*/g,
];
export function stripNoise(text: string) {
  let t = text;
  for (const re of NOISE) t = t.replace(re, " — ");
  t = t.replace(/(\s*—\s*)+/g, " — ");
  // rótulo de papel colado no fim do título ("… — Moderadores:", "… Coordenador:")
  t = t.replace(/[\s—–\-]*\b(moderador(es|as?)?|coordenador(es|as?)?|presidentes?|debatedor(es|as?)?|palestrantes?)\s*:?\s*$/i, "");
  t = t.replace(/\s{2,}/g, " ").replace(/\s+([.,;:])/g, "$1").replace(/^[\s—–\-·|:.]+|[\s—–\-·|:]+$/g, "").trim();
  return t || text.trim();
}

/** Simpósio satélite: tira o nome da empresa (só quando o contexto é de simpósio da indústria). */
export function hideCompany(text: string) {
  const sat = /simp(ó|o|�)sio s?a?t(é|e|�)lite|satellite symposium/i.test(text);
  let t = text;
  for (const [, re] of COMPANIES) {
    const r = new RegExp(re.source, "gi");
    const atStart = new RegExp(`^\\W*(${re.source})\\b`, "i").test(t.normalize("NFD").replace(/[̀-ͯ]/g, ""));
    if (sat || atStart) t = t.replace(r, "").replace(/^\W+/, "");
    if (atStart && !sat) t = `Simpósio satélite — ${t}`;
  }
  return t.replace(/\s{2,}/g, " ").replace(/\s+([.,;:])/g, "$1").replace(/—\s*—/g, "—").replace(/(sat[eé]lite)[.\s—-]+$/i, "$1").replace(/\s+—\s*$/, "").trim();
}

export function cleanTalk(text: string | null | undefined, vocab?: Map<string, number>) {
  if (!text) return text ?? null;
  return hideCompany(stripNoise(fixMojibake(text, vocab)));
}
