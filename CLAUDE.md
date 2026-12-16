# Lonora (ex-LonSearch/Patmos) — contexto do projeto

> **Desde 09/12/2026 o produto se chama Lonora** (inteligência para a indústria de dispositivos médicos), construído sobre o LonSearch.
> Endereço: **https://lonora-dun.vercel.app** (projeto Vercel `lonora`, `prj_wra3dBBtI5lsbsDhXZsmDpl3hUzR`; lonora.vercel.app é de terceiros).
> LonSearch congelado: ramo `lonsearch-final` + projeto `lonsea` (o `ignoreCommand` do vercel.json pula builds quando a URL de produção é lonsea.vercel.app).

## Lonora (dez/2026)
- **Regras (Thiago):** sem nota/ranking de médico (só fatos, A–Z; nota só de instituição e evento); **nenhum concorrente sabe do outro** — empresa cliente só vê os próprios salvos, nunca a lista de clientes; compras públicas **sem nome de fornecedor na tela** (o CNPJ do fornecedor fica só em `lo_purchase_results`, sem leitura pública, para a participação da própria empresa); nada de patrocinadores/concorrentes na tela.
- **Famílias de produto** (mesmos ids no worker e em `components/lonora.ts`): vascular = aorta, dap, varizes · cardiologia = coronaria, valvas, ritmo · urologia = litiase, prostata · ortopedia = quadril, joelho, coluna. Oncologia/endocrino/hemato sem família (produto é remédio). Seletor "Família de produto" no menu (localStorage).
- **Motores de dados** (`worker/motores.py`, Python, GitHub Actions `motores.yml`: segunda 03:00 BRT tudo; diário 08:30 BRT só PNCP; commit com `[motores]` roda na hora): M01 SIGTAP (FTP ftp2.datasus) → `lo_procedures` (um código = uma família; `rule` começando com "revisado" não é sobrescrita); M02 SIH/RD (FTP DATASUS, `pyreaddbc`) → `lo_sus_production` (hospital × mês de processamento × procedimento; relê tudo se a taxonomia mudar — hash em `notes.codigos`); M03 CNES (apidadosabertos.saude.gov.br + IBGE) → `lo_establishments`; M05 PNCP (api/search + itens) → `lo_purchases` (id `familia:controle`); M09 OpenAlex → `lo_works` (id `familia:W…`). Execuções em `lo_motor_runs`, barrados em `lo_quarantine`. Daqui (Claude) só OpenAlex/PubMed/SIGTAP web respondem; DATASUS/PNCP/CNES só do GitHub/Vercel.
- **M04 Capacidade e especialistas** (`m04_capacidade`): arquivos mensais do CNES por UF (HB habilitações, EQ equipamentos, LT leitos, PF profissionais) do FTP do DATASUS; se falhar, do espelho público `datasus-ftp-mirror.nyc3.cdn.digitaloceanspaces.com` (mesmos arquivos; `DATASUS_MIRROR=1` usa o espelho primeiro — é o que funciona daqui). → `lo_capacity` (cnes, habs, equip, beds) e `lo_staff` (cnes, pkey = hash do CNS, nome, CBO, sus, person_id, match, opt_out). Do PF só nome + CBO + estabelecimento (o que o CNES mostra em público); nunca CPF/CNS/CRM. CBOs por área em `CBO_AREA` (worker) = `AREA_CBO` (lonora.ts). **Palestrante ↔ CNES** (`match_people`, sem IA): nome idêntico, ou nome contido na ordem com mesmo 1º nome e sobrenome final, mesma área (CBO × áreas dos congressos, view `lo_v_person_areas`), candidato único no país, sobrenome comum só se for o último do cadastro e nunca em nome de 2 palavras; opt_out → `lo_staff.opt_out=true` e sem ligação. View `lo_v_staff_count`.
- **M05** agora guarda preço homologado por item (`/itens/{n}/resultados`: só valor unitário, quantidade e data; fornecedor descartado) em `lo_purchases.prices`, `result_at` e `valid_until` (ata de registro de preços = +1 ano, Lei 14.133 art. 84 → "recompra prevista").
- **M10 Estudos clínicos** (ClinicalTrials.gov v2, `query.locn=Brazil`, desde 2015) → `lo_trials` (sem patrocinador: o campo nem é pedido). Centro ↔ hospital no navegador (mesma cidade + palavra distintiva).
- **Lonora detectou** (`components/insights.ts`, regras fixas, sem IA): janela (edital aberto em hospital com volume), recompra (ata vencendo), movimento (hospital em alta × compra), lacuna (habilitado e equipado mas produz pouco; estado com volume e sem palco científico), conexão (especialistas do hospital que palestram sobre a família; estudo ativo; alcance de congresso = volume SUS dos hospitais onde os palestrantes atuam — nota de EVENTO), preço (mediana homologada) e tema × SUS. Telas: hero de cruzamento no Radar, **Descobertas** (`descobertas`), **Mapa do Brasil** (`mapa`, 7 camadas), "O que a Lonora cruzou aqui" + capacidade + especialistas (A–Z) + estudos no hospital, painel de preços e recompras em Compras, estudos em Ciência, "Onde atua (CNES)" nos perfis (`PersonHospitals`).
- **Identidade e linguagem (Thiago, 09/12/2026):** volta ao visual LonSearch (cinza-gelo, vidro, preto, traço fino); marca = cérebro em linha (`components/Brand.tsx`, `Brain`; `Prism` é apelido); gráficos em linha finíssima (`LineChart`, `Pulse` em Lonora.tsx); tela inicial e login em painel duplo claro + grafite (`Showcase` em Home.tsx). Sinal = número-chave + uma frase + fontes; texto longo só em "Evidência" (sob demanda). Vocabulário premium: inteligência, ativo, patrimônio, território, sinais, contas-chave. **O marketing é inteligência e dados, nunca compra**: nada de "janela de compra", "recompra", "está comprando"; rodapé "conteúdo informativo, não é recomendação comercial". Módulos para médicos: só depois (Thiago).
- **Inteligência de congressos** (`components/congressIntel.ts`): índice do EVENTO por família (porte 25, aderência ao tema 30, alcance no mercado 30 = volume SUS dos hospitais onde atuam os palestrantes, território 15), base = esta grade ou a última da mesma marca (`sameSeries`). Tela **Congressos estratégicos** (`eventos`): ranking, ficha com "Por que estar neste congresso" (cruzamentos SUS/CNES/PNCP/estudos), simulação de investimento (só aritmética sobre o valor digitado, não gravado), rede da grade (palestrante → hospital → mercado → outros palcos, A–Z) e comparador de até 3. Hospital mostra "Palcos dos especialistas desta conta"; perfil do palestrante mostra o hospital com fatos (`LoCtx`). Menu em dois pilares iguais: Inteligência de mercado | Inteligência de congressos (Thiago: congresso mais forte SEM rebaixar o resto).
- **Sistema vivo:** `scripts/sinais.ts` (Actions, depois dos motores; local com LS_SECRET; `PURGE=1` quando a regra muda) recalcula os sinais com as MESMAS funções das telas (`loadLonoraRaw` + `deriveLonora` puros em lonora.ts) e grava memória em `lo_signals` (ativo/encerrado, first_seen, k_prev), `lo_pulse` (foto diária → "+N na semana") e `lo_digests` (Boletim semanal numerado, congela na 1ª execução da semana). Telas leem a memória (sem memória, calculam na hora). Radar abre com "Desde a sua última visita" (localStorage por área/família) e batimento "Atualizada há X". Teto de sinais por tipo (`CAP` em insights.ts).
- **Projeções:** só com método exposto (`projectOLS`: mínimos quadrados, faixa de 95% = ±1,96 × erro padrão), sempre rotuladas "projeção". Maioria do conteúdo = fatos com fonte e data. Termos e limites de responsabilidade em `/privacidade`; rodapé legal em todo `Src`. Mapa do Território = contornos IBGE em `lib/intel/brMap.ts` (gerado, não editar).
- **Views** `lo_v_hospital` (q12, qprev, endo12, open12 por família) e `lo_v_month` — `security_invoker`. Comparação de 12 meses só quando há 24 meses carregados (`lo.full`).
- **Telas** (`components/pages/Lonora.tsx`): Radar (5 perguntas do MVP), Oportunidades (nota 0–100 da instituição: volume 40, crescimento 20, compra pública 25, agenda científica no estado 15, com o fato de cada ponto), Hospitais (mestre-detalhe, série mensal, compras pelo CNPJ/mantenedora), Compras públicas, Ciência, Motores (mapa vivo com dados reais + taxonomia), Salvos (cliente), Clientes e acessos (dono, `components/pages/Clients.tsx`).
- **Acesso:** `lo_orgs`, `lo_users` (senha PBKDF2 150k), `lo_saved`, `lo_login_attempts` — só service role. Gateway v15+: login com e-mail (token `client` com u/o ou `staff`) ou senha mestra (token `user` = dono); `verify` devolve papel; cliente só faz `read_key`, `me`, `change_password`, `saved_*`; `admin_*` só dono; freio de senha no gateway (8/15 min por IP e por e-mail; senha mestra 30/15 min global). `/api/me`, `/api/saved`, `/api/clients`; `/api/run` e `/api/admin` exigem papel dono. `components/me.tsx` (MeProvider, SaveBtn).
- **Leitura do banco:** RLS só com cabeçalho `x-ls-read` = HMAC-SHA256(ls_private.read_key, AAAAMMDD UTC) — vale hoje e ontem (`ls_can_read()`); `/api/readkey` (com login) e gateway `read_key`. Anônimo lê só `ls_runs`/`ls_logs` (tempo real); demais telas recarregam ao fim de cada busca.
- **Busca automática:** pg_cron `lonora_<área>_completa|programas` → `ls_fire_cron()` assina token `crawl` (15 min) com `ls_private.secret` e faz POST em `<ls_private.app_url>/api/cron`. `cron_ticket` não existe mais; `vercel.json` sem crons.

