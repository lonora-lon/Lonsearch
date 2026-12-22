-- Conformidade (LGPD e Marco Civil). Só cria tabelas novas e a limpeza por prazo; não toca em motor, robô nem base de dados.
create table if not exists public.lo_titular (
  id uuid primary key default gen_random_uuid(),
  protocolo text not null unique default ('LGPD-' || to_char(now() at time zone 'America/Sao_Paulo', 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  created_at timestamptz not null default now(),
  due_at date not null default ((now() at time zone 'America/Sao_Paulo')::date + 15),
  nome text not null, email text not null, tipo text not null, citado text, mensagem text,
  status text not null default 'novo' check (status in ('novo','em_analise','atendido','recusado')),
  resposta text, resolved_at timestamptz
);
create table if not exists public.lo_access_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(), kind text not null, role text not null, user_id uuid, org_id uuid, ip text
);
create index if not exists lo_access_log_at on public.lo_access_log(at);
create table if not exists public.lo_terms (
  id bigint generated always as identity primary key,
  user_id uuid not null, org_id uuid, version text not null, at timestamptz not null default now(), ip text,
  unique (user_id, version)
);
alter table public.lo_titular enable row level security;
alter table public.lo_access_log enable row level security;
alter table public.lo_terms enable row level security;
revoke all on public.lo_titular, public.lo_access_log, public.lo_terms from anon, authenticated;

-- prazos de guarda prometidos em /privacidade
create or replace function public.lo_retencao() returns void language plpgsql security definer set search_path to 'public' as $f$
begin
  delete from lo_access_log where at < now() - interval '6 months';
  delete from lo_login_attempts where at < now() - interval '30 days';
  delete from lo_leads where created_at < now() - interval '24 months';
  delete from lo_titular where resolved_at < now() - interval '5 years';
end $f$;
revoke all on function public.lo_retencao() from public, anon, authenticated;
select cron.schedule('lonora_retencao', '20 5 * * *', 'select public.lo_retencao()');
