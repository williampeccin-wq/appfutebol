// Quem é o chamador DENTRO de um clube.
//
// Uma pessoa pode ter cadastro em vários clubes, com papel diferente em cada um
// (admin num, jogador no outro). Buscar só por `auth_user_id` com maybeSingle()
// falha com dois cadastros, e pegar o primeiro daria a permissão do clube errado.
//
// O app manda `club_id` no corpo. Ele só ESCOLHE entre os cadastros da própria
// pessoa: clube alheio não casa com nenhum e devolve player null. App antigo não
// manda; com um cadastro só não há dúvida, com mais de um é `club_required`.

/**
 * @param {any} admin client com service_role
 * @param {string} userId auth.uid() tirado do token, nunca do corpo
 * @param {unknown} clubId clube pedido pelo app
 * @param {string} colunas precisa incluir club_id (menos no banco sem a coluna)
 * @returns {Promise<{player: any, motivo: string, error: any}>}
 */
export async function cadastroNoClube(admin, userId, clubId, colunas) {
  const { data, error } = await admin.from('players').select(colunas).eq('auth_user_id', userId);
  if (error) return { player: null, motivo: 'lookup_failed', error };
  const linhas = data || [];
  const pedido = String(clubId || '').trim();
  if (pedido) {
    const player = linhas.find((l) => String(l.club_id || '') === pedido) || null;
    return { player, motivo: player ? '' : 'player_not_found', error: null };
  }
  if (linhas.length > 1) return { player: null, motivo: 'club_required', error: null };
  return { player: linhas[0] || null, motivo: linhas[0] ? '' : 'player_not_found', error: null };
}

/** A pessoa tem cadastro em algum clube que não seja este? */
export async function temOutroClube(admin, userId, clubId) {
  const { data, error } = await admin.from('players').select('club_id').eq('auth_user_id', userId);
  // Na dúvida, sim: o "não" libera trocar a senha de alguém.
  if (error) return true;
  return (data || []).some((l) => String(l.club_id || '') !== String(clubId || ''));
}
