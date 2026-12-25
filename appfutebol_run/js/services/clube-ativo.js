// Qual clube está aberto NESTE aparelho.
//
// Uma pessoa pode estar em vários clubes com a mesma conta, e o RLS deixa ler
// todos. Então toda leitura e toda chamada ao servidor precisa dizer de qual se
// trata: a resposta sai daqui.
//
// A escolha fica guardada por usuário (o aparelho pode ser emprestado) e é FIXADA
// na memória na primeira leitura: se outra aba trocar de clube, esta continua
// gravando no clube que está na tela. Trocar de clube recarrega o app
// (modules/clubes/clubes.service.js), o que zera de uma vez todos os caches.

const CHAVE = 'harmonia_clube_ativo';
let fixado = { uid: null, clubId: null };

function uidDaSessao() {
  try {
    return JSON.parse(localStorage.getItem('harmonia_auth_session') || 'null')?.user?.id || null;
  } catch (_) {
    return null;
  }
}

function lerEscolhas() {
  try {
    const lido = JSON.parse(localStorage.getItem(CHAVE) || '{}');
    return lido && typeof lido === 'object' ? lido : {};
  } catch (_) {
    return {};
  }
}

/** Clube aberto, ou null (deslogado, ou ainda não resolvido na primeira carga). */
export function clubeAtivo() {
  const uid = uidDaSessao();
  if (!uid) return null;
  if (fixado.uid !== uid || !fixado.clubId) fixado = { uid, clubId: lerEscolhas()[uid] || null };
  return fixado.clubId;
}

/** Guarda a escolha sem mexer no que está aberto: vale na próxima carga do app. */
export function escolherClube(clubId, uid = uidDaSessao()) {
  if (!uid) return;
  const escolhas = lerEscolhas();
  if (clubId) escolhas[uid] = String(clubId); else delete escolhas[uid];
  try { localStorage.setItem(CHAVE, JSON.stringify(escolhas)); } catch (_) { /* sem storage: volta ao primeiro clube */ }
}

/** O servidor confirmou que é este: abre e guarda. */
export function fixarClube(clubId) {
  const uid = uidDaSessao();
  if (!uid || !clubId) return;
  fixado = { uid, clubId: String(clubId) };
  if (lerEscolhas()[uid] !== String(clubId)) escolherClube(clubId, uid);
}

/** Campo que toda Edge Function recebe para saber em qual clube a pessoa está. */
export function comClube() {
  const clubId = clubeAtivo();
  return clubId ? { club_id: clubId } : {};
}

/** Filtro PostgREST para tabela ou view com a coluna club_id. '' se não há clube. */
export function filtroDoClube() {
  const clubId = clubeAtivo();
  return clubId ? `&club_id=eq.${encodeURIComponent(clubId)}` : '';
}

/** O aviso (push) de um clube abre o app nele: `./?clube=<id>`. */
export function aplicarClubeDaUrl() {
  try {
    const url = new URL(window.location.href);
    const clubId = url.searchParams.get('clube');
    if (!clubId) return;
    escolherClube(clubId); // clube alheio não passa: resolveClubKey confere
    url.searchParams.delete('clube');
    window.history.replaceState(null, '', url);
  } catch (_) { /* URL estranha: abre no último clube */ }
}
