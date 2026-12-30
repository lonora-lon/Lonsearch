#!/usr/bin/env python3
"""Motores novos da Lonora (Sala de controle v03) — sem IA, só regras.

M16 Ambulatório (SIA/PA)            → lo_amb_production   (separado do SIH; mês sem arquivo = lacuna, nunca zero)
M22 Cirurgia particular             → lo_payer_flags (CNES ST: quem atende SUS/particular/plano) e lo_ciha_production
                                      (CIHA: produção por fonte de remuneração; piso observado, nunca somado à ANS)
M15 Regulação (Anvisa)              → lo_devices (privado: cada cliente vê só o CNPJ dele), lo_device_counts (agregado),
                                      lo_techvig (tecnovigilância por categoria, sem empresa), lo_conitec
M17 Comércio exterior (Comex Stat)  → lo_comex (NCM × mês; só categoria)
M05c Compras ampliadas (PNCP)       → lo_purchase_docs (contratos, atas e plano anual; sem fornecedor)
M09b PubMed + Crossref              → lo_works (mesmo esquema; DOI/PMID deduplicados)
M06b ANS beneficiários              → lo_ans_benef (contexto por UF)
M03b Mantenedoras (Receita)         → lo_mantenedoras (CNAE, porte, situação; NUNCA sócios)

Helpers (gw, upsert, read, Motor, http_get, norm, FAMILIES, DEADLINE…) vêm de motores.py.
"""
import csv, io, os, re, struct, tempfile, time, traceback, zipfile
from datetime import datetime, timezone
import requests
import motores as M

NOW = lambda: datetime.now(timezone.utc).isoformat()
MIRROR = "https://datasus-ftp-mirror.nyc3.cdn.digitaloceanspaces.com"
UA = M.UA


def late():
    return time.time() > M.DEADLINE


def put(m, table, rows, on, chunk=400):
    """Grava pelo gateway; falha de gravação conta e derruba o status do motor (nunca "ok" com dado faltando)."""
    if not rows: return 0
    e = M.upsert(table, rows, on, chunk)
    if e: m.werr[table] = m.werr.get(table, 0) + e
    return e


def close(m):
    # leitura incompleta nunca é "ok": arquivos que faltam aqui; fonte sem resposta, gravação recusada e prazo em Motor.finish
    m.finish("parcial" if (m.notes or {}).get("faltam") else "ok")


def motor(name):
    mm = M.Motor(name); mm.werr = {}
    return mm


# ---------------------------------------------------------------- leitura rápida de DBF (memmap + numpy)
def dbf_filter(path, key, keys, cols, extra=None):
    """Lê um DBF por memmap; devolve (n_total, colunas) só das linhas vivas cujo `key` está em `keys`.
    `extra` = função(dict de colunas) → máscara adicional. Mesmo resultado do dbfread, 100× mais rápido."""
    import numpy as np
    with open(path, "rb") as fh:
        hdr = fh.read(32)
        n, hlen, rlen = struct.unpack("<IHH", hdr[4:12])
        fields, off = {}, 1
        while True:
            d = fh.read(32)
            if not d or d[0] == 0x0D: break
            fields[d[:11].split(b"\0")[0].decode("latin-1")] = (off, d[16])
            off += d[16]
    if n == 0: return 0, {}
    mm = np.memmap(path, dtype=np.uint8, mode="r", offset=hlen, shape=(n, rlen))
    alive = mm[:, 0] != 0x2A  # '*' = registro apagado
    if key:
        ko, kl = fields[key]
        k = np.ascontiguousarray(mm[:, ko:ko + kl]).view(f"S{kl}").ravel()
        sel = np.isin(k, np.array(sorted(keys), dtype=f"S{kl}")) & alive
    else:
        sel = alive
    idx = np.nonzero(sel)[0]
    out = {}
    for c in set(cols) | ({key} if key else set()):
        o, l = fields[c]
        out[c] = np.ascontiguousarray(mm[idx, o:o + l]).view(f"S{l}").ravel()
    del mm
    return n, out


def s(b):
    return b.decode("latin-1").strip()


def f(b):
    try: return float(b.decode("latin-1").strip() or 0)
    except ValueError: return 0.0


def bucket_list(prefix):
    keys, token = [], None
    while True:
        pr = {"list-type": "2", "prefix": prefix, "max-keys": "1000"}
        if token: pr["continuation-token"] = token
        r = requests.get(f"{MIRROR}/", params=pr, headers=UA, timeout=60)
        keys += re.findall(r"<Key>([^<]+)</Key>", r.text)
        mt = re.search(r"<NextContinuationToken>([^<]+)</NextContinuationToken>", r.text)
        if not mt: return keys
        token = mt.group(1)


def datasus_get(ftp_dir, mirror_dir, name, dest):
    """FTP oficial do DATASUS; se falhar (ou DATASUS_MIRROR=1), o espelho público com os mesmos arquivos."""
    order = ["mirror", "ftp"] if os.environ.get("DATASUS_MIRROR") == "1" else ["ftp", "mirror"]
    for src in order:
        if src == "ftp":
            try:
                if M.ftp_get("ftp.datasus.gov.br", ftp_dir, name, dest): return "ftp"
            except Exception: pass
        elif mirror_dir:
            for i in range(3):
                try:
                    with requests.get(f"{MIRROR}/{mirror_dir}/{name}", headers=UA, timeout=900, stream=True) as r:
                        if r.status_code == 200:
                            with open(dest, "wb") as fh:
                                for ch in r.iter_content(1 << 20): fh.write(ch)
                            return "espelho"
                        if r.status_code == 404: break
                except Exception: time.sleep(3 * (i + 1))
    return None


