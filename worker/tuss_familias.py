"""
Procedimentos TUSS (Tabela 22 da ANS) de cada família de produto, para o mercado privado (D-TISS hospitalar).
Lista CURADA à mão, espelhando o escopo das famílias no SIGTAP (motores.py → FAMILIES): mesmos procedimentos,
mesmos cortes (ex.: litíase sem cálculo de bexiga/corpo estranho; próstata sem biópsia/abscesso). Cada código
vale para uma família só. Regra = tipo do procedimento, como no SUS.
Fonte dos termos: TUSS 22 (ANS) e o mapeamento oficial TUSS × SIGTAP (ANS, 2017). Códigos novos da TUSS
(posteriores a 2016) entram aqui quando confirmados.
"""
A, E = "cirurgia aberta", "endovascular"
TUSS = {
  # aorta: aneurisma e dissecção
  "30906016": ("aorta", A), "30906024": ("aorta", A), "30906032": ("aorta", A), "30906083": ("aorta", A),
  "30906172": ("aorta", A), "30906393": ("aorta", A), "30910013": ("aorta", A), "30910030": ("aorta", A),
  "30912237": ("aorta", E), "40813940": ("aorta", E), "40813959": ("aorta", E),
  # dap: doença arterial periférica (pontes/endarterectomias e angioplastias periféricas)
  "30906180": ("dap", A), "30906202": ("dap", A), "30906229": ("dap", A), "30906237": ("dap", A), "30906245": ("dap", A),
  "30906253": ("dap", A), "30906261": ("dap", A), "30906270": ("dap", A), "30906288": ("dap", A), "30906296": ("dap", A),
  "30906300": ("dap", A), "30906318": ("dap", A), "30906326": ("dap", A), "30906334": ("dap", A), "30906415": ("dap", A),
  "30906113": ("dap", E), "40813177": ("dap", E), "40813185": ("dap", E), "40813215": ("dap", E), "40813266": ("dap", E), "40813355": ("dap", E),
  # varizes
  "30907136": ("varizes", "cirurgia de varizes"), "30907144": ("varizes", "cirurgia de varizes"), "30907101": ("varizes", "cirurgia de varizes"),
  "30907152": ("varizes", "cirurgia de varizes"), "30907063": ("varizes", "escleroterapia"),
  # coronária
  "30912032": ("coronaria", "angioplastia"), "30912040": ("coronaria", "angioplastia"), "30912105": ("coronaria", "angioplastia"),
  "30912180": ("coronaria", "angioplastia"), "30912199": ("coronaria", "angioplastia"), "30912261": ("coronaria", "angioplastia"),
  "30912270": ("coronaria", "angioplastia"),
  "30903025": ("coronaria", "cirurgia"), "30903033": ("coronaria", "cirurgia"), "30903017": ("coronaria", "cirurgia"),
  # valvas
  "30902010": ("valvas", "cirurgia valvar"), "30902029": ("valvas", "cirurgia valvar"), "30902037": ("valvas", "cirurgia valvar"),
  "30902045": ("valvas", "cirurgia valvar"), "30902053": ("valvas", "cirurgia valvar"),
  "30912245": ("valvas", "transcateter"), "30912253": ("valvas", "transcateter"),
  # ritmo: dispositivos implantáveis e eletrofisiologia
  "30904021": ("ritmo", "dispositivo implantável"), "30904064": ("ritmo", "dispositivo implantável"), "30904080": ("ritmo", "dispositivo implantável"),
  "30904099": ("ritmo", "dispositivo implantável"), "30904102": ("ritmo", "dispositivo implantável"), "30904129": ("ritmo", "dispositivo implantável"),
  "30904137": ("ritmo", "dispositivo implantável"), "30904145": ("ritmo", "dispositivo implantável"), "30904161": ("ritmo", "dispositivo implantável"),
  "30912016": ("ritmo", "ablação/eletrofisiologia"), "30911117": ("ritmo", "ablação/eletrofisiologia"), "30911150": ("ritmo", "ablação/eletrofisiologia"),
  "30911176": ("ritmo", "ablação/eletrofisiologia"),
  # litíase urinária (rim e ureter; sem cálculo de bexiga e sem corpo estranho, como no SUS)
  "31101224": ("litiase", "endourologia"), "31101240": ("litiase", "endourologia"), "31101259": ("litiase", "endourologia"),
  "31101275": ("litiase", "endourologia"), "31101577": ("litiase", "endourologia"), "31102220": ("litiase", "endourologia"),
  "31102310": ("litiase", "endourologia"), "31102328": ("litiase", "endourologia"), "31102360": ("litiase", "endourologia"),
  "31102379": ("litiase", "endourologia"), "31102565": ("litiase", "endourologia"), "31102581": ("litiase", "endourologia"),
  "40814076": ("litiase", "endourologia"), "40814114": ("litiase", "endourologia"),
  "31101216": ("litiase", A), "31101232": ("litiase", A), "31101330": ("litiase", A), "31101348": ("litiase", A),
  "31101356": ("litiase", A), "31102301": ("litiase", A), "31102352": ("litiase", A),
  "31101534": ("litiase", "laparoscopia"), "31102492": ("litiase", "laparoscopia"),
  # próstata
  "31201113": ("prostata", "prostatectomia"), "31201121": ("prostata", "prostatectomia"), "31201148": ("prostata", "prostatectomia"),
  "31201130": ("prostata", "ressecção/enucleação"), "31201059": ("prostata", "ressecção/enucleação"), "31201016": ("prostata", "ressecção/enucleação"),
  # quadril
  "30724058": ("quadril", "artroplastia primária"), "30724082": ("quadril", "artroplastia primária"), "30724279": ("quadril", "revisão"),
  # joelho
  "30726034": ("joelho", "artroplastia primária"), "30726255": ("joelho", "revisão"),
  # coluna
  "30715016": ("coluna", "artrodese"), "30715024": ("coluna", "artrodese"), "30715245": ("coluna", "artrodese"),
  "30715180": ("coluna", "descompressão/outros"), "30715393": ("coluna", "descompressão/outros"), "40814092": ("coluna", "descompressão/outros"),
}
