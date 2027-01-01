#!/usr/bin/env python3
"""Motores de dados da Lonora (sem IA): SIGTAP, SIH/SUS, CNES, PNCP e OpenAlex.

Roda no GitHub Actions (rede livre para FTP do DATASUS e APIs do governo). Grava só pelo gateway,
com a credencial temporária do OIDC (LS_TOKEN) ou LS_SECRET local. Cada motor registra a execução em
lo_motor_runs (aceitos, barrados) e o que não passa no portão vai para lo_quarantine com o motivo.

Uso:  python worker/motores.py [sigtap sih cnes pncp ciencia]   (sem argumento = todos)
Regras de produto: compras públicas SEM fornecedor vencedor; nada sobre pacientes; nenhuma nota de médico.
"""
import io, json, os, re, sys, time, unicodedata, zipfile, tempfile, ftplib, traceback
from concurrent.futures import ProcessPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
import requests

GATEWAY = os.environ.get("GATEWAY", "https://xaadhhcqkgwnbizclmqx.supabase.co/functions/v1/ls-gateway")
SUPA = "https://xaadhhcqkgwnbizclmqx.supabase.co"
ANON = ("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhhYWRoaGNxa2d3bmJpemNsbXF4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIyNzE1MDAsImV4cCI6MjA5Nzg0NzUwMH0."
        "GoBYjzIl0ZKAteYoqr6Ct-LmF_2H0pbsAiykc_sHNho")
UA = {"User-Agent": "Lonora-Motores/1.0 (+https://lonora.vercel.app/privacidade)"}
DEADLINE = time.time() + 600
BUDGET = {"sigtap": 10, "sih": 105, "cnes": 25, "capacidade": 60, "pncp": 75, "fornecedores": 40, "ans": 120, "ciencia": 35, "estudos": 12}  # minutos por motor (a credencial se renova sozinha)
def budget(k):
    global DEADLINE
    DEADLINE = time.time() + float(os.environ.get(f"MIN_{k.upper()}", BUDGET[k])) * 60

_token_at = time.time()
def renew_token():
    """A credencial do gateway vale 3 h e a rodada semanal passa disso: no GitHub, troca por outra antes de vencer."""
    global _token_at
    url, bearer = os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL"), os.environ.get("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
    if not (url and bearer): return False
    try:
        jwt = requests.get(f"{url}&audience=lonsearch", headers={"Authorization": f"bearer {bearer}"}, timeout=60).json()["value"]
        tk = requests.post(GATEWAY, json={"action": "oidc_ticket", "jwt": jwt}, timeout=60).json().get("token")
        if not tk: return False
        print(f"::add-mask::{tk}")  # o GitHub esconde o valor nos registros
        os.environ["LS_TOKEN"] = tk; _token_at = time.time()
        return True
    except Exception as e:
        print(f"  ! credencial não renovada: {type(e).__name__}"); return False

def auth():
    s = os.environ.get("LS_SECRET")
    if s: return {"secret": s}
    if time.time() - _token_at > 100 * 60: renew_token()
    return {"token": os.environ["LS_TOKEN"]}

def gw(body, tries=4):
    last, renewed = None, False
    for i in range(tries):
        try:
            r = requests.post(GATEWAY, json={**auth(), **body}, timeout=120)
            if r.status_code == 401:
                if not renewed and renew_token(): renewed = True; continue  # em qualquer tentativa, uma vez
                raise SystemExit("gateway: não autorizado")
            r.raise_for_status()
            return r.json()
        except SystemExit: raise
        except Exception as e:
            last = e; time.sleep(2 * (i + 1))
    raise last

def upsert(table, rows, on, chunk=400):
    errs = 0
    for i in range(0, len(rows), chunk):
        res = gw({"ops": [{"action": "upsert", "table": table, "payload": rows[i:i + chunk], "onConflict": on}]})["results"]
        if res and isinstance(res[0], dict) and res[0].get("error"):
            errs += 1; print(f"  ! {table}: {res[0]['error']}")
    if errs and CUR: CUR.wf[table] = CUR.wf.get(table, 0) + errs  # gravação recusada nunca passa em silêncio (ver Motor.finish)
    return errs

_key = None
# ordem fixa por chave: sem ORDER BY o banco não garante a mesma ordem entre páginas (linhas repetem ou somem)
READ_ORDER = {"lo_procedures": "code", "lo_establishments": "cnes", "lo_staff": "cnes,pkey", "lo_capacity": "cnes,comp", "lo_purchases": "id",
              "lo_works": "id", "lo_trials": "id", "lo_ans_files": "file", "lo_sus_production": "cnes,comp,proc", "lo_v_person_areas": "person_id",
              "ls_people": "id", "ls_appearances": "id", "ls_congresses": "id", "lo_motor_runs": "id"}
def read(table, select="*", params=None):
    global _key
    if _key is None: _key = gw({"action": "read_key"}).get("key")
    out, off = [], 0
    params = dict(params or {})
    if "order" not in params and table in READ_ORDER: params["order"] = READ_ORDER[table]
    while True:
        h = {"apikey": ANON, "authorization": f"Bearer {ANON}", "x-ls-read": _key or "", "Range": f"{off}-{off + 999}"}
        r = requests.get(f"{SUPA}/rest/v1/{table}", params={"select": select, **params}, headers=h, timeout=60)
        r.raise_for_status()
        part = r.json(); out += part
        if len(part) < 1000: return out
        off += 1000

CUR = None  # motor em execução: http_get e upsert anotam nele as falhas
# motivo que quer dizer "a FONTE falhou" (não é barrado por regra): conta como leitura que ficou faltando
SRC_FAIL = re.compile(r"respondeu|não lido|falha|indispon|não respondeu|planilha não encontrada|erro ao ler|timeout", re.I)
class Motor:
    def __init__(self, motor):
        global CUR
        self.motor, self.ok, self.bad, self.notes = motor, 0, 0, {}
        self.wf, self.sf, self.hf, self.calls = {}, 0, 0, 0
        CUR = self
        res = gw({"ops": [{"action": "insert", "table": "lo_motor_runs", "payload": {"motor": motor}}]})["results"][0]
        self.id = (res[0] if isinstance(res, list) else res or {}).get("id")
        self.q = []
    def reject(self, ref, reason, raw=None):
        self.bad += 1
        if SRC_FAIL.search(reason or ""): self.sf += 1
        if len(self.q) < 500: self.q.append({"motor": self.motor, "ref": str(ref)[:300], "reason": reason[:300], "raw": raw})
    def finish(self, status="ok"):
        """ok = leu tudo · parcial = parte da fonte não respondeu, gravação recusada ou prazo acabou (a tela mostra a lacuna) · erro = não leu.
        A decisão mora AQUI: motor que se diz "ok" com falha anotada é rebaixado, venha a falha de onde vier."""
        fails = max(self.sf, self.hf)
        if status == "ok":
            cut = time.time() > DEADLINE
            tol = int(self.calls * 0.01) if self.calls >= 100 else 0  # portal do governo: até 1% de pedidos perdidos em leitura grande
            if (fails or self.wf) and not self.ok: status = "erro"
            elif self.wf or cut or fails > tol: status = "parcial"
            if cut: self.notes = {**(self.notes or {}), "prazo": "acabou antes do fim; continua no próximo ciclo"}
        if fails: self.notes = {**(self.notes or {}), "leituras_sem_resposta": fails}
        if self.wf: self.notes = {**(self.notes or {}), "falhas_gravacao": self.wf}
        if self.q:
            for i in range(0, len(self.q), 200):
                gw({"ops": [{"action": "insert", "table": "lo_quarantine", "payload": self.q[i:i + 200]}]})
        gw({"ops": [{"action": "update", "table": "lo_motor_runs", "payload": {"id": self.id, "status": status, "finished_at": datetime.now(timezone.utc).isoformat(), "accepted": self.ok, "rejected": self.bad, "notes": self.notes}}]})
        print(f"[{self.motor}] {status}: {self.ok} aceitos, {self.bad} barrados")

def http_get(url, params=None, timeout=60, tries=4):
    """GET com nova tentativa: portais do governo derrubam conexão e respondem 429/5xx com frequência."""
    last = None
    if CUR: CUR.calls += 1
    for i in range(tries):
        try:
            r = requests.get(url, params=params, headers=UA, timeout=timeout)
            if r.status_code in (429, 500, 502, 503, 504):
                last = RuntimeError(f"{r.status_code}"); time.sleep(3 * (i + 1)); continue
            return r
        except requests.RequestException as e:
            last = e; time.sleep(3 * (i + 1))
    class _R:  # resposta "vazia" para o motor seguir e registrar o motivo
        status_code = 599
        text, content = "", b""
        def json(self): return {}
    if CUR: CUR.hf += 1
    print(f"  ! {url}: {last}")
    return _R()

def norm(s):
    s = unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode().upper()
    return re.sub(r"\s+", " ", s).strip()

