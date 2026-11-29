begin;

create table if not exists public.administradores (
    id uuid primary key references auth.users (id) on delete restrict,
    nome text not null check (length(btrim(nome)) between 1 and 120),
    email text not null unique,
    papel text not null,
    criado_em timestamptz not null default now()
);

alter table public.administradores enable row level security;
alter table public.administradores alter column papel set not null;
alter table public.administradores
    add constraint ecoponto_papeis_validos
    check (papel in ('superadmin', 'editor_conteudo', 'gestor_pontos'));

-- A tabela original continua sustentando is_admin() e o formulário de suporte.
insert into public.administradores (id, nome, email, papel, criado_em)
select a.id, a.nome, a.email,
       case a.papel when 'admin' then 'superadmin' when 'editor' then 'editor_conteudo' end,
       a.criado_em
from public.administrador a
where a.papel in ('admin', 'editor')
on conflict (id) do nothing;

commit;
