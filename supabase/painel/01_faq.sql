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
    ('O uso dos Ecopontos é gratuito?', 'Sim, todos os Ecopontos e PEVs de Mauá são de uso totalmente gratuito para os moradores da cidade.', 2),
    ('Como encontro o Ecoponto mais próximo?', 'Acesse a página Mapa para consultar os pontos disponíveis e seus endereços. Confira as informações antes de sair.', 3),
    ('Qual é o limite para levar entulho de construção?', 'A informação disponível neste site indica o recebimento de até 1 m³. Para volumes maiores, confirme as regras com os canais oficiais de Mauá antes de se deslocar.', 4),
    ('Como devo preparar os materiais antes de levar?', 'Quando possível, separe os materiais por tipo e mantenha os recicláveis vazios e secos. Transporte tudo de forma segura e evite misturar recicláveis com entulho.', 5),
    ('Posso levar pilhas, lâmpadas, óleo, tintas ou solventes?', 'Alguns desses resíduos podem exigir pontos de entrega específicos. Confirme se a unidade recebe o material antes de levá-lo e nunca despeje óleo ou produtos químicos no ralo, no solo ou em cursos d''água.', 6),
    ('Qual é o horário de funcionamento dos Ecopontos?', 'Os horários não estão informados nesta página e podem mudar. Consulte os canais oficiais de Mauá antes de ir até uma unidade.', 7),
    ('Posso levar móveis velhos, eletrodomésticos e restos de poda?', 'Esses materiais estão entre os itens informados pelo projeto como recebidos nos Ecopontos. Para outros tipos de resíduos ou dúvidas sobre uma unidade, confirme antes com os canais oficiais.', 8)
) as inicial(pergunta, resposta, ordem)
where not exists (select 1 from public.faq f where f.pergunta = inicial.pergunta);

commit;
