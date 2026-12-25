// 24/12/2026, v1.226.0: menu com cinco itens e nome embaixo, "você" no topo sem
// perder a posição real, nome curto sem confundir pessoas, e aniversário só da
// semana corrente. Rodar: node --test "tests/*.regression.mjs"
process.env.TZ = 'America/Sao_Paulo';
import assert from 'node:assert/strict';
globalThis.window = { location: { hostname: 'teste.local' }, HARMONIA_SUPABASE: {} };
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.document = { getElementById: () => null, querySelector: () => null };

const { nomesCurtos, euPrimeiro } = await import('../appfutebol_run/js/domain/nomes.js');
const { aniversariantesDaSemana } = await import('../appfutebol_run/js/domain/aniversarios.js');
const { renderBottomNav, renderMaisScreen } = await import('../appfutebol_run/js/modules/nav/nav.view.js');
const { renderPerfil } = await import('../appfutebol_run/js/modules/players/perfil.view.js');

const curtos = nomesCurtos([
  { id: 1, name: 'João Pereira' }, { id: 2, name: 'João da Silva Prado' }, { id: 3, name: 'Feijó' },
  { id: 4, name: 'Ana Souza' }, { id: 5, name: 'Léo Alves Costa' }, { id: 6, name: 'Léo Dias Costa' }, { id: 7, name: '' },
]);
assert.deepEqual([...'1234567'].map((id) => curtos.get(id)),
  ['João Pereira', 'João Prado', 'Feijó', 'Ana S.', 'Léo Alves Costa', 'Léo Dias Costa', '']);
assert.deepEqual(euPrimeiro([1, 2, 3], (n) => n === 3), [3, 1, 2]);

const j = (id, birthDate, extra = {}) => ({ id, name: id, birthDate, ...extra });
const da = (hoje, lista) => aniversariantesDaSemana(lista, hoje).map((a) => `${a.player.id} ${a.dia}`);
const lista = [j('a', '1990-12-11'), j('b', '1990-12-27'), j('c', '1990-12-21'), j('saiu', '1990-12-24', { left_team: true })];
assert.deepEqual(da(new Date(2026, 11, 24, 22), lista), ['c 2026-12-21', 'b 2026-12-27'], 'o do dia 11 já passou');
assert.deepEqual(da(new Date(2026, 11, 30), [j('jan', '1990-01-02')]), ['jan 2027-01-02'], 'semana que vira o ano');

const admin = { id: 'a', is_admin: true, role: 'admin' };
const abas = (html) => [...html.matchAll(/data-tab="(\w+)"/g)].map((m) => m[1]);
const menu = renderBottomNav('carne', admin, {});
assert.deepEqual(abas(menu), ['home', 'weekly_game', 'players', 'finance', 'mais']);
assert.match(menu, /is-active" type="button" data-tab="mais"/, 'aba de dentro do Mais acende o Mais');
for (const nome of ['Início', 'Jogo', 'Jogadores', 'Financeiro', 'Mais']) assert.ok(menu.includes(`<span>${nome}</span>`));
assert.deepEqual(abas(renderMaisScreen({}, admin)), ['carne', 'championship', 'perfil', 'config']);
assert.ok(!abas(renderMaisScreen({}, { id: 'b' })).includes('config'), 'jogador não vê Config');

const perfil = renderPerfil({ id: 'b', name: 'Bia', plays_football: true, position: 'meia', birthDate: '' }, { podeEntrarComDigital: true });
assert.match(perfil, /Entrar com digital ou rosto/);
assert.ok(perfil.indexOf('Excluir minha conta') > perfil.indexOf('<footer'), 'excluir fica no rodapé, longe de Sair');
assert.ok(perfil.indexOf('logout-button') < perfil.indexOf('<footer'));
console.log('OK — menu, perfil, nomes e aniversários.');
