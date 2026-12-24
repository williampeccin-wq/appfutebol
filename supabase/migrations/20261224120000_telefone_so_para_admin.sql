-- Telefone de jogador só chega ao administrador do clube.
--
-- Hoje qualquer jogador logado lê `players` inteira do próprio clube, com o
-- telefone de todos: `phone`, `login_phone` e `email` (que é
-- `<telefone>@harmonia.app`). Tirar da tela não basta.
--
--   1. a view `players_visiveis` devolve o clube todo, cortando o contato de
--      quem não é o próprio, a menos que quem lê seja admin DAQUELE clube;
--   2. a tabela passa a responder, para jogador comum, só a própria linha.
--
-- ORDEM: publicar o app v1.222.0 ANTES. Versão antiga lê a tabela direto e,
-- depois desta migration, mostraria só a própria pessoa até recarregar.
-- O app novo funciona com e sem ela (sem a view, volta a ler a tabela).
--
-- SÓ no projeto do Convocados: o Harmonia não tem `players.club_id`.
--
-- Para desfazer: drop policy contato_so_admin_players on public.players;

begin;

-- Clubes em que o usuário logado é admin. SECURITY DEFINER pelo mesmo motivo da
-- current_club_ids(): não recorrer na própria policy de players.
create or replace function public.admin_club_ids()
returns uuid[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(distinct p.club_id), array[]::uuid[])
  from public.players p
  where p.auth_user_id = (auth.uid())::text
    and p.is_admin is true;
$$;

revoke all on function public.admin_club_ids() from public, anon;
grant execute on function public.admin_club_ids() to authenticated, service_role;

-- A view roda com os direitos do dono (como a ratings_public), então o recorte
-- por clube TEM de estar no WHERE.
create or replace view public.players_visiveis
with (security_barrier = true) as
select
  p.id,
  p.club_id,
  p.auth_user_id,
  p.is_admin,
  case
    when p.auth_user_id = (select auth.uid())::text
      or p.club_id = any ((select public.admin_club_ids())::uuid[])
    then p.data
    else (coalesce(p.data, '{}'::jsonb)
          - 'phone' - 'login_phone' - 'email' - 'guardian_phone' - 'guardian_name')
         || '{"contato_oculto": true}'::jsonb
  end as data,
  p.updated_at
from public.players p
where p.club_id = any ((select public.current_club_ids())::uuid[]);

-- O Supabase dá ALL por padrão em objeto novo, e uma view simples aceita
-- escrita: com os direitos do dono, ela furaria a RLS. Só leitura.
revoke all on public.players_visiveis from public, anon, authenticated;
grant select on public.players_visiveis to authenticated;

-- RESTRICTIVE: soma (AND) às policies de leitura que já existem, sem reescrevê-las.
drop policy if exists contato_so_admin_players on public.players;
create policy contato_so_admin_players on public.players
  as restrictive for select to authenticated
  using (
    auth_user_id = (select auth.uid())::text
    or club_id = any ((select public.admin_club_ids())::uuid[])
  );

commit;

notify pgrst, 'reload schema';