def dbc_to_dbf(dbc):
    import pyreaddbc
    dbf = dbc[:-4] + ".dbf"
    pyreaddbc.dbc2dbf(dbc, dbf)
    os.remove(dbc)
    return dbf


def last_runs(motor, n=5):
    return M.read("lo_motor_runs", "notes", {"motor": f"eq.{motor}", "status": "in.(ok,parcial)", "order": "id.desc", "limit": str(n)})


# ---------------------------------------------------------------- M16 · Ambulatório (SIA/SUS · PA)
SIA_FTP = "/dissemin/publicos/SIASUS/200801_/Dados"
SIA_MIR = "SIASUS/200801_/Dados"


def _sia_files():
    names = []
    if os.environ.get("DATASUS_MIRROR") != "1":
        try: names = M.ftp_list("ftp.datasus.gov.br", SIA_FTP)
        except Exception as e: print(f"  lista SIA (ftp): {e}")
    if not names:
        names = [k.rsplit("/", 1)[-1] for k in bucket_list(f"{SIA_MIR}/PA")]
    return [n for n in names if re.match(r"PA[A-Z]{2}\d{4}[a-z]?\.dbc$", n, re.I)]


def _sia_month(args):
    """Todas as partes (a, b, c…) de um PA{UF}{AAMM}: soma por estabelecimento × procedimento."""
    uf, aamm, parts, codes = args
    agg, err = {}, None
    for name in parts:
        d = tempfile.mkdtemp(); dbc = os.path.join(d, name)
        if not datasus_get(SIA_FTP, SIA_MIR, name, dbc): return uf, aamm, None, f"download falhou: {name}"
        try:
            dbf = dbc_to_dbf(dbc)
            _, c = dbf_filter(dbf, "PA_PROC_ID", {x.encode() for x in codes}, ["PA_CODUNI", "PA_UFMUN", "PA_QTDAPR", "PA_VALAPR"])
            for proc, cnes, mun, q, v in zip(c.get("PA_PROC_ID", []), c.get("PA_CODUNI", []), c.get("PA_UFMUN", []), c.get("PA_QTDAPR", []), c.get("PA_VALAPR", [])):
                k = (s(cnes), s(proc))
                if not k[0]: continue
                a = agg.setdefault(k, [0.0, 0.0, s(mun)])
                a[0] += f(q); a[1] += f(v)
            os.remove(dbf)
        except Exception as e:
            err = f"{name}: {str(e)[:150]}"; break
    return uf, aamm, (None if err else agg), err


def m16_ambulatorio():
    """Produção AMBULATORIAL aprovada no SUS (SIA, arquivo PA) dos procedimentos das famílias — exceto OPM (0702).
    Quantidade e valor APROVADOS; mês = competência do arquivo (processamento), como no SIH. Fica em tabela própria."""
    from concurrent.futures import ProcessPoolExecutor, as_completed
    m = motor("M16 Ambulatório SUS · SIA")
    try:
        import hashlib
        codes = {r["code"] for r in M.read("lo_procedures", "code,include", {"include": "eq.true"}) if not r["code"].startswith("0702")}
        if not codes: raise RuntimeError("sem procedimentos na taxonomia (rode o M01 antes)")
        chash = hashlib.sha1(",".join(sorted(codes)).encode()).hexdigest()[:12]
        files = _sia_files()
        groups = {}
        for n in files: groups.setdefault((n[2:4].upper(), n[4:8]), []).append(n)
        months = sorted({k[1] for k in groups}, key=lambda a: (a[:2], a[2:]), reverse=True)
        window = months[: int(os.environ.get("SIA_MESES", "24"))]
        done = set()
        for r in last_runs("M16 Ambulatório SUS · SIA"):
            n_ = r.get("notes") or {}
            if n_.get("codigos") == chash: done |= set(n_.get("meses_uf", []))
        recent = set(window[:2])  # os 2 meses mais recentes são relidos sempre (o DATASUS republica)
        only = set(filter(None, os.environ.get("SIA_UFS", "").split(",")))  # teste local: só algumas UFs
        todo = [k for k in groups if k[1] in window and (not only or k[0] in only) and (k[1] in recent or f"{k[0]}{k[1]}" not in done)]
        todo.sort(key=lambda k: (k[1][:2], k[1][2:], -len(groups[k])), reverse=True)
        print(f"  SIA: {len(todo)} UF×mês a ler ({len(window)} meses, {len(codes)} códigos)")
        processed, rows = [], []
        with ProcessPoolExecutor(max_workers=int(os.environ.get("SIA_PARALELO", "2"))) as ex:
            futs = [ex.submit(_sia_month, (uf, aamm, sorted(groups[(uf, aamm)]), codes)) for uf, aamm in todo]
            for fu in as_completed(futs):
                uf, aamm, agg, err = fu.result()
                if err: m.reject(f"PA{uf}{aamm}", f"arquivo não lido: {err}"); continue
                comp = f"20{aamm}"
                for (cnes, proc), (q, v, mun) in agg.items():
                    if q <= 0 and v <= 0: continue
                    rows.append({"cnes": cnes.zfill(7), "comp": comp, "proc": proc, "uf": uf, "munic": mun, "qty": int(round(q)), "value": round(v, 2), "updated_at": NOW()})
                processed.append(f"{uf}{aamm}")
                if len(rows) >= 2000: put(m, "lo_amb_production", rows, "cnes,comp,proc"); m.ok += len(rows); rows = []
                if late():
                    print("  prazo do motor atingido; continua na próxima execução")
                    ex.shutdown(wait=False, cancel_futures=True); break
        if rows: put(m, "lo_amb_production", rows, "cnes,comp,proc"); m.ok += len(rows)
        m.notes = {"meses_uf": sorted(set(processed) | done), "codigos": chash, "lidos_agora": len(processed), "faltam": max(0, len(todo) - len(processed)),
                   "meses": window, "competencia": "mês de processamento (produção aprovada)", "sem_opm": True}
        close(m)
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")


