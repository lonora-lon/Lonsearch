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
- (substituída em 22/12, ver "Página pública nova") **Página pública `/conheca` (12/12)**: apresentação comercial antes do login (`components/pages/Landing.tsx`, estilos `lp-*` no fim do globals.css, imagens em `public/conheca/`). Quem abre `/` sem sessão vai para `/conheca`; outras rotas sem sessão vão para `/login` (middleware). Contato por WhatsApp/e-mail (nada é gravado). Números = foto da base em dez/2026 (atualizar à mão ou ligar a um endpoint de agregados). Login tem link "Conheça a Lonora".
- (substituída em 22/12) **Página pública v2 (18/12/2026)**: `/conheca` reescrita em `components/pages/Landing.tsx` + `components/pages/landing.css` (classes `lx-*`; o bloco antigo `.lp-*` saiu do globals.css). Título (pedido do Thiago, resgatado da v1): "Saiba onde o seu mercado acontece. Antes de todo mundo." Público = toda a indústria da saúde que investe em congressos (dispositivos, farmacêuticas, distribuidores), não só dispositivos; o texto de abertura explica congresso → palestrante → hospital → SUS, planos, licitações e estudos. Clareza em 5 s: herói com frase do que é + foto real de congresso com dados por cima, seção "O que você recebe" (3 respostas com foto) logo depois. Fotos em `public/conheca/fotos/` (Pexels, licença livre; rodapé "Fotos ilustrativas"). Linguagem direta, sem "ponto cego"/"ponte" abstratos. Jornada: herói com aurora e cartões flutuando (parallax por `data-depth`), números da base (PROOF, foto com data — atualizar à mão), ponto cego, "A ponte" fixada na rolagem (7 passos, `--p`), como funciona (janelas com inclinação `data-tilt`), para quem, antes × depois, confiança, objeções (FAQ), quem faz, Raio-X por WhatsApp (nada gravado), CTA final. Respeita `prefers-reduced-motion`. Nada de nota de médico nem indicação de congresso na página.
- **Landing de captura (20/12/2026)**: `landing-captura/` (estática, ver README), projeto Vercel `lonora-landing-page` (raiz `landing-captura/dist`). Demonstração ao vivo com dados reais agregados (linha × estado, mapa em grade, peso dos 5 maiores hospitais SEM nome, próximos congressos como fato), formulário em 2 passos → função `lonora-leads` → `lo_leads` (só service role). Promessa: Raio-X/calendário em até 2 dias úteis. Hero da /conheca corrigido para os números reais (aorta SP +6%, R$ 18,7 mi, 41 hospitais).
- **Sair (18/12/2026)**: `components/logout.ts` (POST `/api/logout` → `/conheca`). Botão "Sair" no fim do topo do sistema (`.sys-out`), no menu lateral, no menu do celular e no rodapé da tela inicial.
- **Prévia**: `LONORA_PREVIEW=1` só vale em host localhost (middleware); `LONORA_PREVIEW_ROLE=dono` mostra telas do dono.

## Sala de controle v03 — motores novos (16/12/2026) — não quebrar
- **Fato · Projeção · Estimativa** (`components/Nature.tsx`): todo número com selo. Fato = dado oficial com fonte e data; Projeção = faixa provável de 95% + "como calculamos"; Estimativa = piso observado (CIHA) ou categoria aproximada (NCM compartilhada). Legenda fixa no `Src` (rodapé) e seção nos termos (/privacidade), no Método e na /conheca. Fontes diferentes nunca somadas.
- **Motores** em `worker/motores_ext.py` (importado por motores.py, mesmo DEADLINE; `put`/`close` derrubam o status se a gravação falhar): M16 `ambulatorio` (SIA/PA, códigos da família exceto 0702, qty/valor APROVADOS, mês do arquivo → `lo_amb_production`; leitor DBF por memmap `dbf_filter`, conferido = dbfread), M22 `particular` (CNES ST: AP01 internação/AP02 ambulatorial × CV01 SUS, CV02 particular, CV03–06 planos → `lo_payer_flags`), M22b `ciha` (só FTP, rótulo da fonte lido do TAB oficial; sem rótulo = sem categoria → `lo_ciha_production`, PISO, nunca somar com ANS), M15 `regulacao` (Anvisa TA_PRODUTO_SAUDE_SITE por nome técnico `DEVICE_RE` — nome ambíguo fica fora, próstata sem termo inequívoco; `lo_devices` SEM leitura pública, `lo_device_counts` agregado; tecnovigilância → `lo_techvig` por categoria; Conitec planilha oficial → `lo_conitec`), M17 `comex` (NCM→família em `NCM`, US$ FOB → `lo_comex`), M05c `compras2` (PNCP contrato/ata/pca, sem fornecedor → `lo_purchase_docs`; não testado daqui), M09b `pubmed` (dedupe DOI/PMID em `lo_works`), M06b `beneficiarios` (`lo_ans_benef` por UF), M03b `mantenedoras` (BrasilAPI, sócios DESCARTADOS → `lo_mantenedoras`). Agenda: terça 03:00 (ambulatorio particular regulacao comex) e quarta 03:00 (ciha compras2 pubmed beneficiarios mantenedoras). ReBEC dá 403: não contornar.
- **Fase B (privado)**: `lo_portfolio`, `lo_accounts` (carteira), `lo_acervo` + bucket privado `lo-acervo` — só service role. Gateway v21: `my_devices` (registros Anvisa só da raiz do CNPJ da empresa; CNPJ nunca volta), `portfolio_*`, `accounts_*` (empresa = token; dono passa org_id), `acervo_*` (só dono; SHA-256 barra duplicado; publicar exige `published_ref`). Rota `/api/priv` (lista branca de ações e campos).
- **Telas**: `components/pages/Lonora2.tsx` — `HospitalPayers` (quem atende + ambulatório SUS + CIHA) e `AccountTag` (carteira) na ficha do hospital; `regulacao` (Regulação e comércio), `portfolio` (cliente: portfólio, carteira, estados com mercado sem conta = fato), `acervo` (Central de acervo, dono). M19 IA aguardando chave (nada de IA no robô diário).
- **Sala de controle**: numeração v03 (M07 congressos, M08 programações, M11 navegador, M12 fornecedores, M13 sinais, M14–M22) + nó lilás "planejado" (estado `plan`) para a Fase C (M23 médicos fora do SUS, M24 redes e sites, CFM, agendamento, diretórios, SIH-SP, OPME do cliente, RNI, VISA, CMD, bench) — sem coleta até parecer jurídico/contrato.

