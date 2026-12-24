// 24/12/2026: um jogador comum via o telefone completo dos colegas no Jogo da
// semana — e, mesmo sem a tela, recebia o número nos dados (phone, login_phone
// e email, que é `<telefone>@harmonia.app`).
//
// O risco do conserto é o oposto: os guards DESCARTAM jogador sem telefone, e
// regravar uma linha cortada apagaria o contato. Os dois estão cobertos aqui.
//
// Rodar: node --test "tests/*.regression.mjs"
import assert from 'node:assert/strict';

const AGORA = '2026-12-24T12:00:00.000Z';
const CLUB = 'e2af269c-20d0-4739-b7db-80ed93165192';
const linha = (id, admin, phone) => ({
  id, auth_user_id: `u_${id}`, is_admin: admin, updated_at: AGORA,
  data: { id, name: `Nome ${id}`, active: true, position: 'meia', phone, login_phone: phone, email: `${phone}@harmonia.app` },
});
const linhas = [linha('adm', true, '48900000001'), linha('eu', false, '48900000002'), linha('ana', false, '48900000003'), linha('bia', false, '48900000004')];
const game = { game_key: 'g1', game_date: '2026-12-30', status: 'aberto', open: true, max_players: 10 };

let temView = true;
const lidas = [];
const escritas = [];
globalThis.fetch = async (url, options = {}) => {
  const alvo = String(url);
  const json = (data) => ({ ok: true, status: 200, json: async () => data, text: async () => JSON.stringify(data) });
  if (String(options.method || 'GET').toUpperCase() !== 'GET') {
    const corpo = JSON.parse(options.body || 'null');
    escritas.push({ alvo, corpo });
    return json([corpo]);
  }
  if (alvo.includes('select=club_id')) return json([{ club_id: CLUB }]);
  if (alvo.includes('/players_visiveis')) {
    lidas.push('view');
    return temView ? json(linhas) : { ok: false, status: 404, json: async () => ({}), text: async () => '{"code":"PGRST205"}' };
  }
  if (alvo.includes('/players')) { lidas.push('tabela'); return json(linhas); }
  if (alvo.includes('/game_state')) return json([{ key: CLUB, data: game, updated_at: AGORA }]);
  if (alvo.includes('/app_meta')) return json([{ key: CLUB, data: { profile: { schema_version: 1 }, games: [game], active_game_id: 'g1', carne: [], notifications: [] }, updated_at: AGORA }]);
  return json([]);
};
globalThis.window = {
  HARMONIA_SUPABASE: { enabled: true, url: 'https://exemplo-teste.supabase.co', anonKey: 'anon', environment: 'test' },
  location: { hostname: 'teste.local' }, dispatchEvent: () => true, addEventListener: () => {},
};
globalThis.localStorage = {
  _v: {}, getItem(k) { return this._v[k] ?? null; }, setItem(k, v) { this._v[k] = String(v); }, removeItem(k) { delete this._v[k]; },
};
const sessao = (id) => localStorage.setItem('harmonia_auth_session', JSON.stringify({ access_token: 't', user: { id: `u_${id}` } }));

const storage = await import('../appfutebol_run/js/services/storage.supabase.js');
const { validateAndRepairState } = await import('../appfutebol_run/js/domain/state.guard.js');
const local = await import('../appfutebol_run/js/services/storage.local.js');

for (temView of [true, false]) {
  lidas.length = 0;
  sessao('eu');
  const { ok, state } = await storage.loadRemoteState();
  assert.equal(ok, true);
  assert.deepEqual(lidas, temView ? ['view'] : ['view', 'tabela'], 'sem a view, volta para a tabela');

  const texto = JSON.stringify(state);
  for (const alheio of ['48900000001', '48900000003', '48900000004']) {
    assert.ok(!texto.includes(alheio), `telefone alheio nos dados do jogador (view=${temView})`);
  }
  assert.ok(texto.includes('48900000002'), 'o próprio telefone continua lá');

  const reparado = validateAndRepairState(state).state;
  assert.equal(reparado.players.length, 4, 'colega sem telefone não pode sumir da tela');
  assert.equal(new Set(reparado.players.map((p) => p.id)).size, 4);
}

// Cache do aparelho: ida e volta sem perder ninguém.
{
  sessao('eu');
  const { state } = await storage.loadRemoteState();
  local.saveLocalState(state);
  assert.equal(local.loadLocalState().players.length, 4, 'o cache local não descarta colega');
}

// Sem admin na sessão identificada, a linha cortada não volta ao servidor.
{
  sessao('eu');
  const { state } = await storage.loadRemoteState();
  const promovido = structuredClone(state);
  promovido.players.find((p) => p.id === 'eu').is_admin = true;
  promovido.players.find((p) => p.id === 'ana').mens_ok = true;
  escritas.length = 0;
  await storage.saveRemoteState(promovido);
  assert.ok(!escritas.some((e) => e.corpo?.id === 'ana'), 'gravar linha cortada apagaria o telefone');
}

// Admin segue com tudo.
{
  temView = true;
  sessao('adm');
  const { state } = await storage.loadRemoteState();
  assert.equal(state.players.filter((p) => p.phone && !p.contato_oculto).length, 4);
}
console.log('OK — telefone só para o admin, e ninguém some da lista.');