# ---------------------------------------------------------------- M22 · Cirurgia particular (CNES ST + CIHA)
# CNES ST, layout oficial (Informe Técnico DATASUS): AP01 = internação, AP02 = ambulatorial;
# CV01 = SUS, CV02 = particular, CV03 = plano/seguro próprio, CV04 = plano/seguro terceiro, CV05 = plano público, CV06 = plano privado.
CV_PLANO = ("03", "04", "05", "06")


def _st_uf(args):
    uf, aamm, want = args
    d = tempfile.mkdtemp(); name = f"ST{uf}{aamm}.dbc"; dbc = os.path.join(d, name)
    src = datasus_get("/dissemin/publicos/CNES/200508_/Dados/ST", "CNES/200508_/Dados/ST", name, dbc)
    if not src: return uf, None, f"download falhou: {name}"
    try:
        dbf = dbc_to_dbf(dbc)
        cols = ["CNES", "CODUFMUN", "CENTRCIR", "ATENDHOS", "VINC_SUS", "NAT_JUR", "TP_UNID", "COMPETEN"] + [f"AP0{a}CV0{c}" for a in (1, 2) for c in range(1, 7)]
        _, c = dbf_filter(dbf, None, None, cols)
        out = []
        for i in range(len(c["CNES"])):
            cnes = s(c["CNES"][i]).zfill(7)
            cc, hosp = s(c["CENTRCIR"][i]) == "1", s(c["ATENDHOS"][i]) == "1"
            if not (cc or hosp or cnes in want): continue
            v = {k: s(c[k][i]) == "1" for k in cols if k.startswith("AP")}
            out.append({"cnes": cnes, "comp": s(c["COMPETEN"][i]) or f"20{aamm}", "uf": uf, "munic": s(c["CODUFMUN"][i]),
                        "int_sus": v["AP01CV01"], "int_part": v["AP01CV02"], "int_plano": any(v[f"AP01CV{x}"] for x in CV_PLANO),
                        "amb_sus": v["AP02CV01"], "amb_part": v["AP02CV02"], "amb_plano": any(v[f"AP02CV{x}"] for x in CV_PLANO),
                        "surg_center": cc, "hosp": hosp, "vinc_sus": s(c["VINC_SUS"][i]) == "1", "nat_jur": s(c["NAT_JUR"][i]) or None,
                        "tp_unid": s(c["TP_UNID"][i]) or None, "raw": {k: int(x) for k, x in v.items()}, "updated_at": NOW()})
        os.remove(dbf)
        return uf, out, None
    except Exception as e:
        return uf, None, str(e)[:200]


def m22_particular():
    """Quem atende SUS, particular e plano (CNES ST, competência mais recente) — estabelecimentos com centro cirúrgico,
    hospitais e os da base. Fato cadastral declarado pelo próprio estabelecimento; não é produção."""
    from concurrent.futures import ProcessPoolExecutor, as_completed
    m = motor("M22 Cirurgia particular · CNES ST")
    try:
        aamm = M.latest_comp("ST", "SP")
        if not aamm: raise RuntimeError("competência do ST não encontrada")
        want = {str(p["cnes"]).zfill(7) for p in M.read("lo_establishments", "cnes")}
        n, per = 0, {}
        with ProcessPoolExecutor(max_workers=2) as ex:
            for fu in as_completed([ex.submit(_st_uf, (uf, aamm, want)) for uf in M.UFS]):
                uf, out, err = fu.result()
                if err: m.reject(f"ST{uf}{aamm}", err); continue
                if out: put(m, "lo_payer_flags", out, "cnes", chunk=500); n += len(out)
                per[uf] = len(out)
        m.ok = n
        m.notes = {"competencia": f"20{aamm}", "por_uf": per, "layout": "AP01 internação · AP02 ambulatorial · CV01 SUS · CV02 particular · CV03–CV06 planos"}
        close(m)
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")


CIHA_FTP = "/dissemin/publicos/CIHA/201101_/Dados"


def ciha_payer_labels():
    """Rótulos da fonte de remuneração no próprio tabulador do DATASUS (TAB_CIHA). Sem rótulo oficial = sem categoria."""
    labels = {}
    for d in ("/dissemin/publicos/CIHA/201101_/Auxiliar", "/dissemin/publicos/CIHA/Auxiliar"):
        try:
            names = M.ftp_list("ftp.datasus.gov.br", d)
        except Exception:
            continue
        for nm in names:
            if not nm.lower().endswith(".zip"): continue
            tmp = os.path.join(tempfile.mkdtemp(), nm)
            if not M.ftp_get("ftp.datasus.gov.br", d, nm, tmp): continue
            try:
                z = zipfile.ZipFile(tmp)
                for cn in z.namelist():
                    if re.search(r"fonte|financ|remuner", cn, re.I) and cn.lower().endswith(".cnv"):
                        for line in z.read(cn).decode("latin-1").splitlines()[1:]:
                            mm = re.match(r"\s*\d+\s+(.+?)\s{2,}(\S+)\s*$", line)
                            if mm:
                                for code in mm.group(2).split(","): labels[code.strip()] = mm.group(1).strip()
            except Exception: pass
        if labels: break
    return labels