## Sala de controle nova, "nunca zero" e correções (22/12/2026) — não quebrar
- **Resultado zero não aparece** (pedido do Thiago). Kit em `components/Live.tsx`: `Facts` (faixa de números vivos; some o que é zero e entra o próximo fato), `Arc`, `Wave`, `Thread`, `Num`, `cnt()`, `facts()`, `dayLabel()`, `Instead` (o que dizer no lugar do vazio + próximo caminho). Nunca "0", "—", "Nenhum…" seco, "Invalid Date". `ShareRing` com 0 não desenha. `pct()`: perto de zero = "estável"; acima de 300% = "18×". `p1()` = uma casa com vírgula.
- **Carga**: telas da Lonora esperam `lo.done` com `LiveLoading` (cada base aparece quando chega). Base que não respondeu vai em `lo.miss` e a tela diz isso; nunca vira zero. Telas de operação (sistema, clientes, buscas, fontes, nomes, radar) não carregam as bases (`useLonora(..., on)`).
- **Sala de controle** (`components/pages/System.tsx` + `system.css` `sx-*`, peças em `components/system/nodes.ts`, mapa antigo em `components/system/WireMap.tsx`): jornada em 9 estações (Fontes → Motores → Robôs → Conferência → Banco → Cruzamentos → Telas → Porta de acesso → Clientes), 21 bases oficiais + todos os sites de `ls_sources`, frase "Agora", contagem regressiva, 24 h à frente, "Precisa de você", registros reais como cometa. **Sem código interno (M01…) em tela**: "Motor que lê…", "Robô que…" (audit A16). Os nomes gravados em `lo_motor_runs.motor` continuam com o código (chave).
- **Status de motor `parcial`** = leu uma parte e continua de onde parou. Leitura incompleta nunca é "ok". `lo_system_status()` traz histórico, fontes, pulso de 24 h, contatos, tamanho do banco. Cron `lonora_vigia` (15 min) fecha execução travada; `lonora_agregados` só recalcula se houve dado novo (`lo_refresh_if_needed`).
- **Peneira de editais** (`lib/intel/itens-fora.json`): uma regra para motor (`item_ok`), telas (`itemOk`/`cleanBuy`) e gateway (`my_share`). Mudou o arquivo → copiar para `supabase/functions/ls-gateway/` e publicar o gateway (audit A15). Preço: item da própria linha, mínimo R$ 5, e grupo com metade central acima de 6× vira "sem preço de referência" (`wide`).
- **Pedidos de Raio-X** aparecem em Clientes (gateway `admin_leads` / `admin_lead_status`; situações novo, em_contato, enviado, descartado; prazo 2 dias úteis).
- **Dia da palestra** gravado sempre em ISO (`readDay` em `lib/crawler/progDay.ts`); grade com dias fora da janela do congresso = outra edição. Uma grade pertence a um congresso só (`programTakenBy`).
- **Agenda**: data quebrada em linhas ("18" / "março") é remontada (`joinSplitDates`). SBACV Nacional mudou para `/profissionais-da-saude/agenda-vascular/`.
- **Briefing**: "o mais próximo" = o próximo congresso da área no calendário, não o próximo que já tem o tema na grade. Boletim com várias linhas abre como banca (uma edição por linha).
- Registros do robô passam por `tidyLog` (singular certo, sem "0 novos").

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
  - `token` assinado pelo próprio gateway (login do painel) ou pelo banco (busca automática via pg_cron).
  - Ações públicas: `login` (senha em `ls_private.k='app_password'`), `verify`, `oidc_ticket`. (`cron_ticket` não existe mais.)
- **Não há variáveis de ambiente obrigatórias na Vercel** (o conector não tem permissão de criá-las). Chave pública do Supabase está como padrão em `lib/supa.ts`.
- Trocar a senha do painel: `update ls_private set v='NOVA' where k='app_password';` (cache de 60s no gateway).

## Três áreas (dez/2026)
- Coluna `area` (`vascular` | `urologia` | `cardiologia`) em `ls_congresses`, `ls_sources`, `ls_runs`, `ls_signals`. Chaves de congresso/sinal de urologia e cardiologia têm prefixo `area:` (vascular sem prefixo).
- `lib/crawler/areas.ts`: `withArea()` (AsyncLocalStorage) define a área do motor; `vascularScore()` em `text.ts` despacha para o pontuador da área (URO/CARDIO). `AREA_SOURCES` = fontes padrão de urologia e cardiologia (vascular usa `DEFAULT_SOURCES` em `run.ts`). `expandName()` expande siglas (CBU, Uro-Onco…) e completa "de Urologia/de Cardiologia" em fontes de sociedade.
- Leitores novos em `sources/agenda.ts`: `readCards` (portal SBU) e `readHeadingCards` (agenda Webflow da SBC, paginação por `config.pageParam`).
- Gateway `ls-gateway`: `start_run` por área. `/api/run` recebe `{area}`; `/api/cron?area=`. Crons: vascular 06:00, urologia 06:20, cardiologia 06:40 (Brasília).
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
- Pendências antigas do Supabase (leitura fechada por chave do dia, freio de senha no gateway, fim do `cron_ticket`) **feitas**.

