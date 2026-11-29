begin;

create table if not exists public.ecopontos (
    id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
    nome text not null check (length(btrim(nome)) between 1 and 120),
    endereco text not null check (length(btrim(endereco)) between 1 and 240),
    cep text not null check (cep ~ '^[0-9]{5}-?[0-9]{3}$'),
    latitude double precision not null check (latitude between -90 and 90),
    longitude double precision not null check (longitude between -180 and 180),
    ativo boolean not null default true
);

alter table public.ecopontos enable row level security;
revoke all on table public.ecopontos from public, anon, authenticated;
grant select on table public.ecopontos to anon, authenticated, service_role;

drop policy if exists ecopontos_publicos_select on public.ecopontos;
create policy ecopontos_publicos_select
    on public.ecopontos for select to anon, authenticated
    using (ativo);

insert into public.ecopontos (id, nome, endereco, cep, latitude, longitude)
values
    ('feital', 'Ecoponto Feital', 'Rua José Pedro Corrêa, s/n · Vila Feital', '09330-560', -23.6612054, -46.4293854),
    ('itapeva', 'Ecoponto Itapeva', 'Rua Luís Pacola, 139 · Jardim Itapeva', '09330-160', -23.6752429, -46.4164423),
    ('noemia', 'Ecoponto Noêmia', 'Av. Papa João XXIII, 1413 · Vila Assis Brasil', '09370-800', -23.6764962, -46.4695974),
    ('zaira-2', 'Ecoponto Zaíra 2', 'Av. Guerino Stela, 352 · Jardim Zaíra', '09320-720', -23.6551001, -46.442064),
    ('zaira-4', 'Ecoponto Zaíra 4', 'Av. Jesuíno Nicomédio dos Santos, 745 · Jardim Zaíra', '09321-370', -23.6475119, -46.4385653)
on conflict (id) do nothing;

commit;
