// "Adiar uma semana" no rodízio do churrasco (17/12/2026).
//
// Antes não havia adiamento: o atalho era trocar a "Próxima quarta" para a
// semana seguinte. Isso empurrava o calendário, mas a dupla de uma data é
// semana % N, e para a quarta pulada a semana dá -1: a conta dava a volta e
// atribuía o churrasco à ÚLTIMA dupla do ciclo. Às 23h a votação abria pedindo
// nota para quem não fez churrasco, e o servidor aceitava.
//
// Agora a data pulada fica em carne_rotation.skips e não tem dupla — nem no
// cliente (getChurrascoDuo), nem no servidor (submit-rating), que recusa o voto.
//
// Rodar: node tests/churrasco-adiamento.regression.mjs

import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  getChurrascoDuo,
  postponeCarneWeek,
  undoCarnePostpone,
  pruneCarneSkips,
  pendingCarneSkip,
} from '../appfutebol_run/js/domain/carne.js';

// Bloco puro do submit-rating, o mesmo arquivo que vai para produção.
const fonte = readFileSync(new URL('../supabase/functions/submit-rating/index.ts', import.meta.url), 'utf8');
const inicio = fonte.indexOf('// ---- Dupla do churrasco');
const fim = fonte.indexOf('Deno.serve(');
assert.ok(inicio > 0 && fim > inicio, 'o bloco da dupla precisa existir no submit-rating');
const dir = mkdtempSync(join(tmpdir(), 'churrasco-adiamento-'));
const arquivo = join(dir, 'duo.ts');
writeFileSync(arquivo, `${fonte.slice(inicio, fim)}\nexport { churrascoDuoKey, churrascoAdiado };\n`);
const { churrascoDuoKey, churrascoAdiado } = await import(pathToFileURL(arquivo).href);

const PARES = [
  { player1_id: 'p1', player2_id: 'p2' },
  { player1_id: 'p3', player2_id: 'p4' },
  { player1_id: 'p5', player2_id: 'p6' },
];
const jogadores = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].map((id) => ({ id, name: id }));
const chave = (rot, data) => getChurrascoDuo([], rot, jogadores, data)?.key ?? null;

// Visão "próximas semanas": a dupla p1|p2 é a do topo, em 23/12.
const visao = { start_date: '2026-12-23', pairs: PARES };
assert.equal(chave(visao, '2026-12-23'), 'p1|p2');

// ---------------------------------------------------------------- adiar
const adiada = postponeCarneWeek(visao);
assert.equal(adiada.start_date, '2026-12-30', 'o rodízio anda uma semana');
assert.deepEqual(adiada.skips, ['2026-12-23']);
assert.equal(chave(adiada, '2026-12-23'), null, 'a quarta adiada não tem dupla (antes: p5|p6, a última do ciclo)');
assert.equal(chave(adiada, '2026-12-30'), 'p1|p2', 'a dupla do topo pega a quarta seguinte');
assert.equal(chave(adiada, '2027-01-06'), 'p3|p4', 'as outras andam junto');

// Servidor: mesma resposta, e reconhece a data como adiada para recusar o voto.
const blob = (rot) => ({ carne: [{ type: 'carne_rotation', ...rot }] });
for (const data of ['2026-12-16', '2026-12-23', '2026-12-30', '2027-01-06', '2027-01-13']) {
  assert.equal(churrascoDuoKey(blob(adiada), data), chave(adiada, data), `cliente e servidor divergiram em ${data}`);
}
assert.equal(churrascoAdiado(blob(adiada), '2026-12-23'), true);
assert.equal(churrascoAdiado(blob(adiada), '2026-12-30'), false);
assert.equal(churrascoAdiado(blob(visao), '2026-12-23'), false, 'rodízio sem skips continua como antes');

// A data adiada vence até a escala datada antiga (carne_schedule).
const escala = [{ date: '2026-12-23', player1_id: 'p5', player2_id: 'p6' }];
assert.equal(getChurrascoDuo(escala, adiada, jogadores, '2026-12-23'), null);

// ---------------------------------------------------------------- duas vezes
const duas = postponeCarneWeek(adiada);
assert.equal(duas.start_date, '2027-01-06');
assert.deepEqual(duas.skips, ['2026-12-23', '2026-12-30']);
assert.equal(chave(duas, '2027-01-06'), 'p1|p2');

// ---------------------------------------------------------------- desfazer
// Desfaz o adiamento mais recente que ainda não passou.
const desfeita = undoCarnePostpone(duas, '2026-12-17');
assert.equal(desfeita.start_date, '2026-12-30');
assert.deepEqual(desfeita.skips, ['2026-12-23']);
const zerada = undoCarnePostpone(desfeita, '2026-12-17');
assert.equal(zerada.start_date, '2026-12-23');
assert.deepEqual(zerada.skips, []);
assert.equal(chave(zerada, '2026-12-23'), 'p1|p2');
// Depois que a data passou, não há o que desfazer.
assert.deepEqual(undoCarnePostpone(adiada, '2026-12-24'), adiada);

// ---------------------------------------------------------------- aviso e limpeza
assert.equal(pendingCarneSkip(adiada, '2026-12-17'), '2026-12-23');
assert.equal(pendingCarneSkip(adiada, '2026-12-23'), '2026-12-23', 'no próprio dia ainda avisa');
assert.equal(pendingCarneSkip(adiada, '2026-12-24'), '');
// Datas velhas saem; data igual/depois do início sai (o admin voltou o início à mão).
assert.deepEqual(pruneCarneSkips(['2026-10-01', '2026-12-23', 'lixo'], '2026-12-30', '2026-12-17'), ['2026-12-23']);
assert.deepEqual(pruneCarneSkips(['2026-12-23'], '2026-12-23', '2026-12-17'), []);

console.log('ok - churrasco-adiamento');
