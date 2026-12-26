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
 ('ana@x', now(), '{"nombre":"Ana","terminos":"1","edad":true}'), ('beto@x', now(), '{"nombre":"Beto","terminos":"1","edad":true}'), ('sincorreo@x', null, '{"nombre":"Carla","terminos":"1","edad":true}'),
 ('google@x', now(), '{"full_name":"Dana"}'), ('repe@x', now(), '{"nombre":"ANA","terminos":"1","edad":true}'), ('falso@x', now(), '{"nombre":"Imperator-Supremus","terminos":"1","edad":true}'),
 ('malo@x', now(), '{"nombre":"<b>x</b>","terminos":"1","edad":true}'), ('bloqueado@x', now(), '{"nombre":"Eva","terminos":"1","edad":true}'), ('sinedad@x', now(), '{"nombre":"Hugo","terminos":"1"}'), ('viejo@x', now(), '{"nombre":"Fede","terminos":"0","edad":true}');
update auth.users set banned_until = now() + interval '1 day' where email = 'bloqueado@x';
insert into auth.users (email, email_confirmed_at, raw_user_meta_data, is_anonymous) values ('anonimo@x', now(), '{"nombre":"Gala","terminos":"1","edad":true}', true);
select prueba.bien((select count(*) from public.perfiles) = 11, 'cada cuenta tiene su perfil');
select prueba.bien((select bool_and(nombre like 'lector-%' and not nombre_elegido) from public.perfiles join auth.users using (id) where email in ('repe@x', 'falso@x', 'malo@x', 'google@x')), 'un nombre repetido, reservado, no válido o ausente se deja pendiente');

insert into public.documentos (id, tipo, publicado, palabras, texto, pdf) values ('sumer', 'general', true, 30000, null, 'pdf/sumer.pdf'), ('mil-lagash', 'militar', true, 5000, 'textos/mil-lagash.html', null), ('mil-borrador', 'militar', false, 10, 'textos/mil-borrador.html', null);
insert into storage.objects (bucket_id, name) values ('reservado', 'pdf/sumer.pdf'), ('reservado', 'textos/mil-lagash.html'), ('reservado', 'textos/mil-borrador.html'), ('reservado', 'suelto.html');

\echo '--- Visitante sin cuenta'
set role anon; select prueba.soy('');
select prueba.bien((select count(*) from public.documentos) = 2, 've qué hay publicado');
select prueba.bien((select count(*) from storage.objects) = 0, 'no ve ningún archivo reservado');
select prueba.no('select * from public.perfiles', 'no ve perfiles', 'permission denied');
select prueba.no('select * from public.progreso', 'no ve el progreso de nadie', 'permission denied');
select prueba.no('insert into storage.objects (bucket_id, name) values (''reservado'', ''a'')', 'no sube archivos', 'row-level security');
select prueba.no('select public.guardar_progreso(''{}'', 0)', 'no usa las funciones', 'permission denied');
select prueba.no('select * from privado.ajustes', 'no entra en lo privado', 'permission denied');

\echo '--- Cuentas sin derecho a lo reservado'
set role authenticated;
select prueba.bien((select bool_and(not s) from (select prueba.soy(e), public.es_registrado() s from unnest(array['sincorreo@x']) e) q), 'sin confirmar el correo no');
select prueba.soy('sincorreo@x'); select prueba.bien((select count(*) from storage.objects) = 0, 'sin confirmar el correo no abre archivos');
select prueba.no('select public.guardar_progreso(''{}'', 0)', 'ni guarda', 'sin-permiso');
select prueba.soy('google@x'); select prueba.bien(not public.es_registrado() and (select count(*) from storage.objects) = 0, 'con Google pero sin aceptar los términos no');
select prueba.soy('viejo@x'); select prueba.bien(not public.es_registrado(), 'con unos términos antiguos no');
select prueba.soy('bloqueado@x'); select prueba.bien(not public.es_registrado() and (select count(*) from storage.objects) = 0, 'una cuenta bloqueada no');
select prueba.soy('anonimo@x'); select prueba.bien(not public.es_registrado(), 'una sesión anónima no');

