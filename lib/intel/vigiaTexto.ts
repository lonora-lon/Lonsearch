/** O que o Vigia de programações encontrou, em português (usado pelo robô e pela Sala de controle) */
export type Mudou = { t: "saiu" | "entrou" | "horario" | "texto" | "arquivo"; de?: string; para?: string; /** aula cujo horário mudou */ aula?: string };
export const frase = (m: Mudou): string => m.t === "saiu" ? `Saiu: ${m.de}` : m.t === "entrou" ? `Entrou: ${m.para}` : m.t === "horario" ? `Mudou o horário de “${m.aula}”: era ${m.de}, agora é ${m.para}` : m.t === "arquivo" ? `Arquivo novo na página: ${m.para}` : m.para ? `Era “${m.de}”, agora é “${m.para}”` : `Saiu da página: ${m.de}`;
