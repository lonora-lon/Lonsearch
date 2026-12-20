"""Monta a landing de captura (página única, sem dependências). Uso: python3 build.py
- dist/            → projeto Vercel próprio (lonora-landing-page), caminhos a partir da raiz
- ../public/raio-x → mesma página servida pelo site principal em /raio-x"""
import json, os, re, shutil
B = os.path.dirname(os.path.abspath(__file__))
src = lambda f: open(os.path.join(B, "src", f), encoding="utf-8").read()
merc = json.load(open(os.path.join(B, "data/mercado.json")))
merc["hosp"] = 4241  # hospitais distintos com produção (lo_v_hospital q12>0), foto de 20/12/2026
cong = json.load(open(os.path.join(B, "data/congressos.json")))
data = json.dumps({"mercado": merc, "cong": cong}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
html = src("index.html").replace("/*CSS*/", src("style.css")).replace("/*DATA*/", data).replace("/*JS*/", src("app.js"))

def out(dirp, base, extra=None):
    shutil.rmtree(dirp, ignore_errors=True); os.makedirs(dirp + "/img"); os.makedirs(dirp + "/fonts")
    h = html if base == "/" else html.replace("https://lonora-landing-page.vercel.app/", "https://lonora-dun.vercel.app" + base)
    h = re.sub(r'(src|href)="(img|fonts)/', lambda m: f'{m.group(1)}="{base}{m.group(2)}/', h).replace("url(fonts/", f"url({base}fonts/")
    open(dirp + "/index.html", "w", encoding="utf-8").write(h)
    for d in ("img", "fonts"):
        for f in os.listdir(os.path.join(B, d)): shutil.copy(os.path.join(B, d, f), f"{dirp}/{d}/{f}")
    if extra: shutil.copy(extra, dirp + "/vercel.json")
    return len(h)

print("dist", out(os.path.join(B, "dist"), "/", os.path.join(B, "vercel.json")))
print("public/raio-x", out(os.path.join(B, "..", "public", "raio-x"), "/raio-x/"))