## Auditoria e correções (09/12/2026)
- **Taxonomia** (regras em `FAMILIES`, worker): aorta sem pescoço/pseudoaneurisma/viscerais; coluna só artrodese com termo de coluna (fora membros, púbis, coxofemoral); ritmo com CDI (`DESFIBRIL|CARDIOVERSOR`); litíase sem cistolitotomia/corpo estranho; próstata sem abscesso. Reclassificação = rodar `classify_proc` sobre `lo_procedures` (não precisa de "revisado"; `rule` alimenta endo12/open12 da view).
- **SIH pelo espelho**: `sih_list`/`sih_get` (FTP ou espelho DigitalOcean; `DATASUS_MIRROR=1`). Daqui roda: `DATASUS_MIRROR=1 SIH_PARALELO=2 MIN_SIH=170 python3 worker/motores.py sih`.
- **Especialistas = pessoas distintas**: views `lo_v_staff_people` (área × UF, linha `BR` = Brasil) e `lo_v_staff_hosp` (área × CNES); função `lo_cbo_area(cbo)`. `lo.peopleBR/peopleUF/peopleOf`.
- **PNCP**: tempo justo por família, edital já conhecido e encerrado não é relido, `xitem` por família e `NOT_DEVICE` (serviço/contratação/credenciamento). Preço: sem serviço/lote/kit, outlier por quartis em escala log, mostra mediana e faixa 25–75%.
- **Sinais honestos**: "Novo" só depois da carga inicial (1ª semana de cada base / 1º dia da memória); "programação disponível" só de congresso futuro; 1 cartão por congresso e no máximo 2 por hospital; palco/estudo só em hospital acima da mediana.
- **Palestra × família** = `talkOf()` (título manda; sessão só decide título genérico). Projeção com sazonalidade (24+ meses). Oportunidades: volume por percentil; sem PNCP na família, nota reescalada e avisada.
- **Limpeza** (sem IA): `junkEventName` no robô + `scripts/limpar-congressos.ts` (frases, promoção, estrangeiro, espanhol, liga, UF por fonte estadual); `lib/crawler/cleanTalk.ts` (letras quebradas por vocabulário, ruído de diagramação, empresa de simpósio satélite) no robô, no importar-ia e em `scripts/limpar-grades.ts`.
- Menu do cliente sem Calendário, O que mudou, Pergunte, Palestras, Médicos e Motores (telas seguem por link). Fontes com nome de negócio (`SRC_LABEL`, sigla no `SRC_HINT`). "Exportar PDF" na ficha estratégica do congresso.
- Commit `[motores: pncp estudos]` roda só os motores listados; `[investigar]` caça programações (cardiologia primeiro, futuros antes).

## Regras de lógica (10/12/2026) — não quebrar
- **Mesma marca** = `sameBrand` (ui.tsx), não `sameSeries`: base do índice, edições e previsões. Sigla de sociedade sozinha não liga eventos.
- **Base do índice**: programação com 20+ palestras; futura/prevista usa a última da mesma marca de até 3 anos antes (`baseGap` diz os anos sem programação); edição realizada só pela própria.
- **Previsão**: última + intervalo; se a data já passou, não prevê. Não prevê se a marca já tem edição futura. Futura com o mesmo nº de edição de uma passada fica fora (ano errado na fonte).
- **Status**: realizada · acontecendo · futura · prevista (`future` = fim ≥ hoje).
- **Edital aberto** (`isOpen` e M05): prazo de hoje em diante e sem resultado homologado. Compra da mantenedora só conta se ela mantém 1 hospital da base.
- **Crescimento**: só com base anterior ≥ `MIN_PREV` (30); "acima do mercado" = acima do crescimento nacional da família.
- **Preço**: um voto por edital; item fora dos grupos da família não entra. Equipamento-chave por família (`equipOf`).
- **Leitura em páginas** (`readAll`): sempre com ordem fixa por chave (`ORDER` em lib/supa.ts) — sem isso linhas repetem/somem. Nunca `.limit(N)`/`.range(0, 9999)` para ler tudo (o servidor corta em 1.000).
- **Palestrante ≠ título** (`notPersonName`/`stripPersonPrefix` em text.ts + prenomes do CNES em `lib/crawler/firstNames.ts`, gerado por `scripts/gerar-prenomes.ts`): rótulos saem sozinhos no `dedupePeople`; prefixos (Dr.X, Psic., Acad. Med.) viram nome limpo.
- **Editais de serviço** (credenciamento de hospital, prestação de serviço) ficam fora (`isService` na tela, `SERVICE_BID` no M05); valor mostrado = itens da família (`itemsValue`), não o edital inteiro.
- **Índice da conta** pondera pelo canal do cliente (`CANAIS`: licitação, público e privado, distribuidores, privados), escolhido no recorte.
- **"Maior alcance"** exige aderência (5+ palestras e 3%+ da programação); cartão de congresso exige 3+ palestras do tema. Congresso sem programação mostra "—" (não é baixa relevância).