# ---------------------------------------------------------------- M01 · Taxonomia (SIGTAP)
# Cada família de dispositivos = um dicionário (sem IA). "sigtap": grupos de código aceitos, termo que puxa o
# procedimento, núcleo que confirma a família e exclusões. "opm": materiais (grupo 0702). "pncp": termos de busca;
# "item"+"ctx": o item do edital precisa casar com os dois. "oa": buscas no OpenAlex; "oa_title": o título precisa casar.
FAMILIES = {
  "aorta": {"area": "vascular",
    "groups": ("0406",), "pull": r"AORT|ANEURISMA|ENDOPROTESE|DISSECCAO|ILIAC",
    "core": r"ANEURISM|DISSECCAO|ENDOPROTESE|TROCA DE AORTA|TROCA DE ARCO",
    "out": r"BALAO|CRIANCA|ESTENOSE|MEMBRANA|INTERRUP|ANOMALIA|FISTULA|RAIZ|SUPRA.?AORT|NAO AORT|INTERVENTRIC|ANGIOPLASTIA|PONTE|VALV|CORONAR|CAROTID|CEREBR|PESCOCO|PSEUDOANEURISMA|VISCER|VEIA",
    "opm": r"ENDOPROTESE AORT", "rule": lambda n: "endovascular" if "ENDOVASCULAR" in n else "cirurgia aberta",
    "pncp": ["endoprótese aórtica", "endoprotese aorta", "endoprótese bifurcada", "endoprótese torácica", "endoprótese vascular", "stent graft", "aneurisma de aorta"],
    "item": r"ENDOPROTESE|STENT GRAFT|STENT-GRAFT|ENDOGRAFT|EXTENSAO ILIACA|EXTENSOR ILIACO", "ctx": r"AORT|ANEURISM|BIFURC|TORACIC|ILIAC|EVAR|TEVAR", "xitem": r"TRAQUE|ESOFAG|BILIAR|BRONQ|COLON|DUODEN|URETR|CEREBR|INTRACRAN|CORONAR|VASCULAR PERIFERICA|POPLIT|CAROTID",
    "oa": ["endovascular aneurysm repair", "abdominal aortic aneurysm", "thoracic aortic aneurysm", "aortic dissection", "thoracic endovascular aortic repair", "aortic endograft", "endoleak"],
    "oa_title": r"aort|aneurysm|endoleak|evar|tevar|endograft"},
  "dap": {"area": "vascular",
    "groups": ("0406",), "pull": r"ANGIOPLASTIA|PONTE|FEMOR|POPLIT|ILIAC|TROMBOENDARTERECTOMIA|TROMBOEMBOLECTOMIA|MEMBRO",
    "core": r"ANGIOPLASTIA INTRALUMINAL (DE AORTA|DE VASOS (DAS EXTREMIDADES|DOS MEMBROS))|PONTE.*(FEMOR|POPLIT|DISTAL|TIBIAL)|AORTO.?FEMUR|AORTO.?ILIAC|FEMORO|TROMBOEMBOLECTOMIA|BIFURCACAO AORTO",
    "out": r"CORONAR|CAROTID|CEREBR|INTRACRAN|RENAL|VENOS|SUPRA.?AORT|PESCOCO|VISCERA|MESENTER|CRIANCA|FISTULA|ARTERIOVENOS",
    "opm": r"STENT (?!CORONAR).*(PERIFER|AUTO.?EXPANS|ILIAC|FEMOR)|BALAO .*PERIFER", "rule": lambda n: "endovascular" if "ANGIOPLASTIA" in n else "cirurgia aberta",
    "pncp": ["stent periférico", "stent autoexpansível", "balão farmacológico periférico", "cateter balão periférico", "stent femoral"],
    "item": r"STENT|BALAO|CATETER BALAO", "ctx": r"PERIFER|FEMOR|POPLIT|ILIAC|INFRAPOPL|AUTO.?EXPANS|FARMACOL", "xitem": r"\\bVENOS[OA]\\b|ESCALPE|ABOCATH|INTRAVEN|ENDOPROTESE DE AORTA|CORONAR|BILIAR|URETR|TRAQUE|ESOFAG|INTRACRAN|CEREBR|CAROTID|RENAL|NEURO",
    "oa": ["peripheral artery disease", "critical limb ischemia", "femoropopliteal", "infrapopliteal angioplasty", "drug-coated balloon peripheral"],
    "oa_title": r"peripheral|limb|femoro|poplit|claudication|lower extremit"},
  "varizes": {"area": "vascular",
    "groups": ("0406", "0309"), "pull": r"VARIZES|SAFENA|ESCLEROTERAP|VENOS|TERMOABLA",
    "core": r"VARIZES|SAFENA|ESCLEROTERAP|TERMOABLA", "out": r"ESOFAG|GASTR|HEMORROID|VARICOCELE|CORONAR|PONTE",
    "opm": r"(?!)", "rule": lambda n: "escleroterapia" if "ESCLEROTERAP" in n else "cirurgia de varizes",
    "pncp": ["termoablação venosa", "radiofrequência varizes", "laser endovenoso", "espuma de polidocanol", "cateter de radiofrequência endovenosa"],
    "item": r"RADIOFREQ|LASER|TERMOABLA|ENDOVENOS|POLIDOCANOL|ESCLEROS|CIANOACRILATO", "ctx": r"VARIZ|VENOS|SAFEN|ENDOVENOS|POLIDOCANOL",
    "oa": ["varicose veins", "chronic venous insufficiency", "endovenous thermal ablation", "great saphenous vein"],
    "oa_title": r"varicose|venous|saphen|endovenous"},
  "coronaria": {"area": "cardiologia",
    "groups": ("0406",), "pull": r"CORONAR|MIOCARD",
    "core": r"ANGIOPLASTIA CORONAR|STENT|REVASCULARIZACAO MIOCARD|ATERECTOMIA CORONAR", "out": r"CRIANCA|CONGENIT|PERIFER|CAROTID",
    "opm": r"STENT.*CORONAR|STENT FARMACOL|BALAO.*CORONAR", "rule": lambda n: "cirurgia" if "REVASCULARIZACAO" in n else "angioplastia",
    "pncp": ["stent coronário", "stent farmacológico", "cateter balão coronário", "stent coronariano"],
    "item": r"STENT|BALAO|CATETER", "ctx": r"CORONAR|FARMACOL|ANGIOPLAST", "xitem": r"PERIFER|BILIAR|URETR|TRAQUE|ESOFAG|INTRACRAN|CEREBR|ENDOPROTESE",
    "oa": ["percutaneous coronary intervention", "drug-eluting stent", "coronary artery bypass grafting", "acute myocardial infarction angioplasty"],
    "oa_title": r"coronary|stent|\bpci\b|myocardial infarction|bypass graft"},
  "valvas": {"area": "cardiologia",
    "groups": ("0406",), "pull": r"VALV|VALVOPLASTIA|TRANSCATETER",
    "core": r"VALV|TRANSCATETER", "out": r"CRIANCA|VENOS|URETR|URETER|HIDROCEF|ASCITE|INTRODUTOR|DERIVA",
    "opm": r"VALV|BIOPROTESE", "rule": lambda n: "transcateter" if ("TRANSCATETER" in n or "PERCUT" in n or "TAVI" in n) else "cirurgia valvar",
    "pncp": ["prótese valvar", "válvula aórtica transcateter", "bioprótese valvar", "TAVI", "prótese valvar mitral"],
    "item": r"VALV|BIOPROTESE|TAVI|TRANSCATETER", "ctx": r"AORT|MITRAL|TRICUSP|CARDIAC|TRANSCATETER|BIOPROTESE",
    "oa": ["transcatheter aortic valve", "aortic stenosis", "mitral regurgitation", "heart valve surgery"],
    "oa_title": r"valv|tavi|tavr|mitral|aortic stenosis"},
  "ritmo": {"area": "cardiologia",
    "groups": ("0406",), "pull": r"MARCAPASSO|MARCA-PASSO|DESFIBRIL|CARDIOVERSOR|RESSINCRONIZ|ELETROFISIOL|ABLACAO|GERADOR",
    "core": r"MARCAPASSO|MARCA-PASSO|DESFIBRIL|CARDIOVERSOR|RESSINCRONIZ|ELETROFISIOL|ABLACAO", "out": r"VARIZ|PROSTAT|CEREBR|MEDULA|NEURO|FRENIC|VAGAL",
    "opm": r"MARCAPASSO|MARCA-PASSO|CARDIODESFIBRILADOR|RESSINCRONIZ|ELETRODO|GERADOR", "rule": lambda n: "ablação/eletrofisiologia" if ("ABLACAO" in n or "ELETROFISIOL" in n) else "dispositivo implantável",
    "pncp": ["marcapasso", "cardiodesfibrilador implantável", "gerador de pulso cardíaco", "cateter de ablação", "ressincronizador cardíaco"],
    "item": r"MARCAPASSO|MARCA-PASSO|DESFIBRILADOR|RESSINCRONIZ|GERADOR DE PULSO|ABLACAO|ELETRODO", "ctx": r"CARDI|MARCAPASSO|MARCA-PASSO|DESFIBRIL|ABLACAO|ATRIAL",
    "oa": ["pacemaker implantation", "implantable cardioverter defibrillator", "catheter ablation atrial fibrillation", "cardiac resynchronization therapy"],
    "oa_title": r"pacemaker|defibrillator|ablation|arrhythm|atrial fibrillation|resynchroni"},
  "litiase": {"area": "urologia",
    "groups": ("0409", "0309"), "pull": r"LITOTRIP|LITOTOMIA|URETEROSCOP|NEFROLIT|CALCULO|DUPLO J|URETEROLIT",
    "core": r"LITOTRIP|LITOTOMIA|URETEROSCOP|NEFROLIT|CALCULO|URETEROLIT", "out": r"BILIAR|VESICULA|COLEDOC|SALIVAR|BEXIGA|CISTOLITOTOMIA",
    "opm": r"DUPLO J|CATETER URETERAL|CESTA|FIBRA", "rule": lambda n: "endourologia" if ("URETEROSCOP" in n or "PERCUTAN" in n or "LITOTRIP" in n) else "cirurgia aberta",
    "pncp": ["fibra laser holmium", "ureteroscópio", "cateter duplo J", "cesta extratora de cálculo", "litotripsor"],
    "item": r"HOLMIUM|URETEROSC|DUPLO J|DUPLO-J|CESTA|NEFROSCOP|LITOTRIP|URETERAL", "ctx": r"URETER|RENAL|CALCUL|LITO|NEFRO|HOLMIUM",
    "oa": ["kidney stones", "ureteroscopy", "percutaneous nephrolithotomy", "urolithiasis"],
    "oa_title": r"stone|lithotrip|ureteroscop|nephrolithotomy|urolithiasis|calculi"},
  "prostata": {"area": "urologia",
    "groups": ("0409",), "pull": r"PROSTAT", "core": r"PROSTAT", "out": r"BIOPSIA|ABSCESSO",
    "opm": r"(?!)", "rule": lambda n: "ressecção/enucleação" if ("RESSECCAO" in n or "ENUCLEA" in n) else "prostatectomia",
    "pncp": ["ressectoscópio", "alça de ressecção bipolar", "laser para próstata", "enucleação prostática"],
    "item": r"RESSECTOSC|ALCA DE RESSEC|PROSTAT|ENUCLEA|BIPOLAR", "ctx": r"PROSTAT|RESSECTOSC|UROLOG|BIPOLAR",
    "oa": ["benign prostatic hyperplasia surgery", "transurethral resection of the prostate", "radical prostatectomy", "holmium laser enucleation"],
    "oa_title": r"prostat"},
  "quadril": {"area": "ortopedia",
    "groups": ("0408",), "pull": r"QUADRIL|ACETABUL|COXOFEMORAL", "core": r"ARTROPLASTIA.*QUADRIL|ARTROPLASTIA.*COXOFEMORAL|REVISAO.*QUADRIL", "out": r"CRIANCA|PARCIAL DO OMBRO",
    "opm": r"QUADRIL|ACETABUL|COMPONENTE FEMORAL|HASTE FEMORAL|CABECA FEMORAL", "rule": lambda n: "revisão" if "REVISAO" in n else "artroplastia primária",
    "pncp": ["prótese total de quadril", "componente acetabular", "haste femoral cimentada", "cabeça femoral cerâmica"],
    "item": r"QUADRIL|ACETABUL|HASTE FEMORAL|CABECA FEMORAL", "ctx": r"PROTESE|ARTROPLAST|COMPONENTE|CIMENT",
    "oa": ["total hip arthroplasty", "hip replacement", "revision hip arthroplasty"],
    "oa_title": r"\bhip\b"},
  "joelho": {"area": "ortopedia",
    "groups": ("0408",), "pull": r"JOELHO", "core": r"ARTROPLASTIA.*JOELHO|REVISAO.*JOELHO", "out": r"CRIANCA",
    "opm": r"JOELHO|COMPONENTE TIBIAL|COMPONENTE PATELAR", "rule": lambda n: "revisão" if "REVISAO" in n else "artroplastia primária",
    "pncp": ["prótese total de joelho", "componente tibial", "componente femoral joelho"],
    "item": r"JOELHO|TIBIAL|PATELAR", "ctx": r"PROTESE|ARTROPLAST|COMPONENTE",
    "oa": ["total knee arthroplasty", "knee replacement", "unicompartmental knee"],
    "oa_title": r"\bknee"},
  "coluna": {"area": "ortopedia",
    "groups": ("0408",), "pull": r"COLUNA|VERTEBR|ARTRODESE|DISCECTOMIA|LAMINECTOMIA|ESPONDIL", "core": r"ARTRODESE.*(CERVICAL|TORAC|LOMB|SACR|OCCIP|INTERSOMAT|COLUNA|C1)|DISCECTOMIA|LAMINECTOMIA|ARTROPLASTIA.*(CERVICAL|LOMBAR)|CORPECTOMIA|VERTEBROPLASTIA|CIFOPLASTIA", "out": r"CRIANCA|PUNHO|TORNOZELO|JOELHO|QUADRIL|MEMBRO|PEQUENAS ARTICUL|ESCAPULO|PUBICA|SINFISE|COXOFEMORAL",
    "opm": r"PEDICULAR|INTERSOMAT|CAGE|PLACA CERVICAL|COLUNA", "rule": lambda n: "artrodese" if "ARTRODESE" in n else "descompressão/outros",
    "pncp": ["parafuso pedicular", "cage intersomático", "sistema de artrodese de coluna", "placa cervical anterior"],
    "item": r"PEDICULAR|INTERSOMAT|CAGE|ARTRODESE|PLACA CERVICAL|VERTEBR", "ctx": r"COLUNA|VERTEBR|LOMBAR|CERVICAL|PEDICULAR|INTERSOMAT",
    "oa": ["spinal fusion", "lumbar spine surgery", "anterior cervical discectomy", "minimally invasive spine surgery"],
    "oa_title": r"spin|lumbar|cervical|vertebr|disc"},
}
# Linhas novas (arquivo mãe, p. 52): códigos SIGTAP conferidos um a um em worker/familias_codigos.py (sem regex,
# sem IA). Ficam DEPOIS das famílias antigas: um código já confirmado por uma família antiga nunca muda de dono.
from familias_codigos import CODES as _CODES
def _nf(area, core, pncp=(), item=r"(?!)", ctx=r"(?!)", oa=(), oa_title=r"(?!)", xitem=r"(?!)"):
    return {"area": area, "groups": (), "pull": r"(?!)", "core": core, "out": r"(?!)", "opm": r"(?!)", "rule": lambda n: "",
            "pncp": list(pncp), "item": item, "ctx": ctx, "xitem": xitem, "oa": list(oa), "oa_title": oa_title}
