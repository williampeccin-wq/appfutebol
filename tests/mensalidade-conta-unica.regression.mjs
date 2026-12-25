// 24/12/2026: Jogadores dizia "24 pagos" e Financeiro "0 de 26 · faltam 26" no
// mesmo dia; e o grupo lia um saldo antigo.
// Rodar: node --test "tests/*.regression.mjs"
process.env.TZ = 'America/Sao_Paulo';
import assert from 'node:assert/strict';
globalThis.window = { HARMONIA_SUPABASE: { url: 'http://x', anonKey: 'k' }, location: { hostname: 'teste.local' } };
const guardado = { harmonia_auth_session: JSON.stringify({ access_token: 'x', user: { id: 'u' } }) };
globalThis.localStorage = { getItem: (k) => guardado[k] ?? null, setItem: (k, v) => { guardado[k] = v; }, removeItem: () => {} };
globalThis.document = { getElementById: () => null, querySelector: () => null };

const ymDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const agora = new Date();
const mes = ymDe(agora);
const mesPassado = ymDe(new Date(agora.getFullYear(), agora.getMonth() - 1, 1));
const j = (id, extra = {}) => ({ id, name: `Jogador ${id}`, plays_football: true, position: 'meia', mens_ok: true, ...extra });
const players = [
  j('1'), j('2'), j('3', { mens_ok: false }),
  j('g', { position: 'gol', mens_ok: false }),
  j('c', { plays_football: false, in_carne_group: true }),
  j('s', { left_team: true }), j('p', { pending: true }), j('d', { deleted: true }),
];
const lancamentos = [
  { id: 'a', kind: 'receita', category: 'mensalidade', amount: 50, date: `${mesPassado}-10`, player_id: '3' },
  { id: 'b', kind: 'receita', category: 'outro', amount: 620, date: `${mesPassado}-11` },
];
let doBanco = { saldo: 670, total: 2, lancamentos: [] };
let rpcOk = true;
globalThis.fetch = async (url) => (String(url).includes('rpc/caixa_do_clube') ? { ok: rpcOk, json: async () => doBanco } : { ok: true, json: async () => lancamentos });

const { pagamentosDoMes, mesDasMarcas, nomeDoMes, oQueFaltaDefinir } = await import('../appfutebol_run/js/domain/mensalidade.js');
const svc = await import('../appfutebol_run/js/modules/finance/finance.ledger.service.js');
const { renderFinanceScreen, renderPublicFinanceScreen } = await import('../appfutebol_run/js/modules/finance/finance.ledger.view.js');
const { renderPlayersScreen, tagMensalidade } = await import('../appfutebol_run/js/modules/players/players.view.js');
(await import('../appfutebol_run/js/services/clube-ativo.js')).fixarClube('clube');
await svc.loadLedgerCache(true);

const comMensalidade = { players, settings: { mens_last_reset_month: mes, mens_amount: 50, mens_expire_date: `${mes}-10` } };
const semMensalidade = { players, settings: { mens_last_reset_month: mes, mens_amount: 0, mens_expire_date: '' } };
const admin = { id: '1', is_admin: true, role: 'admin' };

// A mesma conta nas duas telas, com o mês escrito.
const r = pagamentosDoMes(comMensalidade, lancamentos, mes);
assert.deepEqual([r.pagos.length, r.pagantes.length, r.faltam.map((p) => p.id)], [2, 3, ['3']]);
const financeiro = renderFinanceScreen(comMensalidade, admin, mes);
const lista = renderPlayersScreen(comMensalidade, j('2'), players);
for (const html of [financeiro, lista]) {
  assert.ok(html.includes(`Mensalidade de ${nomeDoMes(mes)}`));
  assert.ok(html.includes('2 de 3 pagos'));
}
assert.ok(lista.includes('Falta pagar'), 'jogador comum continua vendo quem não pagou');

// Mês passado: a marca já zerou, vale o caixa, e a tela avisa.
assert.deepEqual(pagamentosDoMes(comMensalidade, lancamentos, mesPassado).pagos.map((p) => p.id), ['3']);
assert.match(renderFinanceScreen(comMensalidade, admin, mesPassado), /marcado como pago à mão e não foi lançado não fica registrado/);
// Antes de o admin abrir o app no mês novo, as marcas ainda são do mês velho.
assert.equal(mesDasMarcas({ settings: { mens_last_reset_month: mesPassado } }), mesPassado);

assert.equal(oQueFaltaDefinir({}), 'Defina o valor e o vencimento');
assert.match(renderFinanceScreen(semMensalidade, admin, mes), /Defina o valor e o vencimento[\s\S]*Definir mensalidade/);
assert.ok(!financeiro.includes('Definir mensalidade'));
assert.match(tagMensalidade(players[3]), /Isento/);

// O jogador vê o caixa atual, não uma cópia publicada.
await svc.loadCaixaDoGrupo(mes);
assert.ok(renderPublicFinanceScreen(comMensalidade, mes).includes('670,00'));
doBanco = { ...doBanco, saldo: 1950 };
await svc.loadCaixaDoGrupo(mes, true);
const doGrupo = renderPublicFinanceScreen(comMensalidade, mes);
assert.ok(doGrupo.includes('1.950,00') && !doGrupo.includes('670,00'), 'relê, não fica com o valor da primeira vez');
assert.ok(!/Excluir|finance-submit/.test(doGrupo), 'só leitura');
for (const html of [doGrupo, financeiro]) assert.ok(!/publicar|publicou|publicado/i.test(html));
// Falhou depois de já ter lido: mantém e avisa. Mês ainda não lido: não inventa zero.
rpcOk = false;
await svc.loadCaixaDoGrupo(mes, true);
assert.match(renderPublicFinanceScreen(comMensalidade, mes), /1\.950,00[\s\S]*podem estar desatualizados/);
await svc.loadCaixaDoGrupo(mesPassado);
assert.match(renderPublicFinanceScreen(comMensalidade, mesPassado), /Não consegui carregar/);
console.log('OK — uma conta só, mês escrito e caixa sempre atual.');
