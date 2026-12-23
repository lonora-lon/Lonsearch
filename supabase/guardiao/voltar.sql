-- volta a publicação ao que era antes do Guardião (sem conferência)
create or replace function public.lo_refresh_aggregates() returns void language plpgsql security definer set search_path to 'public' set statement_timeout to '180s' as $function$
begin
  refresh materialized view concurrently lo_mv_month; refresh materialized view concurrently lo_mv_hospital; refresh materialized view concurrently lo_mv_staff_count; refresh materialized view concurrently lo_mv_staff_hosp;
  refresh materialized view concurrently lo_mv_staff_people; refresh materialized view concurrently lo_mv_prod_cnes; refresh materialized view concurrently lo_mv_ans_uf; refresh materialized view concurrently lo_mv_cap;
end $function$;