## Linhas por área e visão consolidada (16/12/2026, arquivo mãe pp. 48–52) — não quebrar
- **34 linhas** (ids iguais no worker, `components/lonora.ts` e gateway `FAM_AREA`, v23). Vascular 15: aorta, dap, varizes, acesso, trombose, venoso, carotidas, embolizacao, malformacoes, visceral, trauma_vasc, feridas, linfedema, lipedema (sem código SUS: só congressos/ciência), diag_vasc. Cardiologia: coronaria, valvas, ritmo, ic, congenitas, diag_cardio. Urologia: litiase, prostata, uroonco, incontinencia, andrologia, reconstrucao. Ortopedia: quadril, joelho, coluna, trauma_orto, ombro, esporte, pe.
- **Linhas novas = lista explícita de códigos SIGTAP** em `worker/familias_codigos.py` (conferidos um a um, `codes` em FAMILIES; `classify_proc` olha `codes` em ordem). As 11 antigas (regex) vêm antes: nenhum código antigo mudou de dono. Conitec por termo ignora linhas com `codes`. ANS (TUSS) só nas antigas.
- **Seleção múltipla** (`components/FamPicker.tsx`, `combineFams`/`famIds` em lonora.ts): várias linhas ou "Todas da área"; padrão sem escolha = todas. `localStorage lonora.linhas.<área>` (JSON), recortes salvos em `lonora.recortes.<área>`. Contagem distinta: hospital somado por CNES (código é de uma linha só), edital por número de controle, obra por W, estudo por NCT. Com 2+ linhas: sem memória de sinais (calcula na hora), **ANS fora da soma** (uma internação pode ter procedimentos de duas linhas), participação (my_share) e portfólio só com uma linha. Linguagem na tela: "linha", não "família".
- **Aula distinta** (`lessons` em congressIntel.ts): congresso + título + dia + hora; papel de mesa/moderação não é aula. CI novo: famDirect/famRelated (título × sessão), famPeople, clash (`roomClash`: pico simultâneo e máximo assistível por 1 pessoa, só aulas com início e fim), prevShare/yearShare (ritmo do tema), cooc (outras linhas na mesma sessão). Tela: `GridFacts` na ficha do congresso; comparador com "palestrantes novos" e "choque de sala".
- **Palestrante** (`components/PersonFocus.tsx`): foco no tema (aulas da linha / aulas), últimos 3 anos (edições, marcas, última e próxima), papel (palestrante · debatedor · mesa; simpósio satélite à parte). Sem nota.
- **Selo de cobertura** (`Coverage` no Head): SUS, ANS, programações lidas dos próximos 12 meses, quarentena. Lacuna nunca vira zero.
- Fora até decisão do Thiago: expositores/simpósios da concorrência, custo por instituição incremental (simulação em congresso), médico "só particular" (Fase C, jurídico).
- PersonWorks: filtro jsonb com `JSON.stringify` (antes ia "[object Object]" e não achava nada).
- **Programação publicada = palestras lidas (17/12/2026, erro do CISP 2027 — não quebrar):** "programação publicada/lida" em qualquer tela exige 20+ participações na base (`ls.gradeIds` em store.ts). Arquivo achado sem palestras lidas aparece só na pasta de Programações como "Arquivo localizado · palestras ainda não lidas". `filesBy` = só arquivos aprovados (sem repetidos); `filesAllBy` = também os "a conferir" (dono). Classificador (`judge` em hunt/classify.ts): sem grade (6+ horários E 3+ sessões ou papéis) a nota para em 60; pré-congresso para em 60; `NOT_PROG` barra comercial/patrocínio/curso/workshop/visão geral/Sympla. 83 arquivos aprovados sem palestras lidas voltaram para "revisar".
- **Recorte único (17/12/2026)**: "Recorte" no topo (`components/FamPicker.tsx`) = linhas + estados + perfil + canal; "Ajustar recorte" do Briefing abre o MESMO painel (`openRecorte`, evento `lonora:recorte`). Prefs em `components/prefs.ts` (compartilhadas entre telas pelo evento `lonora:prefs`). Recortes salvos guardam linhas, estados, perfil e canal. Telas com filtro de estado usam `useUfScope`/`UfSelect` (padrão = estados do recorte; "Brasil inteiro" a um clique); a lista de Congressos abre no Brasil inteiro (congresso atrai o país todo). O onboarding só aparece no primeiro acesso.
- **Congressos e relações em destaque (alma da Lonora)**: menu Início → Congressos e relações → Base de congressos → Inteligência de mercado; Briefing sempre começa por congressos (largura total) com o anel "do volume SUS está nos hospitais dos palestrantes". Nada foi removido.
- `lo.done`: false enquanto só o núcleo SUS chegou (vazio mostra "Carregando…", nunca "Ainda sem…").

## Robustez dos motores e do robô (22/12/2026, 2ª rodada) — não quebrar
- **Status decidido em um lugar só** (`Motor.finish`): `http_get` e `upsert` anotam falha no motor em execução (`CUR`). "ok" com fonte sem resposta (acima de 1% em leitura grande), gravação recusada ou prazo vencido vira "parcial"; sem nada gravado, "erro".
- **PNCP**: "não respondeu" (None) ≠ "sem item" ([]). Sem resposta nunca grava nem barra. `result_at` só fecha o edital quando todos os itens foram lidos. Barrado por "sem item" não é relido por 45 dias; novos primeiro, depois os lidos há mais tempo.
- **CNES**: arquivo de UF que falhou nunca apaga coluna conhecida; sem PF de todas as UFs, especialistas ficam como estavam. Exclusão (opt_out) sobrevive à carga e esconde homônimos.
- **Robô**: grade boa nunca é trocada por pior (`gradeOk` + 80%); site fora do ar não vira "não publicada"; participações gravadas antes do selo "encontrada".
- **Datas do PNCP** = horário de Brasília sem fuso: `brt()` em `cleanBuy` corrige (apareciam um dia antes).
- **Convidado** (lista oficial sem aula, ex.: SBRT 2022–2024) não conta como palestra; `ls.listed` guarda a presença.
- Patrocinadores não são carregados pelo navegador nem citados nos registros.