def payer_group(label):
    n = M.norm(label)
    if not n: return None
    if "CONSORC" in n: return "consorcio"
    if "PLANO" in n or "CONVENIO" in n or "SEGURO" in n: return "plano"
    if "PARTICULAR" in n: return "particular"
    if "GRATUIT" in n: return "gratuito"
    if "SUS" in n: return "sus"
    return None


def _ciha_file(args):
    name, codes = args
    d = tempfile.mkdtemp(); dbc = os.path.join(d, name)
    if not datasus_get(CIHA_FTP, None, name, dbc): return name, None, "download falhou"
    try:
        dbf = dbc_to_dbf(dbc)
        _, c = dbf_filter(dbf, "PROC_REA", {x.encode() for x in codes}, ["CNES", "FONTE", "QT_PROC", "MUNIC_MOV"])
        agg = {}
        for proc, cnes, fonte, q, mun in zip(c.get("PROC_REA", []), c.get("CNES", []), c.get("FONTE", []), c.get("QT_PROC", []), c.get("MUNIC_MOV", [])):
            k = (s(cnes).zfill(7), s(proc), s(fonte) or "?")
            a = agg.setdefault(k, [0.0, s(mun)])
            a[0] += f(q) or 1.0  # QT_PROC vazio = 1 registro
        os.remove(dbf)
        return name, agg, None
    except Exception as e:
        return name, None, str(e)[:200]


def m22b_ciha():
    """CIHA (comunicação de internação e atendimento por FONTE DE REMUNERAÇÃO, fora do faturamento SUS).
    É PISO observado (só quem informa), por estabelecimento × mês × procedimento × fonte. Nunca somar com ANS."""
    from concurrent.futures import ProcessPoolExecutor, as_completed
    m = motor("M22b Cirurgia particular · CIHA")
    try:
        codes = {r["code"] for r in M.read("lo_procedures", "code,include", {"include": "eq.true"}) if r["code"].startswith("04")}
        labels = ciha_payer_labels()
        names = [n for n in M.ftp_list("ftp.datasus.gov.br", CIHA_FTP) if re.match(r"CIHA[A-Z]{2}\d{4}\.dbc$", n, re.I)]
        months = sorted({n[6:10] for n in names}, key=lambda a: (a[:2], a[2:]), reverse=True)
        window = months[: int(os.environ.get("CIHA_MESES", "24"))]
        done = set()
        import hashlib
        chash = hashlib.sha1(",".join(sorted(codes)).encode()).hexdigest()[:12]  # área ligada depois: a lista muda e tudo é relido
        for r in last_runs("M22b Cirurgia particular · CIHA"):
            if (r.get("notes") or {}).get("codigos") == chash: done |= set(r["notes"].get("arquivos", []))
        todo = sorted([n for n in names if n[6:10] in window and (n[6:10] in window[:2] or n.upper() not in done)], key=lambda n: (n[6:8], n[8:10]), reverse=True)
        print(f"  CIHA: {len(todo)} arquivos; rótulos de fonte: {labels or 'não encontrados'}")
        processed = []
        with ProcessPoolExecutor(max_workers=2) as ex:
            futs = [ex.submit(_ciha_file, (n, codes)) for n in todo]
            for fu in as_completed(futs):
                name, agg, err = fu.result()
                if err: m.reject(name, err); continue
                uf, comp = name[4:6].upper(), f"20{name[6:10]}"
                rows = [{"cnes": c_, "comp": comp, "proc": p_, "payer_code": fo, "payer": payer_group(labels.get(fo, "")), "uf": uf, "munic": mu,
                         "qty": int(round(q)), "updated_at": NOW()} for (c_, p_, fo), (q, mu) in agg.items()]
                if rows: put(m, "lo_ciha_production", rows, "cnes,comp,proc,payer_code"); m.ok += len(rows)
                processed.append(name.upper())
                if late(): ex.shutdown(wait=False, cancel_futures=True); break
        m.notes = {"arquivos": sorted(set(processed) | done), "codigos": chash, "lidos_agora": len(processed), "rotulos_fonte": labels, "meses": window,
                   "regra": "piso observado; plano da CIHA nunca somado à ANS"}
        close(m)
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")


