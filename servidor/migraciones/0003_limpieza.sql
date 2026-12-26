-- AETERNUM · borra a los 30 días los registros sin terminar (decisión de Adrià, 26-12-2026). SIN APLICAR en el proyecto real.
-- Sin terminar: nunca aceptó los términos o nunca confirmó el correo. Quien aceptó una versión anterior no entra aquí.
-- Las cuentas sin uso (aviso y borrado a los 24 meses) no se borran solas: antes hay que poder enviar el aviso por correo.
begin;
create function privado.borrar_sin_terminar() returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from auth.users u where u.created_at < now() - interval '30 days'
    and (u.email_confirmed_at is null or exists (select from public.perfiles p where p.id = u.id and p.terminos is null));
  get diagnostics n = row_count; return n;
end $$;
revoke all on function privado.borrar_sin_terminar() from public, anon, authenticated;
-- cada noche. pg_cron existe en Supabase, no en el PostgreSQL de las pruebas
do $$ begin
  if exists (select from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('borrar-sin-terminar', '17 3 * * *', 'select privado.borrar_sin_terminar()');
  end if;
end $$;
commit;
