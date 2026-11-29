-- Somente leitura. Execute no projeto confirmado e exporte o resultado.
begin read only;

select current_database() as banco, current_user as usuario;

select c.relname as tabela, c.relrowsecurity as rls, c.relforcerowsecurity as rls_forcada
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'p')
order by c.relname;

select table_name as tabela, ordinal_position, column_name as coluna, data_type,
       udt_name, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
order by table_name, ordinal_position;

select p.proname as funcao, pg_get_function_identity_arguments(p.oid) as argumentos,
       pg_get_function_result(p.oid) as retorno, p.prosecdef as security_definer, p.proconfig
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prokind = 'f'
order by p.proname, argumentos;

select n.nspname as schema, c.relname as tabela, a.conname as restricao,
       pg_get_constraintdef(a.oid) as definicao
from pg_catalog.pg_constraint a
join pg_catalog.pg_class c on c.oid = a.conrelid
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
order by tabela, restricao;

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_catalog.pg_policies
where schemaname = 'public' or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, policyname;

select table_name, grantee, privilege_type
from information_schema.table_privileges
where table_schema = 'public'
order by table_name, grantee, privilege_type;

rollback;