## Tela inicial nova e regras de cálculo (22/12/2026, 3ª rodada) — não quebrar
- **Tela inicial** (`components/pages/Home.tsx`, `Bridge.tsx`, `home.css` classes `hq-*`; login usa a mesma casa): metade clara = especialidades (a que está sob o cursor muda o painel); metade grafite = "do congresso ao mercado, em quatro ligações" com os números reais da especialidade; abaixo, **Comece por uma pergunta** (perguntas da indústria → tela que responde; `GROUPS`, respeita o menu do cliente), **Como ler cada número** e **De onde vem** (só leitura "ok"/"parcial" conta como lida). O antigo `hz-*`/`Showcase` saiu.
- **Sinais** calculados sempre ao vivo na tela; a memória (`lo_signals`) só dá a data de nascimento e o valor anterior. `BASE=1 scripts/sinais.ts` refaz a base sem marcar tudo como novo.
- **Aula** = `lessons()` (nunca contar participação como aula); palestrante = quem dá aula. `famHosp` = hospitais de quem fala do tema.
- **Meses**: calendário contínuo (`comps`); estado com mês ausente ou quase vazio (`gapUF`) não entra em comparação de crescimento. Linha sem código no SUS (`noSus`) tem tela própria, nunca zero.
- **Preço**: grupos da aorta separados (corpo principal, ramificada, extensão); mínimo de 3 editais; cabo, console e aparelho fora (`NOT_THIS`).
- **Nomes de empresa** saem dos títulos na exibição (`lib/intel/semMarca.ts`). **Participação repetida** é unida na leitura (`lib/intel/uniqApps.ts`), nunca apagada. **Rótulo lido como nome** fica escondido (`opt_out` + título "rótulo lido como nome"), nunca apagado.
- **Quem atende particular/plano**: `components/payers.ts`. Listas longas em porções de 80 (`components/More.tsx`): página gigante derruba o celular.

## Personal e ajuste fino (22/12/2026, 4ª rodada) — não quebrar
- **Personal** (`components/pages/Personal.tsx`, `personal.css` `ps-*`; 1ª tela ao entrar numa área com linha): junta recorte + carteira + lista salva + o que a pessoa mais abre (`components/usage.ts`, só no navegador). Contas: carteira → lista → mais abertas → maiores volumes do recorte, sempre dizendo de onde veio. Manchete e avisos são regra, sem IA. **Nunca nome de médico nem indicação de congresso**: matriz palco × contas conta especialistas por hospital e ordena congressos por data. "Quem paga" não soma fontes. `bidVsMarket` compara edital aberto × preço homologado só em grupo com 8+ editais e diferença de até 4× (mais que isso = outro produto). Ritmo (3 meses × mesmos meses do ano anterior) só com 40+ no período anterior.
- **Ajuste fino** (`app/fino.css`, última camada): letra mínima 12 px; rótulo em frase normal, nunca caixa alta espaçada; controles do cabeçalho em uma linha; quatro faixas de largura (≤640, 641–1080, 1081–1240, acima). O menu lateral some em 1080 px e a grade tem de acompanhar (antes sobrava uma coluna vazia de 861 a 1080). Mudou largura → conferir 320 a 1440.

## Porta de leitura, menu de 10 lugares, sistema vivo e módulo legal (22/12/2026, 5ª rodada) — não quebrar
- **Motores e robôs não se mexem** (ordem do Thiago): nada em `worker/`, `lib/crawler/`, `.github/workflows/`, nem desligar fonte, sem ele pedir. Repositório fica aberto.
- **Leitura só pelo servidor**: navegador → `/api/dados/<tabela>` → Supabase. A chave do dia nunca chega ao navegador. A rota tem lista de tabelas (`T`), tempo de cache (10 min bases, 1 min congressos, 0 ao vivo) e a trava do plano: cliente só lê área/linha/CBO/procedimento/congresso do contrato (403 fora disso); tabela interna devolve vazio. Tabela nova → entra em `T` com `por`; escopo das áreas em `lib/intel/escopo.ts` (audit A17). Sem Realtime no navegador: `store.ts` pergunta a cada 20 s (5 s com robô rodando).
- **Dono × cliente**: Sala de controle (funcionamento, clientes, buscas, fontes, nomes, acervo, radar) só existe para o dono; cliente que digita o endereço cai em Novidades.
- **Menu** em `components/menu.tsx`: Personal · Novidades · Congressos · Palestrantes · Temas · Hospitais · Território · Compras públicas · Ciência e regulação · Minha empresa (cliente) ou Sala de controle (dono). Páginas do mesmo assunto são abas; endereço antigo sempre abre. Personal não sai. "Pergunte à base" vive na busca do topo.
- **Sistema vivo** (`components/Vivo.tsx`): só dado real. Contagem regressiva só para relógio exato (pg_cron); motor do GitHub atrasa horas e entra pela última entrega, nunca por contagem.
- **Popup** só com `Sheet`/`Menu` de `components/Pop.tsx` (portal no body): caixa dentro da tela ficava atrás do menu.
- **Número com nome**: `components/Quem.tsx` (`Gente`, `Edital`): quem, em qual aula, em qual congresso e ano, com link. Ficha de visita impressa segue sem nomes. A tela junta os nomes; `lo_signals` nunca guarda.
- **Edição passada**: enquanto a programação nova não sai, todo número diz "edição passada, de AAAA; a programação de AAAA ainda não saiu" (`edYear`, `edWait`, `edWhere`; `past` nos sinais). Passado nunca conta como novo.
- **Mês e crescimento**: janela pela competência da base; crescimento nacional só com estados de 24 meses completos (`gapShare`).
- **Prova**: `npx tsx --env-file=.env.local scripts/prova.ts` refaz por outro caminho os números de todas as linhas (71 mil conferências) e sai com erro se um não bater. Rodar antes de publicar mudança de cálculo. Testes pesados derrubam o banco compartilhado: no máximo 2 pedidos por vez.
- **Legal**: função `lonora-conformidade` + `/privacidade`, `/termos`, `/api/titular` (pedido do titular, 15 dias), aceite de termos do cliente, registro de acesso. Dados da empresa em `lib/legal.ts` (razão social, CNPJ, endereço e encarregado a preencher). SQL de retenção em `supabase/pendente/` só com o sim do Thiago. Cliente abre a programação no site de origem, sem baixar cópia. Não afirmar que os robôs seguem robots.txt.

