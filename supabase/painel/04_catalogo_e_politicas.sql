begin;

create unique index if not exists ecoponto_posts_slug on public.posts (slug);

-- A autoria passa a referenciar a conta Auth, inclusive depois que ela perde acesso ao painel.
-- Estes são os nomes das duas chaves estrangeiras do projeto auditado.
alter table public.posts
    drop constraint posts_autor_id_fkey,
    add constraint posts_autor_id_fkey foreign key (autor_id) references auth.users (id) on delete set null;
alter table public.ponto_coleta
    drop constraint ponto_coleta_cadastrado_por_id_fkey,
    add constraint ponto_coleta_cadastrado_por_id_fkey foreign key (cadastrado_por_id) references auth.users (id) on delete restrict;

-- Cada regra tem uma política permissiva e um teto restritivo. Políticas antigas
-- ficam preservadas, mas uma permissão antiga mais aberta não ultrapassa o teto.
do $$
declare
    tabela text;
    comando text;
    regra text;
    visibilidade text;
    autoria text;
    papel_editor text;
    politica text;
begin
    foreach tabela in array array['posts', 'faq', 'ponto_coleta', 'ecopontos', 'administradores']
    loop
        execute format('alter table public.%I enable row level security', tabela);
        execute format('revoke insert, update, delete, truncate on public.%I from public, anon, authenticated', tabela);
        execute format('grant insert, delete on public.%I to authenticated', tabela);

        papel_editor := case
            when tabela in ('posts', 'faq') then '(select public.ecoponto_papel_admin()) in (''superadmin'', ''editor_conteudo'')'
            when tabela in ('ponto_coleta', 'ecopontos') then '(select public.ecoponto_papel_admin()) in (''superadmin'', ''gestor_pontos'')'
            else '(select public.ecoponto_papel_admin()) = ''superadmin'''
        end;
        visibilidade := case
            when tabela in ('posts', 'faq') then 'publicado is true or ' || papel_editor
            when tabela = 'ponto_coleta' then 'true'
            when tabela = 'ecopontos' then 'ativo is true or ' || papel_editor
            else papel_editor
        end;
        autoria := case
            when tabela in ('posts', 'faq') then ' and autor_id = (select auth.uid())'
            when tabela = 'ponto_coleta' then ' and cadastrado_por_id = (select auth.uid())'
            else ''
        end;
        if tabela = 'administradores' then
            execute 'revoke select on public.administradores from public, anon';
            execute 'grant select on public.administradores to authenticated';
            execute 'revoke insert on public.administradores from authenticated';
            execute 'grant insert (id,nome,papel) on public.administradores to authenticated';
        else
            execute format('grant select on public.%I to anon, authenticated', tabela);
        end if;

        foreach comando in array array['select', 'insert', 'update', 'delete']
        loop
            regra := case comando
                when 'select' then 'using (' || visibilidade || ')'
                when 'insert' then 'with check (' || papel_editor || autoria || ')'
                when 'update' then 'using (' || papel_editor || ') with check (' || papel_editor || ')'
                else 'using (' || papel_editor || ')'
            end;
            politica := 'ecoponto_painel_' || comando;
            execute format('create policy %I on public.%I for %s to anon, authenticated %s', politica, tabela, comando, regra);
            execute format('create policy %I on public.%I as restrictive for %s to anon, authenticated %s',
                politica || '_limite', tabela, comando, regra);
        end loop;
    end loop;
end;
$$;

grant update (titulo,resumo,conteudo,imagem_url,categoria,publicado) on public.posts to authenticated;
grant update (pergunta,resposta,categoria,ordem,publicado) on public.faq to authenticated;
grant update (nome,endereco,cep,latitude,longitude,tipo_coleta,horario_funcionamento) on public.ponto_coleta to authenticated;
grant update (nome,endereco,cep,latitude,longitude,ativo) on public.ecopontos to authenticated;
grant update (nome,papel) on public.administradores to authenticated;
revoke update (id,autor_id,autor,slug,criado_em) on public.posts from public, anon, authenticated;
revoke update (id,autor_id,criado_em) on public.faq from public, anon, authenticated;
revoke update (id,cadastrado_por_id) on public.ponto_coleta from public, anon, authenticated;
revoke update (id) on public.ecopontos from public, anon, authenticated;
revoke update (id,email,criado_em) on public.administradores from public, anon, authenticated;

-- Compatível com IDs identity/serial que já existam no projeto.
do $$
declare
    tabela text;
    sequencia text;
begin
    foreach tabela in array array['posts', 'ponto_coleta'] loop
        sequencia := pg_get_serial_sequence('public.' || tabela, 'id');
        if sequencia is not null then
            execute format('grant usage on sequence %s to authenticated', sequencia::regclass);
        end if;
    end loop;
end;
$$;

notify pgrst, 'reload schema';
commit;
