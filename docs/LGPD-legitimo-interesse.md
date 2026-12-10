# Lonora — Avaliação de legítimo interesse (LIA)

Documento interno da Longecta. Registra por que a Lonora pode tratar dados pessoais de médicos com base no legítimo interesse (LGPD, art. 7º, IX e art. 10) e quais salvaguardas existem. Revisar com advogado antes de assinar o primeiro contrato. Atualizar sempre que mudar o que é coletado ou mostrado.

Versão: 09/12/2026 · Responsável: Thiago Ferrari (Longecta) · Contato do titular: projetos@longecta.com

## 1. Quais dados pessoais entram

| Dado | Fonte pública | Por que entra |
|---|---|---|
| Nome do palestrante, papel (palestrante, moderador), título da palestra, congresso e data | Programações científicas publicadas pelos próprios congressos | Medir o evento: porte, temas, alcance |
| Nome do profissional, especialidade (CBO), estabelecimento onde atua, se atende SUS | CNES (cadastro público do Ministério da Saúde, consulta aberta) | Ligar o palco científico ao hospital e ao volume de procedimentos |

**Não entram, nunca:** CPF, CNS, CRM, endereço, telefone, e-mail, foto, dado de paciente, dado de saúde, remuneração. Do CNES, o número do cartão (CNS) é usado só para gerar uma chave pseudônima (hash) que junta os vínculos da mesma pessoa; o número não é guardado.

## 2. Finalidade (teste 1)

Inteligência de mercado para a indústria de dispositivos médicos: decidir em que congressos estar, entender onde a ciência de cada tema acontece e como ela se liga aos hospitais que realizam os procedimentos. A finalidade é legítima, específica e informada ao público em `/privacidade`.

## 3. Necessidade (teste 2)

- O produto mede **eventos e instituições**. A pessoa aparece só como fato público necessário para explicar a medida ("palestrantes deste congresso atuam em hospitais que somam X% do volume").
- Listas de pessoas são em ordem alfabética (A–Z), sem nota, posição, "top", "líder de opinião" ou qualquer inferência sobre a pessoa (LGPD art. 20; Res. CFM 2.336/2023, art. 11, XIII).
- A contagem de especialistas por hospital/estado é agregada (pessoas distintas). Nomes só aparecem sob demanda ("Ver nomes"), na ficha do hospital.

## 4. Balanceamento (teste 3)

| Expectativa do titular | Avaliação |
|---|---|
| Quem palestra em congresso espera que nome e tema sejam públicos e divulgados | Alta: a própria programação é publicada para divulgação |
| Quem está no CNES espera que o vínculo com o estabelecimento seja consultável | Alta: o CNES é consulta pública oficial |
| Ser ranqueado ou avaliado | Não esperado → **não fazemos** |
| Receber contato comercial a partir da base | Não esperado → a Lonora **não fornece contato** e o contrato proíbe uso para assédio comercial |

Risco ao titular: baixo (dados já públicos, sem dado sensível, sem perfilamento). Benefício: transparência sobre onde a ciência médica acontece.

## 5. Salvaguardas em funcionamento

1. **Oposição e exclusão** pelo e-mail acima. Efeito: `ls_people.opt_out = true` → o nome some de todas as telas e exportações; o robô e as importações não regravam (fica só como lista de supressão). No CNES, `lo_staff.opt_out` e o vínculo com o palestrante é desfeito.
2. **Ligação palestrante ↔ CNES conservadora**: nome idêntico ou contido na ordem, mesma área, candidato único no país, sobrenome comum só em nome longo. Na dúvida, não liga.
3. **Leitura protegida**: dados só com login (chave de leitura diária); nada público na internet.
4. **Sem concorrentes nem patrocinadores na tela**; empresas de simpósio satélite têm o nome retirado das grades.
5. **Rodapé legal** em todas as telas e termos em `/privacidade`.
6. **Minimização**: só os campos da seção 1.

## 6. Pendências (para o advogado)

- Validar este documento e o texto de `/privacidade`.
- Cláusula contratual com o cliente: finalidade (inteligência de mercado), proibição de contato não solicitado, de revenda e de cruzamento com outras bases para identificar pessoas.
- Definir prazo de guarda (sugestão: histórico desde 2021, revisão anual).
- Registro das operações de tratamento (art. 37) e indicação do encarregado (art. 41).