## Jornada, empresa, temas nas 7 áreas e limpeza (22/12/2026, 6ª rodada) — não quebrar
- **Motores e robôs intactos.** O que é da empresa cliente mora na função separada `lonora-empresa` (tabelas `lo_feedback`, `lo_reports`, colunas novas de `lo_accounts` e `lo_orgs`), rota `/api/empresa`. A empresa vem sempre do token.
- **Índice da conta**: critério sem dado (`na`) sai da conta e a tela diz "com 3 de 4 critérios". `REGRAS.versao` em `lib/intel/regras.ts` sobe quando uma regra muda (vai gravada no relatório guardado).
- **Edital aberto = `isBid`** (prazo correndo, sem credenciamento) em toda contagem; credenciamento contínuo é dito à parte. `isOpen` só para listar.
- **Preço por unidade**: `porEmbalagem` divide pela quantidade da embalagem escrita no item.
- **Contrato**: linhas (`families`), estados, acessos e data final em Clientes. `lib/quem.ts` (`whoIs`, `linhasDe`) é a trava do servidor; `ends_at` avisa, não bloqueia sozinho.
- **Fora dos palcos** (`/api/pesquisadores`, `lib/intel/foraDosPalcos.ts`): 2+ publicações com instituição brasileira e nome não localizado nas programações. A a Z, sem nota; dúvida de identidade fica fora. A consulta precisa trazer `institutions`.
- **Particular e planos**: piso da CIHA, abaixo de 5 vira "menos de 5" e particular/planos não se separam (subtração revelaria). Nunca somar à ANS.
- **Retirada de nome** (LGPD): com ficha → `admin_ocultar`; sem ficha (só autor ou CNES) → `admin_bloquear_nome` (chave `bloqueio:`). `/api/dados/lo_works` tira os nomes bloqueados dos autores; a lista nunca vai ao navegador.
- **Leitor do acervo** (`lib/acervo.ts`): xlsx, PDF com texto, docx, pptx, html, csv. Sem IA. Propõe, você revisa, só preenche congresso sem grade e recusa dia fora da edição.
- **Temas** nas 7 áreas (`THEMES`). Tema sem palestra lida nunca vira cartão com zero; menos de 300 palestras mostra "Base pequena".
- **Carga por tela** (`T()` em App.tsx, `next/dynamic`): tela nova entra ali, nunca com import direto. O mapa (`BrazilMap.tsx`) só carrega no Território. `sideEffects` no package.json: módulo com efeito ao importar precisa entrar na lista.
- **Código morto removido** (Calendar, Congresses, Insights, People, Sponsors, Overview, Orb, gráficos antigos, 144 classes de CSS). Para rever: commit e2a3ec5.

## Vou patrocinar: retirada (22/12/2026)
- Ordem do Thiago: "isso não é um CRM". A página saiu do menu, do Personal, da tela inicial, da ficha do congresso e do site. Cópia inteira no ramo `guardado-vou-patrocinar`. A função `lonora-empresa` e a tabela `lo_patrocinios` ficaram no banco, sem uso. Só volta se ele pedir.

