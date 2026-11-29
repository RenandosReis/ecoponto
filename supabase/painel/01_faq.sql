begin;

create table if not exists public.faq (
    id uuid primary key default gen_random_uuid(),
    pergunta text not null check (length(btrim(pergunta)) between 1 and 250),
    resposta text not null check (length(btrim(resposta)) between 1 and 8000),
    categoria text not null check (length(btrim(categoria)) between 1 and 100),
    ordem integer not null default 0 check (ordem between 0 and 1000000),
    publicado boolean not null default false,
    criado_em timestamptz not null default now(),
    autor_id uuid references auth.users (id) on delete set null
);

alter table public.faq enable row level security;

-- Preserva as duas perguntas da página antiga na primeira ativação do FAQ.
insert into public.faq (pergunta, resposta, categoria, ordem, publicado)
select pergunta, resposta, 'Ecopontos', ordem, true
from (values
    ('O que posso levar para um Ecoponto?', 'Entulhos de construção civil (até 1m³), móveis velhos, restos de poda de árvores, recicláveis e eletrodomésticos.', 1),
    ('O uso dos Ecopontos é gratuito?', 'Sim, todos os Ecopontos e PEVs de Mauá são de uso totalmente gratuito para os moradores da cidade.', 2)
) as inicial(pergunta, resposta, ordem)
where not exists (select 1 from public.faq f where f.pergunta = inicial.pergunta);

commit;
