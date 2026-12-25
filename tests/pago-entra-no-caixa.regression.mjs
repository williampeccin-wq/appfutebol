// Marcar "Pago" não mexia no caixa, e a lista de lançamentos parava em 60 sem
// avisar: o saldo e a lista não fechavam. Rodar: node --test "tests/*.regression.mjs"
process.env.TZ = 'America/Sao_Paulo';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.window = { HARMONIA_SUPABASE: { url: 'http://x', anonKey: 'k' }, location: { hostname: 'teste.local' } };
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.document = { getElementById: () => null, querySelector: () => null };

const agora = new Date();
const ymDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const mes = ymDe(agora);
const mesPassado = ymDe(new Date(agora.getFullYear(), agora.getMonth() - 1, 1));

let linhas = [];
let enviado = null;
let urlLida = '';
globalThis.fetch = async (url, opts = {}) => {
  if (opts.method === 'POST') { enviado = JSON.parse(opts.body); linhas = [...linhas, { id: 'novo', ...enviado }]; }
  else if (String(url).includes('finance_entries')) urlLida = String(url);
  return { ok: true, status: 200, json: async () => (String(url).includes('finance_public') ? [] : linhas) };
};

const { mensalidadeLancada, mesDaMensalidade, pagamentosDoMes } = await import('../appfutebol_run/js/domain/mensalidade.js');
const svc = await import('../appfutebol_run/js/modules/finance/finance.ledger.service.js');
const { renderFinanceScreen } = await import('../appfutebol_run/js/modules/finance/finance.ledger.view.js');

const j = (id, mens_ok) => ({ id, name: `Jogador ${id}`, plays_football: true, position: 'meia', mens_ok });
const snapshot = { players: [j('1', true), j('2', true), j('3', false)], settings: { mens_last_reset_month: mes, mens_amount: 80, mens_expire_date: `${mes}-10` } };

// Pago adiantado: a data é do mês passado, o mês pago é este.
await svc.addLedgerEntry({ kind: 'receita', category: 'mensalidade', amount: 80, date: `${mesPassado}-28`, clubId: 'clube', playerId: '1', cycleId: mes });
assert.deepEqual([enviado.player_id, enviado.cycle_id, enviado.club_id, enviado.source], ['1', mes, 'clube', 'manual']);
assert.match(urlLida, /cycle_id/, 'sem ler o ciclo, o mês pago se perde ao recarregar');
assert.equal(mesDaMensalidade(linhas[0]), mes);
assert.ok(mensalidadeLancada(linhas, '1', mes), 'não oferece lançar de novo');
assert.equal(mensalidadeLancada(linhas, '1', mesPassado), null);
assert.equal(svc.mensalidadeNoCaixa(linhas, mes), 80);
// O dinheiro conta no dia em que entrou.
assert.equal(svc.ledgerSummary(linhas, mes).entMes, 0);
assert.equal(svc.ledgerSummary(linhas, mesPassado).entMes, 80);
// PIX lido pela IA não grava ciclo: vale a data.
assert.equal(mesDaMensalidade({ date: `${mes}-05`, cycle_id: null }), mes);

// Quem está pago sem dinheiro no caixa aparece, com o botão de lançar.
assert.deepEqual(pagamentosDoMes(snapshot, linhas, mes).semLancamento.map((p) => p.id), ['2']);
let html = renderFinanceScreen(snapshot, null, mes);
assert.match(html, /Pagos fora do caixa/);
assert.match(html, /data-action="finance-launch-mens" data-id="2"/);
assert.ok(!html.includes('data-action="finance-launch-mens" data-id="1"'));

// Lançamento comum continua sem jogador nem ciclo.
await svc.addLedgerEntry({ kind: 'despesa', category: 'quadra', amount: 10, date: `${mes}-01`, clubId: 'clube' });
assert.ok(!('player_id' in enviado) && !('cycle_id' in enviado));

// 75 lançamentos no mês: aparecem os 75.
linhas = Array.from({ length: 75 }, (_, i) => ({ id: `l${i}`, kind: 'despesa', category: 'outro', amount: 1, date: `${mes}-01`, description: `Item ${i}` }));
await svc.loadLedgerCache(true);
html = renderFinanceScreen(snapshot, null, mes);
assert.equal(html.match(/data-action="finance-delete-entry"/g).length, 75);

// Os caminhos do app que marcam pago oferecem o lançamento; publicar não corta.
const app = readFileSync(new URL('../appfutebol_run/js/core/app.js', import.meta.url), 'utf8');
const trecho = (de, ate) => app.slice(app.indexOf(de), app.indexOf(ate, app.indexOf(de)));
assert.match(trecho('action === "mark-paid" || action === "mark-debt"', 'function '), /oferecerLancamentoDaMensalidade[\s\S]*oferecerTirarMensalidadeDoCaixa/);
assert.match(trecho('action === "open-pix-review"', 'action === "mark-paid"'), /oferecerLancamentoDaMensalidade\(id, pagoNoPix\)/);
assert.ok(!/slice\(0, 60\)/.test(trecho('action === "finance-publish"', 'publishSummary(')), 'o grupo vê o mês inteiro');
console.log('OK — pago oferece o caixa e a lista mostra o mês inteiro.');