# ---------------------------------------------------------------- M15 · Regulação (Anvisa + Conitec)
# Nome técnico oficial (Anvisa) → família. Só o que é inequívoco; termo de uso misto (ex.: ressectoscópio) fica de fora.
DEVICE_RE = {
    "aorta": r"ENDOPROTESE \(?VASCULAR|ENDOPROTESE VASCULAR|ENXERTOS? VASCULAR|PROTESES? DE ARTERIAS VASCULARES",
    "dap": r"PARA ARTERIAS PERIFERICAS|ANGIOPLASTIA PERIFERICA|ATERECTOMIA PERIFERICA|LASER DE ATERECTOMIA, PERIFERICO",
    "varizes": r"ENDOVENOS|VARIZES DE MEMBROS|ESCLEROTERAPIA",
    "coronaria": r"ANGIOPLASTIA CORONARIA|ARTERIAS CORONARIAS|INTRAVASCULAR, CORONARIO|ATERECTOMIA MECANICA, CORONARIO|ULTRASSONICO INTRAVASCULAR CORONARIO|COERENCIA OPTICA CORONARI",
    "valvas": r"PROTESE VALVULAR CARDIACA|^VALVULA CARDIACA$|VALVULAS? CARDIACAS?|PROTESE VALVAR",
    "ritmo": r"MARCA-?PASSO CARDIACO IMPLANTAVEL|MARCA-?PASSO INTRACARDIACO|MARCA-?PASSO IMPLANTAVEL PARA TERAPIA|DESFIBRILADOR IMPLANTAVEL|ABLACAO CARDIACA|MAPEAMENTO CARDIACO|CABO/ELETRODO PARA (MARCA-?PASSO|DESFIBRILACAO ENDOCARDIACA)",
    "litiase": r"URETEROSCOPIO|URETERORRENOSCOPIO|NEFROSCOPIO|CISTONEFROSCOPIO|CALCULOS|LASER PARA LITOTRIPSIA|LITOTRIPSIA /UROLOGIA|LITOTRIPSIA EXTRACORPOREA|STENT URETERAL|STENT URINARIO",
    "prostata": r"(?!)",  # nenhum nome técnico Anvisa é inequívoco para próstata (ressectoscópio também é ginecológico)
    "quadril": r"QUADRIL|ACETABULAR|COMPONENTES FEMORAIS - HASTES|CABECA FEMORA",
    "joelho": r"JOELHO|FEMORO-TIBIO-PATELAR|COMPONENTES PATELARES",
    "coluna": r"COLUNA|CAGES|INTERSOMATICA|PEDICULO|DISCAL",
}
DEVICE_NOT = r"FOSFATASE|ENDOBRONQ|BRONQU|IMUNOHISTO|ANTIGENO|REAGENTE|CALIBRADOR|CONTROLE|SIMULADOR|MANEQUIM|ODONT|VETERIN|ESTETIC"
DEV_RE = {k: re.compile(v) for k, v in DEVICE_RE.items()}
DEV_NOT = re.compile(DEVICE_NOT)


def family_of_device(tech):
    t = M.norm(tech)
    if not t or DEV_NOT.search(t): return None
    hits = [k for k, rx in DEV_RE.items() if rx.search(t)]
    return hits[0] if len(hits) == 1 and hits[0] in M.LIGADAS else None  # nome técnico que cai em 2 famílias fica de fora


def _csv_stream(url, enc="latin-1"):
    r = requests.get(url, headers=UA, timeout=900, stream=True)
    r.raise_for_status()
    tmp = os.path.join(tempfile.mkdtemp(), "f.csv")
    with open(tmp, "wb") as fh:
        for ch in r.iter_content(1 << 20): fh.write(ch)
    return csv.DictReader(open(tmp, encoding=enc, errors="replace", newline=""), delimiter=";")


def m15_regulacao():
    m = motor("M15 Regulação · Anvisa")
    try:
        rows, counts = {}, {}
        for r in _csv_stream("https://dados.anvisa.gov.br/dados/TA_PRODUTO_SAUDE_SITE.csv"):
            fam = family_of_device(r.get("NOME_TECNICO"))
            if not fam: continue
            reg = re.sub(r"\D", "", r.get("NUMERO_REGISTRO_CADASTRO") or "")
            if not reg: m.reject(r.get("NOME_COMERCIAL"), "sem número de registro"); continue
            valid = (r.get("VALIDADE_REGISTRO_CADASTRO") or "").strip()
            vigente = valid.upper() == "VIGENTE" or (re.match(r"\d{2}/\d{2}/\d{4}$", valid) and datetime.strptime(valid, "%d/%m/%Y") >= datetime.now())
            risk = (r.get("CLASSE_RISCO") or "").strip() or "?"
            rows[reg] = {"reg": reg, "family": fam, "tech_name": (r.get("NOME_TECNICO") or "").strip()[:300], "risk": risk,
                         "trade_name": (r.get("NOME_COMERCIAL") or "").strip()[:300], "holder_cnpj": re.sub(r"\D", "", r.get("CNPJ_DETENTOR_REGISTRO_CADASTRO") or "") or None,
                         "holder": (r.get("DETENTOR_REGISTRO_CADASTRO") or "").strip()[:300], "maker": (r.get("NOME_FABRICANTE") or "").strip()[:300] or None,
                         "country": (r.get("NOME_PAIS_FABRIC") or "").strip()[:120] or None, "published": (r.get("DT_PUB_REGISTRO_CADASTRO") or "").strip() or None,
                         "valid": valid or None, "updated_at": NOW()}
            c = counts.setdefault((fam, risk), {"n": 0, "v": 0, "h": set(), "p": set()})
            c["n"] += 1; c["v"] += 1 if vigente else 0
            if vigente:
                if rows[reg]["holder_cnpj"]: c["h"].add(rows[reg]["holder_cnpj"][:8])
                if rows[reg]["country"]: c["p"].add(rows[reg]["country"])
        put(m, "lo_devices", list(rows.values()), "reg", chunk=500)
        put(m, "lo_device_counts", [{"family": k[0], "risk": k[1], "n_reg": v["n"], "n_valid": v["v"], "n_holders": len(v["h"]), "n_countries": len(v["p"]), "updated_at": NOW()}
                                      for k, v in counts.items()], "family,risk")
        m.ok = len(rows)
        # tecnovigilância: só categoria (nome técnico) × ano × tipo — o arquivo aberto não traz empresa nem lote
        tv = {}
        for r in _csv_stream("https://dados.anvisa.gov.br/dados/DADOS_ABERTOS_TECNOVIGILANCIA.csv"):
            fam = family_of_device(r.get("NOME_TECNICO_PRODUTO"))
            if not fam: continue
            try: y = int(r.get("ANO_NOTIFICACAO") or 0)
            except ValueError: continue
            if y < 2015: continue
            k = (fam, y, (r.get("TIPO_NOTIFICACAO") or "?").strip()[:60], M.norm(r.get("NOME_TECNICO_PRODUTO"))[:200])
            tv[k] = tv.get(k, 0) + 1
        put(m, "lo_techvig", [{"family": a, "year": b, "kind": c_, "tech_name": d, "n": n, "updated_at": NOW()} for (a, b, c_, d), n in tv.items()], "family,year,kind,tech_name")
        conitec = _conitec(m)
        m.notes = {"registros": len(rows), "por_familia": {f_: sum(1 for x in rows.values() if x["family"] == f_) for f_ in DEVICE_RE},
                   "tecnovigilancia": len(tv), "conitec": conitec, "regra": "cliente vê só o próprio CNPJ; tela pública só agregado"}
        close(m)
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")