## Regras novas (11/12/2026) — não quebrar
- **Congressos neutros**: sem nota, índice, ranking, "estratégico", "onde estar" ou simulação. Ordem por data (ou por um fato escolhido pelo usuário). Aviso fixo `NeutralNote`. Selo do sinal de agenda = "Agenda científica". Índice 0–100 só de INSTITUIÇÃO.
- **Participação de mercado** (`my_share` no gateway, `MyShare` em Compras): só a própria empresa × "o resto do mercado". Proteções no gateway: família do plano, meses fechados (24), 3+ outras empresas e nenhuma com mais de 50% do resto (senão `small`), valores arredondados (0,5 p.p., R$ mil), cache 1 h. CNPJs da empresa em `lo_orgs.cnpjs`, gravados pelo dono em Clientes com conferência da razão social (`cnpj_lookup`, BrasilAPI).
- **ANS · D-TISS** (M06, `worker/tuss_familias.py`, mensal dia 6): `lo_ans_production` por município do prestador (sem município = `UF0000`), `rule='*'` = internação contada uma vez na família (totais); demais regras só detalhe. Tela só mostra 12 meses FECHADOS terminando 3 meses antes do último publicado (`ANS_LAG`) e com os 27 estados de cada mês lidos (`ansSummary`); senão a lente "planos de saúde" fica escondida. `lo_v_ans_uf`.
- **M05b fornecedores**: completa `lo_purchase_results` dos editais antigos (`[motores: fornecedores]`).
- **Sala de controle** (`#/<área>/sistema`, só dono, botão no topo): `components/pages/System.tsx` + `/api/admin/system` → gateway `admin_system` → `lo_system_status()` (security definer, só service role). Nós com estado vivo, linhas animadas, agenda (`nextCron`), quarentena, logs ao vivo.
- **O que mudou** (`alertas`): mesma "última visita" do Radar (`lonora.visto.*`); "Vence em breve" não conta como mudança. E-mail (Resend) depois.
- **Ficha de visita** (`visita/<cnes>`): imprimível e celular, sem nomes de pessoas no papel. **Exportar** em Contas-chave: planilha, Salesforce (Account) e Veeva (External_ID_vod__c = CNES-xxx); só dados da instituição.
- **Publicações no perfil** (`PersonWorks`): nome idêntico (3+ palavras), autoria brasileira, só famílias da área, sem contagem de citações.
- **UX (11/12, restauração: ramo `restauracao-v3-antes-ajustes-ux`)**: menu com um só "Congressos" (abas Fatos por congresso · Agenda · Programações, `CG_TABS` em App.tsx); família de produto no canto do cabeçalho; termo da indústria em `Family.trade` (EVAR/TEVAR…); busca rápida ⌘K (`components/QuickSearch.tsx`); órgãos do PNCP em grafia de nome próprio (`niceName` em lonora.ts); manchete do Briefing segue o perfil + valores pagos SUS e planos (rótulo: reembolso, não faturamento); Território com 3–4 perguntas e "Mais perguntas"; última conta aberta lembrada; CNPJ já na criação da empresa (Clientes).
- **Passado × futuro (11/12)**: lista para DECIDIR mostra só o que ainda vai acontecer (selo `When`: Em X dias · Edição prevista · Acontecendo · Realizado); o passado vira uma linha de EVIDÊNCIA (`lo-evid`), nunca item de lista. Radar P3 = próximos congressos com o tema; conta = próxima edição de cada marca onde a equipe palestrou. Radar "desde a última visita" cai para 7/30 dias se estiver zerado; O que mudou abre em 30 dias. Sinais de mercado em linhas (`InsightRow`). Fora do menu: Boletim semanal (vira o e-mail), Novidades da agenda (está em O que mudou), Motores (→ Sala de controle). Entrar numa área abre o Briefing. Camada visual "calma" no fim do globals.css (tokens `--c-aqua/steel/lav/slate`).
- **Cor com estratégia (11/12, tarde)**: tempo da informação = verde (`tx-cur`, programação desta edição) · âmbar (`tx-prev`, edição anterior) · cinza (`tx-none`, não publicada) — componente `Base`; data do congresso no tom do status (futura água, acontecendo verde, prevista lavanda, realizada cinza). Ícones do menu no tom do grupo (`nav-group g-N`). Briefing: título curto (família · recorte) + faixa de números `lo-bf-kpis` (Brasil, recorte, R$ SUS, R$ planos, índice/dias); cada conclusão com a sua cor (`s-cong` lavanda, `s-acc` água, `s-ter` aço). Radar nunca mostra zeros: sem mudança vira "Panorama de hoje"; destaques em cartões claros com faixa de cor. Congressos: sem caixa de marcar; "+ Comparar" na ficha e bandeja flutuante (`lo-tray`, até 3). Topo: `LivePill` verde piscando (ao vivo · atualizado há X / buscando agora).
- **Área só na tela inicial (11/12)**: dentro do sistema o menu mostra só a área em uso (`area-cur`) com "Trocar" (volta a `#/`) quando o usuário tem mais de uma; o cliente só vê as áreas do plano.
- **Sala de controle · Ao vivo**: mostra as atualizações do dia (desde 00:00 BRT): marcos dos robôs em `ls_logs` (sucesso/alerta/erro e início/gravação/radar/sentinela) + motores de dados que rodaram hoje (`lo_motor_runs`) + linhas novas em tempo real no topo.
- **Radar · Mercado no SUS** (`Pulse`, 11/12): cartão claro, título em frase + 3 números (12 meses, variação, projeção 6 meses com faixa) e linha água/aço com projeção lavanda pontilhada; sinais do Radar em linhas (`InsightRow`). **Território**: estado escolhido substitui o Brasil (contorno do estado ampliado, hospitais dele, "← Brasil inteiro"). **Briefing**: ícone em linha (`KI`) antes de cada título da faixa de números.
- **Paleta única (11/12)** — `PAL` em insights.ts + tokens `--p-*` no fim do globals.css: **água** #1FC8B0 (alta, atual, positivo) · **azul piscina** #1EA8E0 (dado, SUS, futuro) · **roxinho** #8B6CF0 (destaque, projeção, previsto, congressos) · **laranjinha** #F59A4A (edição anterior, queda, atenção, preço). Nada de vermelho/verde/cinza-escuro soltos. Anéis em degradê roxinho → piscina → água. Mapa: volume em piscina, crescimento água × laranjinha, hospitais em roxinho. Exceção: o "Ao vivo" do topo mantém o verde.
- **Página pública `/conheca` (12/12)**: apresentação comercial antes do login (`components/pages/Landing.tsx`, estilos `lp-*` no fim do globals.css, imagens em `public/conheca/`). Quem abre `/` sem sessão vai para `/conheca`; outras rotas sem sessão vão para `/login` (middleware). Contato por WhatsApp/e-mail (nada é gravado). Números = foto da base em dez/2026 (atualizar à mão ou ligar a um endpoint de agregados). Login tem link "Conheça a Lonora".
- **Prévia**: `LONORA_PREVIEW=1` só vale em host localhost (middleware); `LONORA_PREVIEW_ROLE=dono` mostra telas do dono.

