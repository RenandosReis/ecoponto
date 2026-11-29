begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ecoponto-blog', 'ecoponto-blog', true, 5242880, array['image/jpeg','image/png','image/webp']);

create policy ecoponto_blog_enviar on storage.objects for insert to authenticated
with check (
    bucket_id = 'ecoponto-blog'
    and (select public.ecoponto_papel_admin()) in ('superadmin', 'editor_conteudo')
    and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy ecoponto_blog_enviar_limite on storage.objects as restrictive for insert to anon, authenticated
with check (
    bucket_id <> 'ecoponto-blog' or (
        (select public.ecoponto_papel_admin()) in ('superadmin', 'editor_conteudo')
        and (storage.foldername(name))[1] = (select auth.uid())::text
    )
);

create policy ecoponto_blog_objetos_imutaveis on storage.objects as restrictive for update to anon, authenticated
using (bucket_id <> 'ecoponto-blog') with check (bucket_id <> 'ecoponto-blog');

create policy ecoponto_blog_objetos_exclusao on storage.objects as restrictive for delete to anon, authenticated
using (bucket_id <> 'ecoponto-blog');

commit;
