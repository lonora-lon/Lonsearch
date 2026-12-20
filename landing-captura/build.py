"""Monta dist/ da landing de captura (página única, sem dependências). Uso: python3 build.py"""
import json, os, shutil
B = os.path.dirname(os.path.abspath(__file__))
src = lambda f: open(os.path.join(B, "src", f), encoding="utf-8").read()
merc = json.load(open(os.path.join(B, "data/mercado.json")))
merc["hosp"] = 4241  # hospitais distintos com produção (lo_v_hospital q12>0), foto de 20/12/2026
cong = json.load(open(os.path.join(B, "data/congressos.json")))
data = json.dumps({"mercado": merc, "cong": cong}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
html = src("index.html").replace("/*CSS*/", src("style.css")).replace("/*DATA*/", data).replace("/*JS*/", src("app.js"))
out = os.path.join(B, "dist"); shutil.rmtree(out, ignore_errors=True); os.makedirs(out + "/img")
open(out + "/index.html", "w", encoding="utf-8").write(html)
for f in os.listdir(os.path.join(B, "img")): shutil.copy(os.path.join(B, "img", f), out + "/img/" + f)
shutil.copy(os.path.join(B, "vercel.json"), out + "/vercel.json")
print("ok", len(html))
