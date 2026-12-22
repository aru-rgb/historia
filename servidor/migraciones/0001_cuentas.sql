-- HISTORIA · cuentas, permisos y datos personales (puntos 17, 18, 19 y 29 del plan).
-- PostgreSQL 15 o posterior, con los esquemas auth y storage de Supabase.
-- Regla: el navegador nunca decide. Cada tabla está cerrada y solo se abre lo que dice una política.
begin;

create schema if not exists privado;                 -- no se publica en la API
revoke all on schema privado from public, anon, authenticated;
-- las funciones nuevas no son de nadie hasta que se dan. Supabase concede EXECUTE por defecto a anon y authenticated
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges revoke execute on functions from public;

-- ---------- Perfil ----------
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null check (nombre ~ '^[[:alnum:]][[:alnum:]_.-]{2,23}$'),
  nombre_elegido boolean not null default false,       -- con Google se entra sin nombre: se pide la primera vez
  avatar text check (avatar ~ '^[a-z0-9-]{1,60}$'),    -- clave de una imagen del catálogo de retratos de la web
  terminos text,                                       -- versión de los textos legales aceptada; sin ella no hay acceso
  terminos_en timestamptz,
  creado timestamptz not null default now()
);
create unique index perfiles_nombre on public.perfiles (lower(nombre));
comment on table public.perfiles is 'Privado: cada uno ve solo el suyo. El nivel y el rango irán en otra tabla que el usuario no pueda escribir.';

create table privado.nombres_reservados (nombre text primary key check (nombre = lower(nombre)));
insert into privado.nombres_reservados values ('historia'), ('admin'), ('administrador'), ('fundador'), ('soporte'), ('moderador'), ('imperator'), ('imperator-supremus'), ('imperator_supremus'), ('imperatorsupremus');
create table privado.ajustes (clave text primary key, valor text not null);
insert into privado.ajustes values ('terminos', '1');

create function privado.nombre_libre(n text) returns boolean language sql stable security definer set search_path = '' as $$
  select n ~ '^[[:alnum:]][[:alnum:]_.-]{2,23}$'
    and not exists (select from public.perfiles p where lower(p.nombre) = lower(n))
    and not exists (select from privado.nombres_reservados r where r.nombre = lower(n));
$$;

-- El perfil nace con la cuenta. Un nombre repetido o no válido no impide registrarse: se pide otro al entrar.
create function privado.al_crear_usuario() returns trigger language plpgsql security definer set search_path = '' as $$
declare quiere text := btrim(coalesce(new.raw_user_meta_data ->> 'nombre', ''));
  version text := (select valor from privado.ajustes where clave = 'terminos');
  acepta boolean := coalesce(new.raw_user_meta_data ->> 'terminos', '') = version;
begin
  if not privado.nombre_libre(quiere) then quiere := null; end if;
  begin
    insert into public.perfiles (id, nombre, nombre_elegido, terminos, terminos_en)
    values (new.id, coalesce(quiere, 'lector-' || substr(replace(new.id::text, '-', ''), 1, 16)), quiere is not null,
            case when acepta then version end, case when acepta then now() end);
  exception when unique_violation then              -- dos registros a la vez con el mismo nombre
    insert into public.perfiles (id, nombre, terminos, terminos_en)
    values (new.id, 'lector-' || substr(replace(new.id::text, '-', ''), 1, 16), case when acepta then version end, case when acepta then now() end);
  end;
  return new;
end $$;
create trigger al_crear_usuario after insert on auth.users for each row execute function privado.al_crear_usuario();

-- ¿Quien pregunta es un usuario registrado de verdad? Correo confirmado, textos vigentes aceptados y sin bloqueo.
-- Es la única puerta del contenido reservado: todo lo demás la usa.
create function public.es_registrado() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select from auth.users u join public.perfiles p on p.id = u.id
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false)
      and (u.banned_until is null or u.banned_until < now())
      and p.terminos = (select valor from privado.ajustes where clave = 'terminos'));
$$;

create function public.completar_registro(p_nombre text, p_terminos text) returns void language plpgsql security definer set search_path = '' as $$
declare yo uuid := auth.uid(); mio public.perfiles;
begin
  if yo is null then raise exception 'sin-sesion' using errcode = '28000'; end if;
  if p_terminos is distinct from (select valor from privado.ajustes where clave = 'terminos') then raise exception 'terminos-antiguos' using errcode = '22023'; end if;
  select * into mio from public.perfiles where id = yo for update;
  if mio.id is null then raise exception 'sin-perfil' using errcode = '28000'; end if;
  if lower(mio.nombre) <> lower(btrim(p_nombre)) and not privado.nombre_libre(btrim(p_nombre)) then raise exception 'nombre-no-disponible' using errcode = '23505'; end if;
  update public.perfiles set nombre = btrim(p_nombre), nombre_elegido = true, terminos = p_terminos,
    terminos_en = case when mio.terminos is not distinct from p_terminos then mio.terminos_en else now() end where id = yo;
