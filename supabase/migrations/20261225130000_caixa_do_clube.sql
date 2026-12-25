-- O jogador vê o caixa do clube sempre atual, sem o admin publicar nada.
--
-- Antes o admin tocava em "Publicar resumo" e o jogador lia uma cópia guardada em
-- `finance_public`. A cópia envelhecia: em 24/12/2026 o grupo via R$ 620,00 com
-- R$ 1.950,00 em caixa.
--
-- `finance_entries` continua fechada para jogador. Esta função devolve só o saldo
-- e os lançamentos de um mês, sem quem lançou nem o identificador do PIX, e só
-- para quem está no clube (pendente, removido e quem saiu ficam de fora).
--
-- ORDEM: rodar ANTES de publicar o app v1.231.0. É só acréscimo: o app antigo
-- não muda. SÓ no projeto do Convocados (o Harmonia não tem club_id).
-- `finance_public` fica no banco, sem uso pelo app novo.
--
-- Para desfazer: drop function public.caixa_do_clube(uuid, text);

create or replace function public.caixa_do_clube(p_clube uuid, p_mes text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'saldo', coalesce(sum(case when e.kind = 'receita' then e.amount else -e.amount end), 0),
    'total', count(e.id),
    'lancamentos', coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', e.id, 'kind', e.kind, 'category', e.category, 'amount', e.amount,
          'date', e.date, 'description', e.description, 'player_id', e.player_id, 'source', e.source
        ) order by e.date desc, e.created_at desc, e.id desc
      ) filter (where to_char(e.date, 'YYYY-MM') = p_mes),
      '[]'::jsonb)
  )
  from public.finance_entries e
  where e.club_id = p_clube
  having exists (
    select 1 from public.players p
    where p.club_id = p_clube
      and p.auth_user_id = (auth.uid())::text
      and coalesce(p.data->>'pending', '') <> 'true'
      and coalesce(p.data->>'deleted', '') <> 'true'
      and coalesce(p.data->>'left_team', '') <> 'true'
  );
$$;

revoke all on function public.caixa_do_clube(uuid, text) from public, anon;
grant execute on function public.caixa_do_clube(uuid, text) to authenticated;
