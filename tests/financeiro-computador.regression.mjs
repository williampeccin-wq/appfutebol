// Financeiro no computador: ano por jogador, extrato, conferência, CSV e leitura
// paginada do caixa. Rodar: node --test "tests/*.regression.mjs"
process.env.TZ = 'America/Sao_Paulo';
import assert from 'node:assert/strict';
globalThis.window = { HARMONIA_SUPABASE: { url: 'http://x', anonKey: 'k' }, location: { hostname: 'teste.local' } };
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.document = { getElementById: () => null, querySelector: () => null };

const s = await import('../appfutebol_run/js/modules/finance/finance.desktop.service.js');
const svc = await import('../appfutebol_run/js/modules/finance/finance.ledger.service.js');
const { renderFinanceDesktop } = await import('../appfutebol_run/js/modules/finance/finance.desktop.view.js');

const hoje = new Date(2026, 11, 24);
const j = (id, name, extra = {}) => ({ id, name, plays_football: true, position: 'meia', mens_ok: true, ...extra });
const snapshot = {
  settings: { mens_last_reset_month: '2026-12', mens_amount: 80, mens_expire_date: '2026-12-10' },
  players: [j('1', 'Bruno'), j('2', 'André'), j('3', 'Caio', { mens_ok: false }), j('g', 'Gol', { position: 'gol' }), j('x', 'Saiu', { left_team: true }), j('y', 'Saiu sem pagar', { left_team: true })],
};
const mens = (id, player_id, date, cycle_id, amount = 80) => ({ id, kind: 'receita', category: 'mensalidade', amount, date, player_id, cycle_id, source: 'manual' });
const caixa = [
  mens('a', '1', '2026-11-28', '2026-12'), mens('b', '1', '2026-11-05', null), mens('c', 'x', '2026-03-05', '2026-03'), mens('t', null, '2026-02-10', null, 620),
  { id: 'd', kind: 'despesa', category: 'quadra', amount: 100.1, date: '2025-12-30', description: 'Quadra' },
  { id: 'e', kind: 'despesa', category: 'material', amount: 50.2, date: '2026-12-01', description: '=HYPERLINK("x")' },
];

// Grade: a ordem é alfabética, isento fica fora, quem saiu fica se pagou no ano.
const g = s.gradeDoAno(snapshot, caixa, 2026, {}, hoje);
assert.deepEqual(g.linhas.map((l) => l.nome), ['André', 'Bruno', 'Caio', 'Saiu']);
const estado = (nome, mes) => g.linhas.find((l) => l.nome === nome).celulas[mes - 1].estado;
assert.equal(estado('Bruno', 12), 'pago', 'pago adiantado conta no mês pago');
assert.equal(estado('Bruno', 11), 'pago');
assert.equal(estado('André', 12), 'fora');
assert.equal(estado('Caio', 12), 'aberto');
assert.equal(estado('Caio', 11), 'vazio', 'mês passado sem lançamento não vira dívida');
assert.equal(estado('Saiu', 12), 'vazio');
assert.equal(s.gradeDoAno(snapshot, caixa, 2026, {}, new Date(2026, 5, 1)).linhas[0].celulas.length, 12);
assert.equal(s.gradeDoAno({ ...snapshot, settings: { mens_last_reset_month: '2026-06' } }, [], 2026, {}, hoje).linhas[0].celulas[6].estado, 'futuro');
// O total lançado de uma vez aparece e a coluna fecha com o caixa.
assert.equal(g.semJogador[1], 620);
assert.equal(g.total, 80 * 3 + 620);
assert.deepEqual(s.gradeDoAno(snapshot, caixa, 2026, { soAbertos: true }, hoje).linhas.map((l) => l.nome), ['Caio']);
assert.deepEqual(s.gradeDoAno(snapshot, caixa, 2026, { busca: 'andre' }, hoje).linhas.map((l) => l.nome), ['André']);

// Extrato: saldo anterior, linha a linha e o filtro que não mexe no saldo.
const nomes = new Map(snapshot.players.map((p) => [p.id, p.name]));
const dez = s.extrato(caixa, nomes, { ano: 2026, mes: '2026-12' });
assert.deepEqual([dez.anterior, dez.saidas, dez.final], [759.9, 50.2, 709.7]);
assert.equal(dez.final, svc.ledgerSummary(caixa, '2026-12').saldo.toFixed(2) * 1);
const ano = s.extrato(caixa, nomes, { ano: 2026 });
assert.equal(ano.anterior, -100.1);
assert.deepEqual(ano.linhas.map((r) => r.id), ['t', 'c', 'b', 'a', 'e']);
const soMens = s.extrato(caixa, nomes, { ano: 2026, categoria: 'mensalidade', busca: 'bruno' });
assert.deepEqual([soMens.linhas.length, soMens.linhas[1].saldo, soMens.filtrado], [2, 759.9, true]);