## Sala de controle v03 — motores novos (16/12/2026) — não quebrar
- **Fato · Projeção · Estimativa** (`components/Nature.tsx`): todo número com selo. Fato = dado oficial com fonte e data; Projeção = faixa provável de 95% + "como calculamos"; Estimativa = piso observado (CIHA) ou categoria aproximada (NCM compartilhada). Legenda fixa no `Src` (rodapé) e seção nos termos (/privacidade), no Método e na /conheca. Fontes diferentes nunca somadas.
- **Motores** em `worker/motores_ext.py` (importado por motores.py, mesmo DEADLINE; `put`/`close` derrubam o status se a gravação falhar): M16 `ambulatorio` (SIA/PA, códigos da família exceto 0702, qty/valor APROVADOS, mês do arquivo → `lo_amb_production`; leitor DBF por memmap `dbf_filter`, conferido = dbfread), M22 `particular` (CNES ST: AP01 internação/AP02 ambulatorial × CV01 SUS, CV02 particular, CV03–06 planos → `lo_payer_flags`), M22b `ciha` (só FTP, rótulo da fonte lido do TAB oficial; sem rótulo = sem categoria → `lo_ciha_production`, PISO, nunca somar com ANS), M15 `regulacao` (Anvisa TA_PRODUTO_SAUDE_SITE por nome técnico `DEVICE_RE` — nome ambíguo fica fora, próstata sem termo inequívoco; `lo_devices` SEM leitura pública, `lo_device_counts` agregado; tecnovigilância → `lo_techvig` por categoria; Conitec planilha oficial → `lo_conitec`), M17 `comex` (NCM→família em `NCM`, US$ FOB → `lo_comex`), M05c `compras2` (PNCP contrato/ata/pca, sem fornecedor → `lo_purchase_docs`; não testado daqui), M09b `pubmed` (dedupe DOI/PMID em `lo_works`), M06b `beneficiarios` (`lo_ans_benef` por UF), M03b `mantenedoras` (BrasilAPI, sócios DESCARTADOS → `lo_mantenedoras`). Agenda: terça 03:00 (ambulatorio particular regulacao comex) e quarta 03:00 (ciha compras2 pubmed beneficiarios mantenedoras). ReBEC dá 403: não contornar.
- **Fase B (privado)**: `lo_portfolio`, `lo_accounts` (carteira), `lo_acervo` + bucket privado `lo-acervo` — só service role. Gateway v21: `my_devices` (registros Anvisa só da raiz do CNPJ da empresa; CNPJ nunca volta), `portfolio_*`, `accounts_*` (empresa = token; dono passa org_id), `acervo_*` (só dono; SHA-256 barra duplicado; publicar exige `published_ref`). Rota `/api/priv` (lista branca de ações e campos).
- **Telas**: `components/pages/Lonora2.tsx` — `HospitalPayers` (quem atende + ambulatório SUS + CIHA) e `AccountTag` (carteira) na ficha do hospital; `regulacao` (Regulação e comércio), `portfolio` (cliente: portfólio, carteira, estados com mercado sem conta = fato), `acervo` (Central de acervo, dono). M19 IA aguardando chave (nada de IA no robô diário).
- **Sala de controle**: numeração v03 (M07 congressos, M08 programações, M11 navegador, M12 fornecedores, M13 sinais, M14–M22) + nó lilás "planejado" (estado `plan`) para a Fase C (M23 médicos fora do SUS, M24 redes e sites, CFM, agendamento, diretórios, SIH-SP, OPME do cliente, RNI, VISA, CMD, bench) — sem coleta até parecer jurídico/contrato.

# LonSearch — contexto do projeto (base)

Radar automático de **congressos médicos no Brasil em 4 áreas — Vascular, Urologia, Cardiologia e Oncologia** — da Lonora/Longecta (dono: Thiago Ferrari).
São **4 motores independentes** (fontes, regras, buscas, logs e dados separados por `area`), com tela inicial de 4 círculos.
Robô diário **sem IA** (só regras), painel web estilo Apple, histórico **desde 2021**.

## Regras de produto (não quebrar)
- **Sem IA** em nenhuma etapa do robô: só coleta, regras, regex, pontuação.
- **Só Brasil** por enquanto. Evento fora do país é descartado.
- **Só a área do motor**. Vascular: cirurgia vascular, angiologia, endovascular, flebologia, linfologia, ecografia vascular, aorta etc. "Cardiovascular" sozinho não conta. Feridas/lesões (ex.: SIITTRAL) **não** são vasculares. Urologia: urologia, uro-oncologia, endourologia, andrologia, uroginecologia. Cardiologia: cardiologia clínica, hemodinâmica, arritmia, eco, IC, cirurgia cardíaca (angiologia/cirurgia vascular pesa contra). Oncologia: oncologia clínica, radioterapia, cirurgia oncológica, mastologia, onco-hematologia, oncologia pediátrica, uro-oncologia (veterinária, campanhas e corridas pesam contra).
- **Só congressos**: congresso, simpósio, encontro, jornada, fórum, summit, meeting. Fora: cursos, workshops, aulas, lives, webinars, ligas acadêmicas, mutirões, campanhas, reuniões.
- **Sem viés Longecta**: não cadastrar congresso porque é cliente. Tudo entra por fonte aberta. Não semear sites oficiais à mão.
- **Histórico desde 01/01/2021** (`HISTORY_FROM` em `lib/crawler/dates.ts`).
- Programação de **edição anterior** nunca pode ser associada à edição atual (`staleProgram` em `run.ts`).

