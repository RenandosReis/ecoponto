begin;

create function public.ecoponto_papel_admin() returns text
language sql stable security definer set search_path = ''
as $$
    select a.papel from public.administradores a where a.id = (select auth.uid());
$$;
revoke all on function public.ecoponto_papel_admin() from public, anon, authenticated;
grant execute on function public.ecoponto_papel_admin() to anon, authenticated;

create function public.obter_meu_acesso_admin()
returns table (id uuid, nome text, papel text)
language sql stable security definer set search_path = ''
as $$
    select a.id, a.nome, a.papel
    from public.administradores a
    where a.id = (select auth.uid());
$$;
revoke all on function public.obter_meu_acesso_admin() from public, anon, authenticated;
grant execute on function public.obter_meu_acesso_admin() to authenticated;

-- Uma única linha serializa alterações concorrentes na equipe administrativa.
create table public.ecoponto_trava_administradores (trava boolean primary key check (trava));
insert into public.ecoponto_trava_administradores values (true);
alter table public.ecoponto_trava_administradores enable row level security;
revoke all on public.ecoponto_trava_administradores from public, anon, authenticated;

create function public.ecoponto_serializar_administradores() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
    update public.ecoponto_trava_administradores set trava = true where trava;
    if auth.uid() is not null and not exists (
        select 1 from public.administradores where id = auth.uid() and papel = 'superadmin'
    ) then
        raise insufficient_privilege using message = 'Esta operação exige um superadministrador.';
    end if;
    return null;
end;
$$;

create function public.ecoponto_verificar_administrador() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
    if tg_op <> 'INSERT' and old.id = auth.uid() then
        if tg_op = 'DELETE' then
            raise exception using errcode = 'EC001', message = 'Não é permitido remover o próprio acesso.';
        end if;
        if old.papel is distinct from new.papel then
            raise exception using errcode = 'EC001', message = 'Não é permitido alterar o próprio papel.';
        end if;
    end if;
    if tg_op = 'DELETE' then
        return old;
    end if;
    if tg_op = 'UPDATE' and old.id is distinct from new.id then
        raise exception using errcode = 'EC003', message = 'O ID da conta é imutável.';
    end if;
    if tg_op = 'INSERT' then
        select u.email into new.email from auth.users u where u.id = new.id;
        if new.email is null then
            raise exception using errcode = 'EC003', message = 'Conta com e-mail não encontrada no Supabase Auth.';
        end if;
    end if;
    return new;
end;
$$;

create function public.ecoponto_verificar_ultimo_superadmin() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
    if not exists (select 1 from public.administradores where papel = 'superadmin') then
        raise exception using errcode = 'EC002', message = 'Mantenha pelo menos um superadministrador.';
    end if;
    return null;
end;
$$;

revoke all on function public.ecoponto_serializar_administradores() from public, anon, authenticated;
revoke all on function public.ecoponto_verificar_administrador() from public, anon, authenticated;
revoke all on function public.ecoponto_verificar_ultimo_superadmin() from public, anon, authenticated;

create trigger ecoponto_serializar_administradores
before insert or update or delete on public.administradores
for each statement execute function public.ecoponto_serializar_administradores();

create trigger ecoponto_verificar_administrador
before insert or update or delete on public.administradores
for each row execute function public.ecoponto_verificar_administrador();

create trigger ecoponto_verificar_ultimo_superadmin
after insert or update or delete or truncate on public.administradores
for each statement execute function public.ecoponto_verificar_ultimo_superadmin();

commit;
