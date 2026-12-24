// Telefone de jogador só chega ao administrador (24/12/2026).
//
// O cadastro inteiro mora em `players.data`, e o telefone aparece ali três
// vezes: `phone`, `login_phone` e `email` (o e-mail técnico é
// `<telefone>@harmonia.app`). Tirar só o `phone` deixaria o número nos outros
// dois. No servidor quem corta é a view `players_visiveis` (migration
// 20261224120000); esta função faz o mesmo corte no aparelho, e cobre o
// intervalo em que o app novo já está no ar e a migration ainda não.
//
// A linha cortada leva `contato_oculto: true`. Sem o carimbo, o guard do estado
// a trataria como cadastro quebrado — ele DESCARTA jogador sem telefone — e os
// colegas sumiriam da tela.
export const CAMPOS_DE_CONTATO = ['phone', 'login_phone', 'email', 'guardian_phone', 'guardian_name'];

export function temContatoOculto(player) {
  return player?.contato_oculto === true;
}

function semContato(player) {
  const copia = { ...player, contato_oculto: true };
  for (const campo of CAMPOS_DE_CONTATO) delete copia[campo];
  return copia;
}

// Admin vê todos; o jogador vê só o próprio contato. Sem achar quem está
// logado, corta de todos: na dúvida, não expõe.
export function ocultarContatos(players, authUserId) {
  const lista = Array.isArray(players) ? players : [];
  const uid = String(authUserId || '');
  const eu = uid ? lista.find((player) => String(player?.auth_user_id || '') === uid) : null;
  if (eu?.is_admin === true) return lista;
  return lista.map((player) => (eu && player === eu ? player : semContato(player)));
}
