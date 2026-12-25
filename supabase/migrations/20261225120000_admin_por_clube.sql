-- Uma pessoa em mais de um clube: ser admin passa a valer SÓ no clube em que é.
--
-- Até aqui `harmonia_is_admin()` e as policies de escrita perguntavam "é admin de
-- ALGUM clube?". Com um clube por pessoa dava no mesmo. Com dois, o admin do B
-- que é jogador comum no A escreveria no A: a tenant_isolation_* deixa passar,
-- porque A também é clube dele.
--
-- As policies antigas ficam. Entram policies RESTRICTIVE por cima, que são E, não
-- OU: nenhuma permissiva esquecida reabre a porta.
--
-- ORDEM: publicar antes as Edge Functions desta versão (o register-push novo
-- aceita a chave antiga e a nova de push_subscriptions; o antigo, só a antiga).
-- Só para o convocados-prod: o harmonia-fc não tem club_id. Pode rodar de novo.

begin;

create or replace function public.harmonia_is_own_player_in_club(target_player_id text, target_club uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.players p
    where p.id = target_player_id
      and p.club_id = target_club
      and p.auth_user_id = auth.uid()::text
  );
$$;
revoke all on function public.harmonia_is_own_player_in_club(text, uuid) from public, anon;
grant execute on function public.harmonia_is_own_player_in_club(text, uuid) to authenticated, service_role;

-- ---------- blobs ----------
do $$
declare t text;
begin
  foreach t in array array['app_meta', 'game_state'] loop
    execute format('drop policy if exists admin_do_clube_ins on public.%I', t);
    execute format('drop policy if exists admin_do_clube_upd on public.%I', t);
    execute format('drop policy if exists admin_do_clube_del on public.%I', t);
    execute format('create policy admin_do_clube_ins on public.%I as restrictive for insert to authenticated with check (key = any ((select public.admin_club_ids())::text[]))', t);
    execute format('create policy admin_do_clube_upd on public.%I as restrictive for update to authenticated using (key = any ((select public.admin_club_ids())::text[])) with check (key = any ((select public.admin_club_ids())::text[]))', t);
    execute format('create policy admin_do_clube_del on public.%I as restrictive for delete to authenticated using (key = any ((select public.admin_club_ids())::text[]))', t);
  end loop;
end $$;

-- ---------- financeiro: o livro-caixa é só do admin, inclusive para ler ----------
drop policy if exists admin_do_clube on public.finance_entries;
create policy admin_do_clube on public.finance_entries as restrictive for all to authenticated
  using (club_id = any ((select public.admin_club_ids())::uuid[]))
  with check (club_id = any ((select public.admin_club_ids())::uuid[]));

drop policy if exists admin_do_clube_ins on public.finance_public;
drop policy if exists admin_do_clube_upd on public.finance_public;
drop policy if exists admin_do_clube_del on public.finance_public;
create policy admin_do_clube_ins on public.finance_public as restrictive for insert to authenticated
  with check (club_id = any ((select public.admin_club_ids())::uuid[]));
create policy admin_do_clube_upd on public.finance_public as restrictive for update to authenticated
  using (club_id = any ((select public.admin_club_ids())::uuid[]))
  with check (club_id = any ((select public.admin_club_ids())::uuid[]));
create policy admin_do_clube_del on public.finance_public as restrictive for delete to authenticated
  using (club_id = any ((select public.admin_club_ids())::uuid[]));

-- ---------- players ----------
drop policy if exists admin_do_clube_ins on public.players;
drop policy if exists admin_do_clube_upd on public.players;
drop policy if exists admin_do_clube_del on public.players;
create policy admin_do_clube_ins on public.players as restrictive for insert to authenticated
  with check (club_id = any ((select public.admin_club_ids())::uuid[]) or auth_user_id = (select auth.uid())::text);
create policy admin_do_clube_upd on public.players as restrictive for update to authenticated
  using (club_id = any ((select public.admin_club_ids())::uuid[]) or auth_user_id = (select auth.uid())::text)
  with check (club_id = any ((select public.admin_club_ids())::uuid[]) or auth_user_id = (select auth.uid())::text);
create policy admin_do_clube_del on public.players as restrictive for delete to authenticated
  using (club_id = any ((select public.admin_club_ids())::uuid[]));

-- Uma pessoa tem UM cadastro por clube.
create unique index if not exists uq_players_club_auth_user
  on public.players (club_id, auth_user_id)
  where auth_user_id is not null and auth_user_id <> '';

-- ---------- presença ----------
drop policy if exists admin_do_clube_ins on public.presence_confirmations;
drop policy if exists admin_do_clube_upd on public.presence_confirmations;
drop policy if exists admin_do_clube_del on public.presence_confirmations;
create policy admin_do_clube_ins on public.presence_confirmations as restrictive for insert to authenticated
  with check (club_id = any ((select public.admin_club_ids())::uuid[]) or public.harmonia_is_own_player_in_club(player_id, club_id));
create policy admin_do_clube_upd on public.presence_confirmations as restrictive for update to authenticated
  using (club_id = any ((select public.admin_club_ids())::uuid[]) or public.harmonia_is_own_player_in_club(player_id, club_id))
  with check (club_id = any ((select public.admin_club_ids())::uuid[]) or public.harmonia_is_own_player_in_club(player_id, club_id));