FAMILIES.update({
  "acesso": _nf("vascular", r"FISTULA ARTERIO.?VENOSA|HEMODIALISE", ["cateter de hemodiálise", "enxerto de PTFE para fístula", "cateter de longa permanência para hemodiálise"],
      r"CATETER|ENXERTO|PTFE|PROTESE VASCULAR", r"HEMODIALISE|DIALISE|FISTULA|ACESSO", ["arteriovenous fistula hemodialysis", "vascular access hemodialysis", "hemodialysis catheter"], r"fistula|vascular access|hemodialysis|dialysis access"),
  "trombose": _nf("vascular", r"TROMBOSE|TROMBECTOMIA|EMBOLIA PULMONAR|VEIA CAVA", ["filtro de veia cava", "cateter de trombectomia", "trombectomia mecânica venosa"],
      r"FILTRO DE VEIA CAVA|FILTRO DE CAVA|TROMBECT", r"VEIA CAVA|CAVA|TROMBECT", ["deep vein thrombosis", "pulmonary embolism catheter", "venous thromboembolism", "inferior vena cava filter"], r"thrombos|thrombect|embolism|vena cava"),
  "venoso": _nf("vascular", r"VENOSO PROFUNDO|VALVULOPLASTIA.*VENOS|STENT VENOSO", ["stent venoso"], r"STENT", r"VENOS|CAVA", xitem=r"ARTERI|CORONAR|BILIAR|URETR",
      oa=["venous stenting", "iliac vein compression", "post-thrombotic syndrome", "deep venous reconstruction"], oa_title=r"venous|vein|post-thrombotic"),
  "carotidas": _nf("vascular", r"CAROTID|TRONCOS SUPRA.?AORT", ["stent carotídeo", "filtro de proteção cerebral"], r"STENT|FILTRO", r"CAROTID|PROTECAO CEREBRAL",
      ["carotid endarterectomy", "carotid artery stenting", "carotid stenosis"], r"carotid"),
  "malformacoes": _nf("vascular", r"MALFORMACAO VASCULAR|HEMANGIOMA|LINFANGIOMA", [], oa=["vascular malformation", "arteriovenous malformation embolization", "hemangioma"], oa_title=r"malformation|hemangioma|lymphangioma"),
  "embolizacao": _nf("vascular", r"EMBOLIZA", ["micromola para embolização", "microcateter", "partículas para embolização"], r"MOLA|COIL|MICROCATETER|PARTICULA|EMBOLIZ", r"EMBOLIZ|MICRO|DESTACAVEL",
      ["transarterial embolization", "prostatic artery embolization", "uterine artery embolization", "bronchial artery embolization"], r"^(?!.*(intracranial|cerebral|brain)).*emboliz"),
  "visceral": _nf("vascular", r"VISCER|RENAL|MESENTER|PORTO|TIPS", ["stent renal", "stent para TIPS"], r"STENT", r"RENAL|VISCER|MESENTER|PORTO|HEPATIC", xitem=r"URETER|DUPLO J|BILIAR|COLEDOC|PANCREA",
      oa=["renal artery stenosis", "mesenteric ischemia", "visceral artery aneurysm", "transjugular intrahepatic portosystemic shunt"], oa_title=r"renal artery|mesenteric|visceral|portosystemic|\btips\b"),
  "trauma_vasc": _nf("vascular", r"LESOES VASCULARES TRAUMATICAS|TRAUMA VASCULAR", [], oa=["vascular trauma", "traumatic arterial injury"], oa_title=r"vascular trauma|vascular injur|arterial injur"),
  "linfedema": _nf("vascular", r"LINFEDEMA|LINFOVENOSA", [], oa=["lymphedema", "lymphaticovenous anastomosis"], oa_title=r"lymphedema|lymphoedema|lymphatic"),
  "lipedema": _nf("vascular", r"LIPEDEMA", [], oa=["lipedema", "lipoedema"], oa_title=r"lipedema|lipoedema"),
  "feridas": _nf("vascular", r"PE DIABETICO|ULCERA|AMPUTACAO|DEBRIDAMENTO", ["curativo de pressão negativa", "terapia por pressão negativa"], r"PRESSAO NEGATIVA", r"CURATIVO|FERIDA|TERAPIA",
      ["diabetic foot ulcer", "venous leg ulcer", "major amputation lower limb", "negative pressure wound therapy"], r"diabetic foot|leg ulcer|venous ulcer|foot ulcer|amputation|wound"),
  "diag_vasc": _nf("vascular", r"DOPPLER|ARTERIOGRAFIA|FLEBOGRAFIA|AORTOGRAFIA|PLETISMOGRAFIA", ["ultrassom com doppler vascular"], r"ULTRASS|DOPPLER", r"VASCULAR|DOPPLER",
      ["vascular ultrasound", "duplex ultrasound", "digital subtraction angiography"], r"duplex|doppler|vascular ultrasound|angiograph"),
  "congenitas": _nf("cardiologia", r"CONGENIT|COMUNICACAO INTER|FALLOT|CANAL ARTERIAL|CARDIOPATIA CONGENITA", ["oclusor septal", "prótese oclusora de comunicação interatrial"], r"OCLUSOR|PROTESE OCLUSORA", r"SEPTAL|INTERATRIAL|CANAL ARTERIAL|CIA|CIV|PCA",
      ["congenital heart disease surgery", "atrial septal defect closure", "patent ductus arteriosus closure", "tetralogy of fallot"], r"congenital|septal defect|ductus|fallot|pediatric cardiac"),
  "ic": _nf("cardiologia", r"INSUFICIENCIA CARDIACA|ASSISTENCIA CIRCULATORIA|BALAO INTRA.?AORTICO|CHOQUE CARDIOGENICO|MIOCARDIOPATIA", ["balão intra-aórtico", "dispositivo de assistência ventricular", "oxigenação por membrana extracorpórea"], r"BALAO INTRA|ASSISTENCIA VENTRIC|ECMO|OXIGENACAO POR MEMBRANA", r"AORTIC|VENTRIC|EXTRACORP|ECMO",
      ["heart failure", "left ventricular assist device", "cardiogenic shock mechanical support", "intra-aortic balloon pump"], r"heart failure|ventricular assist|cardiogenic shock|balloon pump|ecmo|cardiomyopath"),
  "diag_cardio": _nf("cardiologia", r"CATETERISMO CARDIACO|ECOCARDIOGRAF|CINTILOGRAFIA DE MIOCARD|RESSONANCIA.*CORACAO|HOLTER|ERGOMETR", ["cateter diagnóstico angiográfico", "introdutor arterial"], r"CATETER DIAGNOSTICO|INTRODUTOR", r"ANGIOGRAF|CORONAR|HEMODINAM|RADIAL|FEMORAL",
      ["cardiac catheterization", "coronary angiography", "echocardiography", "myocardial perfusion imaging"], r"cardiac catheteri|coronary angiograph|echocardiograph|perfusion imaging|cardiac imaging"),
  "uroonco": _nf("urologia", r"ONCOLOGIA|TUMOR VESICAL|LESAO VESICAL|CANCER DE (PROSTATA|BEXIGA|RIM)", ["ressectoscópio", "alça de ressecção bipolar"], r"RESSECTOSC|ALCA DE RESSEC", r"VESICAL|BEXIGA|TUMOR|UROLOG",
      ["bladder cancer", "renal cell carcinoma surgery", "radical cystectomy", "transurethral resection of bladder tumor", "testicular cancer"], r"bladder cancer|urothelial|renal cell|kidney cancer|cystectomy|testicular|nephrectomy"),
  "incontinencia": _nf("urologia", r"INCONTINENCIA|BEXIGA NEUROGENICA|CISTOCELE|OPERACAO DE BURCH", ["sling uretral", "esfíncter urinário artificial", "tela para incontinência urinária"], r"SLING|ESFINCTER|TELA", r"URETR|URINAR|INCONTIN|PELVIC",
      ["stress urinary incontinence surgery", "midurethral sling", "artificial urinary sphincter", "neurogenic bladder"], r"incontinence|sling|sphincter|neurogenic bladder|overactive bladder"),
  "andrologia": _nf("urologia", r"VASECTOMIA|VARICOCELE|PRIAPRISMO|PROTESE PENIANA|PENIS|DEFERENTE", ["prótese peniana"], r"PROTESE PENIANA|PROTESE DE PENIS", r"PENIAN|PENIS|INFLAV",
      ["penile prosthesis", "erectile dysfunction surgery", "varicocele repair", "vasectomy", "male infertility surgery"], r"penile|erectile|varicocele|vasectomy|male infertility|andrology"),
  "reconstrucao": _nf("urologia", r"URETROPLASTIA|URETROTOMIA|URETEROPLASTIA|PIELOPLASTIA|MEATOTOMIA|ESTENOSE DE URETRA", [], oa=["urethral stricture", "urethroplasty", "pyeloplasty"], oa_title=r"urethr|pyeloplasty|stricture"),
  "ombro": _nf("ortopedia", r"ESCAPULO.?UMERAL|MANGUITO|OMBRO", ["prótese de ombro", "âncora de sutura"], r"PROTESE DE OMBRO|UMERAL|ANCORA", r"OMBRO|UMER|MANGUITO|SUTURA",
      ["shoulder arthroplasty", "rotator cuff repair", "shoulder instability surgery"], r"shoulder|rotator cuff|humeral"),
  "esporte": _nf("ortopedia", r"LIGAMENT|MENISC|ARTROSCOP|CRUZADO", ["parafuso de interferência", "âncora de sutura", "sistema de fixação de ligamento"], r"INTERFERENCIA|ANCORA|FIXACAO LIGAMENTAR|ENDOBUTTON", r"LIGAMENT|CRUZADO|MENISC|ARTROSC",
      ["anterior cruciate ligament reconstruction", "meniscus repair", "knee arthroscopy", "ankle ligament reconstruction"], r"cruciate|ligament|menisc|arthroscop"),
  "trauma_orto": _nf("ortopedia", r"FRATURA|LUXACAO|PSEUDARTROSE|POLITRAUMA", ["placa bloqueada", "haste intramedular", "parafuso canulado", "fixador externo"], r"PLACA|HASTE|PARAFUSO|FIXADOR", r"BLOQUEAD|INTRAMEDULAR|CANULAD|EXTERNO|FEMUR|TIBIA|UMERO|RADIO|OSTEOSSINTESE", xitem=r"PEDICULAR|INTERSOMAT|COLUNA|CERVICAL|DENT|BUCOMAXILO|MANDIBUL|CRANI|ORTODONT",
      oa=["fracture fixation", "hip fracture surgery", "intramedullary nailing", "orthopedic trauma"], oa_title=r"fractur|intramedullary|fixation|orthop\w* trauma"),
  "pe": _nf("ortopedia", r"HALUX|PE CAVO|PE PLANO|PE TORTO|TALO VERTICAL", [], oa=["hallux valgus surgery", "clubfoot treatment", "flatfoot reconstruction"], oa_title=r"hallux|clubfoot|flatfoot|foot deformit"),
})
for _fid, _codes in _CODES.items(): FAMILIES[_fid]["codes"] = _codes
FAMILIES["lipedema"]["codes"] = {}
for _f in FAMILIES.values():
    _f.setdefault("xitem", r"(?!)")
    for _k in ("pull", "core", "out", "opm", "item", "ctx", "xitem"): _f[_k + "_re"] = re.compile(_f[_k])
    _f["oa_title_re"] = re.compile(_f["oa_title"], re.I)
