-- GUARDIÃO · 2ª porta: a ENTREGA (23/12/2026). Os motores leem e gravam como sempre; aqui só muda a última etapa, a que põe o dado novo na tela.
-- Cada grupo de bases é recalculado e conferido ANTES de valer. Se não passa, o banco desfaz sozinho e o cliente segue vendo a última versão boa.
-- Mudança grande e verdadeira (regra nova, por exemplo): insert into ls_private values ('guardiao_liberar', now()::text) libera por 24 horas.
create or replace function public.lo_refresh_aggregates() returns void
language plpgsql security definer set search_path to 'public' set statement_timeout to '240s' as $function$
declare
  t0 timestamptz := clock_timestamp(); certas int := 0; ret jsonb := '[]'; m text; antes jsonb; livre boolean; lendo boolean;
begin
  select coalesce((select v::timestamptz > now() - interval '24 hours' from ls_private where k = 'guardiao_liberar'), false) into livre;

  -- 1 · produção do SUS: mês, hospital e lista de hospitais andam juntos (nunca um novo com outro velho)
  select exists (select 1 from lo_motor_runs where motor like 'M02 %' and finished_at is null and started_at > now() - interval '6 hours') into lendo;
  if not lendo then
  begin
    select jsonb_build_object('comp', max(c), 'f', jsonb_object_agg(family, jsonb_build_array(q, h))) into antes from (select family, sum(q12) q, count(*) filter (where q12 > 0) h, max(ref_comp) c from lo_mv_hospital group by 1) x;
    refresh materialized view concurrently lo_mv_month;
    refresh materialized view concurrently lo_mv_hospital;
    refresh materialized view concurrently lo_mv_prod_cnes;
    select string_agg(x, '; ') into m from (
      select format('%s: o volume foi de %s para %s', a.key, a.value->>0, coalesce(n.q, 0)) x from jsonb_each(antes->'f') a left join (select family, sum(q12) q, count(*) filter (where q12 > 0) h from lo_mv_hospital group by 1) n on n.family = a.key
        where not livre and (a.value->>0)::numeric >= 500 and (coalesce(n.q, 0) < (a.value->>0)::numeric * 0.85 or n.q > (a.value->>0)::numeric * 1.25)
      union all select format('%s: hospitais foram de %s para %s', a.key, a.value->>1, coalesce(n.h, 0)) from jsonb_each(antes->'f') a left join (select family, count(*) filter (where q12 > 0) h from lo_mv_hospital group by 1) n on n.family = a.key
        where not livre and (a.value->>1)::numeric >= 50 and coalesce(n.h, 0) < (a.value->>1)::numeric * 0.9
      union all select 'número negativo ou parte maior que o todo' where exists (select 1 from lo_mv_hospital where q12 < 0 or qprev < 0 or endo12 + open12 > q12)
      union all select 'o mês da base andou para trás' where (select max(ref_comp) from lo_mv_hospital) < antes->>'comp'
      union all select format('%s: soma dos hospitais (%s) diferente da soma dos meses (%s)', h.family, h.q, k.q) from
        (select family, sum(q12) q, max(ref_comp) c from lo_mv_hospital group by 1) h join lateral
        (select coalesce(sum(qty), 0) q from lo_mv_month k where k.family = h.family and k.comp <= h.c and k.comp > to_char(to_date(h.c, 'YYYYMM') - interval '12 months', 'YYYYMM')) k on true where h.q <> k.q
    ) q;
    if m is not null then raise exception using errcode = 'GR001', message = m; end if;
    certas := certas + 5 * (select count(distinct family) from lo_mv_hospital);
  exception when sqlstate 'GR001' then ret := ret || jsonb_build_object('base', 'Produção do SUS', 'motivo', left(sqlerrm, 600));
  end;
  end if;

  -- 2 · especialistas e estrutura dos hospitais
  begin
    select jsonb_build_object('n', (select sum(n) from lo_mv_staff_count), 'l', (select sum(speakers) from lo_mv_staff_count), 'c', (select count(*) from lo_mv_cap), 'p', (select sum(n) from lo_mv_staff_people where uf = 'BR')) into antes;
    refresh materialized view concurrently lo_mv_staff_count;
    refresh materialized view concurrently lo_mv_staff_hosp;
    refresh materialized view concurrently lo_mv_staff_people;
    refresh materialized view concurrently lo_mv_cap;
    select string_agg(x, '; ') into m from (
      select format('especialistas foram de %s para %s', antes->>'n', n) x from (select coalesce(sum(n), 0) n, coalesce(sum(speakers), 0) l from lo_mv_staff_count) s where not livre and n not between (antes->>'n')::numeric * 0.9 and (antes->>'n')::numeric * 1.25
      union all select format('ligações entre médico e hospital foram de %s para %s', antes->>'l', l) from (select coalesce(sum(speakers), 0) l from lo_mv_staff_count) s where not livre and l < (antes->>'l')::numeric * 0.9
      union all select format('hospitais com estrutura foram de %s para %s', antes->>'c', c) from (select count(*) c from lo_mv_cap) s where not livre and c < (antes->>'c')::numeric * 0.95
      union all select 'soma dos estados menor que o Brasil em especialistas' where exists (select 1 from lo_mv_staff_people b where b.uf = 'BR' and b.n > (select sum(n) from lo_mv_staff_people e where e.area = b.area and e.uf <> 'BR'))
    ) q;
    if m is not null then raise exception using errcode = 'GR001', message = m; end if;
    certas := certas + 4;
  exception when sqlstate 'GR001' then ret := ret || jsonb_build_object('base', 'Especialistas e estrutura', 'motivo', left(sqlerrm, 600));
  end;

  -- 3 · planos de saúde
  begin
    select jsonb_build_object('n', sum(events), 'c', max(comp)) into antes from lo_mv_ans_uf where rule = '*';
    refresh materialized view concurrently lo_mv_ans_uf;
    select string_agg(x, '; ') into m from (
      select format('internações por planos foram de %s para %s', antes->>'n', n) x from (select coalesce(sum(events), 0) n from lo_mv_ans_uf where rule = '*') s where not livre and n < (antes->>'n')::numeric * 0.95
      union all select 'número negativo' where exists (select 1 from lo_mv_ans_uf where events < 0)
      union all select 'o mês da base andou para trás' where (select max(comp) from lo_mv_ans_uf where rule = '*') < antes->>'c'
    ) q;
    if m is not null then raise exception using errcode = 'GR001', message = m; end if;
    certas := certas + 3;
  exception when sqlstate 'GR001' then ret := ret || jsonb_build_object('base', 'Planos de saúde', 'motivo', left(sqlerrm, 600));
  end;

  insert into lo_motor_runs(motor, started_at, finished_at, status, accepted, rejected, notes)
    values ('Guardião · entrega', t0, clock_timestamp(), case when jsonb_array_length(ret) > 0 then 'parcial' else 'ok' end, certas, jsonb_array_length(ret), jsonb_build_object('retidos', ret, 'esperou_motor', lendo));
  insert into lo_quarantine(motor, ref, reason, at) select 'Guardião · entrega', x->>'base', left('Retido: ' || (x->>'motivo'), 400), now() from jsonb_array_elements(ret) x;
end $function$;

-- só muda uma linha: as execuções do próprio Guardião não contam como "dado novo"
create or replace function public.lo_refresh_if_needed() returns text
language plpgsql security definer set search_path to 'public' as $function$
declare last_at timestamptz; new_at timestamptz;
begin
  select v::timestamptz into last_at from ls_private where k = 'agregados_em';
  select max(greatest(started_at, coalesce(finished_at, started_at))) into new_at from lo_motor_runs where motor not like 'Guardião%';
  if last_at is not null and new_at is not null and new_at < last_at and last_at > now() - interval '24 hours'
     and not exists (select 1 from lo_motor_runs where finished_at is null and started_at > now() - interval '6 hours' and motor not like 'Guardião%') then return 'sem dado novo'; end if;
  perform lo_refresh_aggregates();
  insert into ls_private(k, v) values ('agregados_em', now()::text) on conflict (k) do update set v = excluded.v;
  return 'recalculado';
end $function$;
