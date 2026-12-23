# Protocolo de caça e bloqueio de erros — LonSearch

> Regra de ouro: **nada vai ao ar sem passar pelos portões**, e "acho que está certo" não é evidência.
> Cada item tem **como verificar** e **o que bloqueia a publicação**. Quem muda o sistema roda o protocolo inteiro antes e depois.

Severidade (decide o que bloqueia):

| Nível | O que é | Ação |
|---|---|---|
| **S0 · Crítico** | vazamento/alteração de dados por terceiros, perda de dados, sistema fora do ar | bloqueia tudo; corrigir antes de qualquer outra coisa |
| **S1 · Grave** | resultado errado mostrado como certo, robô deixando de coletar, falha de segurança sem exploração fácil | bloqueia a publicação |
| **S2 · Médio** | erro em caso raro, texto/visual quebrado, lentidão | corrigir na mesma rodada |
| **S3 · Leve** | código sobrando, melhoria | registrar e corrigir quando passar perto |

---

## 1. Portões automáticos (`npx tsx scripts/auditoria.ts`)

O script roda tudo abaixo e **sai com erro** se algum item S0/S1 falhar. Opções: `--local` (só código), `--prod` (só produção), sem opção = tudo.

| # | Verificação | Como | Bloqueia |
|---|---|---|---|
| A1 | Tipos | `tsc --noEmit` e também com `--strictNullChecks` | S1 |
| A2 | Código sobrando | `tsc --noUnusedLocals` | S3 (só aviso) |
| A3 | Build de produção | `next build` sem erro | S0 |
| A4 | Dependências | `npm audit --omit=dev`: alto/crítico só passa se estiver na lista de exceções justificadas | S1 |
| A5 | Segredos no código e no histórico | busca de chaves (service_role, `sk-`, senha do painel, `.env`) em arquivos versionados e no `git log -p` | S0 |
| A6 | Regex com `/g` usada em `.test()` | toda constante `/…/g` não pode aparecer em `.test(` (guarda posição e falha em linhas alternadas) | S1 |
| A7 | "Hoje" em UTC | `new Date().toISOString().slice(0, 10)` como data de hoje → usar `todayBR()` | S2 |
| A8 | Link externo sem proteção | todo `href={…}` com dado externo passa por `safeHref` | S1 |
| A9 | HTML/código injetado | `dangerouslySetInnerHTML`, `eval(`, `new Function(` | S0 |
| A10 | Busca na rede sem proteção | `fetch(` no robô fora de `safeFetch`/lista permitida; `redirect: "follow"` | S1 |
| A11 | Consulta `.in(` sem lote | lista longa estoura o endereço da consulta → lotes de 80 | S2 |
| A12 | Rotas sem proteção | toda rota em `app/api/*` está atrás do login, exceto a lista pública declarada (`login`, `cron`) | S0 |
| A13 | Exportação | CSV passa por `exportCsv` (anti-fórmula) | S1 |
| P1 | Painel exige login | `/` sem cookie → redireciona para `/login` | S0 |
| P2 | APIs exigem login | `/api/admin`, `/api/run` sem cookie → 401 | S0 |
| P3 | Cabeçalhos de segurança | HSTS, `X-Frame-Options`/`frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` | S1 |
| P4 | Página pública de privacidade | `/privacidade` → 200 | S1 |
| P5 | Segredos no banco | leitura pública de `ls_private` devolve vazio | S0 |
| P6 | Dados pessoais | leitura pública de `ls_people`/`ls_appearances`/`ls_programs` sem chave → vazio | S0 (pendente) |
| P7 | Porta pública de token | gateway não emite token de escrita sem prova de origem (`cron_ticket`) | S0 (pendente) |
| D1–D12 | Invariantes de dados | ver seção 5 | S1/S2 |

---

## 2. Revisão de código (humana, arquivo por arquivo que mudou)

**2.1 Tipos e valores vazios**
- Todo campo que pode vir `null` do banco (`start_date`, `state`, `official_url`, `end_date`…) tem tratamento antes de `.slice`, `.split`, `Date.parse`.
- `||` × `??`: zero e texto vazio são valores válidos? Se sim, usar `??`.
- Divisão: todo `/ total` protege total zero (`|| 1`) e o texto não mostra `NaN`, `Infinity`, `undefined`.

**2.2 Datas e fuso**
- Datas do banco são `YYYY-MM-DD` (sem hora). Comparar como texto ou com `Date.parse` (UTC) dos dois lados.
- "Hoje" sempre `todayBR()` (Brasília). Nunca misturar hora local com UTC na mesma conta.
- Exibir com `d()` (meio-dia local) ou quebrando o texto; nunca `new Date("2026-12-05")` direto em tela (vira dia anterior no Brasil).
- Intervalo que cruza o ano mostra os dois anos. Ano bissexto (366 dias) em contas de calendário.

