/** Escopo contratado: especialidades do CNES (CBO) e linhas de cada área. Usado pelas telas e pela porta de leitura do servidor
 *  (por isso fora de "use client"). As linhas repetem os ids de FAMILIES em components/lonora.ts; a auditoria confere. */
export const AREA_CBO: Record<string, Record<string, string>> = {
  vascular: { "225203": "Cirurgia vascular", "225115": "Angiologia", "225355": "Radiologia intervencionista" },
  cardiologia: { "225120": "Cardiologia", "225210": "Cirurgia cardiovascular" },
  urologia: { "225285": "Urologia" },
  ortopedia: { "225270": "Ortopedia e traumatologia", "225260": "Neurocirurgia" },
  oncologia: { "225121": "Oncologia clínica", "225290": "Cirurgia oncológica", "225330": "Radioterapia", "225255": "Mastologia" },
  endocrinologia: { "225155": "Endocrinologia" },
  hematologia: { "225185": "Hematologia" },
};
export const FAMILY_IDS: Record<string, string[]> = {
  vascular: ["aorta", "dap", "varizes", "acesso", "trombose", "venoso", "carotidas", "malformacoes", "embolizacao", "visceral", "trauma_vasc", "linfedema", "lipedema", "feridas", "diag_vasc"],
  cardiologia: ["coronaria", "valvas", "ritmo", "congenitas", "ic", "diag_cardio"],
  urologia: ["litiase", "prostata", "uroonco", "incontinencia", "andrologia", "reconstrucao"],
  ortopedia: ["quadril", "joelho", "coluna", "ombro", "esporte", "trauma_orto", "pe"],
};
