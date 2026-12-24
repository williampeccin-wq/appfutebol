// 24/12/2026: o Início anunciava "Hoje no Convocados · Aberto" para jogo vencido
// e também para jogo da semana que vem; e um 02:00 digitado errado passava de
// jogo em jogo pelo formulário.
// Rodar: node --test "tests/*.regression.mjs"
process.env.TZ = 'America/Sao_Paulo';
import assert from 'node:assert/strict';
const { situacaoDoJogo, jogoVencido, rotuloDoDia, diaLocalIso, horarioDeMadrugada } = await import('../appfutebol_run/js/domain/proximo-jogo.js');
const { renderSemJogoVigente } = await import('../appfutebol_run/js/modules/game/proximo-jogo.view.js');

const HOJE = '2026-12-24';
const j = (game_date, game_time = '20:30') => ({ game_date, game_time, open: true });

assert.equal(jogoVencido(j('2026-12-23'), HOJE), true);
assert.equal(jogoVencido(j(HOJE), HOJE), false, 'vale até o fim do dia');
assert.equal(situacaoDoJogo(j('2026-12-09'), [j('2026-12-09')], HOJE).tipo, 'nenhum');
assert.equal(situacaoDoJogo({}, [], HOJE).tipo, 'nenhum', 'clube novo, sem data');
assert.equal(situacaoDoJogo(j('2026-12-30'), [], HOJE).tipo, 'vigente');
const outro = situacaoDoJogo(j('2026-12-09'), [j('2027-01-06'), j('2026-12-09'), j('2026-12-30')], HOJE);
assert.deepEqual([outro.tipo, outro.jogo.game_date], ['outro', '2026-12-30'], 'o futuro mais próximo');

assert.equal(rotuloDoDia(j(HOJE), HOJE), 'Hoje');
assert.equal(rotuloDoDia(j('2026-12-30'), HOJE), 'Próximo jogo · quarta');

// 23h de Brasília já é o dia seguinte em UTC.
assert.equal(diaLocalIso(new Date('2026-12-30T02:00:00Z')), '2026-12-29');

assert.equal(horarioDeMadrugada('02:00'), true);
for (const h of ['06:00', '14:00', '23:00', '', null]) assert.equal(horarioDeMadrugada(h), false);

const nenhum = { tipo: 'nenhum', jogo: null };
assert.match(renderSemJogoVigente(nenhum, { admin: true }), /Nenhum jogo marcado[\s\S]*Marcar próximo jogo/);
const doJogador = renderSemJogoVigente(nenhum);
assert.match(doJogador, /O próximo jogo ainda não foi marcado/);
assert.ok(!doJogador.includes('<button'), 'jogador não marca jogo');
console.log('OK — jogo vencido, hoje, próximo e madrugada.');
