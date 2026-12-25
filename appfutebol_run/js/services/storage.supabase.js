import { SUPABASE_CONFIG } from '../config/supabase.config.js';
import { assertCriticalOperationAllowed } from './environment.guard.js';
import { validateAndRepairState } from '../domain/state.guard.js';
import { ocultarContatos, temContatoOculto } from '../domain/contato-privado.js';
import { clubeAtivo, filtroDoClube, fixarClube } from './clube-ativo.js';

let lastRemoteUpdatedAt = null;
// Baseline SEPARADO dos objetos compartilhados (game_state + app_meta).
// Não dá para reaproveitar o lastRemoteUpdatedAt na trava de concorrência: ele é
// o máximo entre QUATRO tabelas (players/presence/game/meta), enquanto a
// verificação de frescor lê só duas (game/meta). Bastava alguém confirmar
// presença para o baseline ficar mais novo que o valor comparado, a subtração
// dar negativo e a trava NUNCA disparar — foi assim que um cliente defasado
// sobrescreveu app_meta e apagou um resultado de campeonato já lançado no
// Harmonia (INCIDENTE 23/07). Baseline e comparação têm de medir a MESMA coisa.
let lastSharedUpdatedAt = null;
let lastSplitSnapshot = null;
let lastSplitFingerprint = '';
// De qual clube veio o lastSplitSnapshot. Sair e entrar com outra conta não
// recarrega a página: sem isto, os guards de "preservar o último estado bom"
// completariam o clube novo com dados do anterior, e um save os gravaria lá.
let lastSplitClub = null;
let gameStateHadVolatileDraw = false;

const SPLIT_TABLES = {
  players: 'players',
  game: 'game_state',
  presence: 'presence_confirmations',
  meta: 'app_meta',
};

function trimTrailingSlash(value) {
  return String(value || '').replace(/\/+$/, '');
}

function getConfig() {
  const runtimeConfig = window.HARMONIA_SUPABASE || {};
  return {
    ...SUPABASE_CONFIG,
    ...runtimeConfig,
  };
}

export function isSupabaseConfigured() {
  const config = getConfig();
  return !!(config.enabled && config.url && config.anonKey && config.stateTable && config.stateKey);
}

function baseUrl(config) {
  return trimTrailingSlash(config.url);
}

function tableUrl(config, table, query = '') {
  const suffix = query ? `?${query}` : '';
  return `${baseUrl(config)}/rest/v1/${encodeURIComponent(table)}${suffix}`;
}