## Padrão único e informação mastigada (22/12/2026, 9ª rodada) — não quebrar
- **Padrão visual** em `app/padrao.css` (última camada): azul-noite `--noite`/`--tinta`, papel frio, uma letra só (Inter com tamanho óptico; Outfit apenas no logotipo), títulos 560 com espaço -.045em, sem caixa alta espaçada, raios e sombras em medida única. Cor nova, tamanho novo ou preto novo não entra: usar os tokens. Vale também para o site e para `landing-captura`. Fundo fixo é `body::before` (nunca `background-attachment: fixed`: trava no iPhone).
- **Todo número diz o que é**: "+27 procedimentos", "14 aulas sobre aorta, com 12 médicos", "6 de 7 hospitais". Nada de "14d", "8 equip.", número solto à direita. Estado com preposição certa: `emUF`/`deUF` em `lib/intel/themes.ts`. "Maioria" só quando é mais da metade.
- **Quem**: `Gente` mostra primeiro quem falou da linha (selo "Falou da sua linha"), depois os outros, sempre de A a Z. Título que é cargo ou abertura nunca aparece como tema de aula.
- **Personal**: capa com uma ideia por linha (contas, palco, editais), nunca parágrafo corrido.
- **PersonalArea** (`components/pages/PersonalArea.tsx`): oncologia, endocrinologia e hematologia (sem linha de dispositivo) também abrem na Personal, com congressos, temas e quem falou.
- **Curadoria humana**: na capa do site (foto `img/equipe.webp`, 2º quadro, e a frase fixa), no método e nas dúvidas. Texto aprovado: pessoas pesquisam e conferem; a IA ajuda a localizar programações; números e conclusões seguem regra fixa, sem IA. Não prometer tamanho de equipe nem que cada dado foi conferido à mão.
- **Sem dinheiro como argumento de valor** (Thiago: "colocando um preço em dinheiro desvaloriza o produto"): nada de R$ na capa do Personal nem "quanto a Lonora te trouxe". R$ só onde é dado de mercado (Compras, Resumo executivo). O bloco de dinheiro do Personal foi retirado; no lugar, **A ligação de hoje** (médico que falou da linha e atende em uma conta; rodízio diário de A a Z, nunca por mérito).
- **O encontro** = símbolo da Lonora: fios que correm separados e acendem onde se cruzam. Ícone `Encontro` (Gem.tsx) só ao lado do que nasceu de cruzamento de verdade; no site, seção `#encontro` (canvas) logo abaixo dos números. Frase: "Os dados são públicos. O encontro é Lonora."
- **Cliente de uma especialidade só** entra direto nela (`Direto` em App.tsx), sem tela de escolha, sem "Trocar" e sem menção às outras; o servidor recusa o resto (403). Acesso de teste: empresa "Teste · Indústria Vascular", `teste@lonora.test` (senha gerada pelo dono em Clientes).
- **Edital republicado** (mesmo órgão, mesma quantidade, mesmo valor, até 90 dias) conta uma vez em qualquer soma: `sumItems`.
- **Citou número de pessoas, mostra os nomes na mesma frase** (`Nomes` em Quem.tsx: os primeiros à vista e "e mais N" abre no lugar). Equipe no palco falando de outro assunto não é notícia para a linha. Próximos congressos: os do calendário e, se nenhum traz o tema, os que já trouxeram, sempre por data.
- **Nome de hospital** passa por `nomeHosp` (sem prefixo de secretaria, sem sigla repetida, sem cidade colada), só na tela: a ligação com estudos usa o nome oficial.
- **Site, parte das equipes** (`.pq`): resposta já aberta para cada equipe, sobre a foto do auditório no azul da capa; no celular as quatro ficam abertas.
- **Listas no celular** em porções de 24 (`useMore`). Teste de botões: apertar todos, como cliente e como dono, no computador e no celular, antes de publicar.

## Página pública nova (22/12/2026) — não quebrar
- `/conheca` é um arquivo próprio: `public/conheca/index.html` (rewrite em `next.config.mjs`), sem React. Substitui `Landing.tsx`/`landing.css` (para rever: commit fb7455d).
- **Capa e rodapé vieram do HTML do Thiago e não mudam** sem ele pedir. As **sete etapas** ("Do palco do congresso até os seus estados", texto da 7ª trocado a pedido dele em 23/12, `lx-bridge`) e o **fecho com as luzes** (`lx-final`, aurora) foram mantidos da página anterior a pedido dele: não mexer no desenho nem no texto. As sete fotos (`img/etapa-*.webp`) são tratadas no azul-noite da capa, também a pedido dele: foto nova nessa parte entra com o mesmo tratamento. As **quatro ligações** (`ponte`) usam os números da tela inicial do sistema.
- Números = foto da base em 22/12/2026 (706 edições, 11.108 participações, 4.241 hospitais com produção em 12 meses, 2.038 compras já sem repetição e sem item fora da linha, R$ 6,8 bi, 8,8 mil publicações, 537 estudos). Atualizar todos juntos e a data. O mesmo número não pode aparecer com dois valores na página.
- Movimento respeita `prefers-reduced-motion`; a capa anda sozinha até alguém escolher.
- **Dois degradês de título** (pedido do Thiago): fundo escuro = branco → lilás → azul; fundo claro = roxo #6E4FE0 → azul #1478B0 → verde #0E9E8A (`em.gc` em `app/fino.css`; no site, `h2 em` das seções claras). Só em parte de alguns títulos, nunca em todos.

## A folha: um padrão em toda página (22/12/2026, 10ª rodada) — não quebrar
- **`app/folha.css` é a última camada.** Toda página começa igual: `Head` (título, uma linha, ações e Recorte) e `Capa` (`components/Folha.tsx`): a resposta em uma frase no azul-noite e até quatro fatos ligados pelos fios. Embaixo, papel contínuo com linha fina: **nunca caixa dentro de caixa**. Sem cor nem letra nova.
- `.page` é contêiner de tamanho (`container-type`): popup e tela cheia vão por portal; folha com largura própria (`.lo-visit`, `.em-rel`) e impressão ficam `normal`, senão encolhem até sumir.
- **Congressos** mora em `components/pages/Congressos.tsx` (ano em meses, capa com quatro fatos, quem falou com aula e hospital). **Encontros** (`components/Encontros.tsx`) liga hospital e congresso. **Edição que ainda vai acontecer nunca é citada como passada**: o texto diz "edição de AAAA" (`dito`).
- **Mapa vivo** (`components/system/WireMap.tsx`, `mapa.css`): tela inteira por portal, nada na frente, explicação só no rodapé.
- **Linha feita só no ambulatório** (acesso, diag_cardio, diag_vasc): `components/Ambulatorio.tsx` lê o SIA/SUS. Enquanto o motor não leu os 27 estados, o texto diz "nos N estados já lidos", nunca "no Brasil".
- **Texto de edital**: "com itens da linha", nunca o nome de um produto que pode não estar no item. **Contagem única**: palestrantes e temas contam os mesmos congressos (aula, sem mesa).
- Nomes oficiais sem acento passam por `lib/intel/acentos.ts`. Produto com ® em simpósio patrocinado sai do título (`semMarca`).

