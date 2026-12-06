-- Anonimiza o clube de demonstracao (Nova Resenha FC) no projeto convocados-prod.
--
-- Por que: o clube tem nome completo e foto de pessoas reais. O revisor do Google
-- loga com a credencial declarada (48900000001) e ve tudo isso, e as capturas da
-- ficha da Play Store sao pagina publica, indexada. Nenhuma dessas pessoas
-- concordou com isso.
--
-- O que faz: troca o nome de cada jogador por um ficticio, estavel (mesmo jogador
-- -> mesmo nome ficticio), e remove foto e telefone do jsonb `data`. Nao mexe em
-- login, senha, is_admin, presenca, pagamento nem em qualquer outro clube.
--
-- Preserva "Revisor Google" e "William Peccin" — sao contas de trabalho, nao gente
-- do clube real.
--
-- RODAR NO SQL EDITOR do projeto convocados-prod (nwsnakzttmvuyejbfzom).
-- NAO rodar no harmonia-fc.

do $$
declare
  v_clube uuid := 'e2af269c-20d0-4739-b7db-80ed93165192';  -- Nova Resenha FC
  v_mexidos int;
begin
  -- Sem isto o guard BEFORE UPDATE de `players` reverte a escrita em silencio:
  -- no SQL Editor nao ha JWT, entao auth.uid() e auth.role() vem nulos.
  -- `true` = escopo da transacao, nao suja a conexao do pool.
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform set_config('request.jwt.claim.role', 'service_role', true);

  with ficticios as (
    select n, nome from (values
      (1,'Rafael Andrade'),(2,'Bruno Teixeira'),(3,'Diego Nogueira'),(4,'Thiago Barros'),
      (5,'Murilo Pacheco'),(6,'Vinicius Rocha'),(7,'Gustavo Lemos'),(8,'Felipe Moraes'),
      (9,'Leandro Prado'),(10,'Rodrigo Vasques'),(11,'Marcelo Antunes'),(12,'Eduardo Farias'),
      (13,'Juliano Bastos'),(14,'Otavio Ramalho'),(15,'Henrique Vilela'),(16,'Samuel Cardoso'),
      (17,'Renato Quadros'),(18,'Fabio Marinho'),(19,'Alexandre Pires'),(20,'Caio Bitencourt'),
      (21,'Luciano Freitas'),(22,'Daniel Amorim'),(23,'Ricardo Portela'),(24,'Tiago Salgado'),
      (25,'Paulo Vergara'),(26,'Mateus Linhares'),(27,'Gabriel Fontes'),(28,'Anderson Reis'),
      (29,'Cesar Dantas'),(30,'Igor Brandao'),(31,'Everton Maciel'),(32,'Joao Rezende'),
      (33,'Lucas Peixoto'),(34,'Mauricio Galvao'),(35,'Nelson Arruda'),(36,'Osvaldo Tinoco'),
      (37,'Pedro Valente'),(38,'Sergio Mendonca'),(39,'Victor Hollanda'),(40,'Wagner Lustosa')
    ) as t(n, nome)
  ),
  alvo as (
    select id, row_number() over (order by id) as n
      from public.players
     where club_id = v_clube
       and coalesce(data->>'name', '') not in ('Revisor Google', 'William Peccin')
  )
  update public.players p
     set data = (jsonb_set(coalesce(p.data, '{}'::jsonb), '{name}', to_jsonb(f.nome))
                 - 'photo_url' - 'photoDataUrl' - 'guardian_name' - 'guardian_phone'),
         updated_at = now()
    from alvo a
    join ficticios f on f.n = ((a.n - 1) % 40) + 1
   where p.id = a.id;

  get diagnostics v_mexidos = row_count;
  raise notice 'jogadores anonimizados: %', v_mexidos;
end $$;

-- Conferencia: nao pode sobrar foto, e os nomes devem ser os ficticios.
select data->>'name' as nome,
       (data ? 'photo_url') or (data ? 'photoDataUrl') as tem_foto
  from public.players
 where club_id = 'e2af269c-20d0-4739-b7db-80ed93165192'
 order by 1;
