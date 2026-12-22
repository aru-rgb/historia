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
create domain public.doc_id as text check (value ~ '^[a-z0-9][a-z0-9-]{0,119}$');   -- id de catalog.json o de una enciclopedia

create table public.favoritos (
  usuario uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  doc public.doc_id not null, creado timestamptz not null default now(), primary key (usuario, doc));

create table public.colecciones (
  usuario uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  id text not null check (id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),       -- lo pone el navegador, para sumar dos veces lo mismo sin repetirlo
  nombre text not null check (nombre = btrim(nombre) and char_length(nombre) between 1 and 60),
  creado timestamptz not null default now(), primary key (usuario, id));

create table public.coleccion_docs (
  usuario uuid not null default auth.uid(), coleccion text not null, doc public.doc_id not null, creado timestamptz not null default now(),
  primary key (usuario, coleccion, doc), foreign key (usuario, coleccion) references public.colecciones (usuario, id) on delete cascade);

-- Por dónde va cada lectura y su historial. Lo dice el navegador: vale para seguir leyendo, nunca para dar experiencia.
create table public.lecturas (
  usuario uuid not null default auth.uid() references public.perfiles (id) on delete cascade, doc public.doc_id not null,
  titulo_n int not null check (titulo_n between 0 and 9999), titulo_id text not null check (char_length(titulo_id) <= 60), titulo text not null check (char_length(titulo) <= 200),
  parte real not null check (parte between 0 and 1), pct real not null check (pct between 0 and 100),
  pct_max real not null check (pct_max between 0 and 100), primera timestamptz not null, ultima timestamptz not null, terminada timestamptz,
  primary key (usuario, doc));
create index lecturas_recientes on public.lecturas (usuario, ultima desc);

-- Tope por usuario, para que nadie llene la base de datos
create function privado.tope() returns trigger language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(tg_table_name || new.usuario::text, 0));      -- dos peticiones a la vez no lo saltan
  execute format('select count(*) from public.%I where usuario = $1', tg_table_name) into n using new.usuario;
  if n > tg_argv[0]::bigint then raise exception 'tope-%', tg_table_name using errcode = '54000'; end if;
  return null;
end $$;
create trigger tope after insert on public.favoritos for each row execute function privado.tope(5000);
create trigger tope after insert on public.colecciones for each row execute function privado.tope(100);
create trigger tope after insert on public.coleccion_docs for each row execute function privado.tope(10000);
create trigger tope after insert on public.lecturas for each row execute function privado.tope(10000);

-- Guarda una marca de lectura. Una más antigua (otro dispositivo sin conexión) no pisa la nueva, pero sí cuenta para el historial.
create function public.guardar_lectura(p_doc text, p_marca jsonb, p_historial jsonb default null) returns void language plpgsql security definer set search_path = '' as $$
declare yo uuid := auth.uid();
  t timestamptz := least(now(), to_timestamp((p_marca ->> 't')::float8 / 1000)); p real := (p_marca ->> 'p')::real;
  a timestamptz := least(t, to_timestamp((p_historial ->> 'a')::float8 / 1000)); m real := greatest(p, (p_historial ->> 'm')::real);
  f timestamptz := least(now(), to_timestamp((p_historial ->> 'fin')::float8 / 1000));
begin
  if not public.es_registrado() then raise exception 'sin-permiso' using errcode = '42501'; end if;
  if (p_historial ->> 'fin') is null then f := case when m >= 97 then t end; end if;
  insert into public.lecturas as l values (yo, p_doc, (p_marca ->> 'i')::int, p_marca ->> 's', p_marca ->> 'n', (p_marca ->> 'f')::real, p, m, a, t, f)
  on conflict (usuario, doc) do update set
    titulo_n = case when excluded.ultima >= l.ultima then excluded.titulo_n else l.titulo_n end,
    titulo_id = case when excluded.ultima >= l.ultima then excluded.titulo_id else l.titulo_id end,
    titulo = case when excluded.ultima >= l.ultima then excluded.titulo else l.titulo end,
    parte = case when excluded.ultima >= l.ultima then excluded.parte else l.parte end,
    pct = case when excluded.ultima >= l.ultima then excluded.pct else l.pct end,
    pct_max = greatest(l.pct_max, excluded.pct_max), primera = least(l.primera, excluded.primera), ultima = greatest(l.ultima, excluded.ultima),
    terminada = least(l.terminada, excluded.terminada);
