// Regressão do ranking dos churrascos (10/12/2026).
//
// O cartão prometia a "média do ciclo atual do rodízio" e recortava os N jogos
// mais recentes ordenando por `created_at`. Só que a `ratings_public` não devolve
// `created_at` (de propósito, ver CLAUDE.md): todo jogo empatava, a ordem ficava a
// do PostgREST — a de gravação — e o recorte pegava os N MAIS ANTIGOS. No
// Harmonia, com 15 duplas e 24 churrascos votados, a tela mostrava as notas de
// 17/06 a 07/10 e nenhum dos 9 churrascos seguintes.
//
// Decidido com o William: cada dupla mostra a nota do SEU último churrasco,
// pela data do jogo lida do game_key.
//
// Rodar: node tests/churrasco-nota-recente.regression.mjs

import assert from 'node:assert/strict';
import { latestDuoRatings } from '../appfutebol_run/js/services/ratings.service.js';

const voto = (data, alvo, nota, kind = 'churrasco') =>
  ({ kind, game_key: `game_${data}_2030`, target_id: alvo, score: nota });

// Na ordem em que o banco devolve: mais antigo primeiro, sem created_at.
const votos = [
  voto('2026-06-17', 'a|b', 8), voto('2026-06-17', 'a|b', 9),
  voto('2026-07-29', 'c|d', 5), voto('2026-07-29', 'c|d', 4),
  voto('2026-10-14', 'a|b', 7), voto('2026-10-14', 'a|b', 8), voto('2026-10-14', 'a|b', 9),
  voto('2026-11-11', 'c|d', 3), voto('2026-11-11', 'c|d', 2),
  voto('2026-12-09', 'a|b', 1, 'desempenho'), // voto de jogador não conta
  { kind: 'churrasco', game_key: 'default', target_id: 'c|d', score: 10 }, // chave sem data fica de fora
];

const notas = latestDuoRatings(votos);

assert.equal(notas['a|b'].gameKey, 'game_2026-10-14_2030', 'a dupla mostra o churrasco de outubro, não o de junho');
assert.equal(notas['a|b'].date, '2026-10-14');
assert.equal(notas['a|b'].votes, 3);
assert.equal(notas['a|b'].avg, 8);

assert.equal(notas['c|d'].gameKey, 'game_2026-11-11_2030', 'chave sem data não passa à frente do último churrasco');
assert.equal(notas['c|d'].votes, 2);
assert.equal(notas['c|d'].avg, 2.5);

// A ordem de chegada não muda nada: mais novo primeiro dá o mesmo resultado.
assert.deepEqual(latestDuoRatings([...votos].reverse()), notas);

assert.deepEqual(latestDuoRatings([]), {});
assert.deepEqual(latestDuoRatings(null), {});

console.log('ok — churrasco: nota do último churrasco de cada dupla');
