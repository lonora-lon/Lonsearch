/**
 * As três perguntas de quem abre uma tela (Thiago, 23/12/2026: "de onde vem a informação, o que é isso, o que eu faço com isso"):
 *  · o que é: a frase da capa;  · de onde vem e o que faço com isso: aqui, uma linha cada, no pé da capa (`pg` em `Capa`).
 * "Para que serve" descreve um uso da informação; nunca recomenda compra, patrocínio ou contato com uma pessoa.
 */
export const USO: Record<string, { de: string; para: string }> = {
  personal: { de: "SUS, cadastro de hospitais, compras públicas e programações de congresso", para: "Começar o dia sabendo para onde olhar primeiro" },
  briefing: { de: "SUS, planos de saúde, cadastro de hospitais e programações de congresso", para: "Abrir a reunião com os fatos do seu mercado" },
  alertas: { de: "Compras públicas, agendas dos congressos e SUS", para: "Saber o que surgiu sem procurar em cada portal" },
  descobertas: { de: "Seis bases públicas, cruzadas entre si", para: "Enxergar primeiro o que ninguém mostra junto" },
  boletim: { de: "Tudo o que a Lonora leu na semana", para: "Ficar em dia em dois minutos, toda segunda" },
  eventos: { de: "Programação publicada, cadastro de hospitais e SUS", para: "Chegar ao congresso sabendo quem fala do seu tema e onde atende" },
  perfis: { de: "Programações publicadas e cadastro de hospitais", para: "Conhecer a trajetória pública de quem ensina o seu tema" },
  temas: { de: "Títulos das aulas nas programações publicadas", para: "Ver o que os médicos discutem hoje e preparar o seu conteúdo" },
  hospitais: { de: "SUS, cadastro de hospitais, compras públicas e congressos", para: "Preparar uma visita em um minuto, com fato e fonte" },
  palco: { de: "Programações publicadas, cadastro de hospitais e SUS", para: "Saber em qual hospital já existe quem ensina o seu tema" },
  oportunidades: { de: "SUS, compras públicas e agendas dos congressos", para: "Montar a semana com os hospitais que se mexeram" },
  particular: { de: "Cadastro de hospitais e internações informadas ao Ministério da Saúde", para: "Enxergar o mercado que não aparece no SUS nem em edital" },
  mapa: { de: "SUS, cadastro de hospitais e compras públicas", para: "Dividir o território pelo tamanho real de cada estado" },
  leitura: { de: "SUS, congressos e publicações científicas", para: "Levar o retrato do mercado pronto para a reunião" },
  compras: { de: "Portal Nacional de Contratações Públicas", para: "Não perder prazo e conhecer o preço que o mercado público pratica" },
  ciencia: { de: "Publicações e estudos clínicos com centro no Brasil", para: "Acompanhar o que a ciência brasileira está testando" },
  pesquisadores: { de: "Publicações científicas e programações de congresso", para: "Conhecer quem pesquisa o tema e ainda não foi visto no palco" },
  regulacao: { de: "Anvisa, Conitec e comércio exterior", para: "Acompanhar registro, segurança e importação da categoria" },
  pergunte: { de: "Todas as programações que a Lonora já leu", para: "Tirar uma dúvida em segundos, sem procurar tela por tela" },
};
