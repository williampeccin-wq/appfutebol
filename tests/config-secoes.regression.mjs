// v1.228.0: Config abre com a lista das quatro seções, e cada seção traz só o
// próprio conteúdo. Rodar: node --test "tests/*.regression.mjs"
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.window = { location: { hostname: 'teste.local' }, HARMONIA_SUPABASE: {} };
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { renderConfigScreen } = await import('../appfutebol_run/js/modules/config/config.view.js');

const conteudo = { jogos: '[J]', regras: '[R]', mensalidade: '[M]', avisos: '[A]' };
const lista = renderConfigScreen('', conteudo);
assert.deepEqual([...lista.matchAll(/data-config-secao="(\w+)"/g)].map((m) => m[1]), Object.keys(conteudo));
assert.doesNotMatch(lista, /\[[JRMA]\]/, 'a lista não carrega os formulários');
assert.equal(renderConfigScreen('inexistente', conteudo), lista);
for (const [chave, html] of Object.entries(conteudo)) {
  const tela = renderConfigScreen(chave, conteudo);
  assert.deepEqual(tela.match(/\[[JRMA]\]/g), [html]);
  assert.match(tela, /data-config-secao=""/, 'Voltar leva à lista');
}

// Atalho que aponta para bloco de outra seção abriria a tela sem achar o alvo.
const app = readFileSync(new URL('../appfutebol_run/js/core/app.js', import.meta.url), 'utf8');
assert.match(app, /abrirConfigEm\('jogos', '\.create-game-details'\)/);
assert.match(app, /abrirConfigEm\('mensalidade', '\.mensalidade-config-card'\)/);
console.log('OK — seções do Config.');