def _conitec(m):
    """Recomendações da Conitec (planilha oficial, link na página de recomendações) — só tecnologias das famílias."""
    try:
        page = M.http_get("https://www.gov.br/conitec/pt-br/assuntos/avaliacao-de-tecnologias-em-saude/recomendacoes-da-conitec").text
        link = re.search(r'href="([^"]+\.xlsx[^"]*)"', page)
        if not link: m.reject("conitec", "planilha não encontrada na página"); return 0
        url = link.group(1) if link.group(1).startswith("http") else "https://www.gov.br" + link.group(1)
        import openpyxl
        tmp = os.path.join(tempfile.mkdtemp(), "c.xlsx")
        open(tmp, "wb").write(requests.get(url, headers=UA, timeout=300).content)
        wb = openpyxl.load_workbook(tmp, read_only=True, data_only=True)
        out = {}
        for ws in wb.worksheets:
            it = ws.iter_rows(values_only=True)
            head = None
            for row in it:
                cells = [str(x or "").strip() for x in row]
                if head is None:
                    if sum(1 for x in cells if re.search(r"tecnolog|recomenda|demanda|data", x, re.I)) >= 2: head = [M.norm(x) for x in cells]
                    continue
                d = dict(zip(head, cells))
                tech = next((v for k, v in d.items() if "TECNOLOG" in k and v), "")
                fam = None
                t = M.norm(tech + " " + next((v for k, v in d.items() if "INDICA" in k or "CONDICAO" in k), ""))
                for k_, rx in DEV_RE.items():
                    if rx.search(t): fam = k_; break
                if not fam:
                    for k_, f_ in M.FAMILIES.items():
                        if "codes" in f_: continue  # linhas por lista de códigos: o termo genérico (ex.: RENAL) não basta para ligar uma decisão
                        if re.search(f_["core"], t): fam = k_; break
                if fam not in M.LIGADAS: continue
                rec = next((v for k, v in d.items() if "RECOMENDA" in k and v), "")
                dt = next((v for k, v in d.items() if "DATA" in k and v), "")
                kid = re.sub(r"[^A-Z0-9]", "", M.norm(tech))[:80] + ":" + re.sub(r"\D", "", dt)[:8]
                out[kid] = {"id": kid, "family": fam, "title": tech[:500], "tech": tech[:300], "kind": next((v for k, v in d.items() if "TIPO" in k and v), None),
                            "recommendation": rec[:500] or None, "decided_at": dt[:30] or None, "url": url, "updated_at": NOW()}
        if out: put(m, "lo_conitec", list(out.values()), "id")
        return len(out)
    except Exception as e:
        m.reject("conitec", f"falha: {str(e)[:200]}"); return 0


# ---------------------------------------------------------------- M17 · Comércio exterior (Comex Stat)
# NCM oficial → família. Quando a NCM cobre mais de uma família (ex.: stents), a linha fica com as duas e a tela diz isso.
NCM = {
    "90213011": ["valvas"], "90213019": ["valvas"], "90213911": ["valvas"], "90213919": ["valvas"],
    "90213030": ["aorta"], "90213930": ["aorta"],
    "90219012": ["coronaria", "dap"], "90219081": ["coronaria", "dap"],
    "90215000": ["ritmo"], "90219011": ["ritmo"], "90219091": ["ritmo"],
    "90211110": ["quadril", "joelho"], "90213110": ["quadril", "joelho"], "90211190": ["quadril", "joelho"], "90213190": ["quadril", "joelho"],
    "90189031": ["litiase"], "90189039": ["litiase"],
}


def m17_comex():
    NCM = {k: v for k, v in globals()["NCM"].items() if any(f_ in M.LIGADAS for f_ in v)}
    m = motor("M17 Comércio exterior · Comex Stat")
    try:
        y1 = datetime.now().year
        rows = []
        for flow in ("import", "export"):
            for y in range(2021, y1 + 1):
                if late(): break
                body = {"flow": flow, "monthDetail": True, "period": {"from": f"{y}-01", "to": f"{y}-12"},
                        "filters": [{"filter": "ncm", "values": list(NCM)}], "details": ["ncm"], "metrics": ["metricFOB", "metricKG", "metricStatistic"]}
                r = None
                for i in range(4):
                    try:
                        r = requests.post("https://api-comexstat.mdic.gov.br/general", json=body, headers=UA, timeout=120)
                        if r.status_code == 200: break
                    except requests.RequestException: pass
                    time.sleep(5 * (i + 1))
                if not r or r.status_code != 200: m.reject(f"{flow}:{y}", f"Comex Stat respondeu {getattr(r, 'status_code', 'sem resposta')}"); continue
                for x in (r.json().get("data") or {}).get("list") or []:
                    ncm = x.get("coNcm")
                    if ncm not in NCM: continue
                    rows.append({"ncm": ncm, "ym": f"{x['year']}{str(x['monthNumber']).zfill(2)}", "flow": flow, "label": x.get("ncm"), "families": NCM[ncm],
                                 "fob": float(x.get("metricFOB") or 0), "kg": float(x.get("metricKG") or 0), "qty": float(x.get("metricStatistic") or 0), "updated_at": NOW()})
                time.sleep(2)  # a API pública tem limite de pedidos por minuto
        if rows: put(m, "lo_comex", rows, "ncm,ym,flow"); m.ok = len(rows)
        m.notes = {"ncm": NCM, "desde": 2021, "regra": "categoria (NCM), sem empresa; US$ FOB"}
        close(m)
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")