## Site: a plataforma aberta em camadas (22/12/2026) — não quebrar
- A parte `#plataforma` do `/conheca` não é mais print com descrição (o Thiago reprovou: "parece só um print"). É a própria interface em HTML, com profundidade 3D, que se abre conforme a rolagem: Congressos → Território (mapa deitado com torres de volume) → Personal (com celular). Estilos `pl-*`, o JS move só `transform` e `opacity` e persegue a rolagem com inércia (a versão por variável CSS travava). Fios, anéis e torres animam uma vez, por transição, com a classe `go`. Nada de `backdrop-filter` nem `filter` nas cenas. **O menu da esquerda fica parado**: só o texto troca, no mesmo lugar (pedido do Thiago).
- Estilo da lista de capítulos sempre com filho direto (`.pl-caps>li`): as cenas têm listas dentro. No celular cada cena entra no seu capítulo; quem prefere menos movimento vê tudo parado.
- Nome de médico nunca aparece no site: barra desfocada. `tela1–3.webp` e `tela-fone.webp` = telas reais com nomes desfocados.

## Filme retirado (23/12/2026)
- O Thiago reprovou ("narração robótica, efeitos que parecem PPT, explicação ruim"). Saiu do site com a janela e os arquivos (para rever: commit 0408722). O botão da capa, "Ver a plataforma", desce até `#plataforma`. Não pôr outro filme sem ele aprovar uma amostra antes.
- A página do site se edita direto em `public/conheca/index.html`.

## Lógica fina depois da leitura dos 30 usuários (22/12/2026) — não quebrar
- **O que não é aula** (`lib/intel/naoAula.ts`): cerimônia, intervalo, rótulo ("Debatedores"), número de pôster ou cidade não conta como aula, em nenhuma tela. Só quando o título inteiro é isso.
- **"Do mais urgente"** = o que tem prazo vem primeiro, pela data (`due` em `Insight`); o resto, pela força do sinal.
- **Credenciamento contínuo** nunca conta como edital com prazo (Oportunidades diz à parte quem mantém).
- **Tendência de tema** só vira manchete com 3+ congressos lidos nos dois anos.
- Contagem ao lado de filtro respeita o recorte. Sigla repetida no fim do nome do hospital sai em `nomeHosp`. Artigo já datado do ano que vem fica fora do gráfico por ano.

## 11ª rodada: a tela julgada pelo olho (22/12/2026) — não quebrar
- O Thiago pediu que a simulação dos 30 usuários julgasse **o que aparece, o formato, a linguagem e a estrutura**, não o volume de dados. Nota baixa por falta de dado não vale.
- **Linguagem**: nunca "recorte" na tela. O botão do topo é **Vendo** (linha · estados); no texto, o lugar por extenso (`noLugar`, `doLugar` em `lib/intel/themes.ts`: "Em São Paulo e no Paraná"). "Preço típico", nunca "preço do meio". Sinal é frase inteira ("Hospital X: ata de preços vence em 30 dias"), com o motivo à vista e "De onde vem" para as fontes. "Decidir", não "Responder".
- **Atalhos da página** (`components/Guia.tsx`): página longa tem fila de atalhos que acompanha a rolagem e só aponta para parte que está na tela. Mudou um título → conferir o `mapa` da página.
- **Celular**: no Personal, as partes de análise vêm fechadas com a resposta escrita (`Sec` com `cel` e `resumo`); um toque abre. Comandos do topo em uma fila só, depois do título. Capa com fatos em 2 colunas.
- **Abre na linha da pessoa**: Temas e Palestrantes já abrem no tema da linha (`temaDaLinha`); "Todos os temas" a um toque.
- **Ordem**: Compras abre com os editais abertos, depois preços e atas. O que mudou só traz o que é novo; o que saiu da lista fica no fim, fechado, com o motivo. "O que vem aí" segue a data.
- **Item de edital** passa por `itemClaro` (`lib/intel/itemClaro.ts`): "Endoprótese de aorta: abdominal, bifurcada". Texto completo só no edital oficial.
- **Edital com hora** fecha na hora (`isOpen`), igual em todas as telas.

## A cor do tempo (23/12/2026, ordem do Thiago: "sempre respeitar") — não quebrar
- Frase que diz que a programação é da **edição passada** (com o ano) = **laranja** (`tx-past`, token `--passada`). Frase da **programação atual** = **verde piscina** (`tx-cur`, token `--atual`). "Programação ainda não saiu/não publicada" fica neutra. No fundo escuro os tokens trocam sozinhos para o tom claro.
- Um lugar só: `components/Tempo.tsx`. Passe o texto por `<Tm>` e a frase ganha a cor; `Capa`, `Sec`, `Linha`, `ShareRing`, sinais e `Encontros` já passam. Texto novo que cite edição entra por `<Tm>` ou `<Base>`, nunca solto.
- Vale também para as aulas na agenda de Congressos e para o congresso ao lado de cada nome (`Gente`). Laranja e verde nunca dividem a mesma conta.

## Três sinais: diamante, check e brilho (23/12/2026, aprovados pelo Thiago) — não quebrar
- Um lugar só: `components/Selo.tsx`. **Diamante** = descoberta, nasceu de duas ou mais bases cruzadas, sempre com o nome das bases ("Descoberta: cruza compras públicas e produção do SUS"). **Check** = dado de fonte oficial. **Brilho** = novo desde a última visita, some depois de visto (`useNovo`). Nas capas, quem decide é o nome do fato (`CRUZA` e `OFICIAL` em `Folha.tsx`).
- Coroa, estrela e medalha não entram (parecem nota de médico ou indicação de congresso). Nenhum sinal ao lado do nome de uma pessoa. O antigo `Gem` solto saiu das telas.

