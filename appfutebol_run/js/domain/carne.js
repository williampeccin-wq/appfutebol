// Lógica pura do rodízio de churrasco (sem DOM, sem fetch).
// Importada por app.js e testada diretamente.

// Sentinela do "Grupo": quando o número de integrantes do churrasco é ímpar,
// sobra alguém sem par. O admin escala o GRUPO (todo mundo) como dupla dessa
// pessoa em vez de deixá-la sozinha. Não é um jogador: é um id reservado que
// nunca colide com id real e atravessa rodízio, votação e ranking como se fosse
// o segundo integrante.
export const CARNE_GROUP_ID = '__grupo__';
export const CARNE_GROUP_NAME = 'Grupo';

export function isCarneGroupId(id) {
  return String(id ?? '') === CARNE_GROUP_ID;
}

export function carneGroupMember() {
  return { id: CARNE_GROUP_ID, name: CARNE_GROUP_NAME, is_carne_group: true };
}

export function carneDiffDays(aIso, bIso) {
  const noon = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00`).getTime();
  return Math.round((noon(aIso) - noon(bIso)) / 86400000);
}

// Dupla responsável pelo churrasco de um jogo.
//
// scheduleEntries : carne_schedule já resolvidos e ordenados por data
//                   [{ date, player1_id, player2_id }, ...]
// rotation        : { start_date, pairs: [{ player1_id, player2_id }] }
// players         : array de jogadores do snapshot (para resolver nome)
// gameIso         : data do jogo no formato YYYY-MM-DD
//
// Prioridade: entrada datada (carne_schedule) exata > cálculo do rodízio.
export function getChurrascoDuo(scheduleEntries, rotation, players, gameIso) {
  if (!gameIso) return null;
  // Semana adiada pelo admin: ninguém faz churrasco, então não há dupla a
  // votar. Vence até a escala datada — o adiamento é a decisão mais recente.
  if (isCarneDateSkipped(rotation, gameIso)) return null;

  const findPlayer = (id) => {
    if (isCarneGroupId(id)) return carneGroupMember();
    return (players || []).find((p) => String(p.id) === String(id)) || { id, name: 'Jogador' };
  };

  const override = (scheduleEntries || [])
    .find((e) => String(e?.date || '').slice(0, 10) === gameIso);
  if (override) {
    const key = [String(override.player1_id), String(override.player2_id)].sort().join('|');
    return { player1: findPlayer(override.player1_id), player2: findPlayer(override.player2_id), key };
  }

  const pairs = Array.isArray(rotation?.pairs) ? rotation.pairs : [];
  const startIso = String(rotation?.start_date || '').slice(0, 10);
  if (!pairs.length || !startIso) return null;
  const week = Math.round(carneDiffDays(gameIso, startIso) / 7);
  const idx = ((week % pairs.length) + pairs.length) % pairs.length;
  const pair = pairs[idx];
  if (!pair) return null;
  const key = [String(pair.player1_id), String(pair.player2_id)].sort().join('|');
  return { player1: findPlayer(pair.player1_id), player2: findPlayer(pair.player2_id), key };
}

// ---------------------------------------------------------------- adiamento
//
// "Adiar uma semana" empurra o rodízio inteiro: a dupla do topo passa para a
// quarta seguinte e todas as outras andam junto. A data pulada fica anotada em
// rotation.skips, para que nenhuma dupla responda por ela — sem isso a conta
// semana % N dá a volta e atribui a quarta adiada à ÚLTIMA dupla do ciclo, e a
// votação abriria pedindo nota para quem não fez churrasco.
//
// A mesma regra está no submit-rating (churrascoDuoKey); o teste
// churrasco-alvo-servidor exige que os dois concordem.

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function carneAddDaysIso(iso, days) {
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function carneSkips(rotation) {
  const raw = Array.isArray(rotation?.skips) ? rotation.skips : [];
  return [...new Set(raw.map((s) => String(s || '').slice(0, 10)).filter((s) => ISO_RE.test(s)))].sort();
}

export function isCarneDateSkipped(rotation, iso) {
  const day = String(iso || '').slice(0, 10);
  return !!day && carneSkips(rotation).includes(day);
}

// Quantos dias uma data adiada continua guardada depois de passar. Ela só
// importa enquanto a votação daquela quarta poderia abrir; 4 semanas é folga.
export const CARNE_SKIP_KEEP_DAYS = 28;

// Limpa a lista antes de gravar: descarta data inválida, data que já ficou para
// trás há mais de CARNE_SKIP_KEEP_DAYS e data igual ou posterior ao início do
// rodízio (se o admin voltou o início para antes dela, o adiamento foi desfeito
// à mão e a data volta a ter dupla no calendário).
export function pruneCarneSkips(skips, startIso, todayIso) {
  const start = String(startIso || '').slice(0, 10);
  return carneSkips({ skips }).filter((s) =>
    (!start || s < start) && (!todayIso || carneDiffDays(todayIso, s) <= CARNE_SKIP_KEEP_DAYS));
}

// A data adiada que ainda vem pela frente (ou é hoje), para avisar na tela.
export function pendingCarneSkip(rotation, todayIso) {
  const futuras = carneSkips(rotation).filter((s) => s >= String(todayIso || '').slice(0, 10));
  return futuras.length ? futuras[futuras.length - 1] : '';
}

// view: a visão "próximas semanas" (start_date = data da dupla do topo).
export function postponeCarneWeek(view) {
  const start = String(view?.start_date || '').slice(0, 10);
  if (!ISO_RE.test(start)) return view;
  return {
    ...view,
    start_date: carneAddDaysIso(start, 7),
    skips: carneSkips({ skips: [...carneSkips(view), start] }),
  };
}

// Desfaz o adiamento mais recente que ainda não passou: a data volta a ter
// churrasco e o rodízio recua uma semana.
export function undoCarnePostpone(view, todayIso) {
  const skip = pendingCarneSkip(view, todayIso);
  const start = String(view?.start_date || '').slice(0, 10);
  if (!skip || !ISO_RE.test(start)) return view;
  return {
    ...view,
    start_date: carneAddDaysIso(start, -7),
    skips: carneSkips(view).filter((s) => s !== skip),
  };
}