# ---------------------------------------------------------------- M05c · Compras ampliadas (PNCP: contratos, atas, PCA)
def m05c_compras_ampliadas():
    """Documentos do PNCP além do edital: contrato, ata de registro de preço e plano anual de contratações (PCA).
    Guarda órgão, objeto, valor e vigência. NUNCA o fornecedor. Preço estimado/homologado/contratado ficam separados."""
    m = motor("M05c Compras ampliadas · PNCP")
    try:
        from datetime import timedelta
        since = (datetime.now(timezone.utc) - timedelta(days=int(os.environ.get("PNCP_DIAS", "730")))).isoformat()[:10]
        per, rows = {}, {}
        fams = list(M.LIGADAS.items())
        for kind in ("contrato", "ata", "pca"):
            for fid, f_ in fams:
                if late(): break
                n0 = len(rows)
                for term in f_["pncp"]:
                    for page in range(1, 4):
                        r = M.http_get("https://pncp.gov.br/api/search/", params={"q": term, "tipos_documento": kind, "ordenacao": "-data", "pagina": page, "tam_pagina": 100, "status": "todos"}, timeout=25, tries=2)
                        if r.status_code != 200: m.reject(f"{kind}:{fid}:{term}", f"busca PNCP respondeu {r.status_code}"); break
                        items = r.json().get("items") or []
                        for it in items:
                            title = it.get("description") or it.get("title") or ""
                            nt = M.norm(title)
                            if not (f_["item_re"].search(nt) and f_["ctx_re"].search(nt)) or f_["xitem_re"].search(nt) or M.NOT_DEVICE.search(nt) or not M.item_ok(fid, nt) or M.SERVICE_BID.search(nt):
                                continue
                            pub = (it.get("data_publicacao_pncp") or "")[:10]
                            if pub and pub < since: continue
                            cid = it.get("numero_controle_pncp") or it.get("id")
                            if not cid: continue
                            cnpj = re.sub(r"\D", "", str(it.get("orgao_cnpj") or "")) or None
                            val = next((it.get(k) for k in ("valor_global", "valor_total_estimado", "valor_total", "valor") if it.get(k) not in (None, "")), None)
                            try: val = float(val) if val is not None else None
                            except (TypeError, ValueError): val = None
                            rows[f"{kind}:{fid}:{cid}"] = {"id": f"{kind}:{fid}:{cid}", "family": fid, "kind": kind, "orgao_cnpj": cnpj, "orgao_name": it.get("orgao_nome"),
                                                           "uf": it.get("uf"), "city": it.get("municipio_nome"), "title": title[:1000], "value": val, "published_at": pub or None,
                                                           "valid_from": (it.get("data_inicio_vigencia") or "")[:10] or None, "valid_until": (it.get("data_fim_vigencia") or "")[:10] or None,
                                                           "url": ("https://pncp.gov.br/app/" + str(it.get("item_url")).lstrip("/")) if it.get("item_url") else None, "updated_at": NOW()}
                        if len(items) < 100: break
                        time.sleep(0.3)
                per[f"{kind}:{fid}"] = len(rows) - n0
        if rows: put(m, "lo_purchase_docs", list(rows.values()), "id"); m.ok = len(rows)
        m.notes = {"por_tipo_familia": per, "sem_fornecedor": True}
        close(m)
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")


# ---------------------------------------------------------------- M09b · PubMed + Crossref (dedupe por DOI/PMID)
def m09b_pubmed():
    m = motor("M09b Ciência · PubMed")
    try:
        have = M.read("lo_works", "id,doi,pmid")
        dois = {(w.get("doi") or "").lower() for w in have if w.get("doi")}
        pmids = {str(w.get("pmid")) for w in have if w.get("pmid")}
        per = {}
        for fid, f_ in M.LIGADAS.items():
            if late(): break
            q = "(" + " OR ".join(f'"{t}"[Title/Abstract]' for t in f_["oa"]) + ') AND (Brazil[Affiliation] OR Brasil[Affiliation]) AND 2021:3000[dp]'
            r = M.http_get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi", params={"db": "pubmed", "term": q, "retmax": 2000, "retmode": "json"})
            ids = [i for i in ((r.json().get("esearchresult") or {}).get("idlist") or []) if i not in pmids] if r.status_code == 200 else []
            rows = []
            for i in range(0, len(ids), 200):
                if late(): break
                rs = M.http_get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi", params={"db": "pubmed", "id": ",".join(ids[i:i + 200]), "retmode": "json"})
                if rs.status_code != 200: m.reject(f"{fid}:{i}", f"PubMed respondeu {rs.status_code}"); continue
                res = rs.json().get("result") or {}
                for pid in res.get("uids", []):
                    x = res.get(pid) or {}
                    title = re.sub(r"<[^>]+>", "", x.get("title") or "")
                    if not f_["oa_title_re"].search(title): m.bad += 1; continue
                    doi = next((a.get("value") for a in x.get("articleids") or [] if a.get("idtype") == "doi"), None)
                    if doi and doi.lower() in dois: continue  # já veio do OpenAlex
                    y = re.match(r"(\d{4})", x.get("pubdate") or "")
                    rows.append({"id": f"{fid}:PMID{pid}", "family": fid, "doi": doi, "pmid": pid, "title": title[:1000], "year": int(y.group(1)) if y else None,
                                 "venue": x.get("fulljournalname") or x.get("source"), "type": "article", "cited_by": None, "institutions": [],
                                 "authors": [{"name": a.get("name"), "br": None} for a in (x.get("authors") or [])[:40]],
                                 "url": f"https://pubmed.ncbi.nlm.nih.gov/{pid}/", "updated_at": NOW()})
                    if doi: dois.add(doi.lower())
                time.sleep(0.4)  # NCBI: até 3 pedidos/s sem chave
            if rows: put(m, "lo_works", rows, "id", chunk=200)
            per[fid] = len(rows); m.ok += len(rows)
        m.notes = {"por_familia": per, "dedupe": "DOI (Crossref/OpenAlex) e PMID", "desde": 2021}
        close(m)
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")


