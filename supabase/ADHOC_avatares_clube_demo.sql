-- Poe foto ficticia nos jogadores do clube de demonstracao (Nova Resenha FC) no
-- projeto convocados-prod. Complemento do ADHOC_anonimiza_clube_demo.sql, que
-- apaga as fotos reais: rode aquele antes, este depois.
--
-- As fotos moram no proprio app, em appfutebol_run/img/demo/jogador-01..37.jpg,
-- e so existem no ar depois do push para o main. 30 sao rostos gerados por IA
-- (thispersondoesnotexist.com, StyleGAN: nao sao pessoas reais) e 7 sao fotos
-- do Unsplash (licenca livre, uso comercial) de jogador de costas ou so as
-- pernas, sem rosto. As do Unsplash sao as de numero 03, 08, 13, 18, 23, 28 e 33.
--
-- Por que nao foto de banco com rosto: as capturas da ficha da Play Store sao
-- pagina publica e indexada, e rosto de banco (randomuser.me e afins) e gente real.
--
-- Como funciona: `data.photo_url` com URL https completa e exibida direto pelo
-- getPlayerPhoto (core/app.js), sem passar pelo bucket. Cada jogador recebe uma
-- foto pela ordem do id, entao rodar de novo da o mesmo resultado. A URL e do
-- mesmo dominio do app, o que a imagem da escalacao (lineup-image.js, canvas)
-- exige para exportar sem erro de CORS.
--
-- Preserva "Revisor Google" e "William Peccin", como o script de anonimizacao.
-- Para desfazer: rode de novo o ADHOC_anonimiza_clube_demo.sql (ele remove photo_url).
--
-- RODAR NO SQL EDITOR do projeto convocados-prod (nwsnakzttmvuyejbfzom).
-- NAO rodar no harmonia-fc.

do $$
declare
  v_clube uuid := 'e2af269c-20d0-4739-b7db-80ed93165192';  -- Nova Resenha FC
  v_mexidos int;
begin
  -- Sem isto o guard BEFORE UPDATE de `players` reverte a escrita em silencio
  -- (no SQL Editor nao ha JWT). `true` = escopo da transacao.
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform set_config('request.jwt.claim.role', 'service_role', true);

  with alvo as (
    select id, row_number() over (order by id) as n
      from public.players
     where club_id = v_clube
       and coalesce(data->>'name', '') not in ('Revisor Google', 'William Peccin')
  )
  update public.players p
     set data = (jsonb_set(coalesce(p.data, '{}'::jsonb), '{photo_url}', to_jsonb(
                   'https://convocados.app.br/img/demo/jogador-'
                   || lpad((((a.n - 1) % 37) + 1)::text, 2, '0') || '.jpg'))
                 - 'photoDataUrl'),
         updated_at = now()
    from alvo a
   where p.id = a.id;

  get diagnostics v_mexidos = row_count;
  raise notice 'jogadores com foto: %', v_mexidos;
end $$;

-- Conferencia: todo jogador do clube (menos as duas contas de trabalho) com foto.
select data->>'name' as nome, data->>'photo_url' as foto
  from public.players
 where club_id = 'e2af269c-20d0-4739-b7db-80ed93165192'
 order by 2 nulls first;
