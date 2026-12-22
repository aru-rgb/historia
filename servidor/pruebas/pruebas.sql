-- Cada prueba actúa como lo haría un navegador: con el rol y el usuario de la petición.
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;
create schema prueba; grant usage on schema prueba to anon, authenticated;
create function prueba.bien(ok boolean, t text) returns void language plpgsql as $$ begin if ok is not true then raise exception 'FALLA: %', t; end if; raise notice 'bien  %', t; end $$;
-- ejecuta algo que debe ser rechazado; si pide un texto, el error tiene que contenerlo
create function prueba.no(q text, t text, con text default '') returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if position(con in sqlerrm) = 0 then raise exception 'FALLA: % (otro error: %)', t, sqlerrm; end if; raise notice 'bien  %', t; return; end;
  raise exception 'FALLA: % (se ha permitido)', t;
end $$;
create function prueba.filas(q text) returns bigint language plpgsql as $$ declare n bigint; begin execute q; get diagnostics n = row_count; return n; end $$;
create function prueba.soy(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', coalesce((select id::text from auth.users where email = u), ''), false) $$;
alter function prueba.soy(text) security definer;
grant execute on all functions in schema prueba to anon, authenticated;

\echo '--- Registro'
insert into auth.users (email, email_confirmed_at, raw_user_meta_data) values
 ('ana@x', now(), '{"nombre":"Ana","terminos":"1"}'), ('beto@x', now(), '{"nombre":"Beto","terminos":"1"}'), ('sincorreo@x', null, '{"nombre":"Carla","terminos":"1"}'),
 ('google@x', now(), '{"full_name":"Dana"}'), ('repe@x', now(), '{"nombre":"ANA","terminos":"1"}'), ('falso@x', now(), '{"nombre":"Imperator-Supremus","terminos":"1"}'),
 ('malo@x', now(), '{"nombre":"<b>x</b>","terminos":"1"}'), ('bloqueado@x', now(), '{"nombre":"Eva","terminos":"1"}'), ('viejo@x', now(), '{"nombre":"Fede","terminos":"0"}');
update auth.users set banned_until = now() + interval '1 day' where email = 'bloqueado@x';
insert into auth.users (email, email_confirmed_at, raw_user_meta_data, is_anonymous) values ('anonimo@x', now(), '{"nombre":"Gala","terminos":"1"}', true);
select prueba.bien((select count(*) from public.perfiles) = 10, 'cada cuenta tiene su perfil');
select prueba.bien((select bool_and(nombre like 'lector-%' and not nombre_elegido) from public.perfiles join auth.users using (id) where email in ('repe@x', 'falso@x', 'malo@x', 'google@x')), 'un nombre repetido, reservado, no válido o ausente se deja pendiente');

insert into public.documentos (id, tipo, publicado, palabras, texto, pdf) values ('sumer', 'general', true, 30000, null, 'pdf/sumer.pdf'), ('mil-lagash', 'militar', true, 5000, 'textos/mil-lagash.html', null), ('mil-borrador', 'militar', false, 10, 'textos/mil-borrador.html', null);
insert into storage.objects (bucket_id, name) values ('reservado', 'pdf/sumer.pdf'), ('reservado', 'textos/mil-lagash.html'), ('reservado', 'textos/mil-borrador.html'), ('reservado', 'suelto.html');

\echo '--- Visitante sin cuenta'
set role anon; select prueba.soy('');
select prueba.bien((select count(*) from public.documentos) = 2, 've qué hay publicado');
select prueba.bien((select count(*) from storage.objects) = 0, 'no ve ningún archivo reservado');
select prueba.no('select * from public.perfiles', 'no ve perfiles', 'permission denied');
select prueba.no('select * from public.favoritos', 'no ve favoritos', 'permission denied');
select prueba.no('insert into storage.objects (bucket_id, name) values (''reservado'', ''a'')', 'no sube archivos', 'row-level security');
select prueba.no('select public.sumar_copia(''{"historia":1}'')', 'no usa las funciones', 'permission denied');
select prueba.no('select * from privado.ajustes', 'no entra en lo privado', 'permission denied');

\echo '--- Cuentas sin derecho a lo reservado'
set role authenticated;
select prueba.bien((select bool_and(not s) from (select prueba.soy(e), public.es_registrado() s from unnest(array['sincorreo@x']) e) q), 'sin confirmar el correo no');
select prueba.soy('sincorreo@x'); select prueba.bien((select count(*) from storage.objects) = 0, 'sin confirmar el correo no abre archivos');
select prueba.no('insert into public.favoritos (doc) values (''ur'')', 'ni guarda', 'row-level security');
select prueba.soy('google@x'); select prueba.bien(not public.es_registrado() and (select count(*) from storage.objects) = 0, 'con Google pero sin aceptar los términos no');
select prueba.soy('viejo@x'); select prueba.bien(not public.es_registrado(), 'con unos términos antiguos no');
select prueba.soy('bloqueado@x'); select prueba.bien(not public.es_registrado() and (select count(*) from storage.objects) = 0, 'una cuenta bloqueada no');
select prueba.soy('anonimo@x'); select prueba.bien(not public.es_registrado(), 'una sesión anónima no');

\echo '--- Completar el registro'
select prueba.soy('google@x');
select prueba.no('select public.completar_registro(''ana'', ''1'')', 'no coge un nombre usado', 'nombre-no-disponible');
select prueba.no('select public.completar_registro(''Fundador'', ''1'')', 'ni uno reservado', 'nombre-no-disponible');
select prueba.no('select public.completar_registro(''Dana'', ''0'')', 'ni acepta términos antiguos', 'terminos-antiguos');
select public.completar_registro('Dana', '1'); select prueba.bien(public.es_registrado(), 'con nombre y términos ya está registrada');
select public.completar_registro('dana', '1'); select prueba.bien((select nombre = 'dana' from public.perfiles), 'puede cambiar su propio nombre');

\echo '--- Usuaria registrada'
select prueba.soy('ana@x');
select prueba.bien((select array_agg(name order by name) from storage.objects) = array['pdf/sumer.pdf', 'textos/mil-lagash.html'], 'abre lo publicado; no los borradores ni archivos sueltos');
select prueba.no('insert into storage.objects (bucket_id, name) values (''reservado'', ''a'')', 'no sube archivos', 'row-level security');
select prueba.bien(prueba.filas('delete from storage.objects') = 0, 'no borra archivos');
select prueba.no('update public.documentos set publicado = true', 'no publica documentos', 'permission denied');
insert into public.favoritos (doc) values ('ur'), ('sumer'); insert into public.colecciones (id, nombre) values ('c1', 'Batallas'); insert into public.coleccion_docs (coleccion, doc) values ('c1', 'ur');
select prueba.bien((select count(*) from public.favoritos) = 2, 'guarda favoritos y colecciones');
select prueba.no('insert into public.favoritos (doc) values (''<script>'')', 'un id raro no entra', 'doc_id_check');
select prueba.no('update public.perfiles set nombre = ''Otra''', 'no escribe su perfil directamente', 'permission denied');
select prueba.no('update public.perfiles set terminos_en = now()', 'ni falsea cuándo aceptó', 'permission denied');
select prueba.bien((select count(*) from public.perfiles) = 1, 'solo ve su perfil');
select prueba.no('select * from auth.users', 'no ve los correos', 'permission denied');
select public.cambiar_avatar('gudea'); select prueba.bien((select avatar = 'gudea' from public.perfiles), 'cambia su retrato');
select prueba.no('select public.cambiar_avatar(''https://malo'')', 'el retrato no puede ser un enlace', 'avatar_check');

\echo '--- Otro usuario'
select prueba.soy('beto@x');
select prueba.bien((select count(*) from public.favoritos) + (select count(*) from public.colecciones) + (select count(*) from public.coleccion_docs) = 0, 'no ve nada de Ana');
select prueba.bien(prueba.filas('delete from public.favoritos') + prueba.filas('update public.colecciones set nombre = ''x''') = 0, 'ni lo toca');
select prueba.no('insert into public.favoritos (usuario, doc) values ((select gen_random_uuid()), ''ur'')', 'no guarda a nombre de otro', 'permission denied');
select prueba.no('insert into public.coleccion_docs (coleccion, doc) values (''c1'', ''kish'')', 'no mete nada en la colección de Ana', 'foreign key');

\echo '--- Lecturas y copia'
select prueba.soy('ana@x');
select public.guardar_lectura('sumer', '{"i":3,"s":"a","n":"A","f":0.5,"p":98,"t":1790000000000}');
select public.guardar_lectura('sumer', '{"i":1,"s":"b","n":"B","f":0.1,"p":10,"t":1790000100000}');
select prueba.bien((select pct = 10 and pct_max = 98 and terminada = to_timestamp(1790000000) from public.lecturas), 'releer no quita lo terminado');
select public.guardar_lectura('sumer', '{"i":9,"s":"z","n":"Z","f":0,"p":50,"t":1780000000000}');
select prueba.bien((select titulo = 'B' and primera = to_timestamp(1780000000) from public.lecturas), 'una marca antigua no pisa la nueva');
select public.guardar_lectura('ur', '{"i":0,"s":"a","n":"A","f":0,"p":5,"t":9990000000000}');
select prueba.bien((select ultima <= now() from public.lecturas where doc = 'ur'), 'una fecha futura se corrige');
select prueba.no('insert into public.lecturas select * from public.lecturas', 'no escribe lecturas sin pasar por la función', 'permission denied');
\set copia '{"historia":1,"datos":{"favoritos":["ur","kish"],"colecciones":[{"id":"c1","n":"Otro nombre","docs":["kish"]},{"id":"c2","n":"Mitos","docs":["gilgamesh"]}],"lecturas":{"kish":{"i":0,"s":"a","n":"A","f":0,"p":20,"t":1790000000000}},"historial":{"kish":{"a":1780000000000,"t":1790000000000,"m":99,"fin":1785000000000}},"juego":{"tot":999999}}}'
select public.sumar_copia(:'copia'); select public.sumar_copia(:'copia');
select prueba.bien((select count(*) from public.favoritos) = 3 and (select count(*) from public.colecciones) = 2 and (select count(*) from public.coleccion_docs) = 3, 'sumar la copia dos veces no duplica');
select prueba.bien((select nombre = 'Batallas' from public.colecciones where id = 'c1'), 'ni cambia lo que ya tenía');
select prueba.bien((select pct_max = 99 and terminada = to_timestamp(1785000000) from public.lecturas where doc = 'kish'), 'conserva el historial');
select prueba.no('select public.sumar_copia(''{"historia":1,"datos":{"favoritos":["<b>"]}}'')', 'una copia manipulada se rechaza entera', 'doc_id_check');
select prueba.no('insert into public.favoritos (doc) select ''d'' || g from generate_series(1, 5001) g', 'hay un tope de favoritos', 'tope-favoritos');

\echo '--- Eliminar la cuenta'
reset role; update auth.users set last_sign_in_at = now() - interval '1 day' where email = 'ana@x'; set role authenticated;
select prueba.no('select public.eliminar_mi_cuenta()', 'con una sesión antigua pide entrar otra vez', 'entra-otra-vez');
reset role; update auth.users set last_sign_in_at = now() where email = 'ana@x'; set role authenticated;
select public.eliminar_mi_cuenta(); reset role;
select prueba.bien(not exists (select from auth.users where email = 'ana@x') and (select count(*) from public.favoritos) + (select count(*) from public.colecciones) + (select count(*) from public.coleccion_docs) + (select count(*) from public.lecturas) = 0, 'desaparece todo lo suyo');
select prueba.bien((select count(*) from public.perfiles) = 9, 'y nada de los demás');

\echo '--- Repaso general'
select prueba.bien(not exists (select from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), 'ninguna tabla pública sin permisos por fila');
select prueba.bien(not exists (select from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'privado') and p.prosecdef and not coalesce(p.proconfig @> array['search_path=""'], false)), 'toda función con privilegios fija su search_path');
select prueba.bien((select array_agg(p.proname::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')) is null, 'ningún visitante ejecuta funciones');
create function public.nueva() returns int language sql as 'select 1'; create table public.nueva (a int);
select prueba.bien(not has_function_privilege('anon', 'public.nueva()', 'execute') and not has_table_privilege('authenticated', 'public.nueva', 'select'), 'lo que se cree después también nace cerrado');
