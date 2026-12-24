-- ratings_public é só leitura.
--
-- O Supabase dá ALL por padrão a anon/authenticated em todo objeto novo do
-- schema public, e as migrations da view só fizeram `grant select` por cima.
-- Como a view é simples (uma tabela, sem agregação), o Postgres aceita UPDATE e
-- DELETE nela e executa com os direitos do DONO, que ignora a RLS de `ratings`.
-- No Harmonia, sem filtro de clube, bastava a anon key (que é pública) para
-- alterar ou apagar votos; no Convocados, bastava estar logado no clube.
--
-- O app só lê a view. O voto entra pela Edge Function submit-rating, com
-- service_role, direto na tabela: nada muda para quem vota.
--
-- Rodar nos DOIS projetos. Recriou a view (drop + create)? Rode de novo.
revoke all on public.ratings_public from public, anon, authenticated;
grant select on public.ratings_public to anon, authenticated;

-- Conferir (as duas linhas devem dar false, false, true):
-- select r, has_table_privilege(r, 'public.ratings_public', 'update') upd,
--        has_table_privilege(r, 'public.ratings_public', 'delete') del,
--        has_table_privilege(r, 'public.ratings_public', 'select') sel
-- from unnest(array['anon', 'authenticated']) r;