create policy admin_do_clube_del on public.presence_confirmations as restrictive for delete to authenticated
  using (club_id = any ((select public.admin_club_ids())::uuid[]) or public.harmonia_is_own_player_in_club(player_id, club_id));

-- ---------- gatilhos de players ----------
create or replace function public.harmonia_guard_player_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_admin boolean := coalesce(NEW.club_id = any (public.admin_club_ids()), false);
begin
  if NEW.auth_user_id is null or NEW.auth_user_id <> auth.uid()::text then
    if not v_admin then
      raise exception 'player_insert_not_allowed';
    end if;
  end if;

  if NEW.is_admin is true and public.harmonia_has_any_player()
     and not v_admin and auth.uid() is not null then
    raise exception 'admin_insert_not_allowed';
  end if;

  NEW.data = jsonb_set(
    jsonb_set(
      jsonb_set(coalesce(NEW.data, '{}'::jsonb), '{id}', to_jsonb(NEW.id), true),
      '{auth_user_id}', coalesce(to_jsonb(NEW.auth_user_id), 'null'::jsonb), true
    ),
    '{is_admin}', to_jsonb(NEW.is_admin), true
  );

  return NEW;
end;
$$;

create or replace function public.harmonia_guard_player_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Cadastro não muda de clube. Sem isto, o admin do B levava a própria linha
  -- (is_admin = true) para o A e virava admin do A.
  if NEW.club_id is distinct from OLD.club_id and auth.role() is distinct from 'service_role' then
    raise exception 'club_id_is_immutable';
  end if;

  if auth.role() = 'service_role' or coalesce(OLD.club_id = any (public.admin_club_ids()), false) then
    NEW.data = jsonb_set(
      jsonb_set(
        jsonb_set(coalesce(NEW.data, '{}'::jsonb), '{id}', to_jsonb(NEW.id), true),
        '{auth_user_id}', coalesce(to_jsonb(NEW.auth_user_id), 'null'::jsonb), true
      ),
      '{is_admin}', to_jsonb(NEW.is_admin), true
    );
    return NEW;
  end if;

  if OLD.auth_user_id is null or OLD.auth_user_id <> auth.uid()::text then
    raise exception 'player_update_not_allowed';
  end if;

  NEW.id := OLD.id;
  NEW.auth_user_id := OLD.auth_user_id;
  NEW.is_admin := OLD.is_admin;

  if coalesce(NEW.data->>'mens_ok', '') is distinct from coalesce(OLD.data->>'mens_ok', '') then
    raise exception 'mens_ok_is_admin_only';
  end if;
  if coalesce(NEW.data->>'role', '') is distinct from coalesce(OLD.data->>'role', '') then
    raise exception 'role_is_admin_only';
  end if;
  if coalesce(NEW.data->>'plays_football', '') is distinct from coalesce(OLD.data->>'plays_football', '') then
    raise exception 'plays_football_is_admin_only';
  end if;
  if coalesce(NEW.data->>'in_carne_group', '') is distinct from coalesce(OLD.data->>'in_carne_group', '') then
    raise exception 'in_carne_group_is_admin_only';
  end if;

  NEW.data = jsonb_set(
    jsonb_set(
      jsonb_set(coalesce(NEW.data, '{}'::jsonb), '{id}', to_jsonb(NEW.id), true),
      '{auth_user_id}', coalesce(to_jsonb(NEW.auth_user_id), 'null'::jsonb), true
    ),
    '{is_admin}', to_jsonb(NEW.is_admin), true
  );

  return NEW;
end;
$$;

create or replace function public.prevent_non_admin_player_privilege_changes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.role() = 'service_role' or coalesce(old.club_id = any (public.admin_club_ids()), false) then
    return new;
  end if;

  if old.auth_user_id is distinct from new.auth_user_id then
    raise exception 'Only admins can change auth_user_id';
  end if;
  if old.is_admin is distinct from new.is_admin then
    raise exception 'Only admins can change is_admin';
  end if;
  if coalesce(old.data->>'mens_ok', '') is distinct from coalesce(new.data->>'mens_ok', '') then
    raise exception 'Only admins can change mens_ok';
  end if;
  if coalesce(old.data->>'role', '') is distinct from coalesce(new.data->>'role', '') then
    raise exception 'Only admins can change role';
  end if;
  if coalesce(old.data->>'is_admin', '') is distinct from coalesce(new.data->>'is_admin', '') then
    raise exception 'Only admins can change data.is_admin';
  end if;
  if coalesce(old.data->>'carne_group', '') is distinct from coalesce(new.data->>'carne_group', '') then
    raise exception 'Only admins can change carne_group';
  end if;

  return new;
end;
$$;

-- ---------- push: o mesmo aparelho recebe aviso de cada clube da pessoa ----------
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.push_subscriptions'::regclass and contype = 'p'
      and array_length(conkey, 1) = 2
  ) then
    alter table public.push_subscriptions drop constraint push_subscriptions_pkey;
    alter table public.push_subscriptions add primary key (endpoint, club_id);
  end if;
end $$;

-- ---------- notas: o app precisa pedir as de um clube só ----------
create or replace view public.ratings_public as
  select kind, game_key, target_id, score, club_id
  from public.ratings
  where club_id = any (public.current_club_ids());
revoke all on public.ratings_public from public, anon, authenticated;
grant select on public.ratings_public to anon, authenticated;

commit;
