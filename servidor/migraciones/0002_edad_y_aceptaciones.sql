-- AETERNUM · edad mínima declarada e historial de lo aceptado. SIN APLICAR en el proyecto real: espera la aprobación de Adrià.
-- Hay que aplicarla antes de abrir el registro: la ventana ya manda la edad y la función antigua desaparece.
begin;

insert into privado.nombres_reservados values ('aeternum') on conflict do nothing;

-- Una fila por versión de los términos: qué aceptó, cuándo y si había declarado la edad mínima. No guarda la fecha de nacimiento.
create table public.aceptaciones (
  usuario uuid not null references public.perfiles (id) on delete cascade,
  version text not null, edad boolean not null check (edad), en timestamptz not null default now(),
  primary key (usuario, version));
alter table public.aceptaciones enable row level security;
create policy "las suyas" on public.aceptaciones for select to authenticated using (usuario = (select auth.uid()));
revoke all on public.aceptaciones from public, anon, authenticated;
grant select on public.aceptaciones to authenticated;

-- Registro con correo: igual que antes, pero sin la edad declarada no cuentan los términos y se piden al entrar.
create or replace function privado.al_crear_usuario() returns trigger language plpgsql security definer set search_path = '' as $$
declare quiere text := btrim(coalesce(new.raw_user_meta_data ->> 'nombre', ''));
  version_actual text := (select valor from privado.ajustes where clave = 'terminos');
  acepta boolean := coalesce(new.raw_user_meta_data ->> 'terminos', '') = version_actual and coalesce(new.raw_user_meta_data ->> 'edad', '') = 'true';
begin
  if not privado.nombre_libre(quiere) then quiere := null; end if;
  begin
    insert into public.perfiles (id, nombre, nombre_elegido, terminos, terminos_en)
    values (new.id, coalesce(quiere, 'lector-' || substr(replace(new.id::text, '-', ''), 1, 16)), quiere is not null,
            case when acepta then version_actual end, case when acepta then now() end);
  exception when unique_violation then              -- dos registros a la vez con el mismo nombre
    insert into public.perfiles (id, nombre, terminos, terminos_en)
    values (new.id, 'lector-' || substr(replace(new.id::text, '-', ''), 1, 16), case when acepta then version_actual end, case when acepta then now() end);
  end;
  if acepta then insert into public.aceptaciones (usuario, version, edad) values (new.id, version_actual, true); end if;
  return new;
end $$;

drop function public.completar_registro(text, text);
create function public.completar_registro(p_nombre text, p_terminos text, p_edad boolean) returns void language plpgsql security definer set search_path = '' as $$
declare yo uuid := auth.uid(); mio public.perfiles;
begin
  if yo is null then raise exception 'sin-sesion' using errcode = '28000'; end if;
  if p_terminos is distinct from (select valor from privado.ajustes where clave = 'terminos') then raise exception 'terminos-antiguos' using errcode = '22023'; end if;
  select * into mio from public.perfiles where id = yo for update;
  if mio.id is null then raise exception 'sin-perfil' using errcode = '28000'; end if;
  -- la edad se declara una vez; quien ya lo hizo no tiene que repetirla
  if p_edad is not true and not exists (select from public.aceptaciones a where a.usuario = yo) then raise exception 'edad-minima' using errcode = '22023'; end if;
  if lower(mio.nombre) <> lower(btrim(p_nombre)) and not privado.nombre_libre(btrim(p_nombre)) then raise exception 'nombre-no-disponible' using errcode = '23505'; end if;
  update public.perfiles set nombre = btrim(p_nombre), nombre_elegido = true, terminos = p_terminos,
    terminos_en = case when mio.terminos is not distinct from p_terminos then mio.terminos_en else now() end where id = yo;
  insert into public.aceptaciones (usuario, version, edad) values (yo, p_terminos, true) on conflict do nothing;
exception when unique_violation then raise exception 'nombre-no-disponible' using errcode = '23505';
end $$;
revoke all on function public.completar_registro(text, text, boolean) from public, anon, authenticated;
grant execute on function public.completar_registro(text, text, boolean) to authenticated;

commit;