function getAuthSession() {
  try {
    const raw = localStorage.getItem('harmonia_auth_session');
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (_error) {
    return null;
  }
}

function getAccessToken() {
  return getAuthSession()?.access_token || null;
}

function getCurrentAuthUserId() {
  return getAuthSession()?.user?.id || null;
}

// Multi-tenant: a key do blob (app_meta/game_state) é o club_id do usuário logado,
// não mais 'default'. Resolve uma vez por sessão (query leve) e cacheia. Sem sessão
// ou sem player row → cai no fallback config.stateKey ('default'), preservando o
// comportamento single-tenant durante a transição.
let clubKeyCache = { uid: null, key: null };
// Clubes da pessoa (id, nome, pendente), para o seletor. Preenchido na resolução.
let meusClubes = [];

export function getMeusClubes() {
  return clubKeyCache.uid === getCurrentAuthUserId() ? meusClubes : [];
}

async function resolveClubKey(config) {
  const uid = getCurrentAuthUserId();
  if (!uid) return config.stateKey || 'default';
  if (clubKeyCache.uid === uid && clubKeyCache.key) return clubKeyCache.key;
  const escolhido = clubeAtivo();
  try {
    const res = await requestJson(
      config,
      tableUrl(config, SPLIT_TABLES.players, `auth_user_id=eq.${encodeURIComponent(uid)}&select=club_id,pending:data->pending,deleted:data->deleted&order=club_id`),
      { method: 'GET' }
    );
    // Sem resposta, o clube da última vez: o RLS barra se ele não for mais da
    // pessoa. Não cacheia, para conferir na próxima.
    if (!res.ok && escolhido) return escolhido;
    const linhas = (Array.isArray(res.data) ? res.data : []).filter((l) => l?.club_id);
    // Clube em que a pessoa foi excluída, ou que ainda não a aprovou, só abre se
    // não houver outro.
    const vivas = linhas.filter((l) => l.deleted !== true);
    const aprovadas = vivas.filter((l) => l.pending !== true);
    const candidatas = aprovadas.length ? aprovadas : (vivas.length ? vivas : linhas);
    const cid = (candidatas.find((l) => l.club_id === escolhido) || candidatas[0])?.club_id;
    if (cid) {
      clubKeyCache = { uid, key: cid };
      meusClubes = vivas.map((l) => ({ id: l.club_id, name: '', pending: l.pending === true }));
      fixarClube(cid);
      return cid;
    }
  } catch (_error) {
    if (escolhido) return escolhido;
    // rede/leitura falhou — usa fallback, não cacheia
  }
  return config.stateKey || 'default';
}

// Versão síncrona p/ os caminhos de escrita: usa o cache já resolvido na carga.
// A carga sempre precede a gravação no ciclo do app, então o cache está quente.
function currentClubKey(config) {
  const uid = getCurrentAuthUserId();
  if (uid && clubKeyCache.uid === uid && clubKeyCache.key) return clubKeyCache.key;
  return config.stateKey || 'default';
}

// TRUE quando o blob deste usuário ainda é o single-tenant ('default'), ou
// seja, a instalação original — e não um clube criado no multi-tenant. Usado
// para decidir se o dataset histórico legado se aplica.
export function isLegacyBlobKey() {
  const config = getConfig();
  return currentClubKey(config) === (config.stateKey || 'default');
}

export function resetClubKeyCache() {
  clubKeyCache = { uid: null, key: null };
  meusClubes = [];
  clubInfoCache = { uid: null, info: null };
}

// Info do clube (nome / código de convite / plano) do usuário logado. Lida sob
// demanda e cacheada por sessão. NÃO entra no estado sincronizado (não é blob).
let clubInfoCache = { uid: null, info: null };

export function getClubInfo() {
  const uid = getCurrentAuthUserId();
  if (uid && clubInfoCache.uid === uid) return clubInfoCache.info;
  return null;
}

// club_id (uuid) do usuário logado, se já resolvido no cache. Usado por features
// que gravam em tabelas granulares por clube (ex.: livro-caixa). Retorna null se
// ainda não resolvido (a RLS rejeita club_id errado, então é seguro).
export function getCurrentClubId() {
  const uid = getCurrentAuthUserId();
  if (uid && clubKeyCache.uid === uid && clubKeyCache.key && clubKeyCache.key !== 'default') return clubKeyCache.key;
  return null;
}

async function loadClubInfo(config, clubKey) {
  const uid = getCurrentAuthUserId();
  if (!uid || !clubKey || clubKey === 'default') return;
  if (clubInfoCache.uid === uid && clubInfoCache.info) return;
  try {
    const res = await requestJson(
      config,
      tableUrl(config, 'clubs', 'select=id,name,invite_code,plan'),
      { method: 'GET' }
    );
    // A RLS devolve só os clubes da pessoa. Vêm todos: o seletor mostra os nomes.
    const clubes = Array.isArray(res.data) ? res.data : [];
    const row = clubes.find((c) => c.id === clubKey);
    if (row) clubInfoCache = { uid, info: { name: row.name, inviteCode: row.invite_code, plan: row.plan } };
    meusClubes = meusClubes
      .map((c) => ({ ...c, name: clubes.find((x) => x.id === c.id)?.name || c.name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    if (meusClubes.length > 1) window.dispatchEvent(new CustomEvent('harmonia:clubes'));
  } catch (_error) {
    // best-effort; a área admin só não mostra o código nesta carga
  }
}

function buildHeaders(config, prefer = null) {
  const accessToken = getAccessToken();

  const headers = {
    apikey: config.anonKey,
    'Content-Type': 'application/json',
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  if (prefer) {
    headers.Prefer = prefer;
  }

  return headers;
}

function isValidSplitState(state) {
  return !!(
    state &&
    typeof state === 'object' &&
    Array.isArray(state.players) &&
    state.game &&
    typeof state.game === 'object' &&
    Array.isArray(state.confirmations)
  );
}

function hasVolatileDrawFields(game) {
  if (!game || typeof game !== 'object') return false;

  return (
    Object.prototype.hasOwnProperty.call(game, 'sort_result') ||
    Object.prototype.hasOwnProperty.call(game, 'draw_history') ||
    (game.data && typeof game.data === 'object' && (
      Object.prototype.hasOwnProperty.call(game.data, 'sort_result') ||
      Object.prototype.hasOwnProperty.call(game.data, 'draw_history')
    ))
  );
}

function stripVolatileDrawFields(game) {
  if (!game || typeof game !== 'object') return game || null;

  const nextGame = cloneJson(game) || {};
  delete nextGame.sort_result;
  delete nextGame.draw_history;

  if (nextGame.data && typeof nextGame.data === 'object') {
    delete nextGame.data.sort_result;
    delete nextGame.data.draw_history;
  }

  return nextGame;
}

function mergeGameStateWithMetaGame(game, meta = {}) {
  const normalizedGame = normalizeGameForPresenceCutover(game);
  const games = Array.isArray(meta.games) ? meta.games : [];
  const activeGameId = String(meta.active_game_id || normalizedGame?.game_key || '').trim();

  const metaGame = games.find((item) => {
    const key = String(item?.game_key || item?.id || '').trim();
    return key && (key === activeGameId || key === String(normalizedGame?.game_key || '').trim());
  }) || games[0] || null;

  if (!metaGame) return normalizedGame;

  return normalizeGameForPresenceCutover({
    ...(normalizedGame || {}),
    ...metaGame,
    game_key: metaGame.game_key || metaGame.id || normalizedGame?.game_key,
  });
}

function normalizeDeletedPlayerIds(meta = {}) {
  return Array.isArray(meta.deleted_player_ids)
    ? [...new Set(meta.deleted_player_ids.map((id) => String(id)).filter(Boolean))]
    : [];
}

function normalizeDeletedPlayerPhones(meta = {}) {
  return Array.isArray(meta.deleted_player_phones)
    ? [...new Set(meta.deleted_player_phones.map((phone) => String(phone || '').replace(/\D/g, '')).filter(Boolean))]
    : [];
}

function isDeletedPlayerRecord(player, deletedIds, deletedPhones) {
  if (!player) return false;
  const playerId = String(player.id || '');
  const phone = String(player.phone || '').replace(/\D/g, '');
  const logicallyInactive = player.active === false || player.deleted === true || !!player.deleted_at;
  return logicallyInactive || deletedIds.includes(playerId) || (phone && deletedPhones.includes(phone));
}

export function isLeftTeamPlayerRecord(player) {
  return player?.left_team === true;
}

// Predicados de "tem conteúdo" dos campos CRÍTICOS do meta. Usados pelas travas
// anti-apagão (load E save): nenhum desses campos deve ir de preenchido→vazio por
// estado degradado (leitura falha/parcial/sessão expirada). O composeState
// fabrica default (0/''/null) quando o meta vem incompleto; sem a trava, um save
// posterior grava o vazio por cima do bom. Ver INCIDENTE 02/07 (carne + settings
// + sorteios perdidos no MESMO evento). `games` fica DE FORA de propósito: tem
// fallback pro jogo ativo no composeState e pode legitimamente esvaziar via
// "Excluir jogo"; guardá-lo brigaria com essa ação.
const META_FIELD_HAS_CONTENT = {
  carne:        (v) => Array.isArray(v) && v.length > 0,
  championship: (v) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0,
  settings:     (v) => !!v && (
    Number(v?.mens_amount) > 0
    || String(v?.mens_beneficiary || '') !== ''
    || Number(v?.ratings_perf_window_hours) > 0
  ),
};

function composeState({ players = [], game = null, confirmations = [], meta = {} }) {
  const games = Array.isArray(meta.games) ? meta.games : (game ? [normalizeGameForPresenceCutover(game)] : []);
  const activeGame = mergeGameStateWithMetaGame(game, { ...meta, games });
  const deletedPlayerIds = normalizeDeletedPlayerIds(meta);
  const deletedPlayerPhones = normalizeDeletedPlayerPhones(meta);
  const visiblePlayers = Array.isArray(players)
    ? players.filter((player) => !isDeletedPlayerRecord(player, deletedPlayerIds, deletedPlayerPhones))
    : [];
  const visiblePlayerIds = new Set(visiblePlayers.map((player) => String(player.id)));
  const visibleConfirmations = Array.isArray(confirmations)
    ? confirmations.filter((entry) => visiblePlayerIds.has(String(entry?.player_id)))
    : [];
  const visibleCarne = Array.isArray(meta.carne)
    ? meta.carne.filter((entry) => {
        // O rodízio recorrente (carne_rotation) NÃO tem player_id — guarda `pairs`.
        // Mantemos sempre; a limpeza de jogadores removidos das duplas é feita no
        // sanitizeCarne (state.guard). Sem isto, o filtro abaixo o descartava na
        // leitura do servidor e o rodízio "voltava" ao seed a cada reload/sync.
        if (entry?.type === 'carne_rotation') return true;
        if (entry?.type === 'carne_schedule') {
          return visiblePlayerIds.has(String(entry.player1_id)) && visiblePlayerIds.has(String(entry.player2_id));
        }
        return visiblePlayerIds.has(String(entry?.player_id));
      })
    : [];

  return {
    session: { playerId: null },
    players: visiblePlayers,
    game: activeGame,
    confirmations: visibleConfirmations,
    championship: meta.championship || null,
    games,
    active_game_id: meta.active_game_id || activeGame?.game_key || game?.game_key || null,
    profile: meta.profile || null,
    carne: visibleCarne,
    notifications: Array.isArray(meta.notifications) ? meta.notifications : [],
    // Configuração global do clube. Migração: se ainda não existir em meta,
    // herda o vencimento do jogo ativo (valor legado por-jogo).
    settings: {
      mens_expire_date: String(meta.settings?.mens_expire_date || activeGame?.mens_expire_date || '').slice(0, 10),
      mens_enforcement_mode: String(meta.settings?.mens_enforcement_mode || 'none'),
      // Carimbo 'AAAA-MM' do último mês já processado pela virada automática da
      // mensalidade (rules.engine/reconcileMensalidadeMonthTurn). Sem ele aqui E
      // no splitState, o carimbo se perderia a cada sync e a virada nunca sairia
      // do estado "armando" — mesma falha silenciosa do `uniforms` (30/07).
      mens_last_reset_month: String(meta.settings?.mens_last_reset_month || '').slice(0, 7),
      ratings_perf_window_hours: Number(meta.settings?.ratings_perf_window_hours) || 0,
      // Notas da rodada (modules/notas): 'completo' | 'so_minha' | 'desligado'.
      // Ausente = 'completo'; a normalização fica com modoNotasDaRodada.
      ratings_reveal_mode: String(meta.settings?.ratings_reveal_mode || ''),
      mens_amount: Number(meta.settings?.mens_amount) || 0,
      mens_beneficiary: String(meta.settings?.mens_beneficiary || ''),
      notifications: (meta.settings?.notifications && typeof meta.settings.notifications === 'object') ? meta.settings.notifications : {},
      // Biblioteca de uniformes do clube (photo = URL do Storage, não base64).
      uniforms: Array.isArray(meta.settings?.uniforms) ? meta.settings.uniforms : [],
      goalkeepers_pay: meta.settings?.goalkeepers_pay === true,
      // Preferência na fila para quem está em dia (rules.engine e o cron
      // auto-open-games leem). Fora deste whitelist e do splitState, a chave
      // sumia no primeiro sync e o servidor nunca a via ligada (v1.210.0).
      fila_prioriza_em_dia: meta.settings?.fila_prioriza_em_dia === true,
    },
    deleted_player_ids: deletedPlayerIds,
    deleted_player_phones: deletedPlayerPhones,
    ui: {
      currentTab: 'home',
      authMode: 'login',
      authMessage: null,
    },
  };
}

function splitState(state) {
  const normalizedGame = normalizeGameForPresenceCutover(state.game || null);

  return {
    players: Array.isArray(state.players) ? state.players : [],
    // Fonte única do sorteio: app_meta.data.games[].
    // game_state guarda apenas configuração do jogo atual/presença.
    game: stripVolatileDrawFields(normalizedGame),
    confirmations: Array.isArray(state.confirmations) ? state.confirmations : [],
    meta: {
      championship: state.championship || null,
      games: Array.isArray(state.games) ? state.games : [],
      active_game_id: state.active_game_id || normalizedGame?.game_key || null,
      profile: state.profile || null,
      carne: Array.isArray(state.carne) ? state.carne : [],
      notifications: Array.isArray(state.notifications) ? state.notifications : [],
      settings: {
        mens_expire_date: String(state.settings?.mens_expire_date || '').slice(0, 10),
        mens_enforcement_mode: String(state.settings?.mens_enforcement_mode || 'none'),
        mens_last_reset_month: String(state.settings?.mens_last_reset_month || '').slice(0, 7),
        ratings_perf_window_hours: Number(state.settings?.ratings_perf_window_hours) || 0,
        ratings_reveal_mode: String(state.settings?.ratings_reveal_mode || ''),
        mens_amount: Number(state.settings?.mens_amount) || 0,
        mens_beneficiary: String(state.settings?.mens_beneficiary || ''),
        notifications: (state.settings?.notifications && typeof state.settings.notifications === 'object') ? state.settings.notifications : {},
        // Biblioteca de uniformes do clube (photo = URL do Storage, não base64).
        uniforms: Array.isArray(state.settings?.uniforms) ? state.settings.uniforms : [],
        goalkeepers_pay: state.settings?.goalkeepers_pay === true,
        fila_prioriza_em_dia: state.settings?.fila_prioriza_em_dia === true,
      },
      deleted_player_ids: Array.isArray(state.deleted_player_ids) ? state.deleted_player_ids.map((id) => String(id)) : [],
      deleted_player_phones: Array.isArray(state.deleted_player_phones) ? state.deleted_player_phones.map((phone) => String(phone)) : [],
    },
  };
}

function cloneJson(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function stableStringify(value) {
  return JSON.stringify(value ?? null);
}

// Como o stableStringify, mas indiferente à ordem das chaves dos objetos: o
// merge parte da linha do servidor, então a mesma informação volta com as
// chaves em outra ordem e não pode contar como "mudou".
function canonicalStringify(value) {
  return JSON.stringify(value ?? null, (_key, v) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    return Object.keys(v).sort().reduce((out, k) => { out[k] = v[k]; return out; }, {});
  });
}

// Maior timestamp de uma lista, ignorando nulos. Compara por valor numérico e
// não por texto: o Postgres omite dígitos à direita nos milissegundos
// (".5+00" vs ".559+00"), e aí a ordem lexicográfica mente.
function maxTimestamp(values) {
  let best = null;
  let bestMs = -Infinity;
  for (const value of (values || [])) {
    if (!value) continue;
    const ms = new Date(value).getTime();
    if (!Number.isFinite(ms) || ms <= bestMs) continue;
    bestMs = ms;
    best = value;
  }
  return best;
}

function snapshotFingerprint(parts) {
  return stableStringify({
    players: parts.players,
    game: parts.game,
    confirmations: parts.confirmations,
    meta: parts.meta,
  });
}

function indexBy(items, keyGetter) {
  const map = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const key = keyGetter(item);
    if (key) map.set(String(key), item);
  }
  return map;
}

function buildGameKeyFromGame(game) {
  const date = String(game?.game_date || '').trim();
  const time = String(game?.game_time || '').trim();

  if (!date) return 'default';

  const safeDate = date.replace(/[^0-9-]/g, '');
  const safeTime = time.replace(/[^0-9]/g, '') || '0000';

  return `game_${safeDate}_${safeTime}`;
}

function getActiveGameKey(game) {
  const explicit = String(game?.game_key || '').trim();
  return explicit || buildGameKeyFromGame(game);
}

function normalizeConfirmationGameKey(confirmation, fallbackGameKey) {
  return String(confirmation?.game_key || fallbackGameKey || 'default');
}

function normalizeGameForPresenceCutover(game) {
  if (!game || typeof game !== 'object') return game || null;

  const nextGame = cloneJson(game) || {};

  delete nextGame.confirmedPlayers;
  delete nextGame.confirmed_players;
  delete nextGame.confirmations;

  if (nextGame.data && typeof nextGame.data === 'object') {
    delete nextGame.data.confirmedPlayers;
    delete nextGame.data.confirmed_players;
    delete nextGame.data.confirmations;
  }

  nextGame.game_key = getActiveGameKey(nextGame);

  return nextGame;
}

function confirmationFromPresenceRow(row) {
  if (!row || typeof row !== 'object') return null;

  const data = row.data && typeof row.data === 'object' ? row.data : {};
  const rowStatus = String(row.status || '').toLowerCase();
  const dataStatus = String(data.status || '').toLowerCase();
  const status = (dataStatus === 'waitlist' || dataStatus === 'waitlisted') ? dataStatus : (rowStatus || dataStatus);
  const confirmed = status ? status === 'confirmed' : data.confirmed === true;
  const timestamp = data.waitlisted_at || data.timestamp || row.confirmed_at || row.cancelled_at || row.updated_at || null;

  return {
    ...data,
    game_key: row.game_key || data.game_key || 'default',
    player_id: row.player_id || data.player_id,
    confirmed,
    status: status || (confirmed ? 'confirmed' : 'cancelled'),
    timestamp,
    confirmed_at: row.confirmed_at || data.confirmed_at || null,
    cancelled_at: row.cancelled_at || data.cancelled_at || null,
    waitlisted_at: data.waitlisted_at || null,
    waitlist_position: data.waitlist_position || null,
    removed_by_admin: row.removed_by_admin === true || data.removed_by_admin === true,
    source: 'presence_confirmations',
  };
}

function presencePayloadFromConfirmation(confirmation, now, gameKey = 'default') {
  const confirmed = confirmation?.confirmed === true;
  const removedByAdmin = confirmation?.removed_by_admin === true;
  const requestedStatus = String(confirmation?.status || '').toLowerCase();
  const isWaitlist = !confirmed && (requestedStatus === 'waitlist' || requestedStatus === 'waitlisted');
  const status = confirmed ? 'confirmed' : (removedByAdmin ? 'removed' : (isWaitlist ? 'waitlist' : 'cancelled'));
  const timestamp = confirmation?.timestamp || confirmation?.waitlisted_at || now;
  const actorAuthUserId = getCurrentAuthUserId();
  const normalizedGameKey = normalizeConfirmationGameKey(confirmation, gameKey);

  const normalizedPayload = {
    player_id: String(confirmation.player_id),
    game_key: normalizedGameKey,
    confirmed,
    status,
    timestamp,
    confirmed_at: confirmed ? timestamp : null,
    cancelled_at: (!confirmed && !removedByAdmin && !isWaitlist) ? timestamp : null,
    waitlisted_at: isWaitlist ? (confirmation?.waitlisted_at || timestamp) : null,
    waitlist_position: isWaitlist ? (confirmation?.waitlist_position || null) : null,
    removed_by_admin: removedByAdmin,
    // Presença automática (domain/presenca-automatica.js): entrou ao abrir o
    // jogo, sem a pessoa tocar em nada. Só existe enquanto estiver confirmado
    // ou na fila por esse caminho.
    ...(confirmation?.auto === true && (confirmed || isWaitlist) ? { auto: true } : {}),
    source: 'presence_confirmations_app_write',
    actor_auth_user_id: actorAuthUserId,
  };

  return {
    game_key: normalizedGameKey,
    player_id: String(confirmation.player_id),
    status: status === 'waitlist' ? 'cancelled' : status,
    confirmed_at: normalizedPayload.confirmed_at,
    cancelled_at: normalizedPayload.cancelled_at,
    removed_by_admin: removedByAdmin,
    created_by_auth_user_id: actorAuthUserId,
    data: normalizedPayload,
    updated_at: now,
  };
}

// INCIDENTE 18/08: a posição que o jogador tinha trocado no próprio perfil
// (meia -> zagueiro) VOLTOU sozinha no dia seguinte. O baseline do diff era o
// estado CRU do servidor, enquanto o estado a gravar já tinha passado pelo
// validateAndRepairState (telefone com máscara -> dígitos, password_hash
// residual removido, dedupe). O diff acusava mudança FANTASMA em linhas que o
// usuário nunca tocou e a sessão de ADMIN as regravava com a cópia LOCAL — que
// pode estar mais velha que o servidor. Como `players` não tem trava de
// concorrência (o rebase cobre só game_state/app_meta) e a linha é gravada como
// blob inteiro, quem grava por último apaga a edição do outro.
//
// O baseline passa pelo MESMO reparo do estado a gravar: assim artefato de
// reparo nunca conta como edição do usuário. Custo consciente: a auto-cura do
// dado cru (normalizar telefone alheio de carona num save qualquer) deixa de
// acontecer — o que se ganha é não desfazer edição de ninguém. Edição de
// verdade, inclusive a do admin na linha de outro jogador, segue no diff.
function rememberSplitSnapshot(state, updatedAt = null) {
  rememberSplitParts(splitState(validateAndRepairState(state).state), updatedAt);
}

// Mesmo efeito, mas a partir das `parts` já prontas — usado depois de um rebase,
// quando o que foi gravado difere do estado que a UI tinha em mãos.
function rememberSplitParts(parts, updatedAt = null) {
  lastSplitSnapshot = cloneJson(parts);
  lastSplitFingerprint = snapshotFingerprint(parts);
  lastRemoteUpdatedAt = updatedAt || lastRemoteUpdatedAt;
}

// Uma conexão PENDURADA (transição Wi-Fi→4G faz isso, sem RST) segurava o fetch
// por dezenas de segundos ou minutos. Como `pendingRemoteWrites` só zera no
// `finally` da escrita, e o poll de sync retorna cedo enquanto há escrita
// pendente, o app inteiro parava de receber confirmações — justo na noite do
// jogo. Timeout explícito transforma "pendurado" em erro tratável.
const REQUEST_TIMEOUT_MS = 20000;

async function fetchWithTimeout(url, init) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Timeout/rede caem no MESMO formato dos demais erros ({ok:false,...}) para que
// os chamadores não precisem de try/catch extra.
function failedRequest(error) {
  const timedOut = error && error.name === 'AbortError';
  return {
    ok: false,
    status: 0,
    body: timedOut ? 'request_timeout' : String((error && error.message) || error),
    data: null,
  };
}

async function requestJson(config, url, options = {}) {
  let response;
  try {
    response = await fetchWithTimeout(url, {
      ...options,
      headers: {
        ...buildHeaders(config, options.prefer || null),
        ...(options.headers || {}),
      },
    });
  } catch (error) {
    return failedRequest(error);
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    return {
      ok: false,
      status: response.status,
      body,
      data: null,
    };
  }

  const data = await response.json().catch(() => null);
  return {
    ok: true,
    status: response.status,
    body: '',
    data,
  };
}

async function requestNoContent(config, url, options = {}) {
  let response;
  try {
    response = await fetchWithTimeout(url, {
      ...options,
      headers: {
        ...buildHeaders(config, options.prefer || null),
        ...(options.headers || {}),
      },
    });
  } catch (error) {
    const failed = failedRequest(error);
    return { ok: false, status: failed.status, body: failed.body };
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    return {
      ok: false,
      status: response.status,
      body,
    };
  }

  return {
    ok: true,
    status: response.status,
    body: '',
  };
}

// Leitura do clube inteiro: sai da view, que só entrega telefone ao admin. A
// tabela, para jogador comum, responde apenas a própria linha. Enquanto a
// migration 20261224120000 não estiver no banco a view dá 404 e a leitura volta
// para a tabela. NÃO guardar esse 404: com o app aberto na hora em que a
// migration entra, a lista encolheria para uma pessoa só.
async function requestPlayersDoClube(config, busca) {
  const query = `${busca}${filtroDoClube()}`;
  const daView = await requestJson(config, tableUrl(config, 'players_visiveis', query), { method: 'GET' });
  if (daView.ok || daView.status !== 404) return daView;
  return requestJson(config, tableUrl(config, SPLIT_TABLES.players, query), { method: 'GET' });
}

async function loadSplitState(config) {
  const clubKey = await resolveClubKey(config);
  // Info do clube (código de convite p/ a área admin) — fire-and-forget, não
  // atrasa a carga do estado; o cache fica quente antes do admin abrir o Config.
  loadClubInfo(config, clubKey);
  const [playersResult, gameResult, metaResult] = await Promise.all([
    requestPlayersDoClube(config, 'select=id,auth_user_id,is_admin,data,updated_at&order=data->>name.asc'),
    requestJson(config, tableUrl(config, SPLIT_TABLES.game, `key=eq.${encodeURIComponent(clubKey)}&select=key,data,updated_at&limit=1`), { method: 'GET' }),
    requestJson(config, tableUrl(config, SPLIT_TABLES.meta, `key=eq.${encodeURIComponent(clubKey)}&select=key,data,updated_at&limit=1`), { method: 'GET' }),
  ]);

  if (!playersResult.ok || !gameResult.ok || !metaResult.ok) {
    const failed = [playersResult, gameResult, metaResult].find((result) => !result.ok);
    return {
      ok: false,
      state: null,
      updatedAt: null,
      status: failed?.status || null,
      reason: 'single_source_tables_unavailable',
    };
  }

  const players = ocultarContatos(Array.isArray(playersResult.data)
    ? playersResult.data
        .map((row) => ({
          ...(row.data || {}),
          id: row.id || row.data?.id,
          auth_user_id: row.auth_user_id || row.data?.auth_user_id || null,
          is_admin: row.is_admin === true,
        }))
        .filter((player) => player.id)
    : [], getCurrentAuthUserId());

  const gameRow = Array.isArray(gameResult.data) ? gameResult.data[0] : null;
  const rawGameData = gameRow?.data || null;
  gameStateHadVolatileDraw = hasVolatileDrawFields(rawGameData);
  const normalizedGame = normalizeGameForPresenceCutover(stripVolatileDrawFields(rawGameData));
  const activeGameKey = getActiveGameKey(normalizedGame);

  if (lastSplitClub && lastSplitClub !== clubKey) {
    lastSplitSnapshot = null;
    lastSplitFingerprint = '';
  }

  const presenceResult = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.presence, `game_key=eq.${encodeURIComponent(activeGameKey)}&select=game_key,player_id,status,confirmed_at,cancelled_at,removed_by_admin,data,updated_at${filtroDoClube()}`),
    { method: 'GET' }
  );

  if (!presenceResult.ok) {
    return {
      ok: false,
      state: null,
      updatedAt: null,
      status: presenceResult.status || null,
      reason: 'single_source_presence_unavailable',
    };
  }

  const confirmations = Array.isArray(presenceResult.data)
    ? presenceResult.data.map(confirmationFromPresenceRow).filter((entry) => entry?.player_id)
    : [];

  const metaRow = Array.isArray(metaResult.data) ? metaResult.data[0] : null;

  // Guard anti-degradação: num clube populado a linha app_meta 'default' SEMPRE
  // existe (carne, campeonato, settings, games). Se a leitura voltou OK mas sem
  // meta (linha ausente/filtrada por sessão degradada) enquanto HÁ jogadores,
  // NÃO componha um estado com esses campos vazios — persistido por um save
  // seguinte, isso apagaria os dados bons. Trata como leitura indisponível.
  if (!metaRow && players.length) {
    return {
      ok: false,
      state: null,
      updatedAt: null,
      reason: 'single_source_meta_missing_for_populated_club',
    };
  }

  const state = composeState({
    players,
    game: normalizedGame,
    confirmations,
    meta: metaRow?.data || {},
  });

  // Guard anti-perda do rodízio da carne (trava de carregamento): o carne_rotation
  // mora no MESMO blob volátil (app_meta.data) dos jogos; uma gravação defasada
  // ligada ao jogo já zerou o rodízio no servidor. Se a leitura veio SEM rodízio
  // mas o último estado conhecido TINHA um, preserva o anterior em vez de aceitar
  // a perda. Auto-cura: o rodízio preservado é regravado no próximo save.
  const hasRotation = (carne) => Array.isArray(carne) && carne.some((e) => e?.type === 'carne_rotation');
  const prevCarne = lastSplitSnapshot?.meta?.carne;
  if (!hasRotation(state.carne) && hasRotation(prevCarne)) {
    const preservedRotation = prevCarne.filter((e) => e?.type === 'carne_rotation');
    const freshOthers = Array.isArray(state.carne) ? state.carne.filter((e) => e?.type !== 'carne_rotation') : [];
    state.carne = [...preservedRotation, ...freshOthers];
    console.warn('[storage.supabase] rodízio da carne ausente na leitura — preservado do último estado conhecido (auto-cura).');
  }

  // Guard anti-perda GENERALIZADO (settings + championship): mesma classe da
  // carne — o composeState fabrica default quando o meta vem ausente/parcial na
  // leitura. Se a leitura veio "vazia" num campo que o último estado conhecido
  // tinha preenchido, preserva o bom (auto-cura no próximo save). A carne tem
  // guarda própria acima (preserva só o carne_rotation, mantém schedule fresco).
  const prevMetaLoad = lastSplitSnapshot?.meta || {};
  for (const field of ['settings', 'championship']) {
    const hasContent = META_FIELD_HAS_CONTENT[field];
    if (!hasContent(state[field]) && hasContent(prevMetaLoad[field])) {
      state[field] = field === 'settings'
        ? { ...state[field], ...prevMetaLoad[field] }
        : prevMetaLoad[field];
      console.warn(`[storage.supabase] ${field} ausente/vazio na leitura — preservado do último estado conhecido (auto-cura).`);
    }
  }

  const updatedValues = [
    ...(Array.isArray(playersResult.data) ? playersResult.data.map((row) => row.updated_at) : []),
    ...(Array.isArray(presenceResult.data) ? presenceResult.data.map((row) => row.updated_at) : []),
    gameRow?.updated_at,
    metaRow?.updated_at,
  ].filter(Boolean).sort();

  lastRemoteUpdatedAt = updatedValues.length ? updatedValues[updatedValues.length - 1] : null;

  // Baseline da trava de concorrência: SÓ game_state + app_meta, as duas linhas
  // únicas gravadas "inteiras" e, por isso, as únicas sujeitas a sobrescrita
  // cega. Tem de espelhar exatamente o que o fetchSharedUpdatedAt lê.
  lastSharedUpdatedAt = maxTimestamp([gameRow?.updated_at, metaRow?.updated_at]);

  if (!isValidSplitState(state)) {
    return {
      ok: false,
      state,
      updatedAt: lastRemoteUpdatedAt,
      reason: 'single_source_state_empty_or_invalid',
    };
  }

  rememberSplitSnapshot(state, lastRemoteUpdatedAt);
  lastSplitClub = clubKey;

  return {
    ok: true,
    state,
    updatedAt: lastRemoteUpdatedAt,
    reason: 'presence_single_source_loaded_by_game_key',
    mode: 'presence-single-source-game-key',
  };
}

async function upsertRow(config, table, payload, onConflict = null) {
  const query = onConflict ? `on_conflict=${encodeURIComponent(onConflict)}` : '';
  return await requestJson(config, tableUrl(config, table, query), {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=representation',
    body: JSON.stringify(payload),
  });
}

async function upsertPresenceConfirmation(config, confirmation, now, gameKey) {
  const payload = presencePayloadFromConfirmation(confirmation, now, gameKey);

  // Carimba club_id para a RLS RESTRICTIVE tenant_isolation_presence
  // (with_check: club_id = ANY(current_club_ids())). SEM isto, o INSERT cai no
  // DEFAULT do schema (clube legado), current_club_ids() do usuário não inclui
  // esse clube e o servidor rejeita com 403 — presença não salva em NENHUM clube
  // novo (só no clube legado o default batia). É o MESMO fix já aplicado a
  // players em buildGranularOperations (INCIDENTE 26/07); presence_confirmations
  // tinha ficado de fora. Só no multi-tenant (key != 'default'); no single-tenant
  // a coluna não é carimbada.
  const clubKeyParaRls = currentClubKey(config);
  if (clubKeyParaRls && clubKeyParaRls !== (config.stateKey || 'default')) {
    payload.club_id = clubKeyParaRls;
  }

  const result = await upsertRow(config, SPLIT_TABLES.presence, payload, 'game_key,player_id');

  if (!result.ok) {
    console.warn('[presence] Falha ao gravar em presence_confirmations:', result.status, result.body);
  }

  return result;
}

async function deleteRow(config, table, column, value) {
  return await requestNoContent(config, tableUrl(config, table, `${column}=eq.${encodeURIComponent(String(value))}`), {
    method: 'DELETE',
  });
}

// Quem está gravando e o que o SERVIDOR aceita dele. Um jogador comum só pode
// escrever a PRÓPRIA linha de players (trigger harmonia_guard_player_update:
// `player_update_not_allowed` para linha de outro) e a PRÓPRIA presença
// (policy harmonia_presence_*_admin_or_self). app_meta/game_state são
// admin-only (app_meta_write_admin / game_state_write_admin).
//
// Sem sessão ou sem achar o próprio player, NÃO restringe nada — mantém o
// comportamento anterior em vez de arriscar engolir gravação legítima.
function writerScope(nextParts) {
  const uid = getCurrentAuthUserId();
  if (!uid) return { restricted: false, playerId: null };
  const me = (nextParts?.players || []).find((player) => String(player?.auth_user_id || '') === String(uid));
  if (!me) return { restricted: false, playerId: null };
  return { restricted: me.is_admin !== true, playerId: String(me.id) };
}

function buildGranularOperations(config, previousParts, nextParts, now) {
  // club_id do clube atual para carimbar nas gravações de player. SEM isto, o
  // upsert cai no DEFAULT do schema (o clube legado) e a RLS rejeita com 403 —
  // a linha proposta no INSERT precisa ter um club_id que o admin enxergue.
  // Só no multi-tenant: no single-tenant (key='default') a coluna não existe.
  // INCIDENTE 26/07: admin de clube novo não conseguia gravar NENHUM jogador
  // (aprovar cadastro, editar, adicionar) — bloqueador de fundação do onboarding.
  const clubKeyParaRls = currentClubKey(config);
  const clubIdField = (clubKeyParaRls && clubKeyParaRls !== (config.stateKey || 'default'))
    ? { club_id: clubKeyParaRls }
    : {};
  // INCIDENTE 17/08: o toast vermelho "Não consegui salvar no servidor" pipocava
  // para os TESTADORES (perfil Jogador) logo depois de confirmar presença — e a
  // presença tinha sido salva. Motivo: o baseline `lastSplitSnapshot` guarda o
  // estado CRU do servidor, enquanto o app roda validateAndRepairState por cima
  // (normaliza telefone com máscara, remove password_hash residual, dedupe...).
  // O diff acusava mudança em jogadores que o usuário nunca tocou e o cliente
  // tentava regravar a linha DELES. Para o admin passa; para o jogador o
  // servidor recusa, a operação em lote falha e o app culpa a internet.
  // Aqui não se propõe mais gravação que o servidor sempre recusaria — quem
  // cura o dado cru é a sessão de admin, que tem permissão para isso.
  const scope = writerScope(nextParts);
  const skipped = [];
  const operations = [];
  const previousPlayers = indexBy(previousParts?.players || [], (player) => player.id);
  const nextPlayers = indexBy(nextParts.players, (player) => player.id);

  const previousGameKey = getActiveGameKey(previousParts?.game || null);
  const nextGameKey = getActiveGameKey(nextParts.game || null);

  // Chave composta: cada confirmação pertence ao par (game_key, player_id),
  // que é exatamente a chave única da tabela presence_confirmations.
  const confKey = (entry) => `${String((entry && entry.game_key) || '')}|${String((entry && entry.player_id) || '')}`;
  const previousConfirmations = indexBy(previousParts?.confirmations || [], confKey);
  const nextConfirmations = indexBy(nextParts.confirmations, confKey);

  for (const [id, player] of nextPlayers.entries()) {
    if (stableStringify(previousPlayers.get(id)) !== stableStringify(player)) {
      if (scope.restricted && String(id) !== scope.playerId) {
        skipped.push(`player:${id}`);
        continue;
      }
      // Linha que chegou sem telefone nunca volta ao servidor: gravá-la
      // apagaria o contato (e o login) da pessoa.
      if (temContatoOculto(player)) {
        skipped.push(`player_contato_oculto:${id}`);
        continue;
      }
      const authUserId = player.auth_user_id || null;
      const isAdmin = player.is_admin === true;
      operations.push({
        type: 'upsert_player',
        run: () => upsertRow(config, SPLIT_TABLES.players, {
          id,
          auth_user_id: authUserId,
          is_admin: isAdmin,
          ...clubIdField,
          data: {
            ...player,
            id,
            auth_user_id: authUserId,
            is_admin: isAdmin,
          },
          updated_at: now,
        }),
      });
    }
  }

  // HOTFIX v1.70.14
  // Nunca deletar players automaticamente por diff de snapshot.
  // Exclusão de jogador deve ser ação explícita.
  const explicitDeletedPlayerIds = new Set(
    (Array.isArray(nextParts.meta?.deleted_player_ids) ? nextParts.meta.deleted_player_ids : [])
      .map((playerId) => String(playerId))
      .filter(Boolean)
  );

  // v1.70.20: exclusão de jogador é lógica.
  // Não deletar public.players aqui. O tombstone em app_meta é a fonte de verdade
  // para ocultar o jogador sem destruir histórico de campeonato/carne/presença.

  // v1.70.41: CADA confirmação é gravada sob a SUA própria game_key.
  // Antes, o save re-carimbava todas com a chave do jogo ativo (e reescrevia
  // tudo quando o jogo ativo mudava), fazendo confirmações de um jogo
  // "vazarem" para o jogo seguinte. Agora a chave é preservada; só caímos
  // no jogo ativo quando a confirmação é nova e ainda não tem chave.
  for (const [key, confirmation] of nextConfirmations.entries()) {
    const ownGameKey = String(confirmation?.game_key || '') || nextGameKey;
    const normalizedConfirmation = {
      ...confirmation,
      game_key: ownGameKey,
    };

    if (stableStringify(previousConfirmations.get(key)) !== stableStringify(normalizedConfirmation)) {
      if (scope.restricted && String(normalizedConfirmation.player_id) !== scope.playerId) {
        skipped.push(`presence:${key}`);
        continue;
      }
      operations.push({
        type: 'upsert_presence_confirmation',
        // O player_id viaja junto porque a recusa do servidor (trigger de
        // lotação) precisa dizer DE QUEM é a confirmação que não entrou —
        // sem isso o app só sabe que "algo" foi recusado.
        playerId: String(normalizedConfirmation.player_id || ''),
        // Confirmação ocupa vaga: só vai ao servidor depois de quem libera vaga
        // (ver runSaveOperations). Mesmo critério do status gravado em
        // presencePayloadFromConfirmation.
        ocupaVaga: normalizedConfirmation.confirmed === true,
        run: () => upsertPresenceConfirmation(config, normalizedConfirmation, now, ownGameKey),
      });
    }
  }

  // HOTFIX v1.70.14
  // Nunca deletar confirmações automaticamente por diff de snapshot.
  // Remoções devem ocorrer por fluxo explícito do domínio.
  for (const [, confirmation] of previousConfirmations.entries()) {
    const key = confKey(confirmation);
    const entryGameKey = String(confirmation?.game_key || '') || previousGameKey;
    const entryPlayerId = String(confirmation?.player_id || '');
    if (!nextConfirmations.has(key) && explicitDeletedPlayerIds.has(entryPlayerId)) {
      if (scope.restricted && entryPlayerId !== scope.playerId) {
        skipped.push(`presence_delete:${key}`);
        continue;
      }
      operations.push({
        type: 'delete_presence_confirmation_explicit',
        run: () => requestNoContent(
          config,
          tableUrl(config, SPLIT_TABLES.presence, `game_key=eq.${encodeURIComponent(entryGameKey)}&player_id=eq.${encodeURIComponent(entryPlayerId)}`),
          { method: 'DELETE' }
        ),
      });
    }
  }


  const clubKey = currentClubKey(config);

  // game_state e app_meta são blobs do CLUBE: só admin grava. Um jogador que
  // tentasse (ex.: reconciliação da fila no poll, normalização do guard) levava
  // recusa do servidor e o app anunciava "não salvei" para uma alteração que
  // nem era dele.
  const gameChanged = stableStringify(previousParts?.game || null) !== stableStringify(nextParts.game || null);
  const metaChanged = stableStringify(previousParts?.meta || {}) !== stableStringify(nextParts.meta || {});

  if (scope.restricted) {
    if (gameChanged || gameStateHadVolatileDraw) skipped.push('game_state');
    if (metaChanged) skipped.push('app_meta');
  } else {
    if (gameChanged) {
      operations.push({
        type: 'upsert_game',
        run: () => upsertRow(config, SPLIT_TABLES.game, { key: clubKey, data: stripVolatileDrawFields(nextParts.game), updated_at: now }),
      });
    }

    if (gameStateHadVolatileDraw && !operations.some((operation) => operation.type === 'upsert_game')) {
      operations.push({
        type: 'cleanup_game_draw_fields',
        run: () => upsertRow(config, SPLIT_TABLES.game, { key: clubKey, data: stripVolatileDrawFields(nextParts.game), updated_at: now }),
      });
    }

    if (metaChanged) {
      operations.push({
        type: 'upsert_meta',
        run: () => upsertRow(config, SPLIT_TABLES.meta, { key: clubKey, data: nextParts.meta, updated_at: now }),
      });
    }
  }

  if (skipped.length) {
    console.info('[storage.supabase] gravações fora do alcance deste usuário (não-admin) — ignoradas:', skipped);
  }

  return operations;
}

// Lê o updated_at mais recente das LINHAS ÚNICAS compartilhadas (game/meta) —
// os objetos gravados "inteiros" e, portanto, o alvo de sobrescrita cega entre
// admins. players/presence usam chave por linha e não sofrem esse problema.
async function fetchSharedUpdatedAt(config) {
  const clubKey = currentClubKey(config);
  const [gameRes, metaRes] = await Promise.all([
    requestJson(config, tableUrl(config, SPLIT_TABLES.game, `key=eq.${encodeURIComponent(clubKey)}&select=updated_at&limit=1`), { method: 'GET' }),
    requestJson(config, tableUrl(config, SPLIT_TABLES.meta, `key=eq.${encodeURIComponent(clubKey)}&select=updated_at&limit=1`), { method: 'GET' }),
  ]);
  // Falha de leitura NÃO pode virar "nada mudou": devolver null aqui faria a
  // trava ser pulada e liberaria justamente a sobrescrita cega que ela existe
  // para impedir. Sinaliza o erro e deixa o chamador tratar.
  if (!gameRes?.ok || !metaRes?.ok) return { ok: false, updatedAt: null };

  return {
    ok: true,
    updatedAt: maxTimestamp([
      Array.isArray(gameRes.data) ? gameRes.data[0]?.updated_at : null,
      Array.isArray(metaRes.data) ? metaRes.data[0]?.updated_at : null,
    ]),
  };
}

// Lê as linhas compartilhadas (game/meta) inteiras, para o merge de 3 vias do
// save. Mesmo número de requisições do fetchSharedUpdatedAt; muda só o payload.
async function fetchSharedRows(config) {
  const clubKey = currentClubKey(config);
  const [gameRes, metaRes] = await Promise.all([
    requestJson(config, tableUrl(config, SPLIT_TABLES.game, `key=eq.${encodeURIComponent(clubKey)}&select=data,updated_at&limit=1`), { method: 'GET' }),
    requestJson(config, tableUrl(config, SPLIT_TABLES.meta, `key=eq.${encodeURIComponent(clubKey)}&select=data,updated_at&limit=1`), { method: 'GET' }),
  ]);
  if (!gameRes?.ok || !metaRes?.ok) return { ok: false, game: null, meta: null, updatedAt: null };
  const gameRow = Array.isArray(gameRes.data) ? gameRes.data[0] : null;
  const metaRow = Array.isArray(metaRes.data) ? metaRes.data[0] : null;
  return {
    ok: true,
    game: gameRow?.data || null,
    meta: metaRow?.data || null,
    updatedAt: maxTimestamp([gameRow?.updated_at, metaRow?.updated_at]),
  };
}

async function saveSplitState(config, state) {
  const parts = splitState(state);

  if (!parts.game) {
    return { ok: false, conflict: false, reason: 'split_save_invalid_state' };
  }

  if (lastSplitClub && lastSplitClub !== currentClubKey(config)) {
    return { ok: false, conflict: false, reason: 'estado_de_outro_clube' };
  }

  const nextFingerprint = snapshotFingerprint(parts);

  if (lastSplitFingerprint && nextFingerprint === lastSplitFingerprint) {
    return { ok: true, conflict: false, reason: 'split_no_changes', updatedAt: lastRemoteUpdatedAt };
  }

  const now = new Date().toISOString();
  const previousParts = lastSplitSnapshot || { players: [], game: null, confirmations: [], meta: {} };

  // Guard anti-apagão GENERALIZADO no save (o load espelha isto): se um campo
  // crítico do meta (carne/settings/championship) iria de preenchido→vazio a
  // partir de estado degradado, PRESERVA o valor anterior no próprio save e deixa
  // o resto gravar — NUNCA aborta. Abortar o save inteiro travava gravações que
  // nem tocam no campo (ex.: lançar resultado enquanto a carne/settings estava
  // degradada — causa do "aplica e some ao trocar de aba"). Nenhum desses campos
  // vai a vazio por ação real de UI. Ver INCIDENTE 02/07.
  if (!parts.meta) parts.meta = {};
  for (const field of ['carne', 'settings', 'championship']) {
    const hasContent = META_FIELD_HAS_CONTENT[field];
    if (hasContent(previousParts?.meta?.[field]) && !hasContent(parts.meta[field])) {
      console.warn(`[storage.supabase] ${field} prestes a zerar a partir de estado preenchido (degradado?) — preservado no save; as demais gravações seguem.`);
      parts.meta[field] = previousParts.meta[field];
    }
  }

  const operations = buildGranularOperations(config, previousParts, parts, now);

  if (!operations.length) {
    rememberSplitSnapshot(state, lastRemoteUpdatedAt || now);
    return { ok: true, conflict: false, reason: 'split_no_changes', updatedAt: lastRemoteUpdatedAt };
  }

  // Concorrência para os objetos compartilhados (game/meta), gravados inteiros:
  // antes de gravar, relê o que está no servidor e REBASEIA a alteração local
  // sobre ele (merge de 3 vias), em vez de carimbar o snapshot inteiro por cima.
  //
  // INCIDENTE 04/11/2026: a decisão "outro cliente gravou?" era tomada pelo
  // updated_at — carimbado pelo RELÓGIO DO CELULAR de quem grava. Com o relógio
  // de quem lançou o resultado atrasado, o carimbo novo parecia velho, o merge
  // era pulado e um cliente defasado apagou o resultado. Agora a detecção é pelo
  // CONTEÚDO: a mesma leitura que trazia só o carimbo traz a linha, e o merge
  // roda sempre. Só conta como "rebased" quando o merge mudou o que ia gravar.
  const touchesShared = operations.some((op) => op.type === 'upsert_game' || op.type === 'cleanup_game_draw_fields' || op.type === 'upsert_meta');
  if (touchesShared) {
    const fresh = await fetchSharedRows(config);

    // Não conseguimos ler o estado do servidor — não dá para afirmar que é
    // seguro sobrescrever. Aborta como conflito.
    if (!fresh.ok) {
      console.warn('[storage.supabase] não foi possível verificar o estado do servidor; abortando o save compartilhado.');
      return { ok: false, conflict: true, reason: 'shared_freshness_unavailable' };
    }

    // Sem linha nenhuma no servidor (clube novo, primeiro save): não há o que
    // rebasear nem o que apagar.
    if (fresh.game || fresh.meta) {
      const rebased = rebaseSharedParts(fresh, previousParts, parts);
      const mudou = canonicalStringify(rebased.parts.game) !== canonicalStringify(parts.game)
        || canonicalStringify(rebased.parts.meta) !== canonicalStringify(parts.meta);
      if (mudou) {
        console.warn('[storage.supabase] o servidor tem alterações que este cliente não viu; rebaseando a alteração local sobre o estado fresco.');
        return await runSaveOperations(config, state, previousParts, rebased.parts, now, { rebased: true });
      }
    }
  }

  return await runSaveOperations(config, state, previousParts, parts, now, { rebased: false });
}

// Reaplica as alterações locais sobre o estado FRESCO do servidor, campo a
// campo. Só sobrescreve o que este cliente realmente mudou em relação ao próprio
// baseline; todo o resto vem do servidor. É o que separa "salvar minha edição"
// de "carimbar meu snapshot inteiro por cima do de todo mundo".
function rebaseSharedParts(fresh, previousParts, parts) {
  const remoteGame = fresh.game;
  const remoteMeta = fresh.meta;

  const rebasedParts = {
    ...parts,
    // O sorteio volátil nunca volta ao game_state (a fonte é app_meta.games): o
    // merge parte da linha do servidor, que pode ainda tê-lo.
    game: remoteGame ? stripVolatileDrawFields(mergeChangedFields(remoteGame, previousParts?.game, parts.game)) : parts.game,
    meta: remoteMeta
      ? mergeChampionshipFrozen(remoteMeta, mergeChampionshipResults(remoteMeta, previousParts?.meta, mergeChangedFields(remoteMeta, previousParts?.meta, parts.meta)))
      : parts.meta,
  };

  if (fresh.updatedAt) lastSharedUpdatedAt = fresh.updatedAt;

  return { ok: true, parts: rebasedParts };
}

// Resultados do campeonato de um blob meta, ou null se não houver lista.
function championshipResultsOf(meta) {
  const list = meta?.championship?.active?.results;
  return Array.isArray(list) ? list : null;
}

// Merge de 3 vias para a LISTA de resultados do campeonato. `mergeChangedFields`
// é de UM nível: qualquer alteração local em `championship` — ranking
// recalculado, normalização do state.guard — marcava a chave inteira como
// "editada por mim" e gravava a lista deste cliente por cima da do servidor,
// levando junto resultados que ele nunca viu. Foi o que apagou o resultado de
// 19/08 duas vezes em uma hora (INCIDENTE 20/08).
//
// A regra que separa perda de exclusão legítima: uma entrada que está no
// servidor e NUNCA esteve na baseline deste cliente não pode ter sido apagada
// por ele — então é resgatada. Uma que ESTAVA na baseline e sumiu no next foi
// removida de propósito, e continua removida.
function mergeChampionshipResults(base, previous, next) {
  const baseList = championshipResultsOf(base);
  const nextList = championshipResultsOf(next);
  if (!baseList || !nextList) return next; // sem lista dos dois lados: nada a reconciliar

  const knownIds = new Set((championshipResultsOf(previous) || []).map((r) => String(r?.id || '')));
  const nextIds = new Set(nextList.map((r) => String(r?.id || '')));
  const resgatados = baseList.filter((r) => {
    const id = String(r?.id || '');
    return id && !nextIds.has(id) && !knownIds.has(id);
  });
  if (!resgatados.length) return next;

  console.warn('[storage.supabase] resgatando ' + resgatados.length + ' resultado(s) do campeonato que este cliente nunca viu.');
  const results = [...nextList, ...resgatados]
    .sort((left, right) => String(left?.date || '').localeCompare(String(right?.date || '')));
  return {
    ...next,
    championship: {
      ...next.championship,
      active: { ...next.championship.active, results },
    },
  };
}

// Temporadas/anos ENCERRADOS são append-only: uma temporada congelada nunca é
// apagada de propósito, então tudo que existe no servidor e não existe aqui é
// perda, não exclusão — e diferente dos resultados, o congelado NÃO é
// recomputável (a nota de uma temporada passada depende de votos que a exclusão
// de um jogo apaga do banco). Por isso a regra aqui é união simples por id, sem
// consultar baseline: nada que já foi congelado sai.
function mergeFrozenList(baseList, nextList) {
  const base = Array.isArray(baseList) ? baseList : [];
  const next = Array.isArray(nextList) ? nextList : [];
  // Nada a resgatar: devolve a lista do jeito que veio (inclusive ausente), para
  // o merge não "mudar" o que ia ser gravado só por normalizar.
  if (!base.length) return nextList;
  const idsLocais = new Set(next.map((item) => String(item?.id ?? item?.year ?? '')));
  const resgatados = base.filter((item) => !idsLocais.has(String(item?.id ?? item?.year ?? '')));
  if (!resgatados.length) return nextList;
  console.warn('[storage.supabase] preservando ' + resgatados.length + ' temporada(s)/ano(s) encerrado(s) que este cliente não tinha.');
  return [...next, ...resgatados];
}

function mergeChampionshipFrozen(base, next) {
  const baseChamp = base?.championship;
  const nextChamp = next?.championship;
  if (!baseChamp || !nextChamp) return next;
  const history = mergeFrozenList(baseChamp.history, nextChamp.history);
  const years = mergeFrozenList(baseChamp.years, nextChamp.years);
  if (history === nextChamp.history && years === nextChamp.years) return next;
  return { ...next, championship: { ...nextChamp, history, years } };
}

// Merge de 3 vias em um nível: parte do `base` (servidor) e sobrepõe apenas as
// chaves em que `next` divergiu de `previous` (o que este cliente editou).
// Chave que o cliente removeu sai do resultado.
function mergeChangedFields(base, previous, next) {
  if (!next || typeof next !== 'object' || Array.isArray(next)) return next;
  if (!base || typeof base !== 'object' || Array.isArray(base)) return next;

  const merged = { ...base };
  const keys = new Set([...Object.keys(previous || {}), ...Object.keys(next)]);

  for (const key of keys) {
    const before = previous ? previous[key] : undefined;
    const after = next[key];
    if (stableStringify(before) === stableStringify(after)) {
      // Não mexemos: vale o servidor. Mas campo que o servidor nem tem (default
      // que o composeState fabrica, active_game_id derivado do jogo) fica com o
      // nosso valor — ausência no servidor não é exclusão, e o merge roda em
      // TODA gravação compartilhada desde 04/11/2026.
      if (!Object.prototype.hasOwnProperty.call(base, key) && after !== undefined) merged[key] = after;
      continue;
    }
    if (after === undefined) delete merged[key];
    else merged[key] = after;
  }

  return merged;
}

// A recusa do PostgREST vem como JSON {code, message, details, hint}. Quando é
// um `raise exception` dos triggers de guarda, `message` é o próprio código
// ('free_single_admin', 'player_update_not_allowed'...). Devolve string curta.
function serverMessageFrom(body) {
  if (!body) return null;
  try {
    const parsed = JSON.parse(body);
    return String(parsed?.message || parsed?.error || '').slice(0, 120) || null;
  } catch (_) {
    return String(body).slice(0, 120) || null;
  }
}

async function runSaveOperations(config, state, previousParts, parts, now, { rebased = false } = {}) {
  const operations = buildGranularOperations(config, previousParts, parts, now);

  if (!operations.length) {
    rememberSplitSnapshot(state, lastRemoteUpdatedAt || now);
    return { ok: true, conflict: false, reason: 'split_no_changes', updatedAt: lastRemoteUpdatedAt };
  }

  const touchesShared = operations.some((op) => op.type === 'upsert_game' || op.type === 'cleanup_game_draw_fields' || op.type === 'upsert_meta');
  // Duas levas: primeiro tudo que NÃO ocupa vaga (inclusive quem sai do jogo),
  // depois as confirmações.
  //
  // INCIDENTE 14/10/2026 (Harmonia): o admin removeu o Caue e a promoção do
  // Feijó saiu no MESMO lote, em paralelo. A trava de lotação do banco
  // (trg_presence_line_capacity) avaliou a entrada do Feijó antes de a saída do
  // Caue estar gravada, viu 16/16 e recusou — o app devolveu o Feijó para a
  // fila e ele só entrou 7 minutos depois, no sync seguinte do admin. Toda
  // troca "sai um, entra outro" dependia de qual gravação chegava primeiro.
  const results = new Array(operations.length);
  for (const leva of [false, true]) {
    const indices = operations.map((_, i) => i).filter((i) => !!operations[i].ocupaVaga === leva);
    const feitos = await Promise.all(indices.map((i) => operations[i].run()));
    indices.forEach((i, k) => { results[i] = feitos[k]; });
  }
  const failedIndex = results.findIndex((result) => !result.ok);
  const failed = failedIndex >= 0 ? results[failedIndex] : null;
  const failedOperation = failedIndex >= 0 ? operations[failedIndex] : null;

  if (failed) {
    // O status vai junto: quem avisa o usuário precisa saber se foi rede (culpar
    // a internet faz sentido) ou recusa do servidor (culpar a internet mente).
    // A mensagem do Postgres vai junto também: quando um trigger de guarda
    // recusa (free_single_admin, player_update_not_allowed, mens_ok_is_admin_only
    // ...), ela é a ÚNICA pista do que aconteceu — sem isso o app só sabe "400".
    return {
      ok: false,
      conflict: false,
      status: failed.status || null,
      serverMessage: serverMessageFrom(failed.body),
      failedOperation: failedOperation?.type || null,
      failedPlayerId: failedOperation?.playerId || null,
      reason: `split_granular_save_failed_${failed.status}`,
    };
  }

  // O baseline tem de refletir o que foi REALMENTE gravado. Depois de um rebase
  // isso não é mais o `state` que a UI tinha em mãos.
  rememberSplitParts(parts, now);
  gameStateHadVolatileDraw = false;

  // Re-ancora o baseline ao updated_at REAL do servidor (que pode diferir do
  // nosso `now` por trigger/precisão). Sem isso, o próximo save poderia
  // falso-conflitar consigo mesmo. Falha de leitura não é crítica: mantém `now`.
  if (touchesShared) {
    lastSharedUpdatedAt = now;
    try {
      const serverUpdatedAt = await fetchSharedUpdatedAt(config);
      if (serverUpdatedAt.ok && serverUpdatedAt.updatedAt) {
        lastRemoteUpdatedAt = serverUpdatedAt.updatedAt;
        lastSharedUpdatedAt = serverUpdatedAt.updatedAt;
      }
    } catch (_) {}
  }

  return {
    ok: true,
    conflict: false,
    reason: rebased ? 'split_granular_saved_rebased' : 'split_granular_saved',
    rebased,
    updatedAt: lastRemoteUpdatedAt,
    operations: operations.map((operation) => operation.type),
  };
}

export function getLastRemoteUpdatedAt() {
  return lastRemoteUpdatedAt;
}

export function setLastRemoteUpdatedAt(value) {
  lastRemoteUpdatedAt = value || null;
}

// Heartbeat barato: lê só o `updated_at` mais recente de cada tabela (1 linha,
// 1 coluna) para detectar SE algo mudou no servidor — sem reler a tabela inteira
// de jogadores a cada ciclo. O poll usa isto e só faz a leitura completa quando
// o timestamp avança. Retorna { ok, status, updatedAt }; em falha de auth
// (401/403) propaga o status para o chamador decidir refresh/logout.
export async function fetchRemoteHeartbeat(activeGameKey = null) {
  const config = getConfig();
  if (!isSupabaseConfigured()) return { ok: false, status: null, updatedAt: null };
  const clubKey = await resolveClubKey(config);
  const requests = [
    requestPlayersDoClube(config, 'select=updated_at&order=updated_at.desc&limit=1'),
    requestJson(config, tableUrl(config, SPLIT_TABLES.game, `key=eq.${encodeURIComponent(clubKey)}&select=updated_at&limit=1`), { method: 'GET' }),
    requestJson(config, tableUrl(config, SPLIT_TABLES.meta, `key=eq.${encodeURIComponent(clubKey)}&select=updated_at&limit=1`), { method: 'GET' }),
  ];
  // Presença só do jogo ATIVO — espelha o que loadSplitState usa para compor o
  // lastRemoteUpdatedAt. Filtrar por outro jogo (ou todos) faria o heartbeat
  // divergir do baseline e disparar full-load a cada ciclo.
  if (activeGameKey) {
    requests.push(requestJson(config, tableUrl(config, SPLIT_TABLES.presence, `game_key=eq.${encodeURIComponent(activeGameKey)}&select=updated_at&order=updated_at.desc&limit=1${filtroDoClube()}`), { method: 'GET' }));
  }
  const reqs = await Promise.all(requests);
  const bad = reqs.find((r) => !r.ok);
  if (bad) return { ok: false, status: bad.status || null, updatedAt: null };
  const values = [];
  for (const r of reqs) {
    const row = Array.isArray(r.data) ? r.data[0] : null;
    if (row?.updated_at) values.push(row.updated_at);
  }
  values.sort();
  return { ok: true, status: 200, updatedAt: values.length ? values[values.length - 1] : null };
}

// Extrai o PATH de armazenamento da foto a partir do que está gravado em
// player.photo_url — que pode ser: uma URL pública/assinada antiga (extrai o
// trecho após /player-photos/) OU um path nu (uploads novos). Null se não houver.
export function photoStoragePath(player) {
  const raw = String(player?.photo_url || '');
  if (!raw) return null;
  const m = raw.match(/\/player-photos\/([^?]+)/);
  if (m) return decodeURIComponent(m[1]);
  if (!/^https?:/i.test(raw)) return raw.replace(/^\/+/, ''); // já é path
  return null;
}

// Assina EM LOTE as fotos dos jogadores (bucket privado): 1 request devolve URLs
// temporárias. Retorna [{ id, url }]. Falha silenciosa → avatar cai no base64/inicial.
export async function signPlayerPhotos(players, expiresIn = 3600) {
  const config = getConfig();
  if (!isSupabaseConfigured()) return [];
  const entries = (Array.isArray(players) ? players : [])
    .map((p) => ({ id: String(p?.id || ''), path: photoStoragePath(p) }))
    .filter((e) => e.id && e.path);
  if (!entries.length) return [];
  const paths = [...new Set(entries.map((e) => e.path))];
  try {
    const token = getAccessToken();
    const resp = await fetch(`${baseUrl(config)}/storage/v1/object/sign/player-photos`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${token || config.anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn, paths }),
    });
    if (!resp.ok) { console.warn('[storage] assinar fotos falhou:', resp.status); return []; }
    const data = await resp.json(); // [{ error, path, signedURL }]
    const byPath = new Map();
    for (const row of Array.isArray(data) ? data : []) {
      if (row?.signedURL && row?.path) byPath.set(String(row.path), `${baseUrl(config)}/storage/v1${row.signedURL}`);
    }
    return entries.map((e) => ({ id: e.id, url: byPath.get(e.path) })).filter((e) => e.url);
  } catch (error) {
    console.warn('[storage] erro ao assinar fotos:', error);
    return [];
  }
}