\echo '--- Completar el registro'
select prueba.soy('google@x');
select prueba.no('select public.completar_registro(''ana'', ''1'', true)', 'no coge un nombre usado', 'nombre-no-disponible');
select prueba.no('select public.completar_registro(''Fundador'', ''1'', true)', 'ni uno reservado', 'nombre-no-disponible');
select prueba.no('select public.completar_registro(''Dana'', ''0'', true)', 'ni acepta términos antiguos', 'terminos-antiguos');
select prueba.no('select public.completar_registro(''Aeternum'', ''1'', true)', 'ni el nombre de la web', 'nombre-no-disponible');
select prueba.no('select public.completar_registro(''Dana'', ''1'', false)', 'sin declarar la edad no', 'edad-minima');
select prueba.no('select public.completar_registro(''Dana'', ''1'', null)', 'ni dejándola en blanco', 'edad-minima');
select prueba.no('select public.completar_registro(''Dana'', ''1'')', 'ni con la función antigua', 'does not exist');
select prueba.bien((select count(*) from public.aceptaciones) = 0, 'y no queda nada apuntado');
select public.completar_registro('Dana', '1', true); select prueba.bien(public.es_registrado(), 'con nombre y términos ya está registrada');
select prueba.bien((select count(*) = 1 and bool_and(version = '1' and edad and en is not null) from public.aceptaciones), 'queda apuntado qué aceptó y cuándo');
select public.completar_registro('dana', '1', false); select prueba.bien((select nombre = 'dana' from public.perfiles) and (select count(*) from public.aceptaciones) = 1, 'puede cambiar su propio nombre sin repetir nada');
select prueba.soy('sinedad@x'); select prueba.bien(not public.es_registrado(), 'registrarse con correo sin declarar la edad no vale');
reset role; update privado.ajustes set valor = '2' where clave = 'terminos'; set role authenticated;
select prueba.soy('google@x'); select prueba.bien(not public.es_registrado(), 'si cambian los términos, hay que aceptarlos');
select public.completar_registro('dana', '2', false); select prueba.bien(public.es_registrado() and (select array_agg(version order by version) from public.aceptaciones) = array['1','2'], 'al aceptarlos vuelve a entrar y se conservan las dos versiones');
reset role; update privado.ajustes set valor = '1' where clave = 'terminos'; update public.perfiles set terminos = '1' where terminos = '2'; set role authenticated;

\echo '--- Usuaria registrada'
select prueba.soy('ana@x');
select prueba.bien((select array_agg(name order by name) from storage.objects) = array['pdf/sumer.pdf', 'textos/mil-lagash.html'], 'abre lo publicado; no los borradores ni archivos sueltos');
select prueba.no('insert into storage.objects (bucket_id, name) values (''reservado'', ''a'')', 'no sube archivos', 'row-level security');
select prueba.bien(prueba.filas('delete from storage.objects') = 0, 'no borra archivos');
select prueba.no('update public.documentos set publicado = true', 'no publica documentos', 'permission denied');
select prueba.bien(public.guardar_progreso('{"historia":1,"datos":{"favoritos":["ur"]}}', 0) = 1, 'guarda su progreso');
select prueba.bien(public.guardar_progreso('{"historia":1,"datos":{"favoritos":["ur","kish"]}}', 1) = 2, 'y lo actualiza');
select prueba.no('select public.guardar_progreso(''{}'', 1)', 'desde una versión antigua no pisa la nueva', 'otra-version');
select prueba.no('select public.guardar_progreso(''{}'', 0)', 'ni como si fuera la primera vez', 'otra-version');
select prueba.no('select public.guardar_progreso(''[]'', 2)', 'solo admite una copia con su forma', 'datos_check');
select prueba.no('select public.guardar_progreso(jsonb_build_object(''x'', repeat(''a'', 2000001)), 2)', 'hay un tope de tamaño', 'datos_check');
select prueba.no('update public.progreso set version = 1', 'no lo escribe sin pasar por la función', 'permission denied');
select prueba.no('update public.perfiles set nombre = ''Otra''', 'no escribe su perfil directamente', 'permission denied');
select prueba.no('update public.perfiles set terminos_en = now()', 'ni falsea cuándo aceptó', 'permission denied');
select prueba.bien((select count(*) from public.perfiles) = 1 and (select count(*) from public.aceptaciones) = 1, 'solo ve su perfil y lo que aceptó');
select prueba.no('insert into public.aceptaciones (usuario, version, edad) select id, ''9'', true from public.perfiles', 'no apunta aceptaciones por su cuenta', 'permission denied');
select prueba.no('select * from auth.users', 'no ve los correos', 'permission denied');
select public.cambiar_avatar('gudea'); select prueba.bien((select avatar = 'gudea' from public.perfiles), 'cambia su retrato');
select prueba.no('select public.cambiar_avatar(''https://malo'')', 'el retrato no puede ser un enlace', 'avatar_check');