# ---------------------------------------------------------------- M06b · ANS beneficiários (contexto por UF)
def m06b_beneficiarios():
    m = motor("M06b Planos · ANS beneficiários")
    try:
        agg = {}
        for r in _csv_stream("https://dadosabertos.ans.gov.br/FTP/PDA/taxa_de_cobertura_de_planos_de_saude-047/pda-047-taxa_cobertura.csv"):
            uf, per = (r.get("SG_UF") or "").strip(), (r.get("PERIODO") or "").strip()
            if uf not in M.UFS or not per: continue
            try: agg[(uf, per)] = agg.get((uf, per), 0) + int(r.get("BENEF_ASSISTENCIA_MEDICA") or 0)
            except ValueError: m.bad += 1
        put(m, "lo_ans_benef", [{"uf": u, "period": p, "benef_med": n, "updated_at": NOW()} for (u, p), n in agg.items()], "uf,period")
        m.ok = len(agg); m.notes = {"periodos": sorted({p for _, p in agg}), "regra": "beneficiários de assistência médica por UF (contexto)"}
        close(m)
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")


# ---------------------------------------------------------------- M03b · Mantenedoras (Receita, via BrasilAPI)
HEALTH_CNAE = re.compile(r"^(86|87|8630|8640|8650|8660|8690)")


def m03b_mantenedoras():
    """CNPJ das mantenedoras JÁ presentes na base (lo_establishments.owner_cnpj): CNAE, porte e situação.
    O quadro de sócios vem na resposta da API e é DESCARTADO na leitura — nunca é gravado."""
    m = motor("M03b Mantenedoras · Receita")
    try:
        cnpjs = sorted({re.sub(r"\D", "", e.get("owner_cnpj") or "") for e in M.read("lo_establishments", "cnes,owner_cnpj")} - {""})
        cnpjs = [c for c in cnpjs if len(c) == 14]
        have = {r["cnpj"]: r for r in M.read("lo_mantenedoras", "cnpj,updated_at", {"order": "cnpj"})}
        stale = (datetime.now(timezone.utc).timestamp() - 90 * 86400)
        todo = [c for c in cnpjs if c not in have or datetime.fromisoformat(have[c]["updated_at"]).timestamp() < stale]
        rows = []
        for c in todo:
            if late(): break
            r = M.http_get(f"https://brasilapi.com.br/api/cnpj/v1/{c}", timeout=30)
            if r.status_code != 200: m.reject(c, f"BrasilAPI respondeu {r.status_code}"); time.sleep(1); continue
            j = r.json()
            cnae = str(j.get("cnae_fiscal") or "")
            rows.append({"cnpj": c, "legal_name": j.get("razao_social"), "cnae": cnae or None, "cnae_desc": j.get("cnae_fiscal_descricao"),
                         "health_cnae": bool(HEALTH_CNAE.match(cnae)), "porte": j.get("porte") or j.get("descricao_porte"), "situacao": j.get("descricao_situacao_cadastral"),
                         "natureza": j.get("natureza_juridica"), "uf": j.get("uf"), "city": j.get("municipio"), "updated_at": NOW()})
            if len(rows) >= 100: put(m, "lo_mantenedoras", rows, "cnpj"); m.ok += len(rows); rows = []
            time.sleep(0.7)
        if rows: put(m, "lo_mantenedoras", rows, "cnpj"); m.ok += len(rows)
        m.notes = {"mantenedoras": len(cnpjs), "a_atualizar": len(todo), "sem_socios": True}
        close(m)
    except Exception as e:
        traceback.print_exc(); m.notes["erro"] = str(e)[:500]; m.finish("erro")


EXT = {"ambulatorio": m16_ambulatorio, "particular": m22_particular, "ciha": m22b_ciha, "regulacao": m15_regulacao, "comex": m17_comex,
       "compras2": m05c_compras_ampliadas, "pubmed": m09b_pubmed, "beneficiarios": m06b_beneficiarios, "mantenedoras": m03b_mantenedoras}
EXT_BUDGET = {"ambulatorio": 110, "particular": 30, "ciha": 60, "regulacao": 20, "comex": 15, "compras2": 40, "pubmed": 15, "beneficiarios": 10, "mantenedoras": 30}