## Regras de interface
- Identidade da referência do Thiago: cinza-gelo (#ECF0F4), vidro fosco, rótulos pequenos em caixa alta, campos claros, botão preto em pílula, formas 3D suaves (`components/Orb.tsx`). Percepção premium padrão Apple.
- **Tela cheia** e responsiva (desktop, tablet, celular).
- **Mestre-detalhe com rolagem própria** (pedido do Thiago): em Congressos e Palestrantes, lista à esquerda e detalhe à direita, cada um rola sozinho e ocupa a tela; cabeçalho e filtros rolam para cima. No celular, a página rola normal.
- **Selos padronizados**: um selo de QUANDO (Acontecendo / Em X dias / Realizado — `WhenPill`) e um de CONFIANÇA (✓ Verificado / A verificar / Descartado — `TrustPill`). Não criar outros vocabulários de status.
- **Todo número precisa mostrar os congressos que o formam** (Indicadores: nomes sob as barras e lista ao clicar).
- Detalhe do congresso em abas: Resumo · Programação · Palestrantes · Verificação.
- Visão geral: "Novidades do robô" só mostra congressos FUTUROS recém-descobertos, programações lidas e pistas do radar (nunca o histórico importado).
- Textos em português do Brasil, diretos.

## Arquitetura
- **Next.js 15** (App Router) na Vercel: time **Lonora** (`team_doS3Uv51BNGy78mNyuykZzkt`), projeto **lonsea** (`prj_mgeVYycbctaj5eM710SSyC6V8CeL`), região gru1. Deploy automático a cada push em `main` do repo `lonora-lon/Lonsearch`.
- **Supabase** projeto **LonBrain** (`xaadhhcqkgwnbizclmqx`). Tabelas do LonSearch têm prefixo `ls_` e não tocam nas tabelas do LonBrain.
- **Leitura**: o navegador lê direto do Supabase com a chave pública (RLS só permite SELECT nas `ls_*`) e recebe tudo em tempo real (Supabase Realtime).
- **Escrita**: só via Edge Function **`ls-gateway`** (service role). Ela aceita:
  - `secret` (chave em `ls_private.k='secret'`, usada localmente via `LS_SECRET`), ou
  - `token` assinado pelo próprio gateway (login do painel ou ticket da busca automática).
  - Ações públicas: `login` (senha em `ls_private.k='app_password'`), `verify`, `cron_ticket` (libera 1 busca automática a cada 12h).
- **Não há variáveis de ambiente obrigatórias na Vercel** (o conector não tem permissão de criá-las). Chave pública do Supabase está como padrão em `lib/supa.ts`.
- Trocar a senha do painel: `update ls_private set v='NOVA' where k='app_password';` (cache de 60s no gateway).

## Três áreas (dez/2026)
- Coluna `area` (`vascular` | `urologia` | `cardiologia`) em `ls_congresses`, `ls_sources`, `ls_runs`, `ls_signals`. Chaves de congresso/sinal de urologia e cardiologia têm prefixo `area:` (vascular sem prefixo).
- `lib/crawler/areas.ts`: `withArea()` (AsyncLocalStorage) define a área do motor; `vascularScore()` em `text.ts` despacha para o pontuador da área (URO/CARDIO). `AREA_SOURCES` = fontes padrão de urologia e cardiologia (vascular usa `DEFAULT_SOURCES` em `run.ts`). `expandName()` expande siglas (CBU, Uro-Onco…) e completa "de Urologia/de Cardiologia" em fontes de sociedade.
- Leitores novos em `sources/agenda.ts`: `readCards` (portal SBU) e `readHeadingCards` (agenda Webflow da SBC, paginação por `config.pageParam`).
- Gateway `ls-gateway`: `start_run` e `cron_ticket` por área. `/api/run` recebe `{area}`; `/api/cron?area=`. Crons: vascular 06:00, urologia 06:20, cardiologia 06:40 (Brasília).
- Painel: `#/` = tela inicial (`components/pages/Home.tsx`, 3 círculos girando com contagem); `#/<area>/<página>/<sel>`; `#/<página>` antigo = vascular. `useLS(area)` filtra tudo pela área; troca de área no menu lateral.
- Rodar local: `npx tsx scripts/run-local.ts urologia|cardiologia`.
- Fontes: Urologia → Sympla, SBU Nacional (congressos), SBU-RJ (tribe), AMB, Google Notícias + "Notícias · regionais" (≈20 congressos/jornadas estaduais), calendário bip, DIREVE, Sentinela. Cardiologia → Sympla, SBC (agenda nacional + regionais), SOCERJ (tribe), AMB, Google Notícias + regionais (≈25 estaduais/departamentos), calendário bip, DIREVE, Sentinela. Vascular ganhou bip, DIREVE e Notícias · regionais.
- **Agregadores (camada `agregador`)**: `direve` (BVS/OPAS, `sources/direve.ts`, diretório de eventos com datas e histórico, paginado, 403 se muitas buscas seguidas → espera e tenta de novo) e calendário editorial **usebip** (`readSpecialtyCalendar`, `config.calendar` com `{y}`; filtra pela ESPECIALIDADE declarada, não pelo nome).
- Fontes novas do catálogo (`DEFAULT_SOURCES`/`AREA_SOURCES`) são instaladas sozinhas na próxima busca (por nome); as desligadas no painel não voltam.
- Testadas e descartadas: Even3 e Doity (resultados só no navegador), SOCESP/SBHCI (403), sites estaduais da SBC e seccionais da SBU (fora do ar ou sem agenda legível daqui). SOCERGS/SOBRAC/SBU-DF têm agenda fraca (datas erradas).
- Ideia futura: anais em PDF das revistas da SBC (ijcscardiol.org / abccardiol.org, WP media API) para histórico de congressos estaduais de cardiologia.

## Painel simplificado + pasta de programações (dez/2026)
- Menu por área: **Congressos · Programações · Radar · Buscas e logs · Fontes** (as telas antigas continuam no código, fora do menu; restauração: branch `restauracao-v1-painel-completo`).
- Congressos: uma linha por edição (data, nome, local, fonte com link via `raw.origins`, botão azul de download). Filtros passados/acontecendo/futuros, ano e busca.
- Programações: arquivo ORIGINAL (PDF, imagem, planilha, documento, página, JSON) no bucket público `ls-programas`, ficha em `ls_program_files` (nota, tipo, completude, método, status aprovado/revisar, gerado). Aba "Não encontradas" mostra a última investigação (`ls_investigations`).
- Visual "soft" (ref. do Thiago): fundo com luz difusa, vidro fosco, sem linhas/bordas, cartões soltos, pílulas, fonte Outfit.

## Motor de investigação v2 (`lib/crawler/hunt/`) — sem IA
- `net.ts`: só endereços públicos (anti-SSRF), robots.txt, ritmo por site, teto de tamanho, ETag/Last-Modified, tipo real pelo conteúdo, Drive/Docs/Dropbox → download direto.
- `classify.ts`: identidade da edição (siglas, nº da edição, ano), **nota 0–100** (+nome 25, +ano 20, +horários 15, +termo de programação 15, +sessões 10, +salas 5, +papéis 5, +oficial 5; −comercial 40, −regulamento 40, −certificado 50; outra edição = eliminado), tipo e completude, prioridade de links.
- `investigate.ts`: fila central com prioridade por evidência → fontes diretas e mapa do site → **Internet Archive CDX** → **Common Crawl** (trecho do WARC) → **busca web Brave + RRF** (só com chave em `ls_private.k='brave_key'`) → pistas descobertas. ≥70 aprovado, 45–69 "a conferir", <45 descartado com motivo. Páginas que montam a programação no navegador e revistas digitais vão para o robô de navegador (`stats.navegador`). Outros congressos achados no caminho → cadastro pelos filtros normais.
- `run.ts`: estágio de investigação na busca diária + cron `modo=programas` (13:00/13:20/13:40 UTC) só de programações. Sentinela agora testa edições +1/+2 (vivas) e −1…−4 (Internet Archive). Agendas (`config.agenda`/`cards`) relidas em versões antigas do Internet Archive (`config.history_done`).
- **GitHub Actions** (`.github/workflows/robos.yml`): credencial por **OIDC do GitHub** trocada no gateway (`oidc_ticket`, só repo lonora-lon/lonsearch na main) — nenhum segredo no repositório. Commit com `[bench v1]`, `[bench v2]`, `[investigar]` ou `[navegador]` dispara; navegador roda todo dia 07:30 BRT.
- `worker/browser-robot.ts` (Playwright/Chromium, independente da infraestrutura): clica em dias/abas, captura JSON e PDFs da rede, monta flipbook em PDF, imprime página de programação em PDF (`generated=true`). Não contorna CAPTCHA/Cloudflare.
- **Base de teste**: `bench/congressos.json` (40 edições, 5 níveis) · `scripts/bench.ts v1|v2` grava em `ls_bench`.
- Gateway: código versionado em `supabase/functions/ls-gateway/index.ts` (publicar com o conector do Supabase).

## Tabelas
`ls_sources` (fontes) · `ls_runs` (buscas) · `ls_logs` (logs ao vivo) · `ls_congresses` · `ls_programs` (itens da programação em jsonb) · `ls_people` (palestrantes) · `ls_appearances` (participações) · `ls_signals` (radar) · `ls_private` (segredos, sem acesso público).
`ls_congresses.raw` guarda `verify` (checklist da verificação), `name_rank`, `program_hash`.

## Robô (`lib/crawler/`)
Fluxo de `run.ts → crawl()`:
1. **Coleta** (4 em paralelo) pelas fontes de `ls_sources` (instaladas a partir de `DEFAULT_SOURCES` se a tabela estiver vazia):
   - `sympla`: API de busca da Sympla (`/api/discovery-bff/search?q=`), 15 termos.
   - `tribe`: agendas WordPress The Events Calendar (`/wp-json/tribe/events/v1/events`) — SBACV Nacional, SP, RJ, PE.
   - `site` + `config.agenda`: leitor genérico de páginas de agenda (`sources/agenda.ts`) — regionais SBACV (PR, RS, MG, GO, SC, SP, RJ), SOBRICE.
   - `site` + `config.wpEvents`: posts de eventos WordPress (AMB `/wp-json/wp/v2/evento`, todas as especialidades → filtro vascular).
   - `rss`: Google Notícias → Radar; vira candidato se tiver nome + data.
   - `brave`: busca web opcional (precisa `BRAVE_API_KEY`; desligada).
   - `domain`: sentinela — testa o domínio do ano seguinte (ex.: cbev2027 → cbev2028).
   - Eventbrite bloqueia robô (desligado). Bing/DuckDuckGo/Mojeek bloqueiam servidor.
2. **Filtro** (área vascular, tipo de evento, Brasil, ≥2021, nome genérico, liga/ação de saúde).
3. **Deduplicação** (`dedupe.ts`): tokens do nome sem edição/ano, sigla em comum, data, domínio oficial.
4. **Site oficial** a partir da página da Sympla.
5. **Verificação profunda** (`verify.ts`): abre site oficial + página do evento e pontua 13 evidências (programação, inscrições, comissão, temas livres, patrocínio, palestrantes, local, sociedade, datas batem, ano, conteúdo vascular, multi-dia) e sinais negativos (live/aula, liga acadêmica, campanha, curso, URL de curso). Define confirmado / a confirmar / descartado e **corrige local** (estado pelo nome do congresso: "Mineiro" → MG, "Foz Vascular" → Foz do Iguaçu/PR…).
6. **Vizinhança**: segue links de outros congressos citados nos sites oficiais.
7. **Programação** (`program.ts`): acha link/PDF de programação (site oficial, depois página do evento), lê HTML ou PDF (`unpdf`), extrai dia/horário/título/palestrantes/papéis. Rejeita programação de edição anterior.
8. **Palestrantes**: chave = primeiro + último nome normalizados; recontagem e limpeza de órfãos.
Logs vão em lote para `ls_logs` (aparecem ao vivo no painel).

Busca automática: Vercel Cron `0 9 * * *` (06:00 Brasília) → `/api/cron`. Manual: botão "Buscar agora" → `/api/run` (roda em `after()`, maxDuration 300s).

## Painel (`components/`)
Páginas: Visão geral · Calendário (mês/ano, cor por região) · Congressos (Próximos/Realizados/Todos, agrupado por mês, edições, checklist de verificação, programação ao lado) · Palestrantes (busca, A–Z, filtros, perfil com acontecendo/próximos/realizados, temas, "divide mesa com") · Indicadores (8 filtros, gráficos clicáveis) · Radar · Buscas e logs · Fontes.

## Rodar local
```bash
npm install
# .env.local (não versionado): LS_SECRET=... (valor em ls_private.k='secret')
npm run dev          # painel
npm run crawl        # roda o robô localmente (LS_VERBOSE=1 para ver logs)
```
`scripts/reset.ts` (fora do git) apaga todos os dados `ls_*` — só usar com aviso ao Thiago.

## Já feito (dez/2026)
- Histórico desde 2021 · filtro de ano · verificação profunda · vizinhança · locais corrigidos.
- **Internet Archive**: edição passada sem programação válida → `waybackSnapshot()` (archive.org/wayback/available, snapshot até 240 dias da data) → `fetchProgram` no snapshot. Até 10 tentativas por busca. Não testado do ambiente do Claude (429); funciona via Vercel.
- **Marca × edição com previsão** (`buildSeries` em `components/ui.tsx`): agrupa edições (`sameSeries`), intervalo anual/bienal, prevê a próxima se ainda não cadastrada → aba "Previstos" em Congressos e marcação tracejada no Calendário.

- **Patrocinadores** (`lib/crawler/sponsors.ts`): dicionário de ~70 empresas do mercado vascular; lê título/alt/arquivo das imagens e domínios de links do site oficial (+ página "patrocinadores"); cota (Diamante/Ouro/Prata/Bronze/Apoio/Expositor) pelo texto acima do logo. Congresso passado: site atual só vale se o domínio tem o ano da edição; senão Internet Archive. Tabelas `ls_sponsors`, `ls_sponsorships`. Página "Patrocinadores" + aba no congresso. Para ampliar cobertura: acrescentar empresas ao dicionário `COMPANIES`.

## Roteiro (próximas prioridades, nesta ordem)
2. **Busca única ⌘K** (congresso, médico, tema, cidade) + **fila "Precisa de você"** (a verificar, radar, leitura < 60%) com ações de 1 clique.
3. **Mapa de temas** por dicionário (aorta, venoso, DAOP, pé diabético, acesso, ecografia, carótida, linfático…) aplicado aos títulos das palestras → tendências por ano.
4. **Ranking de influência de palestrantes** (frequência, nº de congressos distintos, papéis de destaque, tendência recente) + comparação entre edições.
5. **Linha do tempo anual (Gantt por marca)** e **mapa do Brasil** (coroplético por UF) nos Indicadores.
6. **Leitores específicos** de plataformas de programação (Even3, e-Congress, apps de evento) e de sites de secretarias executivas; ler o texto escondido da Sympla (`__NEXT_DATA__ → detail`).
7. **Alertas** semanais (e-mail/WhatsApp) e **exportação** PDF/Excel.
8. Busca web (Brave) quando houver chave — guardar em `ls_private`.

## Pendências conhecidas
- Cobertura limitada por falta de busca web aberta: com chave Brave (plano gratuito), ligar a fonte "Busca web (Brave)" — guardar a chave no Supabase, não na Vercel.
- Poucas programações legíveis ainda (muitos congressos não publicaram ou o site mostra outra edição) → página Palestrantes ainda vazia.
- Página do evento da SBACV às vezes responde 503; o robô tenta de novo na próxima busca.

## Áreas 5–7: Endocrinologia (#F59E0B), Ortopedia (#EC4899), Hematologia (#4D9F0C) — mesmo pacote da oncologia (pontuadores ENDO/ORTO/HEMA, AREA_SOURCES, crons 10:20/10:40/11:00 UTC + programas 14:20/14:40/15:00, gateway v11). Tela inicial: círculos (menores, `zoom .74`) + barra de totais (congressos, próximos, palestras, médicos) — o Thiago preferiu os círculos ao layout de cartões.

## Oncologia + Pesquisa IA + Palestras/Médicos (dez/2026)
- **4ª área `oncologia`** (cor #12A594): pontuador `ONCO` em `text.ts`, `AREA_SOURCES.oncologia` (Sympla, SBOC, SBCO, AMB, Google Notícias + regionais, bip, ABM, Levita, DIREVE, Sentinela). Crons 10:00 e 14:00 UTC. Gateway v10 aceita `oncologia`.
- **Pesquisa IA** (listas que o Thiago traz do GPT): `scripts/ia-ler-programacoes.ts lista.json <area> saida.json` baixa e lê cada programação → revisar a saída (zerar palestras de leitura ruim, `link_bloqueado` para 403/JS) → `scripts/importar-ia.ts saida.json [índices]` (`DRY=1` mostra o casamento antes). Casamento **estrito**: mesma área, datas a até 3 dias e metade dos termos distintivos (ou mesma edição; mesmo site só com termo em comum); mesma edição + mesmo ano com data diferente → liga e marca `raw.data_divergente`. Completa cidade/UF/local vazios. Palestras entram com `origin='ia'` e `source_url`.
- Já importado: listas/PDFs de vascular, urologia, cardiologia e oncologia (≈5,7 mil participações). Sites iweventos/top10mamahaoc/SOCESP etc. dão 403 → congresso entra com o link, sem grade.
- **Painel**: Programações → "Ver programação em planilha" (`ProgramGrid`, `#/<area>/programacoes/<id>`); abas **Palestras** (base geral, filtros ano/congresso/papel, exportar) e **Médicos** (ranking congressos/palestras/mesas, perfil com todas as participações) em `components/pages/Talks.tsx`. Exportação = CSV com BOM e `;` (abre no Excel).
- Fontes novas: ABM Educação Permanente (agenda com data no endereço → `readDatedLinks`), Levita (vascular, endovascular, urologia, cardiologia, oncologia; título na linha acima da data), SBACV-BA, SOCERGS (paginado `pagePath`), SBHCI, SPC-PR, SBU notícias de congressos (paginado), SBU-SC realizados. `readAgenda` usa o ano do título quando a data não tem ano. Testadas e descartadas: SMC (datas de publicação), SBU-DF e histórico da SBACV-PR (datas erradas), SBRT/SOBOPE (sem agenda legível).

## Inteligência (vascular, dez/2026) — restauração: branch `restauracao-v2-antes-inteligencia`
- Grupo de menu "Inteligência" só aparece em áreas com dicionário em `lib/intel/themes.ts` (hoje **vascular** e **cardiologia** — 18 temas: IC, coronária, hemodinâmica, arritmias, valvopatias/TAVI, hipertensão, dislipidemia, cardiometabólico, imagem, cardiomiopatias/Chagas, congênitas, cirurgia cardíaca, emergência, anticoagulação, mulher/idoso, esporte, cardio-onco, inovação; exemplos do "Pergunte" por área em `EXAMPLES`): **O que mudou** (`novidades`), **Líderes de opinião** (`kols`), **Radar de temas** (`temas`), **Calendário estratégico** (`calendario`, Gantt + mosaico de UFs + sobreposições + edições previstas), **Pergunte à base** (`pergunte`, parser por regras, sem IA) e **Ficha do congresso** (`#/vascular/ficha/<id>`, imprimível).
- Tudo calculado no navegador em `components/pages/Intel.tsx` (`useIntel`). Temas em % do ano (volume de programações varia muito por ano). Radar de temas tem filtro de ano (Todos, 2022–2028; anos sem grade ficam esmaecidos): cartões, palestrantes, congressos e palestras seguem o ano; variação compara com o ano anterior; clicar no ponto do gráfico também filtra. Abaixo dos cartões, **Perguntas estratégicas** (`ThemeQA`): resumo em frase, presença nos congressos, força por estado, nacional × regional, assuntos surgindo (termos/bigramas dos títulos, cada palestra 1×, termo em 2+ congressos, lista `STOP`), formato (palestra/caso/debate/mesa), temas juntos na mesma sessão, vozes (só agregados), onde estará no próximo ano (`buildSeries`), espaço vazio. Cada cartão mostra a base. Comparações em "Todos os anos" usam só anos com base sólida (`solidYears`: ≥50 palestras e ≥15% do maior ano); ano escolhido com base pequena mostra aviso. Regra de texto (pedido do Thiago): toda pergunta e toda resposta citam o NOME do tema e respondem em frase direta ("Tema X é mais falado em Y: Z%"), antes do gráfico.
- **Conformidade LGPD + CFM 2.336/2023 (dez/2026) — não quebrar:**
  - Nada de nota, índice, posição (#1…), "top N", "líder de opinião/KOL", "em ascensão", "melhor" ou qualquer inferência sobre a pessoa (perfil automatizado, art. 20 LGPD; art. 11, XIII da Res. CFM 2.336 veda médico em listas de "melhor médico"). Só fatos públicos com link da fonte; listas em A–Z por padrão, ordenar por contagem só como coluna de planilha. Pontuação só para EVENTOS ("Porte do evento").
  - Página "Perfis de palestrantes" (`perfis`), critério factual "palestrou em 3+ congressos" (`RECURRENT`).
  - Exclusão/oposição: `update ls_people set opt_out=true, opt_out_at=now() where id='…';` → some de todas as telas/exportações; robô e importar-ia não regravam (linha fica como lista de supressão; recountPeople não apaga).
  - `NOT_PERSON` (text.ts) barra instituições/títulos lidos como nome.
  - Aviso público em `/privacidade` (fora do login). Rodapé `LegalNote` nas telas de Inteligência.
  - Pendente antes de vender: leitura via chave pública expõe `ls_people/ls_appearances` a quem tiver a chave → mover leitura para trás do login; teste de balanceamento documentado; contrato com cláusula de finalidade; revisão por advogado.
- **Decisão do Thiago: não mostrar concorrentes nem patrocinadores** na camada de inteligência (empresa que vê concorrente sabe que é vista).
- Para levar às outras áreas: criar o dicionário de temas da área em `THEMES`.

## Identidade de palestrantes (dez/2026) — mesmo médico, grafias diferentes
- `lib/crawler/people.ts`: `normalizePersonName` (tira Dr./Prof., sufixo de estado -RJ/(SP), CRM, inverte "Sobrenome, Nome"; só muda caixa se veio tudo maiúsculo/minúsculo) e `findDuplicates` (sem IA):
  - **une sozinho** (auto): mesmo nome limpo; ou nome curto contido, na ordem e palavra por palavra, no nome completo ("Julio Peclat" ⊂ "Julio Cesar Peclat de Oliveira"), com um único candidato (ou cadeia), mesmo Filho/Júnior/Neto, sem inicial, e com sobrenome raro (fora da lista `COMMON` e que não seja primeiro nome de outra pessoa da base).
  - **manda para revisão**: vários candidatos, inicial ("Carlos S."), só sobrenome comum, Filho/Júnior diferente, primeiro nome composto ("Paula Peclat" × "Ana Paula Peclat"), diferença de grafia (Levenshtein 1–2).
- Banco: `ls_people.aliases` (outras grafias), `ls_people.merged_into` (ficha antiga vira ponte → robô e importar-ia gravam na principal), `ls_people_pairs` (a,b,reason,status sugerido|mesma|diferente; decididos nunca voltam). Função `ls_merge_people(src,dst)` move participações, junta apelidos, fica o nome mais completo, propaga opt_out. Gateway v12: ação `merge_people`.
- Roda sozinho no fim de cada busca (`dedupePeople` em `peopleSync.ts`, chamado por `recountPeople`). Manual: `npx tsx scripts/unificar-nomes.ts` (`DRY=1` mostra antes).
- Painel: Robô → **Nomes a revisar** (`#/<area>/nomes`, vale para todas as áreas, ordenado por quem mais aparece) com "Mesma pessoa" / "Pessoas diferentes". Perfis e Médicos mostram "também citado como".
- 1ª execução (05/12/2026): 112 fichas unificadas, 273 pares para revisar; 25 "nomes" que eram rótulos (Temas Livres, Presidente da SBACV, Plenária…) apagados e barrados em `NOT_PERSON`.

## Protocolo de erros (dez/2026) — rodar SEMPRE antes e depois de publicar
- `docs/PROTOCOLO-QA.md` (severidade S0–S3, portões, revisão manual de código/segurança/infra, invariantes de dados, processo).
- `npx tsx scripts/auditoria.ts` (tudo) · `--local` (código) · `--prod` (site + banco, só leitura) · `--so-regras` (rápido). Sai com erro se houver S0/S1. Pendentes conhecidos aparecem com ◌.
- 3ª rodada: cabeçalhos de segurança (CSP com frame-ancestors, X-Frame-Options, nosniff, Referrer/Permissions-Policy, COOP) em `next.config.mjs`; bloqueio de CSRF no `middleware.ts` (POST em /api só do próprio site); Actions do GitHub fixadas por SHA; "hoje" do robô de navegador em horário de Brasília; sobras removidas.

## Auditoria (05/12/2026) — feito e pendente
- Feito: SSRF (`safeFetch` em `hunt/net.ts`: endereço público e redirecionamento conferido salto a salto; IPv4 dentro de IPv6; teto de 40 MB e charset correto em `http.ts`), links só http(s) (`safeHref` em `ui.tsx`, contra `javascript:` vindo de sites), CSV sem fórmula do Excel (`exportCsv` prefixa '), freio de senha no `/api/login` (8 erros/15 min por IP, por instância), data de hoje em horário de Brasília (`todayBR` em `dates.ts`), robô não apaga mais a grade importada (`origin='ia'`) — `removeRobotApps`, consultas `.in()` em lotes de 80, "Pergunte" sem falso estado ("pé"→PE, "para"→PA, "Rio Grande do Sul"→região Sul), carga do painel com nova tentativa, telas de Inteligência bloqueadas em área sem temas, contagem de médicos da Home sem fichas-ponte, cursos/capacitação/aperfeiçoamento/ciclo de palestras barrados em `eventKind`. 2ª rodada: regex com /g usada em `.test` (`MD_RE` em program.ts perdia palestrante em linhas alternadas → `MD_ONE`), "Em X dias" por dia de calendário de Brasília (`daysUntil`), congresso sem data não aparece mais como "Começa amanhã", intervalo que cruza o ano mostra os dois anos, fonte nova entra na área aberta (antes caía em vascular) e endereço precisa ser http(s), `/api/admin` recusa área inválida e update/remove sem id, tela de login mostra o motivo (bloqueio/sem conexão).
- **Pendente no Supabase (Thiago pediu para deixar para depois):**
  1. Leitura de `ls_people`, `ls_appearances`, `ls_people_pairs`, `ls_programs` só com chave de leitura (política `ls_can_read()` pelo cabeçalho `x-ls-read`; chave em `ls_private.k='read_key'`; painel pega a chave após login; robô via `conf` do gateway). Migração pronta no histórico da conversa; precisa também da ação `read_key` no gateway e de `setReadKey` em `lib/supa.ts`.
  2. Freio de senha no próprio gateway (tabela de tentativas por IP).
  3. **CRÍTICO — `cron_ticket` é público**: qualquer um pode pedir ao gateway um token de 15 min com poder de escrita em todas as `ls_*` sempre que não houve busca automática da área nas últimas 12 h (e pode repetir, porque emitir o ticket não grava nada). Correção recomendada: o próprio Supabase dispara a busca (pg_cron + pg_net chamando `/api/cron` com token assinado pelo gateway) e `cron_ticket` deixa de existir; paliativo: marcar a emissão em `ls_private` (1 por área a cada 12 h) e limitar o escopo do token.
  4. Limpeza de dados: duplicata "XIII Encontro Norte Nordeste" 2023 (vascular); descartar "Capacitação em Terapia Complexa Descongestiva…", "Aperfeiçoamento em Mamografia…", "Ciclo Remoto de Palestras… INCA" (oncologia); UF vazia em 6 congressos com grade (ex.: "VIII Jornada Sul-Matogrossense" → MS); 3 buscas presas como "running".