// Conferência com o banco.
assert.deepEqual(['1.234,56', '1234,5', 'R$ 80', '-450,00', '1.250', '80.5', '', 'abc'].map(s.lerValor), [1234.56, 1234.5, 80, -450, 1250, 80.5, null, null]);
assert.equal(s.conferirComBanco('709,70', 709.7).estado, 'bate');
assert.deepEqual(s.conferirComBanco('789,70', 709.7, 80), { estado: 'difere', diferenca: 80, explicada: true });
assert.equal(s.conferirComBanco('629,70', 709.7, 80).explicada, false);
assert.equal(s.conferirComBanco('', 1).estado, 'vazio');
assert.equal(s.conferirComBanco('x', 1).estado, 'invalido');

// CSV: abre no Excel em português e texto não vira fórmula.
const csv = s.csvDoExtrato(dez, (d) => d.split('-').reverse().join('/'));
assert.ok(csv.startsWith('\ufeffData;Descrição;'));
assert.ok(csv.includes(`01/12/2026;"'=HYPERLINK(""x"")";Material;;50,20;709,70`), csv);
assert.equal(s.paraCsv([['-450,00', '-1.234,56', '-2+3', '@x']]), "\ufeff-450,00;-1.234,56;'-2+3;'@x\r\n");
assert.match(s.csvDaGrade(g, (ym) => ym), /Caio;.*em aberto;0,00/);

// O caixa passa de 1000 linhas: o saldo soma todas; página que falha não vale.
let banco = Array.from({ length: 2300 }, (_, i) => ({ id: `l${i}`, kind: 'receita', category: 'outro', amount: 1, date: '2026-01-01' }));
let falhar = -1;
let patch = null;
let gravadas = [{ id: 'l1' }];
globalThis.fetch = async (url, opts = {}) => {
  if (opts.method === 'PATCH') { patch = { url, body: JSON.parse(opts.body) }; return { ok: true, status: 200, json: async () => gravadas }; }
  const [de, ate] = opts.headers.Range.split('-').map(Number);
  if (de === falhar) return { ok: false, status: 500 };
  return { ok: true, status: 206, json: async () => banco.slice(de, ate + 1) };
};
assert.equal((await svc.loadLedgerCache(true)).rows.length, 2300);
falhar = 1000;
assert.equal((await svc.loadLedgerCache(true)).ok, false);
assert.equal(svc.getCachedLedger().length, 2300, 'a falha não troca o caixa por um pedaço');
falhar = -1;

// A aba relê sozinha: a leitura antiga que chega por último não volta o caixa.
const fetchNormal = globalThis.fetch;
let soltar;
globalThis.fetch = () => new Promise((r) => { soltar = () => r({ ok: true, json: async () => [{ id: 'velho' }] }); });
const atrasada = svc.loadLedgerCache(true);
globalThis.fetch = fetchNormal;
await svc.loadLedgerCache(true);
soltar();
await atrasada;
assert.equal(svc.getCachedLedger().length, 2300);

// Editar: só campos permitidos, e zero linha gravada é falha.
assert.equal((await svc.updateLedgerEntry('l1', { amount: 10.129, date: '2026-01-02', source: 'pix_ia', club_id: 'outro' })).ok, true);
assert.deepEqual(patch.body, { date: '2026-01-02', amount: 10.13 });
gravadas = [];
assert.equal((await svc.updateLedgerEntry('l1', { amount: 5 })).reason, 'not_updated');
assert.equal((await svc.updateLedgerEntry('l1', { amount: 0 })).reason, 'invalid');

// Markup: nome de jogador é digitado por qualquer um e não pode virar HTML.
banco = [{ id: 'p', kind: 'receita', category: 'mensalidade', amount: 80, date: '2026-12-02', player_id: '1', source: 'pix_ia' }, { ...caixa[4], description: '<img src=x>' }];
await svc.loadLedgerCache(true);
const ui = { visao: 'mensalidades', ano: 2026, mes: '', categoria: '', busca: '', soAbertos: false, sel: { id: '3', ym: '2026-12' }, editando: '', destaque: '', banco: '' };
const mau = { ...snapshot, players: [...snapshot.players, j('9', '<b>x</b>')] };
const grade = renderFinanceDesktop(mau, ui);
assert.ok(!grade.includes('<b>x</b>') && grade.includes('&lt;b&gt;x'));
assert.match(grade, /data-action="mark-paid" data-id="3"/);
const tela = renderFinanceDesktop(mau, { ...ui, visao: 'caixa', ano: 2025 });
assert.ok(!tela.includes('<img src=x>'));
assert.ok(!renderFinanceDesktop(mau, { ...ui, visao: 'caixa' }).includes('data-fpc="editar"'), 'valor do comprovante PIX não se corrige');
// Roda a cada desenho, em TODAS as abas: sem nada digitado, não pode quebrar.
const c = await import('../appfutebol_run/js/modules/finance/finance.desktop.controller.js');
c.devolverDigitacao(c.guardarDigitacao({ querySelectorAll: () => [] }));
c.devolverDigitacao();
assert.equal(c.usarFinanceDesktop(), false, 'sem matchMedia, vale a tela do celular');
console.log('OK — Financeiro no computador.');