# Áreas ligadas (lib/intel/ativas.json, o mesmo interruptor das telas e dos robôs). A classificação do código continua olhando TODAS as linhas
# (um código é de uma linha só: desligar a cardiologia não pode empurrar um código dela para a vascular); só não se lê nem se grava o que está desligado.
ATIVAS = set(json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib", "intel", "ativas.json"), encoding="utf-8"))["areas"])
LIGADAS = {fid: f for fid, f in FAMILIES.items() if f["area"] in ATIVAS}
# item de edital que é serviço, locação ou contratação de empresa não é preço de dispositivo
# edital de SERVIÇO (credenciar hospital/clínica, contratar procedimento) não é mercado de dispositivo, mesmo que liste materiais
SERVICE_BID = re.compile(r"PRESTACAO DE SERVICO|CREDENCIAMENTO DE (UNIDADE|PESSOAS|CLINICA|HOSPITA|PRESTADOR|ESTABELEC|EMPRESA|ENTIDADE)|SERVICOS? (MEDICO|HOSPITALAR|DE SAUDE|ASSISTENCIA)|FORMA COMPLEMENTAR AO SISTEMA|CONTRATACAO DE (EMPRESA|PESSOA|SERVICO)|LOCACAO|COMODATO")
NOT_DEVICE = re.compile(r"CONTRATACAO|EMPRESA ESPECIALIZADA|PRESTACAO DE SERVICO|^SERVICO|LOCACAO|COMODATO|MANUTENCAO|PROCEDIMENTO CIRURGICO|REALIZACAO D[OE] PROCEDIMENTO|CREDENCIAMENTO|^\W*(DIARIA|INTERNACAO|ANGIOPLASTIA|CORRECAO|CIRURGIA|TRATAMENTO (CIRURGICO|ENDOVASCULAR)|PROCEDIMENTO)\b|DIARIA DE UNIDADE")

# peneira única de itens (a mesma das telas, lib/intel/itens-fora.json): soro "endovenoso" não é material de varizes
import json as _json
_IT = _json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib", "intel", "itens-fora.json"), encoding="utf-8"))
_IT_RX = {k: re.compile(_IT[k]) for k in ("nunca", "salvo", "todas")}
_IT_F = {k: (re.compile(v["fora"]) if v.get("fora") else None, re.compile(v["tem"]) if v.get("tem") else None) for k, v in _IT["linha"].items()}
def item_ok(fid, d):
    """`d` já normalizado (sem acento, maiúsculas)."""
    d = re.sub(r"^((BR ?\d+|CATMAT \d+|CODIGO GHC: ?\d+|ESPECIFICACAO:|ITEM \d*|COTA \w+|[\d.\-–:() /])+)", "", d); h = d[:90]
    fora, tem = _IT_F.get(fid, (None, None))
    if _IT_RX["nunca"].search(h) or (fora and fora.search(h)): return False
    if _IT_RX["salvo"].search(d): return True
    return not _IT_RX["todas"].search(h) and (not tem or bool(tem.search(d)))

def classify_proc(code, n):
    """Devolve (família, incluir, regra) ou None. Um código pertence a uma família só (a primeira que o confirma)."""
    hits = []
    for fid, f in FAMILIES.items():
        if code in f.get("codes", ()): return (fid, True, f["codes"][code])
        if not f["pull_re"].search(n): continue
        if code.startswith("0702"):
            if f["opm_re"].search(n) and not f["out_re"].search(n): return (fid, True, "material (OPM)")
            if f["opm_re"].search(n): hits.append(fid)
            continue
        if not code.startswith(f["groups"]): continue
        if f["core_re"].search(n) and not f["out_re"].search(n): return (fid, True, f["rule"](n))
        hits.append(fid)
    if hits: return (hits[0], False, "fora da família (parecido, mas não confirma)")
    return None

def ftp_list(host, path):
    f = ftplib.FTP(host, timeout=120); f.login(); f.cwd(path)
    names = f.nlst(); f.quit(); return names

def ftp_get(host, path, name, dest):
    for i in range(4):
        try:
            f = ftplib.FTP(host, timeout=300); f.login(); f.cwd(path)
            with open(dest, "wb") as fh: f.retrbinary(f"RETR {name}", fh.write)
            f.quit(); return True
        except Exception as e:
            print(f"  ftp {name}: {e}"); time.sleep(5 * (i + 1))
    return False

def m01_sigtap():
    m = Motor("M01 Taxonomia · SIGTAP")
    try:
        host, path = "ftp2.datasus.gov.br", "/pub/sistemas/tup/downloads"
        zips = sorted(n for n in ftp_list(host, path) if re.match(r"TabelaUnificada_\d{6}_v\d+\.zip$", n))
        if not zips: raise RuntimeError("nenhuma tabela SIGTAP no FTP")
        name = zips[-1]; comp = re.search(r"_(\d{6})_", name).group(1)
        tmp = os.path.join(tempfile.gettempdir(), name)
        if not ftp_get(host, path, name, tmp): raise RuntimeError("download da SIGTAP falhou")
        z = zipfile.ZipFile(tmp)
        lay = z.read("tb_procedimento_layout.txt").decode("latin-1").splitlines()
        cols = {}
        for line in lay[1:]:
            p = line.split(",")
            if len(p) >= 4: cols[p[0].strip()] = (int(p[2]) - 1, int(p[3]))
        revised = {r["code"] for r in read("lo_procedures", "code,rule") if str(r.get("rule") or "").startswith("revisado")}
        rows = []
        for line in z.read("tb_procedimento.txt").decode("latin-1").splitlines():
            code = line[cols["CO_PROCEDIMENTO"][0]:cols["CO_PROCEDIMENTO"][1]].strip()
            nm = line[cols["NO_PROCEDIMENTO"][0]:cols["NO_PROCEDIMENTO"][1]].strip()
            n = norm(nm)
            if not code: continue
            c = classify_proc(code, n)
            if c is None: continue
            if c[0] not in LIGADAS: continue  # linha de área desligada
            if code in revised: continue  # revisão humana manda: o robô não sobrescreve
            rows.append({"code": code, "name": nm.title(), "family": c[0], "include": c[1], "rule": c[2], "competence": comp,
                         "updated_at": datetime.now(timezone.utc).isoformat()})
        if not any(r["include"] for r in rows) and not revised: raise RuntimeError("nenhum procedimento encontrado — layout da SIGTAP mudou?")
        upsert("lo_procedures", rows, "code")
        inc = [r for r in rows if r["include"]]
        m.ok = len(inc); m.bad += len(rows) - len(inc)
        m.notes = {"tabela": name, "competencia": comp, "por_familia": {f: sum(1 for r in inc if r["family"] == f) for f in LIGADAS}, "materiais": sum(1 for r in inc if r["code"].startswith("07")), "fora_da_familia": len(rows) - len(inc)}
        m.finish()
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")

# ---------------------------------------------------------------- M02 · Produção SUS (SIH/RD)
UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split()

SIH_DIR = "/dissemin/publicos/SIHSUS/200801_/Dados"
def _mirror(): return "https://datasus-ftp-mirror.nyc3.cdn.digitaloceanspaces.com"
def sih_list():
    """Arquivos RD do SIH: FTP oficial; se falhar (ou DATASUS_MIRROR=1), o espelho público com os mesmos arquivos."""
    order = ["mirror", "ftp"] if os.environ.get("DATASUS_MIRROR") == "1" else ["ftp", "mirror"]
    for src in order:
        try:
            if src == "ftp": return ftp_list("ftp.datasus.gov.br", SIH_DIR)
            keys, token = [], None
            while True:
                pr = {"list-type": "2", "prefix": "SIHSUS/200801_/Dados/RD", "max-keys": "1000"}
                if token: pr["continuation-token"] = token
                r = requests.get(f"{_mirror()}/", params=pr, headers=UA, timeout=60)
                keys += re.findall(r"<Key>SIHSUS/200801_/Dados/([^<]+)</Key>", r.text)
                mt = re.search(r"<NextContinuationToken>([^<]+)</NextContinuationToken>", r.text)
                if not mt: break
                token = mt.group(1)
            if keys: return keys
        except Exception as e:
            print(f"  lista SIH ({src}): {e}")
    return []
def sih_get(name, dest):
    order = ["mirror", "ftp"] if os.environ.get("DATASUS_MIRROR") == "1" else ["ftp", "mirror"]
    for src in order:
        if src == "ftp":
            try:
                if ftp_get("ftp.datasus.gov.br", SIH_DIR, name, dest): return True
            except Exception: pass
        else:
            for i in range(3):
                try:
                    with requests.get(f"{_mirror()}/SIHSUS/200801_/Dados/{name}", headers=UA, timeout=900, stream=True) as r:
                        if r.status_code == 200:
                            with open(dest, "wb") as fh:
                                for ch in r.iter_content(1 << 20): fh.write(ch)
                            return True
                except Exception: time.sleep(3 * (i + 1))
    return False

def _process_rd(args):
    """Lê um RD{UF}{AAMM}.dbc e agrega internações com procedimento de aorta por hospital."""
    name, codes = args
    import pyreaddbc
    from dbfread import DBF
    tmpd = tempfile.mkdtemp()
    dbc = os.path.join(tmpd, name)
    if not sih_get(name, dbc): return name, None, "download falhou"
    dbf = dbc[:-4] + ".dbf"
    try:
        pyreaddbc.dbc2dbf(dbc, dbf)
        agg = {}
        for rec in DBF(dbf, encoding="latin-1", load=False, char_decode_errors="ignore"):
            proc = str(rec.get("PROC_REA") or "").strip()
            if proc not in codes: continue
            cnes = str(rec.get("CNES") or "").strip()
            if not cnes: continue
            k = (cnes, proc)
            a = agg.setdefault(k, [0, 0.0, str(rec.get("MUNIC_MOV") or "").strip()])
            a[0] += 1
            try: a[1] += float(rec.get("VAL_TOT") or 0)
            except Exception: pass
        return name, agg, None
    except Exception as e:
        return name, None, str(e)[:200]
    finally:
        for p in (dbc, dbf):
            try: os.remove(p)
            except Exception: pass

def m02_sih():
    m = Motor("M02 Produção SUS · SIH")
    try:
        codes = {r["code"] for r in read("lo_procedures", "code,include", {"include": "eq.true"}) if r["code"].startswith(("04", "0303"))}  # 04 cirúrgicos + 0303 tratamentos clínicos (IC, trombose, pé diabético); exames ficam no SIA (M16)
        if not codes: raise RuntimeError("sem procedimentos na taxonomia (rode o M01 antes)")
        import hashlib
        chash = hashlib.sha1(",".join(sorted(codes)).encode()).hexdigest()[:12]
        names = [n for n in sih_list() if re.match(r"RD[A-Z]{2}\d{4}\.dbc$", n, re.I)]
        months = sorted({n[4:8] for n in names}, reverse=True)
        window = months[: int(os.environ.get("SIH_MESES", "24"))]
        done_runs = read("lo_motor_runs", "notes", {"motor": "eq.M02 Produção SUS · SIH", "status": "in.(ok,parcial)", "order": "id.desc", "limit": "5"})
        done = set()
        for r in done_runs:
            n_ = r.get("notes") or {}
            if n_.get("codigos") == chash: done |= set(n_.get("arquivos", []))  # taxonomia mudou → relê tudo
        recent = set(window[:3])  # os 3 meses mais recentes são reprocessados sempre (o DATASUS republica)
        todo = sorted([n for n in names if n[4:8] in window and (n[4:8] in recent or n.upper() not in done)], key=lambda n: n[4:8], reverse=True)
        print(f"  SIH: {len(todo)} arquivos a ler ({len(window)} meses)")
        processed, rows, batch = [], [], []
        def save():
            """grava o lote; se o banco recusar, os arquivos dele NÃO entram como lidos (voltam no próximo ciclo)"""
            nonlocal rows, batch
            if rows and upsert("lo_sus_production", rows, "cnes,comp,proc"): print(f"  ! lote recusado: {len(batch)} arquivos voltam no próximo ciclo")
            else: m.ok += len(rows); processed.extend(batch)
            rows, batch = [], []
        with ProcessPoolExecutor(max_workers=int(os.environ.get("SIH_PARALELO", "4"))) as ex:
            futs = {ex.submit(_process_rd, (n, codes)): n for n in todo}
            for f in as_completed(futs):
                name, agg, err = f.result()
                if err: m.reject(name, f"arquivo não lido: {err}"); continue
                uf, aamm = name[2:4].upper(), name[4:8]
                comp = f"20{aamm[:2]}{aamm[2:]}"
                for (cnes, proc), (qty, val, mun) in agg.items():
                    rows.append({"cnes": cnes, "comp": comp, "proc": proc, "uf": uf, "munic": mun, "qty": qty, "value": round(val, 2), "updated_at": datetime.now(timezone.utc).isoformat()})
                batch.append(name.upper())
                if len(rows) >= 2000: save()
                if time.time() > DEADLINE:
                    print("  prazo do motor atingido; continua na próxima execução")
                    ex.shutdown(wait=False, cancel_futures=True); break
        save()
        m.notes = {"arquivos": sorted(set(processed) | done), "codigos": chash, "lidos_agora": len(processed), "faltam": max(0, len(todo) - len(processed)), "meses": window, "competencia": "mês de processamento (AIH aprovada)"}
        m.finish("parcial" if m.notes["faltam"] else "ok")
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")

# ---------------------------------------------------------------- M03 · Hospitais (CNES)
UF_COD = {"11": "RO", "12": "AC", "13": "AM", "14": "RR", "15": "PA", "16": "AP", "17": "TO", "21": "MA", "22": "PI", "23": "CE", "24": "RN", "25": "PB", "26": "PE", "27": "AL", "28": "SE", "29": "BA", "31": "MG", "32": "ES", "33": "RJ", "35": "SP", "41": "PR", "42": "SC", "43": "RS", "50": "MS", "51": "MT", "52": "GO", "53": "DF"}
SMALL = {"de", "da", "do", "das", "dos", "e", "em", "na", "no", "para", "com", "a", "o"}
ACR = {"HC", "HU", "USP", "FMUSP", "UNIFESP", "UNICAMP", "UFMG", "UFRJ", "UFPR", "UFSC", "UFRGS", "UFPE", "UFBA", "UFC", "UFG", "UNB", "PUC", "SUS", "INCOR", "INCA", "INC", "HCPA", "HSL", "UTI", "SA", "S/A", "LTDA", "ME", "EIRELI", "II", "III", "IV", "SP", "RJ", "MG", "PR", "RS", "SC", "BA", "DF", "GO", "PE", "CE", "IMIP", "UNIMED", "AACD", "HCFMRP", "HCRP", "EBSERH", "FHEMIG", "IAMSPE", "HSE", "HFA"}

# o cadastro do CNES vem sem acento e abreviado: corrige as palavras mais comuns em nomes de hospital
FIX = {"sao": "São", "joao": "João", "jose": "José", "antonio": "Antônio", "sebastiao": "Sebastião", "conceicao": "Conceição", "clinicas": "Clínicas", "clinica": "Clínica",
       "policlinica": "Policlínica", "misericordia": "Misericórdia", "beneficencia": "Beneficência", "fundacao": "Fundação", "associacao": "Associação", "saude": "Saúde",
       "universitario": "Universitário", "universitaria": "Universitária", "medico": "Médico", "medica": "Médica", "coracao": "Coração", "assistencia": "Assistência",
       "urgencia": "Urgência", "emergencia": "Emergência", "cardiologico": "Cardiológico", "oncologico": "Oncológico", "ortopedico": "Ortopédico", "ribeirao": "Ribeirão",
       "ribeirao": "Ribeirão", "regiao": "Região", "maternidade": "Maternidade", "hosp": "Hospital", "sta": "Santa", "sto": "Santo", "inst": "Instituto", "irmandade": "Irmandade",
       "cirurgico": "Cirúrgico", "cirurgica": "Cirúrgica", "servico": "Serviço", "servicos": "Serviços", "tecnologico": "Tecnológico", "gerais": "Gerais", "maringa": "Maringá",
       "goiania": "Goiânia", "florianopolis": "Florianópolis", "brasilia": "Brasília", "belem": "Belém", "maceio": "Maceió", "vitoria": "Vitória", "uberlandia": "Uberlândia",
       "londrina": "Londrina", "niteroi": "Niterói", "petropolis": "Petrópolis", "sorocaba": "Sorocaba", "jundiai": "Jundiaí", "marilia": "Marília", "paraiba": "Paraíba",
       "ceara": "Ceará", "piaui": "Piauí", "amapa": "Amapá", "para": "Pará", "goias": "Goiás", "parana": "Paraná", "espirito": "Espírito", "rondonia": "Rondônia",
       "nucleo": "Núcleo", "centro": "Centro", "hemodinamica": "Hemodinâmica", "vascular": "Vascular", "evangelico": "Evangélico", "evangelica": "Evangélica", "catolica": "Católica"}

def nice(name):
    out = []
    for i, w in enumerate(str(name or "").strip().split()):
        u, l = w.upper(), w.lower()
        if u in ACR: out.append(u)
        elif i and l in SMALL: out.append(l)
        elif l in FIX and not (l == "para" and i): out.append(FIX[l])
        else: out.append(w[:1].upper() + w[1:].lower())
    return " ".join(out) or None

def m03_cnes():
    """Cadastro completo do CNES (OpenDataSUS, arquivo público) → nome, cidade, CNPJ, tipo e coordenadas dos hospitais da base."""
    m = Motor("M03 Hospitais · CNES")
    try:
        import csv
        mun = {}
        r = http_get("https://servicodados.ibge.gov.br/api/v1/localidades/municipios", timeout=120)
        for x in (r.json() if r.status_code == 200 else []):
            mun[str(x["id"])[:6]] = x["nome"]
        if len(mun) < 5000: raise RuntimeError("lista de municípios do IBGE incompleta: nada foi gravado para não apagar a cidade dos hospitais")
        want = {str(p["cnes"]).zfill(7) for p in read("lo_sus_production", "cnes")}
        want |= {str(p["cnes"]).zfill(7) for t in ("lo_staff", "lo_establishments") for p in read(t, "cnes")}  # quem já está na base continua sendo atualizado; onde atuam os palestrantes ligados
        print(f"  CNES: {len(want)} estabelecimentos (produção SUS + onde atuam palestrantes)")
        tmp = os.path.join(tempfile.gettempdir(), "cnes.zip")
        with requests.get("https://s3.sa-east-1.amazonaws.com/ckan.saude.gov.br/CNES/cnes_estabelecimentos.zip", headers=UA, timeout=600, stream=True) as rr:
            rr.raise_for_status()
            with open(tmp, "wb") as fh:
                for chunk in rr.iter_content(1 << 20): fh.write(chunk)
        z = zipfile.ZipFile(tmp)
        rows, found = [], set()
        with z.open(z.namelist()[0]) as fh:
            rd = csv.DictReader(io.TextIOWrapper(fh, encoding="latin-1"), delimiter=";")
            for x in rd:
                cnes = str(x.get("CO_CNES") or "").strip().zfill(7)
                if cnes not in want: continue
                found.add(cnes)
                ibge = str(x.get("CO_IBGE") or "").strip()[:6]
                lat, lng = x.get("NU_LATITUDE"), x.get("NU_LONGITUDE")
                rows.append({"cnes": cnes, "name": (nice(x.get("NO_FANTASIA")) if len(str(x.get("NO_FANTASIA") or "").strip()) > 5 else None) or nice(x.get("NO_RAZAO_SOCIAL")) or nice(x.get("NO_FANTASIA")), "legal_name": nice(x.get("NO_RAZAO_SOCIAL")),
                             "cnpj": re.sub(r"\D", "", x.get("NU_CNPJ") or "") or None, "owner_cnpj": re.sub(r"\D", "", x.get("NU_CNPJ_MANTENEDORA") or "") or None,
                             "uf": UF_COD.get(str(x.get("CO_UF") or "").strip()), "city_code": ibge or None, "city": mun.get(ibge),
                             "kind": {"5": "Hospital geral", "7": "Hospital especializado", "62": "Hospital dia", "15": "Unidade mista"}.get(str(x.get("TP_UNIDADE") or "").strip(), None),
                             "management": nice(x.get("DS_ESFERA_ADMINISTRATIVA")) or None,
                             "raw": {"lat": float(lat) if lat not in (None, "", "0.0") else None, "lng": float(lng) if lng not in (None, "", "0.0") else None, "bairro": nice(x.get("NO_BAIRRO"))},
                             "updated_at": datetime.now(timezone.utc).isoformat()})
        for c in sorted(want - found): m.reject(c, "CNES não encontrado no cadastro aberto")
        upsert("lo_establishments", rows, "cnes", chunk=300)
        m.ok = len(rows); m.notes = {"com_producao": len(want), "encontrados": len(rows), "fonte": "OpenDataSUS · cnes_estabelecimentos.zip"}
        m.finish()
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")

# ---------------------------------------------------------------- M05 · Compras públicas (PNCP)
class PncpFora(Exception):
    """O portal não respondeu a nenhuma das 8 primeiras buscas: não adianta insistir por horas."""

def _pncp_family(m, fid, f, since, until, health):
    """Busca os editais da linha. `until` = teto da BUSCA (o resto da fatia é para ler os editais).
    Portal travado: tentativa curta (25 s × 2). `health` conta buscas boas e ruins para o motor saber se o portal caiu."""
    seen = {}
    for term in f["pncp"]:
        for page in range(1, 6):
            if time.time() > until: return seen
            r = http_get("https://pncp.gov.br/api/search/", params={"q": term, "tipos_documento": "edital", "ordenacao": "-data", "pagina": page, "tam_pagina": 100, "status": "todos"}, timeout=25, tries=2)
            if r.status_code != 200:
                health["bad"] += 1; health["streak"] += 1
                m.reject(f"{fid}:{term}", "o portal PNCP não respondeu à busca" if r.status_code == 599 else f"busca PNCP respondeu {r.status_code}")
                if health["streak"] >= 8 and not health["ok"]: raise PncpFora()
                break
            health["ok"] += 1; health["streak"] = 0
            items = r.json().get("items") or []
            for it in items:
                cid = it.get("numero_controle_pncp") or it.get("id")
                if cid and cid not in seen: seen[cid] = it
            if len(items) < 100: break
            if all((it.get("data_publicacao_pncp") or "") < since.isoformat()[:10] for it in items): break
            time.sleep(0.3)
    return seen

def m05_pncp():
    m = Motor("M05 Compras públicas · PNCP")
    try:
        since = datetime.now(timezone.utc) - timedelta(days=int(os.environ.get("PNCP_DIAS", "730")))
        rows, cands, itemcache, rescache = [], 0, {}, {}
        results_priv = []
        global DEADLINE
        final = DEADLINE
        # edital já gravado, encerrado e com resultado (ou antigo) não é relido: o tempo vai para o que é novo
        known = {r["id"]: r for r in read("lo_purchases", "id,status,result_at,published_at,updated_at,closes_at")}
        old = (datetime.now(timezone.utc) - timedelta(days=150)).isoformat()[:10]
        hoje = datetime.now(timezone(timedelta(hours=-3))).strftime("%Y-%m-%d")
        semana = (datetime.now(timezone.utc) - timedelta(days=6)).isoformat()[:10]
        dez = (datetime.now(timezone(timedelta(hours=-3))) + timedelta(days=10)).strftime("%Y-%m-%d")  # edital que fecha em até 10 dias é relido em toda leitura (1/1/2027, a Lonora viva)
        # edital já lido item a item e sem nada da linha: não gasta a fatia de novo por 45 dias (a partir da versão que separa "sem item" de "não respondeu")
        corte = max((datetime.now(timezone.utc) - timedelta(days=45)).isoformat(), "2026-12-22T12:00:00")
        barrados = {q["ref"] for q in read("lo_quarantine", "id,ref", {"motor": f"eq.{m.motor}", "reason": "like.edital sem item*", "at": f"gte.{corte}", "order": "id"})}
        # quem está há mais tempo sem atualização vai primeiro (antes, a ordem fixa deixava sempre as mesmas linhas sem tempo)
        upd = {}
        for k, r in known.items(): fk = k.split(":", 1)[0]; upd[fk] = max(upd.get(fk, ""), (r.get("updated_at") or "")[:10])
        fams = sorted(LIGADAS.items(), key=lambda x: upd.get(x[0], ""))
        per, health = {}, {"ok": 0, "bad": 0, "streak": 0}
        for i, (fid, f) in enumerate(fams):
            # prazo justo: cada família tem a sua fatia do tempo que resta (antes, as primeiras gastavam tudo)
            DEADLINE = time.time() + max(60, (final - time.time()) / (len(fams) - i))
            # no máximo 45% da fatia para buscar; o resto é para ler item a item (senão a linha termina com candidatos e nada gravado)
            seen = _pncp_family(m, fid, f, since, time.time() + 0.45 * (DEADLINE - time.time()), health); cands += len(seen)
            print(f"  PNCP {fid}: {len(seen)} editais candidatos")
            skip, cut, semresp = 0, False, 0
            # novos primeiro; depois os que estão há mais tempo sem leitura (cada rodada avança de onde a anterior parou)
            for cid, it in sorted(seen.items(), key=lambda x: (known.get(f"{fid}:{x[0]}") or {}).get("updated_at") or ""):
                if time.time() > DEADLINE: cut = True; break
                k0 = known.get(f"{fid}:{cid}")
                if k0 and k0.get("status") != "aberta" and (k0.get("result_at") or (k0.get("published_at") or "9")[:10] < old):
                    skip += 1; continue
                if f"{fid}:{cid}" in barrados: skip += 1; continue
                # aberto e com prazo à frente: lido hoje, pula; lido nesta semana e fechando em mais de 10 dias, pula.
                # Fechando em até 10 dias, relê em toda leitura: retificação de prazo ou quantidade aparece no mesmo dia (histórico em lo_purchase_changes)
                if k0 and k0.get("status") == "aberta" and (k0.get("closes_at") or "")[:10] > hoje and ((k0.get("updated_at") or "")[:10] >= hoje or ((k0.get("closes_at") or "")[:10] > dez and (k0.get("updated_at") or "")[:10] >= semana)): skip += 1; continue
                pub = (it.get("data_publicacao_pncp") or "")[:19]
                if pub and pub[:10] < since.isoformat()[:10]: continue
                if SERVICE_BID.search(norm(it.get("description") or it.get("title") or "")): continue
                # credenciamento sem material no objeto = contratação de serviço (cirurgia, exame, consulta)
                if "CREDENCIAMENTO" in norm(it.get("modalidade_licitacao_nome")) and not re.search(r"AQUISI|OPME|MATERIA|PROTESE|ORTESE|INSUMO|FORNECIMENTO|ENDOPR|STENT|CATETER", norm(it.get("description") or it.get("title") or "")): continue
                cnpj, ano, seq = it.get("orgao_cnpj"), it.get("ano"), it.get("numero_sequencial")
                if not (cnpj and ano and seq):
                    mm = re.match(r"(\d{14})-\d-(\d+)/(\d{4})", str(cid))
                    if mm: cnpj, seq, ano = mm.group(1), int(mm.group(2)), mm.group(3)
                key = f"{cnpj}/{ano}/{seq}"
                if key not in itemcache:
                    itemcache[key] = None  # None = a fonte não respondeu (diferente de lista vazia)
                    try:
                        ri = http_get(f"https://pncp.gov.br/api/pncp/v1/orgaos/{cnpj}/compras/{ano}/{seq}/itens", params={"pagina": 1, "tamanhoPagina": 500}, timeout=30, tries=2)
                        if ri.status_code == 200: j = ri.json(); itemcache[key] = j if isinstance(j, list) else j.get("data", [])
                    except Exception: pass
                    time.sleep(0.25)
                if itemcache[key] is None: semresp += 1; continue  # não grava nem barra: o que já está no banco fica como está
                title = it.get("description") or it.get("title") or ""
                sel = []
                for x in itemcache[key]:
                    d = norm(x.get("descricao"))
                    if f["item_re"].search(d) and f["ctx_re"].search(d) and not f["xitem_re"].search(d) and not NOT_DEVICE.search(d) and item_ok(fid, d):
                        # só o que foi pedido e o valor estimado; nunca o fornecedor vencedor
                        sel.append({"n": x.get("numeroItem"), "descricao": (x.get("descricao") or "")[:500], "qtd": x.get("quantidade"), "unidade": x.get("unidadeMedida"), "valor_unit_est": x.get("valorUnitarioEstimado"), "valor_total_est": x.get("valorTotal"), "situacao": x.get("situacaoCompraItemNome")})
                # preço homologado (resultado do item): só valor unitário, quantidade e data — o fornecedor é descartado na leitura
                semresp_item = False
                prices, last, lidos = [], None, True  # lidos = todos os itens tiveram o resultado consultado com resposta
                if len(sel) > 40: lidos = False
                for it_ in sel[:40]:
                    if not it_.get("n"): continue
                    if time.time() > DEADLINE: lidos = False; break
                    rk = f"{key}/{it_['n']}"
                    if rk not in rescache:
                        rescache[rk] = None
                        rr = http_get(f"https://pncp.gov.br/api/pncp/v1/orgaos/{cnpj}/compras/{ano}/{seq}/itens/{it_['n']}/resultados", timeout=30, tries=2)
                        if rr.status_code in (200, 204, 404):  # 404/204 = item ainda sem resultado
                            rescache[rk] = []
                            try: jr = rr.json() if rr.status_code == 200 else []
                            except Exception: jr = []
                            jr = jr if isinstance(jr, list) else jr.get("data", []) if isinstance(jr, dict) else []
                            for x in jr:
                                vu = x.get("valorUnitarioHomologado")
                                # fornecedor: só CNPJ de empresa (14 dígitos), guardado à parte em tabela PRIVADA (nunca na tela, nunca em "prices")
                                ni = re.sub(r"\D", "", str(x.get("niFornecedor") or ""))
                                if vu and float(vu) >= 5: rescache[rk].append({"n": it_["n"], "unit": float(vu), "qty": x.get("quantidadeHomologada"), "at": (x.get("dataResultado") or x.get("dataInclusao") or "")[:10] or None, "_sup": ni if len(ni) == 14 else None})
                        time.sleep(0.2)
                    if rescache[rk] is None: lidos = False; semresp_item = True; continue
                    # item sem preço que ainda pode ser julgado: o edital volta a ser lido
                    if not rescache[rk] and not re.search(r"DESERT|FRACASS|CANCEL|ANULAD|REVOGAD", norm(it_.get("situacao"))): lidos = False
                    for x in rescache[rk]:
                        pub_x = {k: v for k, v in x.items() if k != "_sup"}
                        prices.append({**pub_x, "descricao": it_["descricao"][:200], "unidade": it_.get("unidade")})
                        if x.get("_sup"):
                            results_priv.append({"id": f"{fid}:{cid}:{x['n']}:{x['_sup']}", "purchase_id": f"{fid}:{cid}", "family": fid, "n": x["n"],
                                                 "supplier_cnpj": x["_sup"], "qty": x.get("qty"), "unit": x["unit"], "at": x["at"]})
                        if x["at"] and (not last or x["at"] > last): last = x["at"]
                # edital que já está na base não é regravado com leitura pela metade (perderia preço já lido)
                if k0 and semresp_item: semresp += 1; continue
                srp = bool(re.search(r"REGISTRO DE PRECO", norm(title + " " + str(it.get("modalidade_licitacao_nome") or ""))))
                nt = norm(title)
                if not sel and not (f["item_re"].search(nt) and f["ctx_re"].search(nt) and not f["xitem_re"].search(nt) and not NOT_DEVICE.search(nt) and item_ok(fid, nt)):
                    m.reject(f"{fid}:{cid}", f"edital sem item da família {fid} (termo amplo)", {"titulo": title[:200]}); continue
                status_raw = norm(it.get("situacao_nome") or "")
                closes = it.get("data_fim_vigencia") or it.get("data_encerramento_proposta")
                # aberto só com prazo de proposta de hoje em diante e sem resultado homologado ("divulgada" sozinho não basta)
                aberto = ("RECEBENDO" in status_raw or "DIVULGADA" in status_raw) and bool(closes) and str(closes)[:10] >= datetime.now(timezone(timedelta(hours=-3))).strftime("%Y-%m-%d") and not prices
                rows.append({"id": f"{fid}:{cid}", "family": fid, "orgao_cnpj": re.sub(r"\D", "", str(cnpj or "")) or None, "orgao_name": it.get("orgao_nome"),
                             "unit_name": it.get("unidade_nome"), "uf": it.get("uf"), "city": it.get("municipio_nome"), "title": title[:1000],
                             "modality": it.get("modalidade_licitacao_nome"), "status": "aberta" if aberto else (it.get("situacao_nome") or "encerrada"),
                             "value_est": it.get("valor_global") or (sum(float(s.get("valor_total_est") or 0) for s in sel) or None),
                             "published_at": pub or None, "opens_at": it.get("data_inicio_vigencia"), "closes_at": closes,
                             "url": f"https://pncp.gov.br/app/editais/{re.sub(r'[^0-9]', '', str(cnpj))}/{ano}/{seq}" if cnpj else None,
                             "terms": [t for t in f["pncp"] if norm(t) in norm(title + ' ' + ' '.join(s['descricao'] for s in sel))][:5],
                             "items": sel, "prices": prices or None,
                             # result_at fecha a leitura do edital: só quando todos os itens foram lidos (ou o último resultado já tem 60 dias)
                             "result_at": last if last and (lidos or last < (datetime.now(timezone.utc) - timedelta(days=60)).isoformat()[:10]) else None,
                             # ata de registro de preços vale até 1 ano (Lei 14.133, art. 84): data estimada de recompra
                             "valid_until": (datetime.fromisoformat(last) + timedelta(days=365)).date().isoformat() if (srp and last) else None,
                             "updated_at": datetime.now(timezone.utc).isoformat()})
            per[fid] = {"candidatos": len(seen), "gravados": len(rows), "ja_conhecidos": skip, **({"sem_resposta": semresp} if semresp else {}), **({"cortado": True} if cut else {})}
            if rows: upsert("lo_purchases", rows, "id"); m.ok += len(rows); rows = []
            if results_priv:
                # deduplica pela chave (o mesmo resultado pode vir por mais de um termo de busca)
                upsert("lo_purchase_results", list({r["id"]: r for r in results_priv}.values()), "id"); results_priv = []
        DEADLINE = final
        cortadas = [k for k, v in per.items() if v.get("cortado")]
        m.notes = {"candidatos": cands, "familias": list(LIGADAS), "por_familia": per, "buscas": {"ok": health["ok"], "sem_resposta": health["bad"]}, "linhas_cortadas": cortadas}
        # sem resposta do portal ou linha cortada pelo prazo = parcial; nunca "ok" com lacuna
        m.finish("erro" if not health["ok"] else "parcial" if cortadas or health["bad"] > 0.1 * (health["ok"] + health["bad"]) else "ok")
    except PncpFora:
        DEADLINE = final
        m.notes = {"erro": "o portal PNCP está fora do ar: nenhuma das 8 primeiras buscas respondeu. Nova tentativa na próxima rodada.", "buscas": {"ok": 0, "sem_resposta": health["bad"]}}
        m.finish("erro")
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")

# ---------------------------------------------------------------- M09 · Ciência (OpenAlex)
def m09_ciencia():
    m = Motor("M09 Ciência · OpenAlex")
    try:
        per, sem_tempo, falhas = {}, [], 0
        have = {}
        for r in read("lo_works", "family,updated_at"): have[r["family"]] = max(have.get(r["family"], ""), (r.get("updated_at") or "")[:10])
        only = set(filter(None, os.environ.get("OA_LINHAS", "").split(",")))
        # linha sem obra ou parada há mais tempo vai primeiro: o prazo não zera sempre as mesmas
        for fid, f in sorted(LIGADAS.items(), key=lambda x: have.get(x[0], "")):
            if only and fid not in only: continue
            if time.time() > DEADLINE: sem_tempo.append(fid); continue
            rows = {}
            for q in f["oa"]:
                cursor = "*"
                while cursor and time.time() < DEADLINE:
                    r = http_get("https://api.openalex.org/works", params={"filter": "authorships.countries:br,from_publication_date:2021-01-01", "search": q, "per_page": 200, "cursor": cursor,
                                     "select": "id,doi,ids,display_name,publication_year,primary_location,type,cited_by_count,authorships"})
                    if r.status_code != 200: falhas += 1; m.reject(f"{fid}:{q}", f"OpenAlex respondeu {r.status_code}"); break
                    j = r.json()
                    for w in j.get("results", []):
                        wid = w["id"].rsplit("/", 1)[-1]
                        title = w.get("display_name") or ""
                        if not f["oa_title_re"].search(title):
                            m.bad += 1; continue  # busca ampla: título não é da família
                        insts, authors = {}, []
                        for a in w.get("authorships") or []:
                            names = []
                            for ins in a.get("institutions") or []:
                                names.append(ins.get("display_name"))
                                if ins.get("country_code") == "BR": insts[ins.get("id")] = {"name": ins.get("display_name"), "ror": ins.get("ror"), "country": "BR"}
                            authors.append({"name": (a.get("author") or {}).get("display_name"), "orcid": (a.get("author") or {}).get("orcid"), "br": "BR" in (a.get("countries") or []), "inst": [n for n in names if n][:2]})
                        loc = w.get("primary_location") or {}
                        rows[wid] = {"id": f"{fid}:{wid}", "family": fid, "doi": (w.get("doi") or "").replace("https://doi.org/", "") or None,
                                     "pmid": str((w.get("ids") or {}).get("pmid") or "").rsplit("/", 1)[-1] or None, "title": title[:1000],
                                     "year": w.get("publication_year"), "venue": ((loc.get("source") or {}).get("display_name")), "type": w.get("type"),
                                     "cited_by": w.get("cited_by_count"), "institutions": list(insts.values())[:20], "authors": authors[:40],
                                     "url": w.get("doi") or w.get("id"), "updated_at": datetime.now(timezone.utc).isoformat()}
                    cursor = (j.get("meta") or {}).get("next_cursor")
                    if not j.get("results"): break
                    time.sleep(0.15)
            upsert("lo_works", list(rows.values()), "id", chunk=200)
            per[fid] = len(rows); m.ok += len(rows)
            print(f"  OpenAlex {fid}: {len(rows)}")
        m.notes = {"por_familia": per, "desde": 2021, "sem_tempo": sem_tempo, "buscas_sem_resposta": falhas}
        m.finish("erro" if falhas and not m.ok else "parcial" if sem_tempo or falhas else "ok")
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")

# ---------------------------------------------------------------- M04 · Capacidade e especialistas (CNES · arquivos do DATASUS)
# Arquivos mensais por UF: HB (habilitações), EQ (equipamentos), LT (leitos), PF (profissionais). Lidos do FTP do DATASUS;
# se o FTP falhar, do espelho público dos mesmos arquivos (DATASUS_MIRROR). Do PF só guardamos NOME, especialidade (CBO)
# e o estabelecimento — o que o próprio CNES mostra em público. Nunca CPF, CNS ou registro no conselho.
MIRROR = "https://datasus-ftp-mirror.nyc3.cdn.digitaloceanspaces.com"
CBO_AREA = {
    "225203": ("vascular", "Cirurgia vascular"), "225115": ("vascular", "Angiologia"), "225355": ("vascular", "Radiologia intervencionista"),
    "225120": ("cardiologia", "Cardiologia"), "225210": ("cardiologia", "Cirurgia cardiovascular"),
    "225285": ("urologia", "Urologia"),
    "225270": ("ortopedia", "Ortopedia e traumatologia"), "225260": ("ortopedia", "Neurocirurgia"),
    "225121": ("oncologia", "Oncologia clínica"), "225290": ("oncologia", "Cirurgia oncológica"), "225330": ("oncologia", "Radioterapia"), "225255": ("oncologia", "Mastologia"),
    "225155": ("endocrinologia", "Endocrinologia"), "225185": ("hematologia", "Hematologia"),
}
CBO_AREA = {k: v for k, v in CBO_AREA.items() if v[0] in ATIVAS}
UFS = list(UF_COD.values())

def datasus_file(kind, name, dest):
    """Baixa CNES/200508_/Dados/<kind>/<name>: FTP oficial primeiro; espelho público se falhar (ou DATASUS_MIRROR=1)."""
    order = ["mirror", "ftp"] if os.environ.get("DATASUS_MIRROR") == "1" else ["ftp", "mirror"]
    for src in order:
        if src == "ftp":
            try:
                if ftp_get("ftp.datasus.gov.br", f"/dissemin/publicos/CNES/200508_/Dados/{kind}", name, dest): return "ftp"
            except Exception: pass
        else:
            try:
                with requests.get(f"{MIRROR}/CNES/200508_/Dados/{kind}/{name}", headers=UA, timeout=900, stream=True) as r:
                    if r.status_code == 200:
                        with open(dest, "wb") as fh:
                            for ch in r.iter_content(1 << 20): fh.write(ch)
                        return "espelho"
            except Exception: pass
    return None

def latest_comp(kind="HB", uf="SP"):
    """Competência mais recente publicada (AAMM). Tenta o espelho (lista) e depois o FTP."""
    try:
        r = requests.get(f"{MIRROR}/", params={"list-type": "2", "prefix": f"CNES/200508_/Dados/{kind}/{kind}{uf}", "max-keys": "1000"}, headers=UA, timeout=60)
        keys = re.findall(rf"{kind}{uf}(\d{{4}})\.dbc", r.text)
        if keys: return max(keys, key=lambda k: (k[:2], k[2:]))
    except Exception: pass
    names = ftp_list("ftp.datasus.gov.br", f"/dissemin/publicos/CNES/200508_/Dados/{kind}")
    keys = [n[4:8] for n in names if re.match(rf"{kind}{uf}\d{{4}}\.dbc$", n, re.I)]
    return max(keys) if keys else None

def cnes_labels():
    """Rótulos de habilitação, equipamento e leito (TAB_CNES do DATASUS)."""
    hab, eq, lt = {}, {}, {}
    try:
        tmp = os.path.join(tempfile.gettempdir(), "tab_cnes.zip")
        with requests.get(f"{MIRROR}/CNES/200508_/Auxiliar/TAB_CNES.zip", headers=UA, timeout=300) as r:
            r.raise_for_status(); open(tmp, "wb").write(r.content)
        z = zipfile.ZipFile(tmp)
        from dbfread import DBF
        hp = os.path.join(tempfile.gettempdir(), "habilita.dbf"); open(hp, "wb").write(z.read("DBF/HABILITA.DBF"))
        for x in DBF(hp, encoding="latin-1"): hab[str(x["CD_HABILIT"]).strip()] = str(x["DS_HABIL"]).strip().rstrip("*. ")
        def cnv(name, dst):
            for line in z.read(name).decode("latin-1").splitlines()[1:]:
                mm = re.match(r"\s*\d+\s+(.+?)\s{2,}(\S+)\s*$", line)
                if mm and mm.group(2) not in ("0000", "-9999"): dst[mm.group(2)] = re.sub(r"^\d{4}-", "", mm.group(1)).strip()
        eqn = sorted([n for n in z.namelist() if re.match(r"CNV/equipam\d{4}\.cnv$", n, re.I)])
        cnv(eqn[-1] if eqn else "CNV/Equip_Tp.cnv", eq); cnv("CNV/Esp_leit.CNV", lt)
    except Exception as e:
        print(f"  rótulos CNES: {e}")
    return hab, eq, lt

def _read_dbc(path):
    import pyreaddbc
    from dbfread import DBF
    dbf = path[:-4] + ".dbf"
    pyreaddbc.dbc2dbf(path, dbf)
    return dbf, DBF(dbf, encoding="latin-1", load=False)

def _process_cnes_uf(args):
    """Lê HB, EQ, LT e PF de uma UF; devolve só o que é dos estabelecimentos da base."""
    uf, aamm, want = args
    out = {"hb": {}, "eq": {}, "lt": {}, "pf": [], "src": {}, "err": []}
    d = tempfile.mkdtemp()
    for kind in ("HB", "EQ", "LT", "PF"):
        name = f"{kind}{uf}{aamm}.dbc"; path = os.path.join(d, name)
        src = datasus_file(kind, name, path)
        if not src: out["err"].append(name); continue
        out["src"][kind] = src
        try:
            dbf, rows = _read_dbc(path)
            comp = f"20{aamm}"
            for x in rows:
                cnes = str(x.get("CNES") or "").strip().zfill(7)
                # PF é lido no país todo (só CBOs da área): a ligação palestrante ↔ hospital procura em todo estabelecimento
                if cnes not in want and kind != "PF": continue
                if kind == "HB":
                    fim = str(x.get("CMPT_FIM") or "999999")
                    if fim < comp: continue
                    out["hb"].setdefault(cnes, set()).add(str(x.get("SGRUPHAB") or "").strip())
                elif kind == "EQ":
                    code = f"{str(x.get('TIPEQUIP') or '').strip()}{str(x.get('CODEQUIP') or '').strip()}"
                    e = out["eq"].setdefault(cnes, {}).setdefault(code, [0, 0])
                    e[0] += int(x.get("QT_EXIST") or 0); e[1] += int(x.get("QT_EXIST") or 0) if str(x.get("IND_SUS")) == "1" else 0
                elif kind == "LT":
                    b = out["lt"].setdefault(cnes, {}).setdefault(str(x.get("CODLEITO") or "").strip(), [0, 0])
                    b[0] += int(x.get("QT_EXIST") or 0); b[1] += int(x.get("QT_SUS") or 0)
                else:
                    cbo = str(x.get("CBO") or "").strip()
                    if cbo not in CBO_AREA: continue
                    nm = re.sub(r"\s+", " ", str(x.get("NOMEPROF") or "")).strip()
                    if len(nm) < 5: continue
                    import hashlib  # chave pseudônima só para juntar vínculos da mesma pessoa; o número não é guardado
                    pk = hashlib.sha256(("lonora:" + str(x.get("CNS_PROF") or nm)).encode()).hexdigest()[:16]
                    out["pf"].append((cnes, pk, nm, cbo, str(x.get("PROF_SUS")) == "1", cnes in want))
            os.remove(dbf)
        except Exception as e:
            out["err"].append(f"{name}: {e}")
        try: os.remove(path)
        except Exception: pass
    for k in ("hb",): out[k] = {c: sorted(v) for c, v in out[k].items()}
    return uf, out

PARTS = {"DE", "DA", "DO", "DAS", "DOS", "E", "DI", "DU", "DEL", "VON", "VAN"}
SUFFIX = {"FILHO", "JUNIOR", "JR", "NETO", "SOBRINHO"}
COMMON_LAST = {"SILVA", "SANTOS", "OLIVEIRA", "SOUZA", "SOUSA", "LIMA", "PEREIRA", "FERREIRA", "COSTA", "RODRIGUES", "ALMEIDA", "NASCIMENTO", "ALVES", "CARVALHO", "ARAUJO", "RIBEIRO", "GOMES", "MARTINS", "BARBOSA", "ROCHA", "MOREIRA", "MELO", "CARDOSO", "TEIXEIRA", "MENDES", "FERNANDES", "LOPES", "SOARES", "CASTRO", "VIEIRA", "DIAS", "CAMPOS", "ROSA", "MACHADO", "CRUZ", "RAMOS", "REIS", "NUNES", "MOURA", "FREITAS", "PINTO", "MONTEIRO", "CORREIA", "CORREA", "BATISTA", "MIRANDA", "ANDRADE", "BARROS", "FARIAS", "FONSECA", "MOREIRA", "CAVALCANTI", "CUNHA", "DUARTE", "SAMPAIO", "AZEVEDO", "PIRES", "BRITO", "MEDEIROS", "AMARAL", "BEZERRA", "BORGES", "GUIMARAES", "HENRIQUE", "JESUS", "LEITE", "MARQUES", "MATOS", "MOTA", "NEVES", "PAIVA", "QUEIROZ", "SALES", "SILVEIRA", "TAVARES", "VASCONCELOS", "XAVIER"}
def name_tokens(s):
    s = re.sub(r"^(DRA?|PROF[AOª]?|PROFESSORA?)\.?\s+", "", norm(s))
    s = re.sub(r"[^A-Z ]", " ", s)
    return [t for t in s.split() if t not in PARTS and len(t) > 1]

def match_people(staff, manual=()):
    """Liga especialista do CNES ↔ palestrante (sem IA, regra estrita):
    nome completo igual, ou nome do palestrante contido NA ORDEM no nome do CNES com o mesmo primeiro nome e sobrenome final,
    mesma área (CBO ↔ áreas dos congressos em que palestrou), um único candidato no país, e sem sobrenome comum quando o nome é curto."""
    people = read("ls_people", "id,name,aliases,opt_out,merged_into", {"merged_into": "is.null"})
    areas = {r["person_id"]: set(r["areas"] or []) for r in read("lo_v_person_areas", "person_id,areas")}
    by_first = {}
    for i, s in enumerate(staff):
        s["_t"] = name_tokens(s["name"])
        if s["_t"]: by_first.setdefault(s["_t"][0], []).append(i)
    tok_by_pk = {s["pkey"]: s["_t"] for s in staff}
    links, hidden = {}, set(manual)  # quem pediu exclusão (inclusive marcado à mão no cadastro) continua fora em toda carga
    for p in people:
        pa = areas.get(p["id"]) or set()
        for nm in [p["name"]] + list(p.get("aliases") or []):
            t = name_tokens(nm)
            if len(t) < 2: continue
            cands = {}
            for i in by_first.get(t[0], []):
                st = staff[i]["_t"]
                if pa and CBO_AREA[staff[i]["cbo"]][0] not in pa: continue
                if (t[-1] in SUFFIX) != (st[-1] in SUFFIX) and t[-1] in SUFFIX: continue
                core = [x for x in t if x not in SUFFIX]
                if core[-1] not in st: continue
                j, ok = 0, True
                for x in t:
                    while j < len(st) and st[j] != x: j += 1
                    if j == len(st): ok = False; break
                    j += 1
                if ok: cands.setdefault(staff[i]["pkey"], "exato" if st == t else "nome contido")
            if p.get("opt_out"):
                # oposição/exclusão: com homônimos, some todo cadastro de nome idêntico; nome contido só se forem poucos (até 3)
                hidden |= {k for k, h in cands.items() if h == "exato"} | (set(cands) if len(cands) <= 3 else set())
                continue
            if len(cands) != 1: continue
            pk, how = next(iter(cands.items()))
            if how != "exato":
                if not pa: continue  # sem área conhecida só vale nome idêntico
                st = tok_by_pk[pk]
                core, score = [x for x in t if x not in SUFFIX], [x for x in st if x not in SUFFIX]
                # sobrenome comum só vale se for o ÚLTIMO sobrenome do cadastro; nome curto com sobrenome comum, nunca
                if core[-1] in COMMON_LAST and (len(core) == 2 or core[-1] != score[-1]): continue
            if pk in hidden: break
            links[pk] = (p["id"], how); break
    return links, hidden

def m04_capacidade():
    m = Motor("M04 Capacidade e especialistas · CNES")
    try:
        # hospital já conhecido continua na base, mesmo sem produção das linhas ligadas
        want = {str(p["cnes"]).zfill(7) for t in ("lo_capacity", "lo_sus_production") for p in read(t, "cnes")}
        aamm = os.environ.get("CNES_COMP") or latest_comp()
        if not aamm: raise RuntimeError("competência do CNES não encontrada")
        hab, eqn, ltn = cnes_labels()
        print(f"  CNES {aamm}: {len(want)} estabelecimentos, {len(hab)} habilitações, {len(eqn)} equipamentos rotulados")
        cap, staff, srcs, uf_of = {}, {}, {}, {}
        with ProcessPoolExecutor(max_workers=int(os.environ.get("CNES_PARALELO", "4"))) as ex:
            futs = [ex.submit(_process_cnes_uf, (uf, aamm, want)) for uf in UFS]
            for f in as_completed(futs):
                uf, o = f.result()
                for e in o["err"]: m.reject(e, "arquivo do CNES não lido")
                bad_k = {e[:2] for e in o["err"]}  # tipo de arquivo que não veio desta UF
                srcs[uf] = {k: v for k, v in o["src"].items() if k not in bad_k}
                for part in ("hb", "eq", "lt"):
                    for cnes in o[part]: uf_of[cnes] = uf
                for cnes, codes in o["hb"].items(): cap.setdefault(cnes, {})["habs"] = [{"c": c, "d": hab.get(c, c)} for c in codes]
                for cnes, eqs in o["eq"].items(): cap.setdefault(cnes, {})["equip"] = {c: {"n": v[0], "sus": v[1], "d": eqn.get(c, c)} for c, v in eqs.items() if v[0]}
                for cnes, bs in o["lt"].items():
                    tot = sum(v[0] for v in bs.values()); sus = sum(v[1] for v in bs.values())
                    uti = sum(v[0] for k, v in bs.items() if re.search(r"UTI|UCO|CORONARIANA", ltn.get(k, ""), re.I))
                    cap.setdefault(cnes, {})["beds"] = {"total": tot, "sus": sus, "uti": uti, "by": {ltn.get(k, k): v[0] for k, v in bs.items() if v[0]}}
                for cnes, pk, nm, cbo, sus, inb in o["pf"]:
                    k = (cnes, pk, cbo)
                    if k not in staff: staff[k] = {"cnes": cnes, "pkey": pk, "name": nice(nm), "cbo": cbo, "cbo_name": CBO_AREA[cbo][1], "sus": sus, "_in": inb}
                    else: staff[k]["sus"] = staff[k]["sus"] or sus
                print(f"  {uf}: ok ({', '.join(f'{k}:{v}' for k, v in o['src'].items())})")
        comp = f"20{aamm}"
        now = datetime.now(timezone.utc).isoformat()
        # só grava a coluna cujo arquivo da UF foi lido: arquivo que falhou nunca apaga equipamento, leito ou habilitação já conhecidos
        rows, groups = [], {}
        for c, v in cap.items():
            got = srcs.get(uf_of.get(c), {}); row = {"cnes": c, "comp": comp, "updated_at": now}
            if "HB" in got: row["habs"] = v.get("habs") or []
            if "EQ" in got: row["equip"] = v.get("equip") or {}
            if "LT" in got: row["beds"] = v.get("beds") or {}
            rows.append(row); groups.setdefault(tuple(sorted(row)), []).append(row)
        for g in groups.values(): upsert("lo_capacity", g, "cnes", chunk=300)
        sem_pf = [u for u in UFS if "PF" not in srcs.get(u, {})]
        if sem_pf:
            # a ligação palestrante ↔ hospital exige candidato único NO PAÍS: sem um estado, nada de especialista é regravado
            m.ok = len(rows)
            m.notes = {"competencia": comp, "estabelecimentos": len(rows), "especialistas": f"mantidos da leitura anterior (sem arquivo de {', '.join(sem_pf)})"}
            return m.finish("parcial")
        st_all = list(staff.values())
        # unicidade no país inteiro (mais candidatos = ligação mais segura); grava a base + os vínculos dos palestrantes ligados
        manual = {r["pkey"] for r in read("lo_staff", "cnes,pkey,cbo", {"opt_out": "eq.true"})}
        links, hidden = match_people(st_all, manual)
        st = [s for s in st_all if s["_in"] or s["pkey"] in links or s["pkey"] in hidden]
        out = []
        for s in st:
            pid, how = links.get(s["pkey"], (None, None))
            out.append({"cnes": s["cnes"], "pkey": s["pkey"], "name": s["name"], "cbo": s["cbo"], "cbo_name": s["cbo_name"], "sus": s["sus"], "person_id": pid, "match": how,
                        "comp": comp, "opt_out": s["pkey"] in hidden, "in_base": bool(s["_in"]), "updated_at": now})
        falhou = upsert("lo_staff", out, "cnes,pkey,cbo", chunk=500)
        # vínculos que sumiram do CNES nesta competência saem da base (só o que é desta execução fica)
        gw({"ops": [{"action": "remove", "table": "lo_staff", "match": "comp", "payload": {"comp": c}} for c in {r["comp"] for r in read("lo_staff", "comp", {"comp": f"neq.{comp}"})}]}) if out and not falhou else None
        m.ok = len(rows) + len(out)
        m.notes = {"competencia": comp, "estabelecimentos": len(rows), "especialistas": len({s['pkey'] for s in st}), "vinculos": len(out),
                   "palestrantes_ligados": len({v[0] for v in links.values()}), "fonte": sorted({v for s in srcs.values() for v in s.values()})}
        m.finish()
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")

# ---------------------------------------------------------------- M10 · Estudos clínicos (ClinicalTrials.gov, centros no Brasil)
# Regra de produto: NENHUM patrocinador/empresa é coletado (nem pedido à API) — só o estudo, a fase, o status e os centros brasileiros.
def m10_estudos():
    m = Motor("M10 Estudos clínicos · ClinicalTrials.gov")
    try:
        per = {}
        fields = "NCTId,BriefTitle,Phase,OverallStatus,StartDate,PrimaryCompletionDate,CompletionDate,Condition,LocationFacility,LocationCity,LocationState,LocationCountry"
        for fid, f in LIGADAS.items():
            rows = {}
            for q in f["oa"]:
                token = None
                for _ in range(10):
                    if time.time() > DEADLINE: break  # finish() rebaixa para "parcial"
                    params = {"query.term": q, "query.locn": "Brazil", "fields": fields, "pageSize": 200, "filter.advanced": "AREA[StartDate]RANGE[2015-01-01,MAX]"}
                    if token: params["pageToken"] = token
                    r = http_get("https://clinicaltrials.gov/api/v2/studies", params=params)
                    if r.status_code != 200: m.reject(f"{fid}:{q}", f"ClinicalTrials respondeu {r.status_code}"); break
                    j = r.json()
                    for s in j.get("studies", []):
                        ps = s.get("protocolSection") or {}
                        idm, st, dm, cm = ps.get("identificationModule") or {}, ps.get("statusModule") or {}, ps.get("designModule") or {}, ps.get("conditionsModule") or {}
                        title = idm.get("briefTitle") or ""
                        conds = cm.get("conditions") or []
                        if not f["oa_title_re"].search(title + " " + " ".join(conds)): m.bad += 1; continue
                        sites = [{"facility": l.get("facility"), "city": l.get("city"), "state": l.get("state")}
                                 for l in ((ps.get("contactsLocationsModule") or {}).get("locations") or []) if l.get("country") == "Brazil"]
                        if not sites: continue
                        nct = idm.get("nctId")
                        rows[nct] = {"id": f"{fid}:{nct}", "family": fid, "nct": nct, "title": title[:1000], "phase": ", ".join(dm.get("phases") or []) or None,
                                     "status": st.get("overallStatus"), "start_date": (st.get("startDateStruct") or {}).get("date"),
                                     "completion_date": ((st.get("primaryCompletionDateStruct") or st.get("completionDateStruct") or {}).get("date")),
                                     "conditions": conds[:10], "sites": sites[:60], "url": f"https://clinicaltrials.gov/study/{nct}", "updated_at": datetime.now(timezone.utc).isoformat()}
                    token = j.get("nextPageToken")
                    if not token: break
                    time.sleep(0.3)
            if rows: upsert("lo_trials", list(rows.values()), "id", chunk=200)
            per[fid] = len(rows); m.ok += len(rows)
            print(f"  ClinicalTrials {fid}: {len(rows)}")
        m.notes = {"por_familia": per, "desde": 2015, "sem_patrocinador": True}
        m.finish()
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")

def m05b_fornecedores():
    """Completa a tabela PRIVADA de resultados com o CNPJ do fornecedor (só empresa) dos editais já lidos.
    Serve só para devolver a cada cliente a fatia DELE (gateway my_share); nunca aparece na tela."""
    m = Motor("M05b Fornecedores homologados (privado)")
    try:
        buys = [b for b in read("lo_purchases", "id,family,prices") if b.get("prices")]
        out, done = [], 0
        for b in buys:
            if time.time() > DEADLINE: break
            fid, ctl = b["id"].split(":", 1)
            mm = re.match(r"^(\d{14})-\d+-(\d+)/(\d{4})$", ctl)
            if not mm: m.reject(b["id"], "controle fora do padrão"); continue
            cnpj, seq, ano = mm.group(1), int(mm.group(2)), mm.group(3)
            for n in sorted({p.get("n") for p in b["prices"] if p.get("n")}):
                rr = http_get(f"https://pncp.gov.br/api/pncp/v1/orgaos/{cnpj}/compras/{ano}/{seq}/itens/{n}/resultados")
                if rr.status_code != 200: continue
                jr = rr.json(); jr = jr if isinstance(jr, list) else jr.get("data", []) if isinstance(jr, dict) else []
                for x in jr:
                    ni = re.sub(r"\D", "", str(x.get("niFornecedor") or ""))
                    vu = x.get("valorUnitarioHomologado")
                    if len(ni) == 14 and vu:
                        out.append({"id": f"{fid}:{ctl}:{n}:{ni}", "purchase_id": b["id"], "family": fid, "n": n, "supplier_cnpj": ni,
                                    "qty": x.get("quantidadeHomologada"), "unit": float(vu), "at": (x.get("dataResultado") or x.get("dataInclusao") or "")[:10] or None})
                time.sleep(0.15)
            done += 1
            if len(out) >= 400:
                upsert("lo_purchase_results", list({r["id"]: r for r in out}.values()), "id"); m.ok += len(out); out = []
        if out: upsert("lo_purchase_results", list({r["id"]: r for r in out}.values()), "id"); m.ok += len(out)
        m.notes = {"editais_lidos": done, "editais_com_preco": len(buys)}
        m.finish()
    except Exception as e:
        traceback.print_exc(); m.notes = {"erro": str(e)[:300]}; m.finish("erro")


UF_IBGE = {"RO": "11", "AC": "12", "AM": "13", "RR": "14", "PA": "15", "AP": "16", "TO": "17", "MA": "21", "PI": "22", "CE": "23", "RN": "24", "PB": "25", "PE": "26", "AL": "27", "SE": "28", "BA": "29", "MG": "31", "ES": "32", "RJ": "33", "SP": "35", "PR": "41", "SC": "42", "RS": "43", "MS": "50", "MT": "51", "GO": "52", "DF": "53"}


def m06_ans():
    """M06 Mercado privado: ANS · D-TISS hospitalar (dados abertos). Por UF e mês: procedimentos TUSS das famílias
    (lista curada em tuss_familias.py) × município do prestador. Conta INTERNAÇÕES (eventos distintos), itens e valor pago.
    Sem dado de pessoa: o arquivo da ANS não traz paciente identificável e a Lonora só guarda o agregado por município."""
    import pandas as pd
    from tuss_familias import TUSS as _T
    TUSS = {k: v for k, v in _T.items() if v[0] in LIGADAS}
    m = Motor("M06 Mercado privado · ANS D-TISS")
    base = "https://dadosabertos.ans.gov.br/FTP/PDA/TISS/HOSPITALAR"
    try:
        idx = http_get(base + "/", timeout=60).text
        years = sorted({int(y) for y in re.findall(r'href="(20\d\d)/"', idx)})[-3:]
        files = {}
        for y in years:
            for uf in re.findall(r'href="([A-Z]{2})/"', http_get(f"{base}/{y}/", timeout=60).text):
                for fn in re.findall(r'href="(' + uf + r'_(\d{6})_HOSP_DET\.zip)"', http_get(f"{base}/{y}/{uf}/", timeout=60).text):
                    files[(uf, fn[1])] = f"{base}/{y}/{uf}/"
        comps = sorted({c for _, c in files})
        window = set(comps[-int(os.environ.get("ANS_MESES", "24")):])
        loaded = {r["file"] for r in read("lo_ans_files", "file")}
        only = set(filter(None, os.environ.get("ANS_UFS", "").split(",")))
        todo = sorted([k for k in files if k[1] in window and f"{k[0]}_{k[1]}" not in loaded and (not only or k[0] in only)], key=lambda k: (k[1], k[0]), reverse=os.environ.get("ANS_ASC") != "1")  # ANS_ASC=1: dos meses antigos para os novos (2ª carga em paralelo)
        print(f"  ANS: {len(files)} arquivos, janela {min(window)}–{max(window)}, faltam {len(todo)}")
        codes = set(TUSS)
        def num(x):  # campo vazio vira NaN no pandas: conta como zero, nunca como NaN
            try:
                v = float(str(x).replace(",", "."))
                return v if v == v and abs(v) != float("inf") else 0.0
            except (TypeError, ValueError):
                return 0.0
        for uf, comp in todo:
            if time.time() > DEADLINE: break
            url = files[(uf, comp)]
            try:
              with tempfile.TemporaryDirectory() as td:
                det, cons = os.path.join(td, "d.zip"), os.path.join(td, "c.zip")
                ok = True
                for nm, dst in ((f"{uf}_{comp}_HOSP_DET.zip", det), (f"{uf}_{comp}_HOSP_CONS.zip", cons)):
                    r = requests.get(url + nm, headers=UA, timeout=600, stream=True)
                    if r.status_code != 200: ok = False; m.reject(f"{uf}_{comp}", f"arquivo indisponível ({r.status_code}): {nm}"); break
                    with open(dst, "wb") as fh:
                        for ch in r.iter_content(1 << 20): fh.write(ch)
                if not ok: continue
                ev = {}  # id_evento -> [(família, regra, qtd, valor)]
                with zipfile.ZipFile(det) as z:
                    for chunk in pd.read_csv(z.open(z.namelist()[0]), sep=";", dtype=str, chunksize=400000, encoding="latin-1",
                                             usecols=["ID_EVENTO_ATENCAO_SAUDE", "CD_PROCEDIMENTO", "CD_TABELA_REFERENCIA", "QT_ITEM_EVENTO_INFORMADO", "VL_ITEM_EVENTO_PAGO"]):
                        c = chunk[(chunk.CD_TABELA_REFERENCIA == "22") & chunk.CD_PROCEDIMENTO.isin(codes)]
                        for e, cd, q, v in zip(c.ID_EVENTO_ATENCAO_SAUDE, c.CD_PROCEDIMENTO, c.QT_ITEM_EVENTO_INFORMADO, c.VL_ITEM_EVENTO_PAGO):
                            f, rule = TUSS[cd]
                            ev.setdefault(e, []).append((f, rule, num(q), num(v)))
                mun = {}
                if ev:
                    with zipfile.ZipFile(cons) as z:
                        for chunk in pd.read_csv(z.open(z.namelist()[0]), sep=";", dtype=str, chunksize=400000, encoding="latin-1",
                                                 usecols=["ID_EVENTO_ATENCAO_SAUDE", "CD_MUNICIPIO_PRESTADOR"]):
                            c = chunk[chunk.ID_EVENTO_ATENCAO_SAUDE.isin(ev)]
                            mun.update(zip(c.ID_EVENTO_ATENCAO_SAUDE, c.CD_MUNICIPIO_PRESTADOR))
                agg = {}
                ufc = UF_IBGE.get(uf, "00")
                for e, lst in ev.items():
                    mu = str(mun.get(e) or "").strip()
                    # município não informado: código "UF0000" (não existe no IBGE), que guarda o estado e não colide entre UFs
                    if not re.fullmatch(r"\d{6}", mu): mu = f"{ufc}0000"
                    seen = set()
                    for f, rule, q, v in lst:
                        for rk in (rule, "*"):  # "*" = a internação conta UMA vez na família (base dos totais); o tipo fica para o detalhe
                            a = agg.setdefault((f, mu, rk), [0, 0.0, 0.0])
                            if (f, rk) not in seen: a[0] += 1; seen.add((f, rk))
                            a[1] += q; a[2] += v
                rows = [{"family": f, "comp": comp, "uf": uf, "munic": mu, "rule": rule, "events": a[0], "items": round(a[1], 2), "value": round(a[2], 2)}
                        for (f, mu, rule), a in agg.items()]
                if rows and upsert("lo_ans_production", rows, "family,comp,munic,rule"): m.reject(f"{uf}_{comp}", "falha ao gravar"); continue
                upsert("lo_ans_files", [{"file": f"{uf}_{comp}", "rows": len(rows), "events": len(ev)}], "file")
                m.ok += len(rows)
                print(f"  {uf} {comp}: {len(ev)} internações da família, {len(rows)} linhas")
            except Exception as e:
                m.reject(f"{uf}_{comp}", f"falha no arquivo: {str(e)[:150]}"); print(f"  {uf} {comp}: falha {e}")
        m.notes = {"janela": [min(window), max(window)] if window else None, "arquivos_na_janela": sum(1 for k in files if k[1] in window), "faltavam": len(todo)}
        m.finish()
    except Exception as e:
        traceback.print_exc(); m.notes = {"erro": str(e)[:300]}; m.finish("erro")


ALL = {"sigtap": m01_sigtap, "sih": m02_sih, "cnes": m03_cnes, "capacidade": m04_capacidade, "pncp": m05_pncp, "fornecedores": m05b_fornecedores, "ans": m06_ans, "ciencia": m09_ciencia, "estudos": m10_estudos}
if __name__ == "__main__":
    # motores novos (Sala de controle v03) em motores_ext.py; o módulo vê ESTE como "motores" (mesmo DEADLINE)
    sys.modules["motores"] = sys.modules["__main__"]
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import motores_ext
    ALL.update(motores_ext.EXT); BUDGET.update(motores_ext.EXT_BUDGET)
    # sem argumento: o ciclo semanal (ANS e fornecedores rodam à parte, com prazo próprio)
    want = [a for a in sys.argv[1:] if a in ALL] or ["sigtap", "sih", "cnes", "capacidade", "pncp", "ciencia", "estudos"]
    for k in want:
        print(f"== {k}"); budget(k); ALL[k]()
    # agregados pré-calculados (lo_mv_*) — as telas leem prontos
    try:
        res = (gw({"action": "refresh_aggregates"}).get("results") or [{}])[0] or {}
        print(f"agregados: {res['error']} (o relógio do banco refaz em até 1 h)" if res.get("error") else "agregados atualizados")
    except Exception as e: print(f"agregados: {e}")
    # processos de leitura cancelados por prazo não podem segurar o fim do job (o Actions ficava "em andamento")
    sys.stdout.flush(); sys.stderr.flush(); os._exit(0)