**2.3 Expressões regulares**
- Constantes com `/g` só em `matchAll`, `match`, `replace`. Para `.test` criar cópia sem `g`.
- `\b` não funciona com letra acentuada (`á` não é "letra" para o JavaScript): usar classes explícitas.
- Sigla de estado só em MAIÚSCULA ("PE"), nunca minúscula (vira "pé", "se", "para").
- Toda regra nova testada com 3 frases que devem casar e 3 que **não** devem.

**2.4 Assíncrono e falhas**
- Nenhuma promessa solta: `await` ou `.catch`. Nada de `forEach(async …)`.
- Toda carga de tela tem: carregando → erro com nova tentativa → vazio explicado → dados.
- Consultas em lote com limite; laço com teto de tempo (`deadline`) no robô.

**2.5 React / estado**
- Nunca ordenar (`.sort`) ou alterar arrays que vêm do estado: copiar antes (`[...lista]`).
- `useMemo`/`useEffect` com todas as dependências usadas.
- Chave (`key`) estável e única em listas.
- Navegação por `#/area/pagina/id`: id quebrado não derruba a tela (`decodeURIComponent` protegido).

**2.6 Texto e codificação**
- Página raspada: respeitar `charset` do servidor; nunca assumir UTF-8.
- Nome de pessoa normalizado (`normalizePersonName`); rótulo que não é pessoa barrado (`NOT_PERSON`).

**2.7 Regras de produto (não quebrar)**
- Sem IA no robô. Só Brasil. Só a área do motor. Só congressos (cursos, capacitação, aperfeiçoamento, lives fora).
- Nada de nota, posição ou "melhor" sobre médico (LGPD art. 20 e CFM 2.336 art. 11, XIII). Pontuação só de **evento**.
- Não mostrar concorrentes/patrocinadores na Inteligência.
- Toda resposta da Inteligência cita o tema e mostra a base usada.

---

## 3. Segurança

**3.1 Mapa de acesso (conferir a cada rota nova)**

| Porta | Quem pode | Como é barrado |
|---|---|---|
| Páginas do painel | logado | `middleware.ts` (cookie assinado pelo gateway) |
| `/api/admin` | logado | middleware + lista de tabelas/campos/ações em `RULES` + validação de área e id |
| `/api/run` | logado | middleware |
| `/api/cron` | público | só dispara busca; ticket do gateway (ver S0 pendente) |
| `/api/login` | público | freio de tentativas por IP + atraso no gateway |
| `/privacidade` | público | só texto |
| Gateway `ls-gateway` | segredo, token do login, token OIDC do GitHub | `verify` HMAC; tabelas em `ALLOWED` |
| Leitura do banco (chave pública) | **qualquer um** | RLS: só SELECT; `ls_private` sem política |
| Arquivos `ls-programas` | qualquer um (público) | só documentos já públicos; envio só com URL assinada do gateway |

**3.2 Injeção**
- HTML: nunca `dangerouslySetInnerHTML`; React escapa texto.
- Link: `safeHref` (só http/https) em todo link vindo de dado externo.
- Planilha: `exportCsv` prefixa `'` em texto começando com `= + - @`.
- Banco: só pelo cliente do Supabase (sem SQL montado com texto do usuário).
- Regex com texto do usuário: escapar antes de montar `new RegExp`.

**3.3 Rede (robô)**
- `safeFetch`: só endereço público (sem `localhost`, IPs internos, IPv4 dentro de IPv6, metadados de nuvem), redirecionamento conferido salto a salto, teto de 40 MB, `robots.txt` respeitado no caçador.
- Não contornar CAPTCHA, Cloudflare, login ou 403.

**3.4 Sessão e senha**
- Cookie `httpOnly`, `secure`, `sameSite=lax`. Token assinado (HMAC) com validade.
- Freio de tentativas no `/api/login` (8 erros/15 min por IP) e atraso de 700 ms no gateway. Pendente: freio no próprio gateway.
- Trocar senha: `update ls_private set v='NOVA' where k='app_password';`.

**3.5 Dados pessoais (LGPD)**
- Só dados públicos das programações, com link da fonte. Exclusão (`opt_out`) apaga de telas, exportações e o robô não regrava.
- Pendente S0: leitura de pessoas só com chave de leitura (após login).
- Aviso público em `/privacidade`; canal: formulário em `/privacidade`.

