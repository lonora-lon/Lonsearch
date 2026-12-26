begin;
-- SEM PROVA, NÃO APARECE (26/12/2026). Toda aula guarda o nome como está escrito na fonte (source_name).
-- A aula só chega à tela se esse nome couber, inteiro e na ordem, no nome da ficha (ou em outra grafia dela).
-- Mesma regra de lib/crawler/quemE.ts: mudou uma, muda a outra (o Guardião compara as duas todo dia, D31).
create or replace function public.ls_nome_partes(n text) returns text[] language sql immutable set search_path to '' as $$
  with a as (select translate(lower(btrim(regexp_replace(regexp_replace(coalesce(n,''), '\s*\([^)]*\)\s*', ' ', 'g'), '\s+', ' ', 'g'))),
    'áàâãäåéèêëíìîïóòôõöúùûüçñýšžćčøőűł', 'aaaaaaeeeeiiiiooooouuuucnyszccooul') s),
  b as (select regexp_replace(s, '^((prof(\.|ª|a|essora|essor)?|dr(\.|ª|a)?|dra\.?|doutora?|enf\.?)\s+)+', '') s from a),
  c as (select regexp_replace(s, '\s*[-–—/]\s*(ac|al|ap|am|ba|ce|df|es|go|ma|mt|ms|mg|pa|pb|pr|pe|pi|rj|rn|rs|ro|rr|sc|sp|se|to)\.?$', '') s from b),
  d as (select w, i from c, unnest(string_to_array(regexp_replace(s, '[^a-z ]', ' ', 'g'), ' ')) with ordinality t(w, i))
  select coalesce(array_agg(case when w = 'jr' then 'junior' else w end order by i), '{}') from d
  where w <> '' and w not in ('de','da','do','dos','das','e','van','von','del','di','y','la','le','du') $$;

create or replace function public.ls_nome_cabe(a text[], b text[]) returns boolean language plpgsql immutable set search_path to '' as $$
declare j int := 1; t text; n int := coalesce(cardinality(b), 0);
begin
  foreach t in array a loop
    while j <= n and not (t = b[j] or (length(t) = 1 and left(b[j], 1) = t) or (length(b[j]) = 1 and left(t, 1) = b[j])) loop j := j + 1; end loop;
    if j > n then return false; end if;
    j := j + 1;
  end loop;
  return true;
end $$;

create or replace function public.ls_mesmo_nome(x text, y text) returns boolean language plpgsql immutable set search_path to '' as $$
declare a text[] := public.ls_nome_partes(x); b text[] := public.ls_nome_partes(y); c text[]; d text[]; sa text; sb text;
  suf constant text[] := array['junior','filho','neto','sobrinho','segundo','terceiro'];
begin
  if cardinality(a) > 0 and a = b then return true; end if;
  if cardinality(a) < 2 or cardinality(b) < 2 then return false; end if;
  if not (a[1] = b[1] or (length(a[1]) = 1 and left(b[1], 1) = a[1]) or (length(b[1]) = 1 and left(a[1], 1) = b[1])) then return false; end if;
  select string_agg(t, ',' order by t) into sa from unnest(a) t where t = any(suf);
  select string_agg(t, ',' order by t) into sb from unnest(b) t where t = any(suf);
  if sa is distinct from sb then return false; end if;
  select coalesce(array_agg(t order by i), '{}') into c from unnest(a) with ordinality q(t, i) where not t = any(suf);
  select coalesce(array_agg(t order by i), '{}') into d from unnest(b) with ordinality q(t, i) where not t = any(suf);
  if cardinality(c) < 2 or cardinality(d) < 2 then return a = b; end if;
  return public.ls_nome_cabe(c, d) or public.ls_nome_cabe(d, c);
end $$;

alter table public.ls_appearances add column if not exists nome_ok boolean not null default false;
create index if not exists ls_appearances_sem_prova on public.ls_appearances (congress_id) where not nome_ok;

create or replace function public.ls_prova_nome() returns trigger language plpgsql set search_path to '' as $$
declare p record;
begin
  new.nome_ok := false;
  if coalesce(new.source_name, '') = '' or coalesce(new.source_url, '') = '' then return new; end if;
  select name, aliases into p from public.ls_people where id = new.person_id;
  new.nome_ok := public.ls_mesmo_nome(new.source_name, p.name) or exists (select 1 from unnest(p.aliases) g where public.ls_mesmo_nome(new.source_name, g));
  return new;
end $$;
drop trigger if exists prova_nome on public.ls_appearances;
create trigger prova_nome before insert or update on public.ls_appearances for each row execute function public.ls_prova_nome();

-- ficha mudou de nome ou de grafia: as aulas dela são conferidas de novo
create or replace function public.ls_reprova_ficha() returns trigger language plpgsql set search_path to '' as $$
begin update public.ls_appearances set source_name = source_name where person_id = new.id; return null; end $$;
drop trigger if exists reprova_ficha on public.ls_people;
create trigger reprova_ficha after update of name, aliases on public.ls_people for each row
  when (old.name is distinct from new.name or old.aliases is distinct from new.aliases) execute function public.ls_reprova_ficha();

-- confere tudo o que já está guardado
update public.ls_appearances set source_name = source_name;
-- se alguma aula ficar sem prova, NADA é ligado: some aula da tela só depois de alguém olhar
do $$ declare n int; begin select count(*) into n from public.ls_appearances where not nome_ok; if n > 20 then raise exception 'Trava NÃO ligada: % aulas ficariam fora. Nada mudou. Avise o Claude.', n; end if; end $$;

-- o que as telas leem: só aula provada
create or replace view public.ls_v_apps with (security_invoker = true) as
 select a.id, a.person_id, a.congress_id, a.role, a.talk, a.session, a.day, a.start_time, a.end_time, a.source_url, a.origin, coalesce(c.area, 'vascular'::text) as area
 from public.ls_appearances a join public.ls_congresses c on c.id = a.congress_id where a.nome_ok;
create or replace view public.lo_v_person_areas with (security_invoker = true) as
 select a.person_id, array_agg(distinct c.area) as areas, count(distinct a.congress_id) as congresses
 from public.ls_appearances a join public.ls_congresses c on c.id = a.congress_id where a.nome_ok group by a.person_id;
commit;
select 'TRAVA LIGADA' as resultado, count(*) as aulas_conferidas, count(*) filter (where not nome_ok) as escondidas from public.ls_appearances;
