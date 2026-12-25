// O app com uma pessoa em dois clubes: lê, grava e guarda cache de um só.
import assert from 'node:assert/strict';

const [A, B] = ['aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002'];
const AGORA = '2026-12-24T12:00:00Z';
const sessao = (uid) => JSON.stringify({ access_token: 't', user: { id: uid } });

const memoria = new Map([['harmonia_auth_session', sessao('u_duplo')]]);
globalThis.localStorage = {
  get length() { return memoria.size; },
  key: (i) => [...memoria.keys()][i] ?? null,
  getItem: (k) => memoria.get(k) ?? null,
  setItem: (k, v) => { memoria.set(k, String(v)); },
  removeItem: (k) => { memoria.delete(k); },
};
globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init?.detail; } };
globalThis.window = {
  HARMONIA_SUPABASE: { enabled: true, url: 'https://exemplo-teste.supabase.co', anonKey: 'anon', environment: 'test' },
  location: { hostname: 'teste.local' }, dispatchEvent: () => true, addEventListener: () => {},
};

const jogador = (id, club_id, uid, is_admin) => ({
  id, club_id, auth_user_id: uid, is_admin, updated_at: AGORA,
  data: { id, name: id, active: true, phone: '48900000001' },
});
const players = [
  jogador('duploA', A, 'u_duplo', false), jogador('colegaA', A, 'u_ca', true),
  jogador('duploB', B, 'u_duplo', true), jogador('colegaB', B, 'u_cb', false),
];
const blob = (key) => ({ key, updated_at: AGORA, data: { profile: { schema_version: 1 }, games: [], carne: [{ type: 'carne_rotation', pairs: [], dono: key }] } });
let pedidos = [];
let foraDoAr = false;
let semColunaNaView = false;
globalThis.fetch = async (url, options = {}) => {
  const u = new URL(String(url));
  const metodo = options.method || 'GET';
  const corpo = options.body ? JSON.parse(options.body) : null;
  pedidos.push({ metodo, caminho: u.pathname, q: u.searchParams, corpo });
  if (foraDoAr) throw new Error('offline');
  const json = (data, status = 200) => ({ ok: status < 400, status, json: async () => data, text: async () => '' });
  if (metodo !== 'GET') return json([corpo]);
  const eq = (c) => u.searchParams.get(c)?.replace(/^eq\./, '');
  const porClube = (l) => !eq('club_id') || l.club_id === eq('club_id');
  if (/\/players/.test(u.pathname)) return json(players.filter((p) => porClube(p) && (!eq('auth_user_id') || p.auth_user_id === eq('auth_user_id'))));
  if (u.pathname.endsWith('/clubs')) return json([{ id: A, name: 'Zebra' }, { id: B, name: 'Avaí' }]);
  if (/app_meta/.test(u.pathname)) return json([blob(eq('key'))]);
  if (/game_state/.test(u.pathname)) return json([{ key: eq('key'), data: { game_key: 'g1', game_date: '2027-01-06' }, updated_at: AGORA }]);
  if (/ratings_public/.test(u.pathname)) {
    return semColunaNaView && eq('club_id') ? json({}, 400) : json([{ kind: 'desempenho', game_key: 'g', target_id: 'x', score: 5 }]);
  }
  return json([]);
};

const clube = await import('../appfutebol_run/js/services/clube-ativo.js');
const storage = await import('../appfutebol_run/js/services/storage.supabase.js');
const local = await import('../appfutebol_run/js/services/storage.local.js');
const notas = await import('../appfutebol_run/js/services/ratings.service.js');
const reabrir = () => storage.resetClubKeyCache();

