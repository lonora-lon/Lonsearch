# Lonora — manual do projeto (o que vale HOJE)

> Reescrito na consolidação de 31/12/2026. Só o que vale agora; nada aqui foi substituído.
> O porquê de cada regra, na ordem em que nasceu, está em `docs/HISTORICO.md`. Regra nova entra AQUI, no tópico certo, substituindo a antiga (nunca empilhar exceção sobre exceção).

Lonora = inteligência para a indústria da saúde (dispositivos médicos primeiro), construída sobre o robô de congressos LonSearch. Dono: Thiago.
- Site: **https://lonora-dun.vercel.app** (Vercel `prj_wra3dBBtI5lsbsDhXZsmDpl3hUzR`, time `team_doS3Uv51BNGy78mNyuykZzkt`, região gru1). Repositório `lonora-lon/Lonsearch`, ramo `main`.
- Banco: Supabase `xaadhhcqkgwnbizclmqx` (LonBrain, **compartilhado** com outro sistema do Thiago; tabelas da Lonora têm prefixo `lo_` e `ls_`). Plano micro: 60 conexões. Teste pesado derruba o banco: no máximo 2 pedidos por vez.
- LonSearch antigo congelado: ramo `lonsearch-final` + projeto Vercel `lonsea` (o `ignoreCommand` pula build nele).
- Backup: `~/Downloads/Lonquar/Backup 2026-12-31/` (código, dados, documentação). Plano da mudança para infraestrutura paga: `Pacote pronto da Lonora - a fazer.pdf` na Lonquar.

---

## 1. Como trabalhar (sempre)

- **Publicar só por** `npx tsx --env-file=.env.local scripts/publicar.ts "o que muda"` (~50 min: tipos, regras, código, dados, contas, cópia de teste, telas, botões, desenho). Qualquer arquivo mudado durante a corrida aborta. `SO=1` só confere. A Vercel recusa versão sem o selo (`scripts/trava.ts`).
- **Achou um erro = cinco passos**: corrigir · procurar o mesmo erro em todas as áreas · trava no Guardião (`scripts/guardiao/regras.ts`) · lição em `lib/licoes.ts` (com o nome exato da trava; sem aspas no nome) · regra AQUI.
- **Número novo sem carimbo** trava a publicação (`scripts/guardiao/soltos.json`); aprovar com `APROVA=1` só depois de conferir que é detalhe de uma ficha.
- **Mudança grande de tela** (layout novo, tecnologia de mapa nova) só vai ao ar depois de o Thiago aprovar uma prévia (imagem ou cópia de teste).
- **Antes de publicar tela**: nenhum texto ou número passa da borda, se sobrepõe ou fica torto, de 320 a 1920 px. Item de grade/flex com texto comprido precisa de `min-width: 0`. O teste de desenho (`scripts/guardiao/desenho.ts`) cobre a Personal com uma linha e com todas as linhas no Brasil inteiro.
- **Classe CSS nova**: procurar antes o nome em `app/lonora.css` e `components/**/*.css` (ex.: `.pt` é das portas; cartões da Personal usam `.ct`).
- **Não mexer** em `worker/`, `lib/crawler/`, `.github/workflows/` nem desligar fonte sem o Thiago pedir. Nunca commitar `.env.local` nem `scripts/reset.ts`.
- **Prévia local**: `bash scripts/copia-teste.sh` (3111 cliente, 3112 dono). `LONORA_PREVIEW=1` só vale em localhost; `LONORA_PREVIEW_ROLE=dono`.
- **Ordem permanente**: a informação é mastigada (o usuário não quer aprender a ler a tela); passado, presente e futuro claros; pensar nos 30–35 usuários exigentes e na compradora exigente que leva o número à diretoria; tudo dentro da lei. A base de programações ainda é inicial: nunca mostrar a cobertura da base como se fosse dado do mercado.
- **Risco de terceiros antes de montar**: alguém citado (organizador, médico, hospital, empresa) pode reclamar?
- Responder ao Thiago sempre em português do Brasil e mandar o link do site ao terminar.

---

## 2. Regras de produto (não quebrar)

**Nada de nota de pessoa, nada de indicação**
- Sem nota, índice, ranking, posição, "top N", "líder de opinião", "melhor" ou inferência sobre médico (LGPD art. 20; Res. CFM 2.336/2023 art. 11, XIII). Médicos de A a Z; ordenar por contagem só como coluna de planilha.
- Congressos **neutros**: sem nota, índice, "estratégico", "onde estar", simulação de investimento nem indicação de patrocínio. Ordem por data. Aviso fixo `NeutralNote`. O cálculo interno também não tem nota (`congressIntel.ts` sem `score`/`pillars`).
- Hospital: a conta (`S.score`, de `useSignals` em `Lonora.tsx`) só ORDENA. Na tela vai o motivo em português (`motivo`) e o lugar pelo volume (`lugarDe`). Nunca "82 de 100", pontos ou "/100", nem em planilha ou papel. Crescimento e edital pesam conforme o porte (`porte` = raiz do volume; `REGRAS` em `lib/intel/regras.ts`, versão sobe quando a regra muda).
- Nunca "quando a equipe volta ao palco": quem volta é o congresso.

