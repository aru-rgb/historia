-- AETERNUM · el fundador (rango 21): lee también lo que aún no está publicado. Lo decide esta tabla, que nadie puede escribir desde la web.
-- La fila se pone a mano en el proyecto real; aquí no se apunta de quién es.
begin;
create table public.fundadores (usuario uuid primary key references public.perfiles (id) on delete cascade, desde timestamptz not null default now());
alter table public.fundadores enable row level security;
create policy "el suyo" on public.fundadores for select to authenticated using (usuario = (select auth.uid()));
revoke all on public.fundadores from public, anon, authenticated;
grant select on public.fundadores to authenticated;

create function public.es_fundador() returns boolean language sql stable security definer set search_path = '' as $$
  select public.es_registrado() and exists (select from public.fundadores f where f.usuario = (select auth.uid()));
$$;
revoke all on function public.es_fundador() from public, anon, authenticated;
grant execute on function public.es_fundador() to authenticated;

create policy "el fundador lo ve todo" on public.documentos for select to authenticated using ((select public.es_fundador()));
create policy "reservado: el fundador lo ve todo" on storage.objects for select to authenticated using (bucket_id = 'reservado' and (select public.es_fundador()));
commit;