// Faz upload de uma foto (data URL base64) para o bucket `player-photos` e retorna
// o PATH de armazenamento (com sufixo ALEATÓRIO → não-enumerável). O bucket é
// privado: a exibição usa URL assinada (ver signPlayerPhotos). Em qualquer falha
// retorna { ok:false } — o chamador então mantém o base64 como fallback.
export async function uploadPlayerPhoto(dataUrl, playerId) {
  const config = getConfig();
  if (!isSupabaseConfigured() || !dataUrl || !playerId) return { ok: false };
  if (!String(dataUrl).startsWith('data:')) return { ok: false }; // já é URL? nada a fazer
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const rand = Math.random().toString(36).slice(2, 12);
    const path = `${encodeURIComponent(String(playerId))}-${rand}.jpg`;
    const token = getAccessToken();
    const resp = await fetch(`${baseUrl(config)}/storage/v1/object/player-photos/${path}`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${token || config.anonKey}`,
        'Content-Type': blob.type || 'image/jpeg',
        'cache-control': 'max-age=31536000',
        'x-upsert': 'true',
      },
      body: blob,
    });
    if (!resp.ok) {
      console.warn('[storage] upload de foto falhou:', resp.status, await resp.text().catch(() => ''));
      return { ok: false, status: resp.status };
    }
    // Grava a URL PÚBLICA COMPLETA (path aleatório = resistência a enumeração;
    // bucket público = carrega em qualquer cliente, inclusive código antigo em
    // cache do SW). Também devolve `path` p/ quem precisar.
    return { ok: true, url: `${baseUrl(config)}/storage/v1/object/public/player-photos/${path}?v=${Date.now()}`, path };
  } catch (error) {
    console.warn('[storage] erro no upload de foto:', error);
    return { ok: false };
  }
}

// Confirmações de UM jogo específico, sem tocar no estado carregado.
//
// Existe por causa da votação: o load traz só as confirmações do jogo ATIVO, mas
// a janela de votação vale para o jogo com janela aberta — que deixa de ser o
// ativo assim que o próximo jogo é criado. Sem esta leitura, a votação sumia da
// tela para todo mundo no meio da janela (ACHADO 20/08).
//
// Devolve lista à parte de propósito: `snapshot.confirmations` é lido em pontos
// que NÃO filtram por jogo, e misturar confirmações de jogos diferentes ali
// faria o app tratar quem se confirmou semana passada como confirmado hoje.
export async function fetchConfirmationsForGame(gameKey) {
  const key = String(gameKey || '').trim();
  if (!key || !isSupabaseConfigured()) return { ok: false, rows: [] };
  const config = getConfig();
  const res = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.presence, `game_key=eq.${encodeURIComponent(key)}&select=game_key,player_id,status,confirmed_at,cancelled_at,removed_by_admin,data,updated_at${filtroDoClube()}`),
    { method: 'GET' }
  );
  if (!res.ok) return { ok: false, rows: [] };
  const rows = Array.isArray(res.data)
    ? res.data.map(confirmationFromPresenceRow).filter((entry) => entry?.player_id)
    : [];
  return { ok: true, rows };
}

// Quem o BANCO tirou da fila desde `desdeIso` (trg_presence_promove_fila marca
// data.source). Quem saiu nem sempre sabe quem entrou: o aparelho dele pode ter
// a fila defasada, ou outra ordem — e é o aparelho dele que pede o push.
export async function fetchPromovidosPeloBanco(gameKey, desdeIso) {
  const key = String(gameKey || '').trim();
  if (!key || !isSupabaseConfigured()) return [];
  const config = getConfig();
  const res = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.presence, `game_key=eq.${encodeURIComponent(key)}&status=eq.confirmed&data->>source=eq.banco_promove_fila&updated_at=gte.${encodeURIComponent(desdeIso)}&select=player_id${filtroDoClube()}`),
    { method: 'GET' }
  );
  return res.ok && Array.isArray(res.data) ? res.data.map((row) => String(row.player_id)).filter(Boolean) : [];
}

export async function loadRemoteState() {
  const config = getConfig();

  if (!isSupabaseConfigured()) {
    return { ok: false, state: null, updatedAt: null, reason: 'supabase_not_configured' };
  }

  try {
    return await loadSplitState(config);
  } catch (error) {
    console.warn('[storage.supabase] load failed; presence_confirmations single source is unavailable', error);
    return { ok: false, state: null, updatedAt: null, reason: 'single_source_load_exception' };
  }
}

export async function saveRemoteState(state, _options = {}) {
  const operationGuard = assertCriticalOperationAllowed('salvar estado remoto');
  if (!operationGuard.ok) {
    console.warn('[storage.supabase] blocked remote save', operationGuard);
    return { ok: false, conflict: false, reason: operationGuard.reason, message: operationGuard.message };
  }

  const config = getConfig();

  if (!isSupabaseConfigured()) {
    return { ok: false, conflict: false, reason: 'supabase_not_configured' };
  }

  try {
    return await saveSplitState(config, state);
  } catch (error) {
    console.warn('[storage.supabase] save failed; local storage remains available', error);
    return { ok: false, conflict: false, reason: 'single_source_save_exception' };
  }
}




export async function savePlayerAccessLink({ playerId, authUserId, email, phone }) {
  const operationGuard = assertCriticalOperationAllowed('vincular acesso de jogador');
  if (!operationGuard.ok) {
    return { ok: false, reason: operationGuard.reason, message: operationGuard.message };
  }

  const config = getConfig();

  if (!isSupabaseConfigured()) {
    return { ok: false, reason: 'supabase_not_configured' };
  }

  const normalizedId = String(playerId || '').trim();
  const normalizedAuthUserId = String(authUserId || '').trim();
  const normalizedPhone = String(phone || '').replace(/\D/g, '');
  const normalizedEmail = String(email || (normalizedPhone ? `${normalizedPhone}@harmonia.app` : '')).trim();

  if (!normalizedId || !normalizedAuthUserId || !normalizedPhone || !normalizedEmail) {
    return { ok: false, reason: 'missing_required_access_link_fields' };
  }

  const currentResult = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.players, `id=eq.${encodeURIComponent(normalizedId)}&select=id,auth_user_id,is_admin,data,updated_at&limit=1`),
    { method: 'GET' }
  );

  if (!currentResult.ok) {
    return { ok: false, reason: `load_player_failed_${currentResult.status}`, status: currentResult.status, body: currentResult.body };
  }

  const row = Array.isArray(currentResult.data) ? currentResult.data[0] : null;

  if (!row) {
    return { ok: false, reason: 'player_not_found' };
  }

  const now = new Date().toISOString();
  const currentData = row?.data && typeof row.data === 'object' ? row.data : {};
  const nextData = {
    ...currentData,
    id: normalizedId,
    auth_user_id: normalizedAuthUserId,
    email: normalizedEmail,
    login_phone: normalizedPhone,
    phone: normalizedPhone,
  };

  const patchResult = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.players, `id=eq.${encodeURIComponent(normalizedId)}&select=id,auth_user_id,is_admin,data,updated_at`),
    {
      method: 'PATCH',
      prefer: 'return=representation',
      body: JSON.stringify({
        auth_user_id: normalizedAuthUserId,
        data: nextData,
        updated_at: now,
      }),
    }
  );

  if (!patchResult.ok) {
    return { ok: false, reason: `save_player_access_link_failed_${patchResult.status}`, status: patchResult.status, body: patchResult.body };
  }

  let savedRow = Array.isArray(patchResult.data) ? patchResult.data[0] : null;
  let savedData = savedRow?.data && typeof savedRow.data === 'object' ? savedRow.data : {};

  const representationLooksPersisted =
    String(savedRow?.auth_user_id || '') === normalizedAuthUserId &&
    String(savedData.auth_user_id || '') === normalizedAuthUserId;

  if (!representationLooksPersisted) {
    const verifyResult = await requestJson(
      config,
      tableUrl(config, SPLIT_TABLES.players, `id=eq.${encodeURIComponent(normalizedId)}&select=id,auth_user_id,is_admin,data,updated_at&limit=1`),
      { method: 'GET' }
    );

    if (!verifyResult.ok) {
      return {
        ok: false,
        reason: `save_player_access_link_verify_failed_${verifyResult.status}`,
        status: verifyResult.status,
        body: verifyResult.body,
      };
    }

    savedRow = Array.isArray(verifyResult.data) ? verifyResult.data[0] : null;
    savedData = savedRow?.data && typeof savedRow.data === 'object' ? savedRow.data : {};
  }

  if (String(savedRow?.auth_user_id || '') !== normalizedAuthUserId || String(savedData.auth_user_id || '') !== normalizedAuthUserId) {
    return {
      ok: false,
      reason: 'save_player_access_link_did_not_persist',
      status: patchResult.status,
      patchBody: JSON.stringify(patchResult.data || null),
      savedAuthUserId: savedRow?.auth_user_id || null,
      savedDataAuthUserId: savedData.auth_user_id || null,
    };
  }

  if (lastSplitSnapshot?.players) {
    lastSplitSnapshot.players = lastSplitSnapshot.players.map((player) => (
      String(player?.id) === normalizedId
        ? {
            ...player,
            auth_user_id: normalizedAuthUserId,
            email: normalizedEmail,
            login_phone: normalizedPhone,
            phone: normalizedPhone,
          }
        : player
    ));
    lastSplitFingerprint = snapshotFingerprint(lastSplitSnapshot);
  }
  lastRemoteUpdatedAt = savedRow?.updated_at || now;

  return { ok: true, reason: 'player_access_link_saved_on_player_row', updatedAt: lastRemoteUpdatedAt };
}

export async function savePlayerLogicalDelete(playerId) {
  const operationGuard = assertCriticalOperationAllowed('excluir jogador');
  if (!operationGuard.ok) {
    return { ok: false, reason: operationGuard.reason, message: operationGuard.message };
  }

  const config = getConfig();

  if (!isSupabaseConfigured()) {
    return { ok: false, reason: 'supabase_not_configured' };
  }

  const normalizedId = String(playerId || '').trim();

  if (!normalizedId) {
    return { ok: false, reason: 'missing_player_id' };
  }

  const currentResult = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.players, `id=eq.${encodeURIComponent(normalizedId)}&select=id,auth_user_id,is_admin,data,updated_at&limit=1`),
    { method: 'GET' }
  );

  if (!currentResult.ok) {
    return { ok: false, reason: `load_player_failed_${currentResult.status}`, status: currentResult.status, body: currentResult.body };
  }

  const row = Array.isArray(currentResult.data) ? currentResult.data[0] : null;

  if (!row) {
    return { ok: false, reason: 'player_not_found' };
  }

  const now = new Date().toISOString();
  const currentData = row?.data && typeof row.data === 'object' ? row.data : {};
  const nextData = {
    ...currentData,
    id: normalizedId,
    active: false,
    deleted: true,
    deleted_at: now,
    deleted_by_auth_user_id: getCurrentAuthUserId(),
  };

  const patchResult = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.players, `id=eq.${encodeURIComponent(normalizedId)}&select=id,auth_user_id,is_admin,data,updated_at`),
    {
      method: 'PATCH',
      prefer: 'return=representation',
      body: JSON.stringify({
        data: nextData,
        updated_at: now,
      }),
    }
  );

  if (!patchResult.ok) {
    return { ok: false, reason: `save_player_logical_delete_failed_${patchResult.status}`, status: patchResult.status, body: patchResult.body };
  }

  let savedRow = Array.isArray(patchResult.data) ? patchResult.data[0] : null;
  let savedData = savedRow?.data && typeof savedRow.data === 'object' ? savedRow.data : null;

  // A representação do PATCH não é prova suficiente de fracasso: ela volta vazia
  // sempre que o Prefer não é honrado (204 sem corpo) ou o corpo não parseia — e
  // aí o app anunciava "não foi possível excluir" com a linha JÁ apagada. Antes
  // de acusar falha, RELÊ a linha e pergunta ao servidor. Mesmo padrão do
  // savePlayerAccessLink logo acima. Relato do teste fechado, 24/08.
  const pareceExcluido = (dados) => !!dados && dados.active === false && dados.deleted === true;

  if (!pareceExcluido(savedData)) {
    const verifyResult = await requestJson(
      config,
      tableUrl(config, SPLIT_TABLES.players, `id=eq.${encodeURIComponent(normalizedId)}&select=id,auth_user_id,is_admin,data,updated_at&limit=1`),
      { method: 'GET' }
    );

    if (verifyResult.ok) {
      savedRow = Array.isArray(verifyResult.data) ? verifyResult.data[0] : null;
      savedData = savedRow?.data && typeof savedRow.data === 'object' ? savedRow.data : null;
    }
  }

  if (!pareceExcluido(savedData)) {
    return {
      ok: false,
      reason: 'save_player_logical_delete_did_not_persist',
      status: patchResult.status,
      body: JSON.stringify(patchResult.data || null),
    };
  }

  if (lastSplitSnapshot?.players) {
    lastSplitSnapshot.players = lastSplitSnapshot.players.filter((player) => String(player?.id) !== normalizedId);
    lastSplitFingerprint = snapshotFingerprint(lastSplitSnapshot);
  }
  lastRemoteUpdatedAt = savedRow?.updated_at || now;

  return { ok: true, reason: 'player_logical_delete_saved_on_player_row', updatedAt: lastRemoteUpdatedAt };
}

export async function savePlayerLeftTeam(playerId) {
  const config = getConfig();
  if (!isSupabaseConfigured()) return { ok: false, reason: 'supabase_not_configured' };

  const normalizedId = String(playerId || '').trim();
  if (!normalizedId) return { ok: false, reason: 'missing_player_id' };

  const currentResult = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.players, `id=eq.${encodeURIComponent(normalizedId)}&select=id,auth_user_id,is_admin,data,updated_at&limit=1`),
    { method: 'GET' }
  );
  if (!currentResult.ok) return { ok: false, reason: `load_player_failed_${currentResult.status}` };

  const row = Array.isArray(currentResult.data) ? currentResult.data[0] : null;
  if (!row) return { ok: false, reason: 'player_not_found' };

  const now = new Date().toISOString();
  const currentData = row?.data && typeof row.data === 'object' ? row.data : {};
  const nextData = { ...currentData, id: normalizedId, left_team: true, left_team_at: now };

  const patchResult = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.players, `id=eq.${encodeURIComponent(normalizedId)}&select=id,data,updated_at`),
    { method: 'PATCH', prefer: 'return=representation', body: JSON.stringify({ data: nextData, updated_at: now }) }
  );
  if (!patchResult.ok) return { ok: false, reason: `save_player_left_team_failed_${patchResult.status}` };

  const savedRow = Array.isArray(patchResult.data) ? patchResult.data[0] : null;
  if (!savedRow?.data?.left_team) return { ok: false, reason: 'save_player_left_team_did_not_persist' };

  if (lastSplitSnapshot?.players) {
    lastSplitSnapshot.players = lastSplitSnapshot.players.map((p) =>
      String(p?.id) === normalizedId ? { ...p, left_team: true, left_team_at: now } : p
    );
    lastSplitFingerprint = snapshotFingerprint(lastSplitSnapshot);
  }
  lastRemoteUpdatedAt = savedRow?.updated_at || now;
  return { ok: true, reason: 'player_left_team_saved', updatedAt: lastRemoteUpdatedAt };
}

export async function savePlayerReactivate(playerId) {
  const config = getConfig();
  if (!isSupabaseConfigured()) return { ok: false, reason: 'supabase_not_configured' };

  const normalizedId = String(playerId || '').trim();
  if (!normalizedId) return { ok: false, reason: 'missing_player_id' };

  const currentResult = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.players, `id=eq.${encodeURIComponent(normalizedId)}&select=id,auth_user_id,is_admin,data,updated_at&limit=1`),
    { method: 'GET' }
  );
  if (!currentResult.ok) return { ok: false, reason: `load_player_failed_${currentResult.status}` };

  const row = Array.isArray(currentResult.data) ? currentResult.data[0] : null;
  if (!row) return { ok: false, reason: 'player_not_found' };

  const now = new Date().toISOString();
  const currentData = row?.data && typeof row.data === 'object' ? row.data : {};
  const nextData = { ...currentData, id: normalizedId };
  delete nextData.left_team;
  delete nextData.left_team_at;

  const patchResult = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.players, `id=eq.${encodeURIComponent(normalizedId)}&select=id,data,updated_at`),
    { method: 'PATCH', prefer: 'return=representation', body: JSON.stringify({ data: nextData, updated_at: now }) }
  );
  if (!patchResult.ok) return { ok: false, reason: `save_player_reactivate_failed_${patchResult.status}` };

  const savedRow = Array.isArray(patchResult.data) ? patchResult.data[0] : null;
  if (!savedRow) return { ok: false, reason: 'save_player_reactivate_no_row' };

  if (lastSplitSnapshot?.players) {
    lastSplitSnapshot.players = lastSplitSnapshot.players.map((p) => {
      if (String(p?.id) !== normalizedId) return p;
      const updated = { ...p };
      delete updated.left_team;
      delete updated.left_team_at;
      return updated;
    });
    lastSplitFingerprint = snapshotFingerprint(lastSplitSnapshot);
  }
  lastRemoteUpdatedAt = savedRow?.updated_at || now;
  return { ok: true, reason: 'player_reactivated', updatedAt: lastRemoteUpdatedAt };
}

export async function savePlayerDeletionTombstone(playerId, phone = '') {
  const config = getConfig();

  if (!isSupabaseConfigured()) {
    return { ok: false, reason: 'supabase_not_configured' };
  }

  const normalizedId = String(playerId || '').trim();
  const normalizedPhone = String(phone || '').replace(/\D/g, '');

  if (!normalizedId) {
    return { ok: false, reason: 'missing_player_id' };
  }

  const clubKey = await resolveClubKey(config);

  const currentResult = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.meta, `key=eq.${encodeURIComponent(clubKey)}&select=key,data,updated_at&limit=1`),
    { method: 'GET' }
  );

  if (!currentResult.ok) {
    return { ok: false, reason: `load_meta_failed_${currentResult.status}`, status: currentResult.status, body: currentResult.body };
  }

  const row = Array.isArray(currentResult.data) ? currentResult.data[0] : null;
  const currentData = row?.data && typeof row.data === 'object' ? row.data : {};
  const deletedIds = Array.isArray(currentData.deleted_player_ids) ? currentData.deleted_player_ids.map((id) => String(id)) : [];
  const deletedPhones = Array.isArray(currentData.deleted_player_phones) ? currentData.deleted_player_phones.map((value) => String(value || '').replace(/\D/g, '')).filter(Boolean) : [];

  const nextData = {
    ...currentData,
    deleted_player_ids: [...new Set([...deletedIds, normalizedId])],
    deleted_player_phones: [...new Set([...deletedPhones, normalizedPhone].filter(Boolean))],
  };

  const now = new Date().toISOString();

  // v1.70.21: gravar tombstone por PATCH direto no app_meta existente.
  // O POST/upsert genérico pode ser bloqueado por políticas/triggers de insert
  // e mascarar a exclusão lógica. Aqui a operação é explicitamente UPDATE.
  const patchResult = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.meta, `key=eq.${encodeURIComponent(clubKey)}&select=key,data,updated_at`),
    {
      method: 'PATCH',
      prefer: 'return=representation',
      body: JSON.stringify({
        data: nextData,
        updated_at: now,
      }),
    }
  );

  if (!patchResult.ok) {
    return { ok: false, reason: `save_meta_patch_failed_${patchResult.status}`, status: patchResult.status, body: patchResult.body };
  }

  const savedRow = Array.isArray(patchResult.data) ? patchResult.data[0] : null;
  const savedIds = Array.isArray(savedRow?.data?.deleted_player_ids)
    ? savedRow.data.deleted_player_ids.map((id) => String(id))
    : [];

  if (!savedIds.includes(normalizedId)) {
    return {
      ok: false,
      reason: 'save_meta_patch_did_not_persist_tombstone',
      status: patchResult.status,
      body: JSON.stringify(patchResult.data || null),
    };
  }

  if (lastSplitSnapshot?.meta) {
    lastSplitSnapshot.meta = cloneJson(nextData);
    lastSplitFingerprint = snapshotFingerprint(lastSplitSnapshot);
  }
  lastRemoteUpdatedAt = savedRow?.updated_at || now;

  return { ok: true, reason: 'player_deletion_tombstone_saved_by_patch', updatedAt: lastRemoteUpdatedAt };
}

export async function restoreDeletedPlayerByPhone(phone, updates = {}) {
  const operationGuard = assertCriticalOperationAllowed('restaurar jogador excluído');
  if (!operationGuard.ok) {
    return { ok: false, reason: operationGuard.reason, message: operationGuard.message };
  }

  const config = getConfig();

  if (!isSupabaseConfigured()) {
    return { ok: false, reason: 'supabase_not_configured' };
  }

  const normalizedPhone = String(phone || '').replace(/\D/g, '');

  if (!normalizedPhone) {
    return { ok: false, reason: 'missing_phone' };
  }

  const clubKey = await resolveClubKey(config);

  const [playersResult, metaResult] = await Promise.all([
    requestJson(
      config,
      tableUrl(config, SPLIT_TABLES.players, `data->>phone=eq.${encodeURIComponent(normalizedPhone)}&select=id,auth_user_id,is_admin,data,updated_at${filtroDoClube()}`),
      { method: 'GET' }
    ),
    requestJson(
      config,
      tableUrl(config, SPLIT_TABLES.meta, `key=eq.${encodeURIComponent(clubKey)}&select=key,data,updated_at&limit=1`),
      { method: 'GET' }
    ),
  ]);

  if (!playersResult.ok) {
    return { ok: false, reason: `load_player_by_phone_failed_${playersResult.status}`, status: playersResult.status, body: playersResult.body };
  }

  if (!metaResult.ok) {
    return { ok: false, reason: `load_meta_failed_${metaResult.status}`, status: metaResult.status, body: metaResult.body };
  }

  const metaRow = Array.isArray(metaResult.data) ? metaResult.data[0] : null;
  const currentMeta = metaRow?.data && typeof metaRow.data === 'object' ? metaRow.data : {};
  const deletedIds = normalizeDeletedPlayerIds(currentMeta);
  const deletedPhones = normalizeDeletedPlayerPhones(currentMeta);

  const rows = Array.isArray(playersResult.data) ? playersResult.data : [];
  const deletedRows = rows.filter((row) => {
    const data = row?.data && typeof row.data === 'object' ? row.data : {};
    const rowPhone = String(data.phone || '').replace(/\D/g, '');
    return (
      rowPhone === normalizedPhone &&
      (
        data.active === false ||
        data.deleted === true ||
        !!data.deleted_at ||
        deletedIds.includes(String(row.id || data.id || '')) ||
        deletedPhones.includes(normalizedPhone)
      )
    );
  });

  const row = deletedRows[0] || null;

  if (!row) {
    return { ok: false, reason: 'deleted_player_not_found_for_phone' };
  }

  const playerId = String(row.id || row.data?.id || '').trim();
  const currentData = row?.data && typeof row.data === 'object' ? row.data : {};
  const now = new Date().toISOString();
  const nextData = {
    ...currentData,
    ...updates,
    id: playerId,
    phone: normalizedPhone,
    active: true,
    deleted: false,
  };

  delete nextData.deleted_at;
  delete nextData.deleted_by_auth_user_id;

  const nextAuthUserId = nextData.auth_user_id || row.auth_user_id || null;
  const nextIsAdmin = nextData.is_admin === true || row.is_admin === true;

  if (nextAuthUserId) {
    nextData.auth_user_id = nextAuthUserId;
  }
  nextData.is_admin = nextIsAdmin;

  const patchPlayerResult = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.players, `id=eq.${encodeURIComponent(playerId)}&select=id,auth_user_id,is_admin,data,updated_at`),
    {
      method: 'PATCH',
      prefer: 'return=representation',
      body: JSON.stringify({
        auth_user_id: nextAuthUserId,
        is_admin: nextIsAdmin,
        data: nextData,
        updated_at: now,
      }),
    }
  );

  if (!patchPlayerResult.ok) {
    return { ok: false, reason: `restore_player_failed_${patchPlayerResult.status}`, status: patchPlayerResult.status, body: patchPlayerResult.body };
  }

  const nextMeta = {
    ...currentMeta,
    deleted_player_ids: deletedIds.filter((id) => id !== playerId),
    deleted_player_phones: deletedPhones.filter((value) => value !== normalizedPhone),
  };

  const patchMetaResult = await requestJson(
    config,
    tableUrl(config, SPLIT_TABLES.meta, `key=eq.${encodeURIComponent(clubKey)}&select=key,data,updated_at`),
    {
      method: 'PATCH',
      prefer: 'return=representation',
      body: JSON.stringify({
        data: nextMeta,
        updated_at: now,
      }),
    }
  );

  if (!patchMetaResult.ok) {
    return { ok: false, reason: `restore_meta_tombstone_cleanup_failed_${patchMetaResult.status}`, status: patchMetaResult.status, body: patchMetaResult.body };
  }

  const savedRow = Array.isArray(patchPlayerResult.data) ? patchPlayerResult.data[0] : null;
  const savedPlayer = savedRow ? {
    ...(savedRow.data || {}),
    id: savedRow.id || savedRow.data?.id,
    auth_user_id: savedRow.auth_user_id || savedRow.data?.auth_user_id || null,
    is_admin: savedRow.is_admin === true,
  } : { ...nextData, auth_user_id: nextAuthUserId, is_admin: nextIsAdmin };

  if (lastSplitSnapshot) {
    lastSplitSnapshot.meta = cloneJson(nextMeta);
    const currentPlayers = Array.isArray(lastSplitSnapshot.players) ? lastSplitSnapshot.players : [];
    lastSplitSnapshot.players = [
      ...currentPlayers.filter((player) => String(player?.id) !== playerId),
      savedPlayer,
    ];
    lastSplitFingerprint = snapshotFingerprint(lastSplitSnapshot);
  }
  // Este fluxo grava app_meta direto; sem avançar o baseline compartilhado o
  // próximo save acharia que outro cliente mexeu e cairia em rebase à toa.
  lastRemoteUpdatedAt = now;
  lastSharedUpdatedAt = now;

  return { ok: true, reason: 'deleted_player_restored_by_phone', player: savedPlayer, updatedAt: now };
}

export function getSupabaseMeta() {
  const config = getConfig();
  return {
    enabled: !!config.enabled,
    configured: isSupabaseConfigured(),
    url: config.url ? trimTrailingSlash(config.url) : '',
    table: config.stateTable,
    key: config.stateKey,
    lastRemoteUpdatedAt,
    splitTables: SPLIT_TABLES,
    granularWrites: true,
    presenceNormalization: true,
    presenceReadCutover: true,
    presenceSingleSource: true,
    presenceWriteCutover: true,
    presenceCleanup: true,
    presenceGameKeyScoped: true,
    gameCycleResetFix: true,
  };
}