**Concorrência e terceiros**
- Nenhum concorrente sabe do outro: cliente só vê o que é dele; nunca a lista de clientes.
- Sem nome de fornecedor, patrocinador ou expositor na tela. O CNPJ do fornecedor fica só em `lo_purchase_results` (sem leitura pública).
- Participação de mercado (`my_share`, `MyShare`): só a própria empresa × "o resto", uma linha por vez, meses fechados (24), 3+ outras empresas e nenhuma com mais de 50% do resto, valores arredondados. CNPJs da empresa cadastrados pelo dono em Clientes. Participação por comprador: NÃO (revelaria concorrente em comprador pequeno).
- Quem mantém a Lonora não é citado em nada público (nem empresa, e-mail ou telefone). Contato = formulário do site e `/privacidade#pedido`. `LEGAL.mail` vazio até existir e-mail próprio.
- O nome do Thiago não aparece no site, páginas legais nem sistema: "A governança de dados da Lonora" (`GOV` em `lib/legal.ts`). Ele não é o encarregado; `LEGAL.dpo` só com ato formal.

**Não é CRM**
- Carteira, lista salva, produtos, decisões, etapas, relatórios guardados e exportação para CRM fora da tela. Interruptor `GUARDA_CLIENTE` em `lib/guarda.ts` (desligado; o servidor também recusa). A Lonora guarda só acesso: login, contrato, aceite dos termos e registro de acesso.
- **Acompanhar** (`components/acompanho.tsx`) vive só no navegador, até 40 itens, avisa no toque o que acontece.
- "Vou patrocinar" retirado (ramo `guardado-vou-patrocinar`; tabela `lo_patrocinios` sem uso).

**Só o congresso fala pelo congresso**
- A Lonora não gera documento sobre um congresso (sem dossiê, roteiro, book, PDF da ficha, exportação da programação). Toda ficha traz o aviso `cg-ind` e o site oficial. Cliente abre a programação no site de origem.
- Endereço de fonte é sempre o de quem publicou, nunca a nossa cópia (`store.ts` troca `/ls-programas/` pela origem).

**Nomes de pessoas**
- Nome de médico só na tela, nunca em planilha, papel ou PowerPoint do cliente (Ficha de visita impressa, Hospitais no palco, Pesquisadores fora dos palcos e Leitura do mercado levam quantidades; Palestrantes e ficha do médico só exportam para o dono). No site público, nome borrado e congresso sem nome próprio.
- Citou número de pessoas, mostra os nomes na mesma frase (`Nomes`, `Gente` em `components/Quem.tsx`): primeiro quem falou da linha, depois os outros, de A a Z.
- Exclusão/oposição: `ls_people.opt_out` (some de tudo; robô não regrava). Sem ficha: `admin_bloquear_nome`. Rótulo lido como nome fica escondido, nunca apagado.

**Linguagem**
- O marketing é inteligência e dados, nunca compra: nada de "janela de compra", "recompra", "está comprando". Rodapé "conteúdo informativo, não é recomendação comercial".
- **Nunca afirmar como o hospital compra** (compra direta, fora do portal, "compra por edital"): o dado aberto não mostra. "Com edital da linha" / "Sem edital localizado".
- **Nunca afirmar que o hospital parou**: "sem produção registrada no SUS no período" (pode ter mudado de unidade ou de quem paga).
- Nunca "recorte" na tela: o botão do topo é **Vendo** (linha · estados); no texto, o lugar por extenso (`noLugar`, `doLugar`, `emUF`, `deUF`, `oUF` em `lib/intel/themes.ts`). "Linha", não "família". "Preço típico", nunca "preço do meio".
- Todo número diz o que é ("+27 procedimentos", "14 aulas sobre aorta, com 12 médicos", "6 de 7 hospitais"). Crescimento sempre com período ("em um ano"). "Maioria" só acima da metade. Sinal de menos "−". Parte pequena = "menos de 0,1%" (`doBR`). Concordância: `dosP`, `oUF`, `minus`.
- Nunca "Carregando", "está demorando", botão de recarregar, "não encontrada", "0", "—", "Nenhum…" seco ou "Invalid Date". Vazio vira o fato seguinte (`Instead`, `Facts` em `components/Live.tsx`). Programação: "Aguardando programação" (futura), "Em pesquisa" (passada), "Buscando programação", "Em verificação" (`estadoBusca`).
- Vocabulário premium: inteligência, ativo, patrimônio, território, sinais, contas-chave. Nome de ferramenta de IA não aparece em lugar nenhum (`FERRAMENTA`); a origem chama "Pesquisa neural".
- Sem dinheiro como argumento de valor (nada de "quanto a Lonora te trouxe"); R$ só como dado de mercado.