**3.6 Cabeçalhos HTTP**
- `Strict-Transport-Security`, `X-Frame-Options: DENY` + `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restritiva.

**3.7 Cadeia de dependências**
- `npm audit` a cada rodada; `package-lock.json` versionado; Actions do GitHub com permissões mínimas (`contents: read`, `id-token: write`).
- Exceção aceita: `postcss` dentro do `next` (só usado na compilação, sem CSS de terceiros).

---

## 4. Infraestrutura

| Item | Verificar | Esperado |
|---|---|---|
| Vercel · publicação | último deploy da `main` em `READY` com o SHA do commit | se o push não gerar deploy, criar manualmente |
| Vercel · região | `gru1` | perto do Supabase e do Brasil |
| Vercel · tempo | `maxDuration` 300 s nas rotas do robô; robô tem `deadline` interno | busca não morre no meio sem registrar |
| Vercel · agendamentos | 14 em `vercel.json` (7 áreas × busca completa e programações), sem horários colados | um não atropela o outro |
| Supabase · funções | `ls-gateway` publicado = arquivo versionado | mesma versão |
| Supabase · RLS | toda `ls_*` com RLS ligado; políticas só SELECT; `ls_private` sem política | — |
| Supabase · tempo real | só tabelas sem dado pessoal na publicação (após S0 pendente) | — |
| Supabase · cópias | backup diário do plano ativo; antes de mudança grande, cópia manual | restauração possível |
| GitHub Actions | `concurrency`, `timeout-minutes`, sem segredo no repositório (OIDC) | — |
| Buscas presas | `ls_runs` em `running` há mais de 20 min | marcar como erro |
| Restauração do painel | branches `restauracao-v1-painel-completo`, `restauracao-v2-antes-inteligencia` | existem |

---

## 5. Invariantes de dados (consultas)

| # | Regra | Falha se |
|---|---|---|
| D1 | fim ≥ início | `end_date < start_date` |
| D2 | histórico desde 2021 | `start_date < 2021-01-01` |
| D3 | duração razoável | mais de 10 dias (curso disfarçado) |
| D4 | UF válida | `state` fora das 27 siglas |
| D5 | só Brasil | `country` diferente de Brasil em congresso ativo |
| D6 | sem cursos | nome com capacitação/aperfeiçoamento/curso/webinar/live ativo |
| D7 | sem duplicata | mesma área, data ±2 dias, nome muito parecido (similaridade > 0,8) |
| D8 | fichas-ponte vazias | participação ligada a ficha com `merged_into` |
| D9 | contagens certas | `appearance_count` ≠ participações reais |
| D10 | sem órfãos | médico ativo sem participação |
| D11 | sem participação em congresso descartado | — |
| D12 | sem buscas presas | `running` há mais de 20 min |

---

## 6. Robô

- Toda fonte nova: testar sozinha (`adapter(src)`) e conferir quantos candidatos e quantos descartes por motivo.
- Idempotência: rodar duas vezes não duplica congresso, participação nem sinal (chaves estáveis).
- Grade revisada (`origin='ia'`) nunca é apagada nem substituída pelo robô.
- Programação de edição anterior nunca vai para a edição atual (`staleProgram`).
- Toda chamada externa com tempo limite, nova tentativa limitada e teto de tamanho.
- Log claro de cada descarte (fonte · motivo · quantidade).

---

## 7. Interface (cada mudança)

- Todas as telas × 7 áreas × computador (1440) e celular (390): sem erro no console, sem rolagem lateral, sem `NaN/undefined` no texto.
- Estados: carregando, vazio explicado, erro com nova tentativa.
- Telas de Inteligência só nas áreas com temas.
- Ações que gravam (fontes, radar, nomes) mostram erro se falharem.

---

## 8. Processo

**Antes de publicar:** portões automáticos `--local` → revisão manual das seções 2, 3 e 6 nos arquivos mudados → teste de telas (seção 7).
**Depois de publicar:** confirmar deploy `READY` com o SHA → `auditoria.ts --prod` → abrir 3 telas principais.
**Depois da busca automática do dia seguinte:** conferir em "Buscas e logs" que as 7 áreas terminaram, quantos novos, erros por fonte.
**Incidente:** parar a causa (desligar fonte/rota), preservar dados, corrigir, registrar no `CLAUDE.md` o que houve e a regra nova que impede repetir.
**Registro:** toda correção vira linha no `CLAUDE.md` (seção Auditoria) e, se possível, um item novo no `auditoria.ts`.

## Guardião (23/12/2026)
Antes de publicar: `npx tsx scripts/auditoria.ts --local` (inclui as regras) · `npx tsx --env-file=.env.local scripts/prova.ts` · subir a cópia de teste e `npx tsx --env-file=.env.local scripts/guardiao/telas.ts`. Qualquer número errado = S0, não publica. Depois de publicar, o workflow "Guardião e Vigia" repete tudo e grava na Sala de controle.