\echo '--- Otro usuario'
select prueba.soy('beto@x');
select prueba.bien((select count(*) from public.progreso) = 0, 'no ve nada de Ana');
select prueba.bien(public.guardar_progreso('{"historia":1}', 0) = 1, 'guarda lo suyo'); select prueba.soy('ana@x');
select prueba.bien((select datos #>> '{datos,favoritos,1}' = 'kish' from public.progreso), 'y lo de Ana sigue igual');

\echo '--- El fundador'
select prueba.no('insert into public.fundadores (usuario) select id from public.perfiles', 'nadie se hace fundador', 'permission denied');
select prueba.bien(not public.es_fundador() and (select count(*) from public.fundadores) = 0, 'Ana no lo es');
reset role; insert into public.fundadores (usuario) select id from auth.users where email in ('beto@x', 'viejo@x'); set role authenticated;
select prueba.bien(not public.es_fundador() and (select count(*) from public.fundadores) = 0 and (select count(*) from public.documentos) = 2 and (select count(*) from storage.objects) = 2, 'ni ve quién es ni lo que no está publicado');
select prueba.soy('viejo@x'); select prueba.bien(not public.es_fundador() and (select count(*) from storage.objects) = 0, 'sin aceptar los términos no vale');
select prueba.soy('beto@x'); select prueba.bien(public.es_fundador() and (select count(*) from public.fundadores) = 1 and (select count(*) from public.documentos) = 3 and (select count(*) from storage.objects) = 4, 'él lo abre todo');
select prueba.no('update public.documentos set publicado = true', 'pero desde la web tampoco publica', 'permission denied');
select prueba.no('insert into storage.objects (bucket_id, name) values (''reservado'', ''a'')', 'ni sube archivos', 'row-level security');
reset role; set role anon; select prueba.no('select * from public.fundadores', 'un visitante no pregunta', 'permission denied'); reset role; set role authenticated; select prueba.soy('ana@x');

\echo '--- Eliminar la cuenta'
reset role; update auth.users set last_sign_in_at = now() - interval '1 day' where email = 'ana@x'; set role authenticated;
select prueba.no('select public.eliminar_mi_cuenta()', 'con una sesión antigua pide entrar otra vez', 'entra-otra-vez');
reset role; update auth.users set last_sign_in_at = now() where email = 'ana@x'; set role authenticated;
select public.eliminar_mi_cuenta(); reset role;
select prueba.bien(not exists (select from auth.users where email = 'ana@x') and (select count(*) from public.progreso) = 1, 'desaparece todo lo suyo');
select prueba.bien((select count(*) from public.perfiles) = 10, 'y nada de los demás');

\echo '--- Registros sin terminar'
select prueba.bien(privado.borrar_sin_terminar() = 0, 'los recientes no se borran');
insert into auth.users (email, email_confirmed_at, raw_user_meta_data, created_at) values
 ('sinfin@x', now(), '{}', now() - interval '31 days'), ('sinconfirmar@x', null, '{"nombre":"Ivo","terminos":"1","edad":true}', now() - interval '31 days'), ('aun@x', now(), '{}', now() - interval '29 days'),
 ('antigua@x', now(), '{"nombre":"Julia","terminos":"1","edad":true}', now() - interval '900 days');
update public.perfiles set terminos = '0' where nombre = 'Julia';
select prueba.bien(privado.borrar_sin_terminar() = 2, 'a los 30 días se borran los que no se terminaron');
select prueba.bien((select array_agg(email order by email) from auth.users where email in ('sinfin@x', 'sinconfirmar@x', 'aun@x', 'antigua@x')) = array['antigua@x', 'aun@x'], 'y siguen los que aún tienen plazo y las cuentas de siempre');

\echo '--- Repaso general'
select prueba.bien(not exists (select from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), 'ninguna tabla pública sin permisos por fila');
select prueba.bien(not exists (select from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'privado') and p.prosecdef and not coalesce(p.proconfig @> array['search_path=""'], false)), 'toda función con privilegios fija su search_path');
select prueba.bien((select array_agg(p.proname::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')) is null, 'ningún visitante ejecuta funciones');
create function public.nueva() returns int language sql as 'select 1'; create table public.nueva (a int);
select prueba.bien(not has_function_privilege('anon', 'public.nueva()', 'execute') and not has_table_privilege('authenticated', 'public.nueva', 'select'), 'lo que se cree después también nace cerrado');