// ---- abre um clube só, e o papel é o daquele clube
let carga = await storage.loadRemoteState();
assert.deepEqual(carga.state.players.map((p) => p.id).sort(), ['colegaA', 'duploA'], 'só os jogadores do clube aberto');
assert.equal(carga.state.players.find((p) => p.id === 'duploA').is_admin, false);
assert.equal(clube.clubeAtivo(), A);
for (const p of pedidos.filter((x) => /presence_confirmations|players_visiveis/.test(x.caminho))) {
  assert.equal(p.q.get('club_id'), `eq.${A}`, `${p.caminho} sem filtro de clube`);
}
await new Promise((r) => { setTimeout(r, 0); });
assert.deepEqual(storage.getMeusClubes().map((c) => c.name), ['Avaí', 'Zebra'], 'o seletor tem os nomes');

// ---- o cache local é do clube
local.saveLocalState(carga.state);
assert.ok(memoria.has(`harmonia_browser_state:${A}`));

// ---- outra aba escolheu o B: esta continua no A até recarregar
clube.escolherClube(B);
assert.equal(clube.clubeAtivo(), A);
assert.equal(clube.comClube().club_id, A);

// ---- "recarrega" no B (o fixado em memória só muda com a troca de sessão ou reload)
clube.fixarClube(B);
reabrir();
const antesDoB = carga.state;
const recusado = await storage.saveRemoteState(antesDoB);
assert.equal(recusado.ok, false, 'estado do A não sobe para outro clube');
assert.equal(local.loadLocalState().players.length, 0, 'o cache do A não aparece no B');
carga = await storage.loadRemoteState();
assert.deepEqual(carga.state.players.map((p) => p.id).sort(), ['colegaB', 'duploB']);
assert.equal(carga.state.carne[0].dono, B, 'o rodízio do A não vaza para o B');
local.saveLocalState(carga.state);
assert.deepEqual([...memoria.keys()].filter((k) => k.startsWith('harmonia_browser_state')), [`harmonia_browser_state:${B}`]);

// ---- grava com o club_id do clube aberto
pedidos = [];
const editado = structuredClone(carga.state);
editado.players.find((p) => p.id === 'colegaB').name = 'Novo nome';
assert.equal((await storage.saveRemoteState(editado)).ok, true);
const upsert = pedidos.find((p) => p.metodo === 'POST' && p.caminho.endsWith('/players'));
assert.equal(upsert.corpo.club_id, B);

// ---- notas do clube aberto, com e sem a migration
pedidos = [];
assert.equal((await notas.fetchRatings({})).rows.length, 1);
assert.equal(pedidos[0].q.get('club_id'), `eq.${B}`);
semColunaNaView = true;
assert.equal((await notas.fetchRatings({})).rows.length, 1, 'antes da migration a leitura cai para a view sem filtro');

// ---- escolha que não vale: clube alheio, pendente, excluído
const abrirCom = async (escolha) => { clube.fixarClube(escolha); reabrir(); await storage.loadRemoteState(); return clube.clubeAtivo(); };
assert.equal(await abrirCom('cccccccc-0000-0000-0000-000000000003'), A, 'clube alheio não abre');
const duploB = players.find((p) => p.id === 'duploB');
duploB.pending = true;
assert.equal(await abrirCom(B), A, 'pendente num clube não tranca a pessoa fora do outro');
duploB.pending = false; duploB.deleted = true;
assert.equal(await abrirCom(B), A, 'excluído num clube também não');
assert.deepEqual(storage.getMeusClubes().map((c) => c.id), [A]);
duploB.deleted = false;

// ---- sem rede, o clube da última vez
assert.equal(await abrirCom(B), B);
foraDoAr = true;
reabrir();
assert.equal((await storage.loadRemoteState()).ok, false);
assert.equal(clube.clubeAtivo(), B);
foraDoAr = false;

// ---- outra pessoa no mesmo aparelho não herda a escolha
memoria.set('harmonia_auth_session', sessao('u_ca'));
assert.equal(clube.clubeAtivo(), null);
memoria.delete('harmonia_auth_session');
assert.deepEqual(clube.comClube(), {});
assert.equal(clube.filtroDoClube(), '');
console.log('OK — o app abre, grava e guarda cache de um clube por vez.');
