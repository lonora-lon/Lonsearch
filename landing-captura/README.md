# Lonora · landing de captura (lonora-landing-page.vercel.app)

Página estática de conversão (Raio-X grátis). Projeto Vercel separado `lonora-landing-page`, ligado a este repositório com raiz `landing-captura/dist` (sem build).

- Hoje também no ar em **lonora-dun.vercel.app/raio-x** (cópia em `public/raio-x`, gerada pelo mesmo build; middleware deixa /raio-x público). O conector da Vercel não tem permissão para criar o projeto `lonora-landing-page`: criar no painel (importar o repositório, raiz `landing-captura/dist`, sem framework).
- Editar: `src/index.html`, `src/style.css`, `src/app.js`. Montar: `python3 build.py` (gera `dist/`, que é o que vai ao ar — **commitar o dist**).
- Dados reais (foto da base, só agregados): `npx tsx --env-file=.env.local scripts/snapshot-captura.ts` → `data/mercado.json`; congressos em `data/congressos.json` (próximos 12 meses, sem descartados, nome com ano trocado ou sem cidade fica fora).
- Contatos: POST na função `lonora-leads` (Supabase) → tabela `lo_leads` (só service role, consentimento LGPD, IP vira código diário irreversível, freio de 6/h por IP, campo isca e tempo mínimo de 2,5 s). Origens aceitas: lonora-landing-page(-*).vercel.app, lonora-dun.vercel.app, localhost.
- Promessa da página: entrega em até 2 dias úteis. Política: lonora-dun.vercel.app/privacidade#contatos.