exception when unique_violation then raise exception 'nombre-no-disponible' using errcode = '23505';
end $$;

create function public.cambiar_avatar(p_avatar text) returns void language sql security definer set search_path = '' as $$
  update public.perfiles set avatar = p_avatar where id = (select auth.uid());
$$;

-- Borra la cuenta y, en cascada, todo lo suyo. Pide haber entrado hace poco: una sesión olvidada en otro ordenador no basta.
create function public.eliminar_mi_cuenta() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sin-sesion' using errcode = '28000'; end if;
  if not exists (select from auth.users where id = auth.uid() and last_sign_in_at > now() - interval '10 minutes') then
    raise exception 'entra-otra-vez' using errcode = '28000'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- Lo tuyo ----------
-- Todo lo personal (favoritos, colecciones, lecturas, experiencia, logros, campañas) en una sola copia por usuario: la misma que descarga
-- «Tus datos» (lotuyo/lotuyo.js). La escribe el navegador, así que es orientativa: nada de lo que diga puede dar permisos (punto 29).
create table public.progreso (
  usuario uuid primary key references public.perfiles (id) on delete cascade,
  datos jsonb not null check (jsonb_typeof(datos) = 'object' and octet_length(datos::text) <= 2000000),
  version int not null default 1, actualizado timestamptz not null default now());

-- Guarda solo si nadie ha guardado antes desde otro dispositivo; si no, el navegador vuelve a leer, junta y repite. Devuelve la versión nueva.
create function public.guardar_progreso(p_datos jsonb, p_version int) returns int language plpgsql security definer set search_path = '' as $$
declare nueva int;
begin
  if not public.es_registrado() then raise exception 'sin-permiso' using errcode = '42501'; end if;
  if p_version = 0 then
    insert into public.progreso (usuario, datos) values (auth.uid(), p_datos) on conflict do nothing returning version into nueva;
  else
    update public.progreso set datos = p_datos, version = version + 1, actualizado = now() where usuario = auth.uid() and version = p_version returning version into nueva;
  end if;
  if nueva is null then raise exception 'otra-version' using errcode = 'P0001'; end if;
  return nueva;
end $$;

create domain public.doc_id as text check (value ~ '^[a-z0-9][a-z0-9-]{0,119}$');   -- id de catalog.json o de una enciclopedia

-- ---------- Contenido reservado ----------
-- Qué existe es público (nombre, portada y descripción salen en la web). El texto y el PDF están en el almacén privado «reservado».
create table public.documentos (
  id public.doc_id primary key, tipo text not null check (tipo in ('general', 'militar', 'politica')),
  publicado boolean not null default false, palabras int check (palabras > 0),                    -- para el tiempo mínimo de lectura (punto 23)
  texto text check (texto ~ '^textos/[a-z0-9-]+\.html$'), pdf text check (pdf ~ '^pdf/[a-z0-9-]+\.pdf$'), actualizado timestamptz not null default now());

insert into storage.buckets (id, name, public) values ('reservado', 'reservado', false);
create policy "reservado: solo registrados y solo lo publicado" on storage.objects for select to authenticated
  using (bucket_id = 'reservado' and (select public.es_registrado())
    and exists (select from public.documentos d where d.publicado and (d.texto = objects.name or d.pdf = objects.name)));
-- sin políticas de escritura: solo se sube con la clave de servicio, que nunca está en la web

-- ---------- Permisos ----------
alter table public.perfiles enable row level security;
alter table public.progreso enable row level security;
alter table public.documentos enable row level security;

create policy "el suyo" on public.perfiles for select to authenticated using (id = (select auth.uid()));
create policy "el suyo" on public.progreso for select to authenticated using (usuario = (select auth.uid()));
create policy "lo publicado" on public.documentos for select to anon, authenticated using (publicado);

revoke all on public.perfiles, public.progreso, public.documentos from public, anon, authenticated;
grant select on public.perfiles, public.progreso to authenticated;
grant select on public.documentos to anon, authenticated;

revoke all on all functions in schema public, privado from public, anon, authenticated;
grant execute on function public.es_registrado(), public.completar_registro(text, text), public.cambiar_avatar(text), public.eliminar_mi_cuenta(), public.guardar_progreso(jsonb, int) to authenticated;

commit;