**Fato · Projeção · Estimativa** (`components/Nature.tsx`): todo número com selo. Projeção só com método exposto (`projectOLS`, faixa de 95%), rotulada "projeção". Estimativa = piso (CIHA) ou categoria aproximada (NCM). Fontes diferentes nunca somadas (ANS nunca com SUS nem com CIHA).

**Prova do número** (`lib/intel/prova.ts`, `components/Prova.tsx`): fonte, período, conta e limite de cada número da capa. `RESP` = texto único de quem responde pelo quê. Não prometer que a responsabilidade é só da fonte.

---

## 3. Identidade visual

- Visual da casa: papel frio, vidro, azul-noite `--noite`/`--tinta`, uma letra só (Inter com tamanho óptico; Outfit só no logotipo), traço fino, muito respiro. Marca = `components/Brand.tsx` (`Brain`, `Marca`), cor `--marca` (= `--tinta`; branca no escuro).
- **Paleta única** (`PAL` em `components/insights.ts`, tokens `--p-*`): água #1FC8B0 (alta, atual) · azul piscina #1EA8E0 (dado, SUS, futuro) · roxinho #8B6CF0 (destaque, projeção, previsto, congressos) · laranjinha #F59A4A (edição anterior, atenção, preço). Alta = #0E9E8A, queda = #D9772B. Nada de vermelho/verde soltos (exceção: o "Conferido" do topo).
- **Cor do tempo** (`components/Tempo.tsx`, `<Tm>`/`<Base>`): edição passada = laranja (`tx-past`), programação atual = verde piscina (`tx-cur`, ganha o check). Tema nunca em laranja. Laranja e verde nunca na mesma conta. Pelo ano, só é passado o ano anterior ao atual; ano atual ou futuro nunca fica laranja (passado deste ano só com "edição passada" escrito).
- **Três sinais** (`components/Selo.tsx`): diamante = cruzamento de 2+ bases (com o nome das bases) · check = fonte oficial · brilho = novo desde a última visita. Nunca ao lado do nome de uma pessoa. Sem coroa, estrela ou medalha.
- **Botões e escolhas**: ação = pílula roxinho → piscina com linha fina e texto roxo; opção escolhida, abas e portas no mesmo tom. Sem sublinhado, sem traço preto grosso, sem moldura azul do navegador. "Para que serve" roxo com diamante; "De onde vem" verde-piscina com check (`Uso`).
- **Nada de anos 2000**: sem esmaecido branco na borda de lista que rola (`mask-image` proibido), sem 3D datado, sem ícone de desenho animado. Popup só com `Sheet`/`Menu` de `components/Pop.tsx` (portal no body).
- **Caixa escura** (capa de toda página, Radar, capa da Personal de área): o mesmo fundo dos cartões da Personal, `--caixa-noite` (degradê azul #13244d → #091430, luz roxinha no canto e azul embaixo em porcentagem da caixa, fio de luz no topo) + `--caixa-borda`. Nunca `--noite` chapado numa caixa: no celular fica preto. `--noite` é só para a casa (login, metade escura da tela inicial).
- **Uma ênfase por linha** (público é empresa, não escola): o destaque é só a cor, no mesmo tamanho e peso da frase (`tx-past`/`tx-cur` e `b` da capa herdam o peso; regras no fim da seção folha de `app/lonora.css`); degradê (`em.gc`) nunca divide a linha com outra cor; um ícone por título; na capa, só o primeiro destaque tem cor.
- Letra mínima 12 px; rótulo em frase normal, nunca caixa alta espaçada; pesos 400/500/560/600.
- **Estilos da casa num arquivo só** (`app/lonora.css`, importado em `app/layout.tsx`; consolidação de 31/12/2026): seções na ordem das antigas camadas (globals → fino → padrao → folha → fampicker → topo → sutil, marcadas com ══). A junção foi provada sem mudança visual (48.631 elementos idênticos em 3 larguras). **Regra nova entra na regra que já existe** (procurar o seletor antes); nunca criar camada por cima nem repetir o seletor só para mudar um valor. Tokens no `:root` do começo. Telas com estilo próprio carregado junto (`personal.css`, `congressos.css`, `home.css`, `system.css`…) continuam em arquivos próprios. As travas leem cada seção por `secao()` em regras.ts. O Guardião conta os seletores repetidos no mesmo contexto: eram 405 depois da junção e o número não pode subir (ajuste que repete seletor trava a publicação; quando baixar, baixar o teto junto).
- **A folha**: toda página começa com `Head` (título, ações, Vendo) e `Capa` (`components/Folha.tsx`: resposta em uma frase no azul-noite + até 4 fatos). Embaixo, papel contínuo: nunca caixa dentro de caixa. `.page` é contêiner de tamanho. Página longa: `Partes` (até 5 portas) e `Guia` (atalhos que seguem a rolagem).
- **Três perguntas** em toda tela: o que é (a capa), de onde vem e para que serve (`lib/intel/uso.ts`; tela nova entra em `USO`).
- Escolha que muda algo longe na tela leva até a resposta, com faixa "Você está vendo …" e volta.
- Tela sem fileira de abas começa o título na mesma altura das telas com abas (`.sys-top + .page:not(.ps)`).
- Celular: pílulas, anos e abas quebram em linhas (nada rola para o lado escondendo a opção escolhida); até 860 px o calendário é lista; os botões do topo da Personal em duas colunas iguais. Até 640 px os cartões da Personal são uma coluna, com qualquer quantidade; listas em porções de 24 (`useMore`), longas em 80 (`components/More.tsx`).

---

## 4. Arquitetura

- **Next.js 15 / React 19**. Telas carregadas sob demanda por `T()` em `components/App.tsx` (guarda a tela baixada; `PRONTAS` baixa as outras em segundo plano 2,5 s depois). Tela nova entra ali, nunca com import direto. Trocar de página abre no topo.
- **Telas da Lonora**: núcleo compartilhado em `components/pages/Lonora.tsx` (Head, Wait, Coverage, useUfScope/UfSelect, LineChart, ShareRing, When, Base, useSignals, useCI, useInsights, InsightRow, projectOLS, Pulse, EdBadge, hospFacts, motivo, MyShare, Onboarding, BuyLine…) e as páginas em arquivos próprios: `LoHospitais` (Hospitais, Ficha de visita, Oportunidades), `LoCompras`, `LoTerritorio`, `LoResumo` (Briefing, Visão, Método, Boletim), `LoNovidades` (O que mudou, Descobertas, Salvos), `LoCiencia`. Páginas importam do núcleo; o núcleo nunca importa das páginas. As travas do Guardião leem tudo junto (`lonoraTodo` em regras.ts).
- **Entrada** (`middleware.ts`, `lib/auth.ts`): conferência do login com prazo de 5 s, válida 10 min. Sem resposta do gateway, a PÁGINA abre se o token está na validade; `/api/*` é sempre estrito. Contra CSRF: POST em `/api` só do próprio site. Cabeçalhos de segurança em `next.config.mjs`.
- **Leitura só pelo servidor**: navegador → `/api/dados/<tabela>` → Supabase. A chave do dia (HMAC de `ls_private.read_key`) nunca chega ao navegador; só dono, robô e o servidor da Vercel (OIDC) a recebem. A rota tem lista de tabelas (`T`, com `por` e tempo de cache), confere o login (`whoIs`) e a trava do plano (área/linha/estado do contrato; 403 fora). Tabela nova → `T`; escopo em `lib/intel/escopo.ts`. Cada pedido leva a janela de tempo (`x-janela`); correção que precisa aparecer já: subir `V` em `lib/cofre.ts`. Leitura comprimida (`x-gz: 1`).
- **Leitura em páginas** (`readAll`): sempre ordem fixa por chave (`ORDER` em `lib/supa.ts`); nunca `.limit(N)`/`.range(0, 9999)` para ler tudo; `.in()` em lotes de 80.
- **Carga** (`loadLonoraRaw` em `components/lonora.ts`): núcleo primeiro (hospitais, produção, vínculos, leituras dos motores em 2 pedidos), depois a segunda leva (`faseB`), nunca as duas juntas. Tela que usa a segunda leva espera `lo.done`. Base que não respondeu vai em `lo.miss` e é pedida de novo por trás; nunca vira zero. Autores das publicações só na tela que usa (`useObras`). Contas pesadas guardadas por `lib/intel/lembra.ts`.
- **Abre na hora** (`components/Abrindo.tsx`, `Progresso`): a página já no formato, contando o que chegou. `lib/cofre.ts` guarda a última leitura no navegador (IndexedDB, por pessoa, 3 dias, apagada ao sair). Caiu o sinal, espera e continua (`respira`).
- **Sem tempo real**: a publicação `supabase_realtime` não tem mais as `ls_*` (nenhuma tela assinava). `store.ts` pergunta ao servidor a cada 20 s (5 s com robô rodando).
- **Escrita só pelo gateway** `ls-gateway` (Edge Function, service role; código em `supabase/functions/ls-gateway/`, importa arquivos do repositório por commit fixo: mudou o gateway → publicar apontando para o commit novo). Aceita `secret` (`ls_private.secret`, local via `LS_SECRET`) ou token assinado (login: `client` com u/o, `staff`, `user` = dono; `crawl` do pg_cron). Freio de senha: 8/15 min por IP e por e-mail; senha mestra 30/15 min. Cópias no gateway que precisam acompanhar o repositório: `lib/intel/itens-fora.json`, `lib/intel/daTela.ts`.
- **Empresa cliente**: função `lonora-empresa`, rota `/api/empresa`; a empresa vem sempre do token. Contrato (linhas, estados, acessos, data final) em Clientes; `lib/quem.ts` (`whoIs`, `linhasDe`) é a trava do servidor. Cliente de uma especialidade só entra direto nela (`Direto`).
- **Dono × cliente**: Sala de controle, clientes, buscas, fontes, nomes, acervo e radar só para o dono; cliente que digita o endereço cai em Novidades.
- **Sala de controle** (`components/pages/System.tsx`, `/api/admin/system` → `lo_system_status()`): resumo guardado 60 s por sessão de dono e lido a cada minuto. Sem código interno (M01…) na tela. Contagem regressiva só para relógio exato (pg_cron).
- **Funções** novas entram em `lib/funcoes.ts`. Legal: `lonora-conformidade`, `/privacidade`, `/termos`, `/seguranca`, `/api/titular` (15 dias). Dados da empresa em `lib/legal.ts` (razão social e CNPJ antes da abertura comercial).
- **Só a vascular está ligada** (`lib/intel/ativas.json` → `ATIVAS`). As outras seis estão em `copia_areas` (banco) e no backup; para religar: id em `ativas.json`, `insert … select` de `copia_areas`, reativar os crons `lonora_<área>_*`.

---

## 5. Dados e motores (worker, sem IA)

Motores em `worker/motores.py` e `worker/motores_ext.py` (GitHub Actions `motores.yml`; commit com `[motores: x y]` roda só os listados). Execuções em `lo_motor_runs` (status ok · parcial · erro decidido em `Motor.finish`; leitura incompleta nunca é "ok"), barrados em `lo_quarantine`. Daqui (Claude) só OpenAlex/PubMed/SIGTAP web respondem; DATASUS/PNCP/CNES só do GitHub/Vercel (o espelho DigitalOcean do DATASUS, `DATASUS_MIRROR=1`, funciona daqui).
- **SIGTAP** → `lo_procedures` (um código = uma linha; `rule` "revisado" não é sobrescrita). Linhas novas = lista explícita de códigos em `worker/familias_codigos.py`.
- **SIH/RD** → `lo_sus_production` (hospital × mês × procedimento). **SIA/PA** → `lo_amb_production` (linhas só de ambulatório: acesso, diag_cardio, diag_vasc; tela `components/Ambulatorio.tsx` diz "nos N estados já lidos").
- **CNES** → `lo_establishments`, `lo_capacity`, `lo_staff` (só nome + CBO + estabelecimento; nunca CPF/CNS/CRM), `lo_payer_flags`. Arquivo de UF que falhou nunca apaga coluna conhecida.
- **PNCP** → `lo_purchases` (id `linha:controle`), preço homologado por item em `prices` (fornecedor descartado), `lo_purchase_results`, `lo_purchase_docs`. "Não respondeu" ≠ "sem item". Datas do PNCP = horário de Brasília sem fuso (`brt()`).
- **ANS D-TISS** → `lo_ans_production` (só 12 meses fechados terminando 3 meses antes do último publicado, com os 27 estados; senão a lente fica escondida), `lo_ans_benef`. **CIHA** → `lo_ciha_production` (piso; abaixo de 5 = "menos de 5", particular e planos não se separam).
- **OpenAlex/PubMed** → `lo_works`. **ClinicalTrials.gov** → `lo_trials` (sem patrocinador). **Anvisa** → `lo_devices` (sem leitura pública), `lo_device_counts`, `lo_techvig`, `lo_conitec`. **Comex** → `lo_comex`. **BrasilAPI** → `lo_mantenedoras` (sócios descartados). ReBEC dá 403: não contornar.
- **Agregados** `lo_refresh_aggregates` (tabelas `lo_r_*`, entre elas `lo_r_hospital` = linha × hospital com q12/qprev) recalcula, confere e desfaz sozinha se o dado vier estranho; liberar mudança grande verdadeira: `insert into ls_private values ('guardiao_liberar', now()::text) on conflict (k) do update set v = excluded.v`. Cron `lonora_vigia` fecha execução travada.
- **Sinais** (`scripts/sinais.ts`) calculados com as mesmas funções das telas; memória em `lo_signals`, `lo_pulse`, `lo_digests` (só data de nascimento e valor anterior; a tela calcula ao vivo). `BASE=1` refaz a base sem marcar novo; `REFAZ=1` reescreve o Boletim.
- **Linhas**: 34 (vascular 15, cardiologia 6, urologia 6, ortopedia 7), mesmos ids no worker, `components/lonora.ts` e gateway (`FAM_AREA`). Com 2+ linhas escolhidas: contagem distinta (hospital por CNES, edital por controle, obra por W, estudo por NCT), sem memória de sinais, ANS fora da soma, participação e portfólio só com uma linha.

---

## 6. Robô de congressos (LonSearch, sem IA)

- Congressos médicos do **Brasil**, desde 01/01/2021, só da área do motor, só congressos (congresso, simpósio, encontro, jornada, fórum, summit, meeting; fora cursos, workshops, aulas, lives, ligas, campanhas). Sem viés comercial: tudo entra por fonte aberta; não semear site à mão.
- **Robots.txt**: todo coletor respeita (`get` em `lib/crawler/http.ts` → `allowedByRobots`); o que o site fecha, a Lonora não lê. A pasta `ls-programas` (cópias de trabalho) é **fechada**: só dono e robôs, por endereço de 5 minutos (`file_url` no gateway, `/api/arquivo`); nunca voltar a deixá-la pública.
- Fluxo `lib/crawler/run.ts → crawl()`: coleta (Sympla, agendas WordPress, agendas de sociedades, AMB, Google Notícias, bip, DIREVE, sentinela de domínio) → filtro → deduplicação → site oficial → verificação → vizinhança → programação (`program.ts`) → palestrantes. Investigação de programação sem IA em `lib/crawler/hunt/` (Internet Archive, Common Crawl, busca web só com chave Brave em `ls_private`). Navegador (`worker/browser-robot.ts`) não contorna CAPTCHA.
- **Cada edição só mostra o que é dela** (S0): programação precisa de prova da edição (`lib/intel/edicao.ts`: ano na fonte, aulas dentro dos dias, link da edição, é programação e não curso/anais, não está em outro congresso, toda aula com link). A porta `lib/crawler/porta.ts` e os gatilhos do banco (`ls_prova_edicao`, `ls_outro_evento`, `porta_*`) aplicam a mesma regra: mudou um, muda o outro. Barrado vai para "Barradas na entrada". Congresso futuro sem programação própria não tem aula, palestrante nem número; a edição anterior aparece só como outro congresso, em laranja, com o ano (`CI.ant`, bloco "Na edição de AAAA, quem falou da linha").
- **Situação da programação** num lugar só (`lib/intel/estadoProg.ts`): decide a AULA gravada (20+ = programação lida). Nunca afirmar que um congresso não publicou.
- **Quem é quem** (`lib/crawler/quemE.ts`, `mesmoNome` = `ls_mesmo_nome` no banco): toda aula guarda `source_name`; o nome inteiro tem de caber, na ordem, com o mesmo Júnior/Filho/Neto. Na dúvida, ficha separada. União de grafias só com segunda prova (`provaNome.ts`). `ls_v_apps` só entrega `nome_ok`.
- **Programações conferidas pela equipe** chegam pelo Claude: arquivo ou link → padronizar → resumo com dúvidas → gravar só depois do ok, com o link de quem publicou em cada aula (`scripts/importar-conferida.ts`, `DRY=1` antes). `raw.manual_program` impede o robô de trocar; o Vigia (`worker/vigia.ts`) avisa mudança e nunca troca sozinho. Remontagem feita por IA não entra.

---

## 7. Regras de cálculo (uma conta, um lugar)

- **Livro dos números** (`components/livro.ts`): volume, participação, variação, aulas, fatia do tema, quem falou, congressos lidos, editais. Número que aparece em duas telas nasce ali e leva `carimbo(...)` (em `<span>`/`<b>`, nunca `<i>`). Arredondar só com `lib/intel/conta.ts`. A mesma frase com número diferente em duas telas é erro.
- **Variação** só por `variacao` (`lib/intel/firme.ts`): dentro da oscilação normal = 0 ("estável"); sem base = null. Base anterior mínima 30 (`MIN_PREV`). Mês vazio (`mesesVazios`) só é buraco se muito abaixo dos dois lados e da média; estado com mês ausente fica fora da comparação, e a frase diz de quem é (`soDe`, `semQuem`). Comparação de 12 meses só com 24 meses carregados. Crescimento nacional só com estados de 24 meses completos.
- **Aula** = `lessons()` / preparo único em `lib/intel/falas.ts` (título limpo, repetidas unidas). Mesa e moderação não são aula; o que não é aula (`lib/intel/naoAula.ts`) não conta. "14 médicos em 2 aulas" por `aulasCom`. Palestra × linha = `talkOf()` (título manda). Aneurisma nem sempre é aorta.
- **Temas** (`THEMES`, `TEMA_LINHA`, `temasDe`): uma medida só (todos os anos ou o ano escolhido); fatia por ano sempre com os dois percentuais e a base de cada ano, nunca "subiu/caiu"; tendência só com 3+ congressos lidos nos dois anos; menos de 300 aulas = "Base pequena"; estado só com 3+ programações.
- **Hospitais**: sempre do maior para o menor volume (`porVolume`); nome por `nomeHosp`; nomes sem acento por `lib/intel/acentos.ts`.
- **Editais**: edital aberto = `isBid` (prazo correndo, sem credenciamento; com hora fecha na hora). Republicado conta uma vez (`semRepub`, `sumItems`). Valor = só itens da linha (`itemsValue`). Peneira única `lib/intel/itens-fora.json` + `daTela` (cópia no gateway). Item descrito por `itemClaro`. Lançado já encerrado não é novidade.
- **Preço** (`precoDoLugar` em `components/precoLugar.ts`, conta única de tela, capa e planilha): um voto por edital, 3+ editais comparáveis, mínimo R$ 5, por unidade (`porEmbalagem`), grupo largo (`wide`) sem número; homologado a mais de 10× do estimado fica fora e em laranja. Lugar sem 3 editais → Brasil inteiro com aviso antes do número.
- **Ata**: vigência ESTIMADA = resultado + 1 ano (Lei 14.133, art. 84).
- **Planilha** (`exportCsv` em `components/csv.ts`): `ctx` obrigatório (linha, lugar, período, fonte, atenção); exportar segue a aba aberta (Compras: editais, preços, atas, série mensal do Ritmo).

---

## 8. Telas (menu em `components/menu.tsx`)

Personal · Novidades · Congressos · Palestrantes · Temas · Hospitais · Território · Compras públicas · Ciência e regulação · Minha empresa (cliente) ou Sala de controle (dono). Endereço antigo sempre abre. "Pergunte à base" mora na busca do topo e na Personal.
- **Personal** (`Personal.tsx`, `PersonalTopo.tsx` + `topo.css`): faixa "O seu mercado" (`FamPicker`, janela "O seu mercado na Lonora") → No palco → O seu mercado hoje (cartões) → O que só a Lonora junta (de onde veio a variação, Começou e manteve, Duas linhas no mesmo hospital — as duas de maior volume no lugar, em todos os hospitais, por `lo_r_hospital`; os dois últimos abrem a lista inteira) → andares na ordem do trabalho (`ANDARES` em `lib/intel/ordemPerfil.ts`); edital fechando em até 7 dias põe "Agora" à frente de tudo. Áreas sem linha de dispositivo usam `PersonalArea.tsx`.
- **Congressos** (`Congressos.tsx`): linha do ano + ficha; quem falou da linha uma pessoa por linha (diamante no título, nunca no nome); já realizados desde 2021; comparação até 3 com "Usar como referência" (primeira coluna; nada guardado; nunca "contratado").
- **Hospitais**: abre em "Hospitais no palco" (`Palco.tsx`); ficha em Partes (Quem fala · O que faz · O que tem · O que está aberto); Ficha de visita imprimível sem nomes.
- **Território** (`LoTerritorio.tsx`, `BrazilMap.tsx`): mapa SVG claro com a lista de estados ao lado (versão da manhã de 30/12). As versões 3D e em painel foram reprovadas e apagadas.
- **Compras públicas** (`LoCompras.tsx`): Editais por prazo · Preços · Atas a vencer · Ritmo. Aviso de edital em qualquer tela abre o próprio edital (`nav.go("compras", b.id)` → bloco `cp-foco`).
- **Pergunte à base** (`Pergunte.tsx`, `lib/intel/pergunta.ts`, sem IA): resposta em uma frase com os números do Livro, "Entendi assim", condição pedida e não cruzada avisada (`fora`); crescimento não cruzado vem logo abaixo (`pa-cresc`). Não entendeu, diz. Médico A a Z, congresso por data; "melhor médico"/"onde patrocinar" recebe os fatos e o aviso. Procedimento vira linha (`SIN` em `pergunta.ts`: angioplastia e stent → arterial periférica, endoprótese → aorta, termoablação → varizes…); "quanto faz" é volume; "qual estado mais faz" abre pelo estado; "qual hospital mais cresceu" responde por quem mais ganhou em um ano; palavra desconhecida não apaga um pedido claro; verbo e nome de área não são nome. Casos do teste das 30 personas ficam no Guardião.
- **Novidades**: O que mudou (abre nos estados da pessoa, agrupado) · Boletim da semana · Sinais de mercado · Resumo para a diretoria (os mesmos 6 maiores hospitais da Personal).
- **Leitura do mercado** (`#/<área>/leitura`, `lib/intel/leitura.ts`): fala do mercado, congresso só somado; tela, PowerPoint e Excel com os mesmos textos e fonte no pé.
- **Avaliação do Osvaldo (31/12/2026)**: No palco acende só o que a pessoa toca (frase da ligação + botão abrir), número grande com o universo por extenso; curva de 24 meses com meses e valor do ponto; régua de editais com faixas fixas (`lib/intel/prazos.ts`), faixa tocada abre Compras em `prazo:N`; sinal de edital abre o edital; ficha de visita abre por "Quem compra"; trabalho "Licitações e distribuição"; Resumo abre com três fatos (fato · evidência · pede atenção); Pergunte cruza "cresceu E tem edital" e oferece categorias para termo amplo. Vendas da própria empresa por órgão: NÃO (decisão do Thiago).
- **A Lonora viva (1/1/2027)**: o banco grava o histórico de cada edital em `lo_purchase_changes` (gatilho `lo_purchase_diff` em `lo_purchases`: prazo, abertura, cancelamento/suspensão, quantidade e unidade do mesmo item, resultado por item; item que entra ou sai da lista não conta; erro no histórico nunca impede o robô). Tela: `components/Mudou.tsx` — ficha do edital com publicado pela fonte · encontrado pela Lonora · última conferência (`updated_at`) e o antes → agora; a última mudança dos últimos 7 dias acima do edital; "Portal de compras conferido…" com a falha dita ("parte dos órgãos não respondeu"). Personal abre com `Desde` (Desde sua última visita · Vence hoje · Você está em dia até); a última visita fica só no navegador. O pulso só aparece quando houve mudança. Compras lidas duas vezes por dia (8h30 e 14h30 de Brasília, `motores.yml`); edital aberto que fecha em até 10 dias é relido em toda leitura (`dez` em `worker/motores.py`), os outros uma vez por semana.
- Busca rápida ⌘K (`QuickSearch.tsx`, `lib/intel/busca.ts`: tela nenhuma compara texto por conta própria).

---

## 9. Guardião (quatro portas)

1. `scripts/guardiao/regras.ts` (roda no build; casos reais, relações, leitura do código) · 2. agregados no banco (`supabase/guardiao/*.sql`) · 3. `scripts/prova.ts` (refaz as contas sem o Livro) · 4. `scripts/guardiao/telas.ts`, botões e `desenho.ts` (21+ telas, 10 larguras). Mais: `scripts/auditoria.ts --dados` (D11–D34, S0 para edição errada, nome errado, ferramenta de IA; D34 confere que a regra de nome do banco e a do código dão a mesma resposta em cada aula), `scripts/links.ts`, `scripts/guardiao/ligacao.ts` (acerto médico × hospital). Resultados em `lo_motor_runs` ("Guardião · …") e na Sala de controle; lições em `lib/licoes.ts`.

---

## 10. Site público `/conheca`

- Arquivo próprio `public/conheca/index.html` (sem React). Capa, rodapé, sete etapas, fecho com as luzes, fotos da equipe e `#plataforma` (interface em HTML com profundidade, menu da esquerda parado) não mudam sem o Thiago pedir.
- Números = foto da base com data (mudou um, mudam todos e a data; o Guardião compara). Congresso sem nome próprio, médico borrado, "Imagens e telas ilustrativas". Curadoria humana: pessoas pesquisam e conferem; a IA ajuda a localizar programações; números e conclusões por regra fixa. Nunca prometer tamanho de equipe.
- Convites: Raio-X por e-mail (2 dias úteis) e Demonstração ao vivo (`lonora-leads` → `lo_leads`, aparecem em Clientes). Filme retirado; outro só com amostra aprovada.
- Dois degradês de título (escuro: branco → lilás → azul; claro: roxo → azul → verde), só em parte de alguns títulos. Respeita `prefers-reduced-motion`.

---

## 11. Pendente

- **Pacote pronto** (dados prontos por linha, cálculo pesado fora do navegador, publicação de teste fora do banco real): na mudança para Supabase/Vercel/GitHub pagos ou antes do primeiro cliente pagante, o que vier primeiro.
- **Antes do primeiro cliente**: entrada em duas etapas (no gateway), alertas por e-mail, cópia de segurança e plano pago do banco, dados legais, encarregado, revisão do advogado, suporte. Limpeza dos prazos da privacidade ligada em 1/1/2027: `lo_retencao()` todo dia às 5h20 de Brasília (cron `lonora_retencao`: acesso 6 meses, tentativas de entrada 30 dias, contatos 24 meses, pedidos de titular 5 anos).
- Repositório ainda público: o Thiago fecha nas configurações do GitHub (depois, conferir os minutos dos robôs).
- Fase C (médicos fora do SUS, redes, CFM etc.) só com parecer jurídico.