## Abre na hora, zero frustração (23/12/2026, ordem do Thiago) — não quebrar
- **Nunca "Carregando", "está demorando" nem botão de recarregar.** A espera é `components/Abrindo.tsx`: a página já no formato, contando o que chegou. Pedaço de página: `Waiting`.
- **`lib/cofre.ts`** guarda a última leitura no navegador (IndexedDB): por pessoa, 3 dias, apagada ao sair, ao encerrar a sessão ou ao trocar de conta (dito em /privacidade). A leitura nova chega por trás e só troca a tela se mudou (assinatura do conteúdo).
- **Sem limite de tentativas**: caiu o sinal, espera voltar e continua (`respira`). Pedido parado no meio é refeito (`baixa` em lib/supa.ts). Base que não respondeu é pedida de novo por trás.
- **Leitura comprimida**: a tela manda `x-gz: 1` e ela mesma abre (o Next retira o cabeçalho content-encoding).
- **Duas fases** em `loadLonoraRaw`: núcleo (hospitais, produção, vínculos, leituras dos motores) abre Congressos; o resto vem depois. Tela que usa o resto espera `lo.done`.
- **"Não lida" não existe na tela**: edição futura = "Aguardando programação"; passada = "Em pesquisa".
- **Mapa vivo no celular**: mapa de pé em cima, conversa embaixo (`.mv.cel`), até 1080 px.
- **Site, `#bastidor`**: o trabalho por trás (mostra a dificuldade sem dizer "não copie"). Situações fictícias avisadas; contagens reais e datadas. Nunca prometer tamanho de equipe.

## Etapa 1: a Lonora não guarda dado do cliente, hospitais no palco e a voz do congresso (23/12/2026) — não quebrar
- **Nada que pareça CRM** (ordem do Thiago): carteira, lista salva, produtos, decisões, etapas, relatórios guardados e exportação para CRM estão fora da tela. O interruptor é `GUARDA_CLIENTE` em `lib/guarda.ts` (desligado): o servidor também recusa gravar (403). Nada foi apagado do banco. A Lonora guarda só o acesso: login, contrato, aceite dos termos e registro de acesso. Linhas e estados ficam no navegador. Só religar se ele pedir.
- **Só o congresso fala pelo congresso** (Thiago, 23/12): a Lonora nunca gera documento sobre um congresso. O dossiê em PowerPoint/Excel foi feito e retirado antes de ir ao ar; "Salvar em PDF" da ficha, a exportação da programação e da base de palestras saíram para o cliente. Continua tudo na tela: congresso, aula, quem falou, hospital e cruzamento. Toda ficha de congresso traz o aviso `cg-ind` (não é material oficial, programação e cotas só com o organizador) e o site oficial. Não escrever "sem vínculo com o organizador". Não fazer roteiro nem book. Pode existir uma leitura do MERCADO (linha e estados), com congresso só como lugar da aula: mostrar ao Thiago antes.
- **Risco de terceiros antes de montar**: todo pedido novo passa primeiro pela pergunta "alguém citado aqui pode reclamar?" (organizador, médico, hospital, empresa).
- **Hospitais no palco** (`components/pages/Palco.tsx`, aba em Hospitais): hospital por volume no SUS, pessoas de A a Z, aula e congresso com a cor do tempo. Abre pronto pelos estados e pela linha.
- **Aneurisma nem sempre é aorta**: a regra da linha aorta (`talk` em lonora.ts) deixa fora safena, poplítea, visceral, hepática, carótida, FAV e pseudoaneurisma, salvo se o título citar aorta, toracoabdominal ou ilíaca.

## Site: troca de cena lisa (23/12/2026) — não quebrar
- `#plataforma` do `/conheca`: a cena troca por classe (`on`, `foi`, `go`) com transição de `transform` e `opacity`, nunca por conta a cada quadro da rolagem. Clique no menu troca na hora. Nunca `opacity` nem `will-change` em `.pl-chao` (achata as torres do mapa). Seção fora da tela pausa a animação (`.fora`).

## Leitura do mercado e Prova do número (23/12/2026) — não quebrar
- **Prova do número**: `lib/intel/prova.ts` (fonte, período, conta e limite de cada número, pela chave do nome na tela) e `components/Prova.tsx` (botão na `Capa`). Número sem entrada no registro não ganha botão. Nome de fato novo na capa → conferir se precisa de prova.
- **Leitura do mercado** (`#/<área>/leitura`, aba do Território): `montaLeitura` (conta) e `textos` (frases) em `lib/intel/leitura.ts`; tela, PowerPoint e Excel usam os mesmos textos. Fala do MERCADO: congresso só somado, nunca pelo nome. Nome de médico só na tela; o arquivo leva quantidades. Montado no navegador, nada guardado.
- Fatia do tema por ano nunca vira "subiu" ou "caiu": os congressos lidos mudam de um ano para o outro.
- `pptxgenjs` precisa do `IgnorePlugin` no next.config e do `overrides` de `image-size`.
- **Fonte e responsabilidade** (Thiago, 23/12: "tem que ter a fonte, para saber que eu não inventei"): `RESP` em `lib/intel/prova.ts` é o texto único de quem responde pelo quê (tela, PowerPoint e Excel). Toda página do PowerPoint traz a fonte no pé; o Excel traz a aba "Programações lidas" com o endereço de cada uma (citação de fonte, A a Z, sem comparação). **Endereço de fonte é sempre o de quem publicou**, nunca a cópia guardada no nosso armazenamento (`congresses` em `store.ts` troca `/ls-programas/` pela origem). Não prometer que a responsabilidade é só da fonte: leitura, cruzamento e conta são da Lonora.
