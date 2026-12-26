#!/usr/bin/env bash
# Cópia de teste nesta máquina (nunca publicada): mesma versão, visão do cliente em 3111 e do dono em 3112. Só ela aceita a prévia sem senha.
set -e
D="${1:-/tmp/lonora-teste}"; R="$(cd "$(dirname "$0")/.." && pwd)"; mkdir -p "$D"
find "$D" -mindepth 1 -maxdepth 1 ! -name node_modules ! -name .next -exec rm -rf {} +
(cd "$R" && tar cf - --exclude=./.git --exclude=./.next --exclude=./node_modules .) | tar xf - -C "$D"
[ -e "$D/node_modules" ] || cp -al "$R/node_modules" "$D/node_modules"
cd "$D"; sed -i 's/process.env.NODE_ENV === "development" \&\& //' lib/preview.ts
LONORA_PREVIEW=1 npx next build > /tmp/lonora-teste.log 2>&1 || { tail -30 /tmp/lonora-teste.log; exit 1; }
for x in 3111:cliente 3112:dono; do P=${x%%:*}; Q=${x##*:}; fuser -k "$P/tcp" >/dev/null 2>&1 || true
  LONORA_PREVIEW=1 LONORA_PREVIEW_AREAS=vascular,urologia,cardiologia,oncologia,endocrinologia,ortopedia,hematologia LONORA_PREVIEW_ROLE=$Q setsid nohup npx next start -H 127.0.0.1 -p "$P" > "/tmp/lonora-teste-$P.log" 2>&1 < /dev/null & done
for P in 3111 3112; do for i in $(seq 1 40); do curl -s -o /dev/null "http://127.0.0.1:$P/" && break; sleep 1; done; curl -sf -o /dev/null "http://127.0.0.1:$P/" || { echo "a cópia não subiu em $P"; exit 1; }; done; echo "cópia no ar"
