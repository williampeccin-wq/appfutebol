-- Redefinir a senha de quem está em DOIS OU MAIS clubes (Convocados).
--
-- O admin de um clube não troca essa senha pelo app: ela abriria também o outro
-- clube (admin-reset-password responde multi_club_player). Quem troca é o William,
-- no SQL Editor do convocados-prod, depois de confirmar com a pessoa.
--
-- 1) Confira quem é, só com os números do telefone (DDD + número):
select u.id, u.email, u.last_sign_in_at, c.name as clube, p.data->>'name' as nome
  from auth.users u
  join public.players p on p.auth_user_id = u.id
  left join public.clubs c on c.id = p.club_id
 where u.email = 'TELEFONE' || '@harmonia.app';

-- 2) Troque TELEFONE e SENHA_PROVISORIA e rode. Não salve o arquivo com a senha.
--    Tem de responder "UPDATE 1". A pessoa troca depois em Perfil → Editar cadastro.
-- update auth.users
--    set encrypted_password = extensions.crypt('SENHA_PROVISORIA', extensions.gen_salt('bf')),
--        updated_at = now()
--  where email = 'TELEFONE' || '@harmonia.app';
