# Lonora — Avaliação de legítimo interesse (LIA)

Documento interno. Registra por que a Lonora pode tratar dados pessoais de médicos com base no legítimo interesse (LGPD, art. 7º, IX e art. 10) e quais salvaguardas existem. Revisar com advogado antes de assinar o primeiro contrato. Atualizar sempre que mudar o que é coletado ou mostrado.

Versão: 01/01/2027 (revista na auditoria de 1/1/2027) · Responsável: a preencher com a razão social · Contato do titular: formulário em /privacidade

## 1. Quais dados pessoais entram

| Dado | Fonte pública | Por que entra |
|---|---|---|
| Nome do palestrante, papel (palestrante, moderador), título da palestra, congresso e data | Programações científicas publicadas pelos próprios congressos | Medir o evento: porte, temas, alcance |
| Nome do profissional, especialidade (CBO), estabelecimento onde atua, se atende SUS | CNES (cadastro público do Ministério da Saúde, consulta aberta) | Ligar o palco científico ao hospital e ao volume de procedimentos |
| Nome do autor, instituição informada no artigo, título, ano | Publicações científicas (OpenAlex e PubMed) | Mostrar onde a ciência do tema é produzida, inclusive por quem não está nos palcos |

**Não entram, nunca:** CPF, CNS, CRM, endereço, telefone, e-mail, foto, dado de paciente, dado de saúde, remuneração. Do CNES, o número do cartão (CNS) é usado só para gerar uma chave pseudônima (hash) que junta os vínculos da mesma pessoa; o número não é guardado.

## 2. Finalidade (teste 1)

Inteligência de mercado para a indústria de dispositivos médicos: decidir em que congressos estar, entender onde a ciência de cada tema acontece e como ela se liga aos hospitais que realizam os procedimentos. A finalidade é legítima, específica e informada ao público em `/privacidade`.

## 3. Necessidade (teste 2)

- O produto mede **eventos e instituições**. A pessoa aparece só como fato público necessário para explicar a medida ("palestrantes deste congresso atuam em hospitais que somam X% do volume").
- Listas de pessoas são em ordem alfabética (A–Z), sem nota, posição, "top", "líder de opinião" ou qualquer inferência sobre a pessoa (LGPD art. 20; Res. CFM 2.336/2023, art. 11, XIII).
- A contagem de especialistas por hospital/estado é agregada (pessoas distintas). Quando a tela cita um número de pessoas, mostra os nomes na mesma frase (de A a Z, quem falou da linha primeiro), só na tela e só para cliente com login: nunca em planilha, papel ou apresentação do cliente, e borrado no site público.
- Histórico dos editais (`lo_purchase_changes`, desde 1/1/2027): só dado de órgão público e de processo de compra; nenhum dado pessoal, nenhum fornecedor.

## 4. Balanceamento (teste 3)

| Expectativa do titular | Avaliação |
|---|---|
| Quem palestra em congresso espera que nome e tema sejam públicos e divulgados | Alta: a própria programação é publicada para divulgação |
| Quem está no CNES espera que o vínculo com o estabelecimento seja consultável | Alta: o CNES é consulta pública oficial |
| Ser ranqueado ou avaliado | Não esperado → **não fazemos** |
| Receber contato comercial a partir da base | Não esperado → a Lonora **não fornece contato** e o contrato proíbe uso para assédio comercial |

Risco ao titular: baixo a moderado. Os dados já são públicos e não há dado sensível nem nota, mas a Lonora junta três fontes (palco, CNES e artigo), e essa junção cria um retrato profissional que nenhuma fonte mostra sozinha. Por isso valem as salvaguardas abaixo, a ligação conservadora de nomes e a oposição a qualquer momento. Benefício: transparência sobre onde a ciência médica acontece.

## 5. Salvaguardas em funcionamento

1. **Oposição e exclusão** pelo e-mail acima. Efeito: `ls_people.opt_out = true` → o nome some de todas as telas e exportações; o robô e as importações não regravam (fica só como lista de supressão). No CNES, `lo_staff.opt_out` e o vínculo com o palestrante é desfeito.
2. **Ligação palestrante ↔ CNES conservadora**: nome idêntico ou contido na ordem, mesma área, candidato único no país, sobrenome comum só em nome longo. Na dúvida, não liga.
3. **Leitura protegida**: dados só com login (chave de leitura diária); nada público na internet. A cópia de trabalho das programações fica em armazenamento fechado (pasta `ls-programas` fechada em 1/1/2027: até então um endereço direto abria o arquivo sem login); só o dono e os robôs abrem, por endereço que vale 5 minutos.
7. **Leitura de sites**: o robô respeita o robots.txt de cada site (todos os coletores desde 1/1/2027), não entra em área com senha e não contorna verificação contra robôs.
4. **Sem concorrentes nem patrocinadores na tela**; empresas de simpósio satélite têm o nome retirado das grades.
5. **Rodapé legal** em todas as telas e termos em `/privacidade`.
6. **Minimização**: só os campos da seção 1.

## 6. Pendências (para o advogado)

- Validar este documento e o texto de `/privacidade`.
- Cláusula contratual com o cliente: finalidade (inteligência de mercado), proibição de contato não solicitado, de revenda e de cruzamento com outras bases para identificar pessoas.
- Definir prazo de guarda (sugestão: histórico desde 2021, revisão anual).
- Limpeza automática dos prazos prometidos em /privacidade (registro de acesso 6 meses, contatos 24 meses, tentativas de entrada 30 dias): função `lo_retencao` pronta em `supabase/pendente/`, falta ligar (primeiro vencimento: junho de 2027).
- Transferência internacional (art. 33): Vercel e GitHub processam fora do Brasil; anexar as cláusulas-padrão da ANPD (Resolução CD/ANPD 19/2024) ou o mecanismo equivalente de cada fornecedor.
- Relatório de impacto (RIPD, art. 38): recomendado pela junção de três fontes sobre profissionais.
- Registro das operações de tratamento (art. 37) e indicação do encarregado (art. 41).
