-- Ejecutar en Supabase SQL Editor para preparar el bucket público de medios de Preciar
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'preciar-media',
  'preciar-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Lectura pública de imágenes subidas (tickets, productos, avatares y portadas de negocio)
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Public read access for preciar-media'
  ) then
    create policy "Public read access for preciar-media"
      on storage.objects for select
      using (bucket_id = 'preciar-media');
  end if;
end $$;