end $$;

-- Primera vez que se entra desde un navegador: suma lo que había en él. Es la misma copia que descarga «Tus datos»
-- (lotuyo/lotuyo.js). No borra nada y repetirla no duplica. Los puntos de los juegos no se traen: no se pueden comprobar.
create function public.sumar_copia(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare yo uuid := auth.uid(); c jsonb; k text; v jsonb; cid text; nom text;
begin
  if not public.es_registrado() then raise exception 'sin-permiso' using errcode = '42501'; end if;
  if pg_column_size(p) > 2000000 or p ->> 'historia' is distinct from '1' then raise exception 'copia-no-valida' using errcode = '22023'; end if;
  insert into public.favoritos (usuario, doc) select yo, x from jsonb_array_elements_text(coalesce(p #> '{datos,favoritos}', '[]')) x on conflict do nothing;
  for c in select * from jsonb_array_elements(coalesce(p #> '{datos,colecciones}', '[]')) loop
    cid := c ->> 'id'; nom := btrim(c ->> 'n');
    insert into public.colecciones (usuario, id, nombre) values (yo, cid, nom) on conflict do nothing;
    insert into public.coleccion_docs (usuario, coleccion, doc) select yo, cid, x from jsonb_array_elements_text(coalesce(c -> 'docs', '[]')) x on conflict do nothing;
  end loop;
  for k, v in select * from jsonb_each(coalesce(p #> '{datos,lecturas}', '{}')) loop
    perform public.guardar_lectura(k, v, p #> array['datos', 'historial', k]);
  end loop;
end $$;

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
alter table public.favoritos enable row level security;
alter table public.colecciones enable row level security;
alter table public.coleccion_docs enable row level security;
alter table public.lecturas enable row level security;
alter table public.documentos enable row level security;

create policy "el suyo" on public.perfiles for select to authenticated using (id = (select auth.uid()));
create policy "los suyos" on public.favoritos for all to authenticated using (usuario = (select auth.uid())) with check (usuario = (select auth.uid()) and (select public.es_registrado()));
create policy "las suyas" on public.colecciones for all to authenticated using (usuario = (select auth.uid())) with check (usuario = (select auth.uid()) and (select public.es_registrado()));
create policy "los suyos" on public.coleccion_docs for all to authenticated using (usuario = (select auth.uid())) with check (usuario = (select auth.uid()) and (select public.es_registrado()));
create policy "ver las suyas" on public.lecturas for select to authenticated using (usuario = (select auth.uid()));
create policy "borrar las suyas" on public.lecturas for delete to authenticated using (usuario = (select auth.uid()));
create policy "lo publicado" on public.documentos for select to anon, authenticated using (publicado);

revoke all on public.perfiles, public.favoritos, public.colecciones, public.coleccion_docs, public.lecturas, public.documentos from public, anon, authenticated;
grant select on public.perfiles to authenticated;
grant select, delete on public.favoritos, public.colecciones, public.coleccion_docs, public.lecturas to authenticated;
grant insert (doc) on public.favoritos to authenticated;
grant insert (id, nombre), update (nombre) on public.colecciones to authenticated;
grant insert (coleccion, doc) on public.coleccion_docs to authenticated;
grant select on public.documentos to anon, authenticated;

revoke all on all functions in schema public, privado from public, anon, authenticated;
grant execute on function public.es_registrado(), public.completar_registro(text, text), public.cambiar_avatar(text), public.eliminar_mi_cuenta(),
  public.guardar_lectura(text, jsonb, jsonb), public.sumar_copia(jsonb) to authenticated;

commit;
