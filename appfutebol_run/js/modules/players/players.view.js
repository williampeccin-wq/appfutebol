import {
  formatBirthDate,
  formatPhone,
  getInitials,
  getAvatarHtml,
  getPositionLabel,
  getRoleLabel,
  isAdmin,
  isConfirmed,
  isCurrentPlayer,
  isoToDisplay,
  listActivePlayers,
  listCarneOnly,
  listJogadores,
  listPlayers,
} from './players.service.js';
import { getCachedRatings, latestDuoRatings } from '../../services/ratings.service.js';
import { isVotingEnabled } from '../../core/flags.js';
import { isMensalidadeExempt } from '../../domain/authz.js';
import { isPro } from '../../domain/gating.js';
import { presencaAutomatica } from '../../domain/club-profile.js';
import { isMensOkEffective } from '../../domain/rules.engine.js';
import { jogadoresPagantes, mensalidadeDefinida, mesDasMarcas, nomeDoMes, oQueFaltaDefinir } from '../../domain/mensalidade.js';
import { euPrimeiro, nomesCurtos } from '../../domain/nomes.js';
import { CARNE_GROUP_ID, CARNE_GROUP_NAME, isCarneGroupId } from '../../domain/carne.js';

function isCarneOnly(player) {
  return player?.plays_football === false;
}

function isFinancePending(player, game) {
  return !isMensalidadeExempt(player) && !isMensOkEffective(player, game);
}

// Etiqueta de pagamento, visível para todo jogador. Goleiro isento não deve nada.
export function tagMensalidade(player) {
  if (isMensalidadeExempt(player)) return '<span class="tag is-neutral">Isento</span>';
  return isMensOkEffective(player) ? '<span class="tag is-ok">Pago</span>' : '<span class="tag is-warn">Falta pagar</span>';
}

function renderFinanceControls(player, currentPlayer, game) {
  if (isMensalidadeExempt(player)) return '<span class="switch-placeholder">—</span>';

  const isPaid = !isFinancePending(player, game);
  const action = isPaid ? 'mark-debt' : 'mark-paid';
  const label = isPaid ? 'Pago' : 'Falta pagar';

  if (!isAdmin(currentPlayer)) {
    return `
      <span class="switch-label static-finance-label ${isPaid ? 'is-ok' : 'is-warn'}">
        ${label}
      </span>
    `;
  }

  // Comprovante PIX enviado pelo jogador, mas sem E2E legível → aguarda revisão.
  const review = (!isPaid && player.mens_review && typeof player.mens_review === 'object') ? player.mens_review : null;
  const reviewChip = review ? `
    <button
      class="btn btn-secondary btn-sm pix-review-chip"
      type="button"
      data-action="open-pix-review"
      data-id="${player.id}"
      title="Comprovante enviado: ${escapeAttr(review.beneficiary || '')} · ${review.amount ? `R$ ${Number(review.amount).toFixed(2).replace('.', ',')}` : 's/ valor'} · ${review.date || 's/ data'}"
    >📷 Revisar</button>
  ` : '';

  // Pago via PIX (comprovante do próprio jogador) → selo clicável com detalhes.
  const payment = (isPaid && player.mens_payment && typeof player.mens_payment === 'object') ? player.mens_payment : null;
  const paidChip = payment ? `
    <button
      class="btn btn-secondary btn-sm pix-review-chip"
      type="button"
      data-action="open-pix-info"
      data-id="${player.id}"
      title="Pago via PIX — toque para ver detalhes"
    >📷 PIX</button>
  ` : '';

  return `
    ${reviewChip}
    ${paidChip}
    <button
      class="switch-control ${isPaid ? 'is-on' : 'is-off'}"
      type="button"
      data-action="${action}"
      data-id="${player.id}"
      aria-pressed="${isPaid ? 'true' : 'false'}"
      title="${isPaid ? 'Desmarcar pagamento' : 'Marcar como pago'}"
    >
      <span class="switch-track"><span class="switch-thumb"></span></span>
      <span class="switch-label ${isPaid ? 'is-ok' : 'is-warn'}">${label}</span>
    </button>
  `;
}

function escapeAttr(value) {
  return String(value || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}



function renderAdminGameRemovalControl(player, currentPlayer, confirmed) {
  if (!isAdmin(currentPlayer)) return '';
  if (isCarneOnly(player)) return '<span class="switch-placeholder">—</span>';

  const action = confirmed ? 'admin-remove-from-game' : 'admin-add-to-game';
  const label = confirmed ? 'Dentro' : 'Fora';

  return `
    <button
      class="switch-control ${confirmed ? 'is-on' : 'is-off'}"
      type="button"
      data-action="${action}"
      data-id="${player.id}"
      aria-pressed="${confirmed ? 'true' : 'false'}"
      title="${confirmed ? 'Remover do jogo' : 'Incluir no jogo'}"
    >
      <span class="switch-track"><span class="switch-thumb"></span></span>
      <span class="switch-label ${confirmed ? 'is-ok' : 'is-neutral'}">${label}</span>
    </button>
  `;
}

function renderPlayerManagementCard(currentPlayer, snapshot) {
  if (!isAdmin(currentPlayer)) return '';

  return `
    <section class="card" id="player-management-card">
      <details class="player-create-details" id="player-form-details">
        <summary class="player-create-summary">
          <span class="card-title" id="player-management-title">Novo jogador</span>
          <span class="btn btn-secondary btn-sm player-create-open-indicator">Adicionar jogador</span>
        </summary>
      <div class="player-admin-form">
        <input id="new-name" class="input" type="text" placeholder="Nome" />
        <input id="new-phone" class="input" type="tel" placeholder="Telefone" />
        <input id="new-birthdate" class="input" type="tel" inputmode="numeric" placeholder="DD/MM/AAAA" maxlength="10" data-date-mask />

        <label class="player-photo-upload">
          <span class="player-photo-preview" id="new-photo-preview">Foto</span>
          <span class="player-photo-upload-copy">
            <strong>Foto do jogador</strong>
            <small>Selecionar ou trocar foto</small>
          </span>
          <input id="new-photo" type="file" accept="image/*" />
        </label>

        <select id="new-role" class="input">
          <option value="player">Jogador</option>
          <option value="carne">Churrasco</option>
        </select>

        <select id="new-position" class="input" data-role-dependent="position">
          <option value="gol">Goleiro</option>
          <option value="zag">Zagueiro</option>
          <option value="meia">Meia</option>
          <option value="atk">Atacante</option>
        </select>

        ${isPro()
          ? `<label><input id="new-admin" type="checkbox" /> Admin</label>`
          : `<label class="pro-lock-toggle" data-action="pro-upsell" data-feature="Multi-admin"><input id="new-admin" type="checkbox" disabled /> 🔒 Admin <span style="opacity:.7;">(Pro)</span></label>`}
        <label><input id="new-mens" type="checkbox" checked /> Mensalidade OK</label>
        <label id="gk-pays-group" style="display:none;"><input id="new-gk-pays" type="checkbox" /> Goleiro paga mensalidade</label>
        ${presencaAutomatica(snapshot)
          ? '<label><input id="new-auto-presenca" type="checkbox" checked /> Entra automaticamente nos jogos</label>'
          : ''}

        <div class="player-admin-actions"><button class="btn btn-primary" type="button" data-action="add-player">Adicionar</button><button class="btn btn-secondary" type="button" data-action="cancel-edit" id="cancel-edit-button" style="display:none;">Cancelar</button></div>
      </div>
      </details>
    </section>
  `;
}

function renderSelfProfileCard(currentPlayer) {
  // Edição do próprio cadastro fica concentrada na Home, recolhida atrás do botão Editar.
  return '';
}

// Fila de aprovação (admin): auto-cadastros aguardando liberação para o grupo.
function renderPendingApprovalCard(pendingPlayers, currentPlayer) {
  if (!isAdmin(currentPlayer) || !pendingPlayers.length) return '';
  return `
    <section class="card pending-approval-card">
      <div class="pending-approval-head">
        <span class="card-title">Pendentes de aprovação</span>
        <span class="pending-approval-count">${pendingPlayers.length}</span>
      </div>
      <p class="footer-note">Cadastros novos aguardando sua liberação para entrar no grupo.</p>
      <div class="pending-approval-list">
        ${pendingPlayers.map((p) => `
          <div class="pending-approval-row">
            <div class="pending-approval-id">
              <strong>${escapeHtml(p.name || 'Sem nome')}</strong>
              <small>${escapeHtml(p.phone || '')}</small>
            </div>
            <div class="pending-approval-actions">
              <button class="btn btn-primary btn-sm" type="button" data-action="approve-player" data-id="${escapeAttr(p.id)}">Aprovar</button>
              <button class="btn btn-danger btn-sm" type="button" data-action="reject-player" data-id="${escapeAttr(p.id)}">Recusar</button>
            </div>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}




export function renderPlayersScreen(snapshot, currentPlayer, projectedPlayers = null, editingPlayerId = null, activeFilter = 'all') {
  const allSourcePlayers = Array.isArray(projectedPlayers) && projectedPlayers.length ? projectedPlayers : listPlayers();
  const orderedAll = [...allSourcePlayers].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  // Auto-cadastro pendente NÃO é membro: sai das listas/contagens de membro e
  // aparece só na fila de aprovação do admin (renderPendingApprovalCard).
  const pendingPlayers = orderedAll.filter((player) => player.pending === true);
  const leftTeamPlayers = orderedAll.filter((player) => player.pending !== true && player.left_team === true);
  const orderedPlayers = orderedAll.filter((player) => player.pending !== true && !player.left_team);
  const activePlayers = orderedPlayers;
  const allPlayers = activePlayers;
  const jogadores = activePlayers.filter((player) => player.plays_football !== false);
  const carneGroup = activePlayers.filter((player) => player.in_carne_group === true);
  // "Somente churrasco" = qualquer perfil que não joga (independente do grupo), para
  // garantir que todos sejam editáveis aqui na aba Jogadores.
  const carneOnly = activePlayers.filter((player) => player.plays_football === false);
  const jogadoresFinanceiros = jogadoresPagantes(jogadores);
  const mensDue = String(snapshot?.settings?.mens_expire_date || '').slice(0, 10);
  const periodGame = { mens_expire_date: mensDue };
  const pagosList = jogadoresFinanceiros.filter((player) => isMensOkEffective(player, periodGame));
  const pendentesList = jogadoresFinanceiros.filter((player) => !isMensOkEffective(player, periodGame));
  const dentroDoJogoList = jogadores.filter((player) => player.isConfirmed === true);
  const emDia = pagosList.length;
  const pendentes = pendentesList.length;
  const adimplencia = jogadoresFinanceiros.length ? Math.round((emDia / jogadoresFinanceiros.length) * 100) : 100;
  const mensDueLabel = mensDue ? mensDue.split('-').reverse().join('/') : 'não definido';

  // Os contadores do topo também servem de filtro da lista. A contagem de cada
  // pill continua sendo o total do grupo — quem muda é só a lista renderizada.
  const FILTERS = [
    { key: 'all', label: 'Todos', tone: 'is-active', list: jogadores },
    { key: 'paid', label: 'Pagos', tone: 'is-ok', list: pagosList },
    { key: 'pending', label: 'Falta pagar', tone: 'is-warn', list: pendentesList },
    { key: 'in_game', label: 'Dentro do jogo', tone: 'is-ok', list: dentroDoJogoList },
  ];
  const currentFilter = FILTERS.some((f) => f.key === activeFilter) ? activeFilter : 'all';
  const souEu = (player) => isCurrentPlayer(player, currentPlayer);
  const visibleJogadores = euPrimeiro((FILTERS.find((f) => f.key === currentFilter) || FILTERS[0]).list, souEu);
  const isFiltered = currentFilter !== 'all';
  const emptyFilterMessages = {
    paid: 'Ningu\u00e9m com a mensalidade em dia neste per\u00edodo.',
    pending: 'Todo mundo pagou.',
    in_game: 'Ningu\u00e9m confirmado no jogo ainda.',
  };

  return `
    <section class="section-stack">
      ${renderPlayerManagementCard(currentPlayer, snapshot)}
      ${renderPendingApprovalCard(pendingPlayers, currentPlayer)}
      ${renderSelfProfileCard(currentPlayer)}
      <section class="players-admin-panel">
        <div class="players-admin-header">
          <div>
            <h2>Jogadores</h2>
            <div class="players-pay-due">Mensalidade de ${nomeDoMes(mesDasMarcas(snapshot))}: <strong>${emDia} de ${jogadoresFinanceiros.length} pagos</strong></div>
          </div>
          <div class="players-filter-row">
            ${FILTERS.map((f) => `
              <button
                class="filter-pill ${f.tone} ${f.key === currentFilter ? 'is-selected' : ''}"
                type="button"
                data-action="players-filter"
                data-filter="${f.key}"
                aria-pressed="${f.key === currentFilter ? 'true' : 'false'}"
              >${f.label} <strong>${f.list.length}</strong></button>
            `).join('')}
          </div>
        </div>

        ${isAdmin(currentPlayer) ? `
          <div class="players-pay-actions">
            ${mensalidadeDefinida(snapshot?.settings)
              ? `<span class="players-pay-due">Vencimento da mensalidade: <strong>${mensDueLabel}</strong></span>`
              : `<span class="players-pay-due">${oQueFaltaDefinir(snapshot?.settings)}</span>
                 <button class="btn btn-secondary btn-sm" type="button" data-definir-mensalidade>Definir mensalidade</button>`}
            ${isPro()
              ? `<button class="btn btn-secondary btn-sm" type="button" id="copy-payments-btn">Copiar lista de pagamentos</button>`
              : `<button class="btn btn-secondary btn-sm" type="button" data-action="pro-upsell" data-feature="Relatório de pagamentos">🔒 Relatório de pagamentos (Pro)</button>`}
          </div>
        ` : ''}

        <div class="player-compact-list" role="table" aria-label="Jogadores">
          ${visibleJogadores.length
            ? visibleJogadores.map((player) => renderPlayerRow(player, snapshot, currentPlayer, editingPlayerId)).join('')
            : `<p class="footer-note players-filter-empty">${escapeHtml(emptyFilterMessages[currentFilter] || 'Nenhum jogador cadastrado.')}</p>`}
        </div>

        <div class="switch-legend">
          <span><span class="legend-switch is-on"></span> Pago</span>
          <span><span class="legend-switch is-off"></span> Falta pagar</span>
        </div>

        ${!isFiltered && carneOnly.length ? `
          <div class="players-carne-only">
            <div class="players-subhead">Somente churrasco <strong>${carneOnly.length}</strong></div>
            <div class="player-compact-list" role="table" aria-label="Somente churrasco">
              ${euPrimeiro(carneOnly, souEu).map((player) => renderPlayerRow(player, snapshot, currentPlayer, editingPlayerId)).join('')}
            </div>
          </div>
        ` : ''}

        ${!isFiltered && isAdmin(currentPlayer) && leftTeamPlayers.length ? `
          <div class="players-left-team">
            <div class="players-subhead">Ex-membros <strong>${leftTeamPlayers.length}</strong></div>
            <div class="player-compact-list" role="table" aria-label="Ex-membros">
              ${leftTeamPlayers.map((player) => renderPlayerRow(player, snapshot, currentPlayer, editingPlayerId)).join('')}
            </div>
          </div>
        ` : ''}
      </section>
    </section>
  `;
}


const DEFAULT_CARNE_SCHEDULE = [
  ['2026-05-19', 'PANGA', 'ADRIEL'],
  ['2026-05-13', 'SOLI', 'MALVADEZA'],
  ['2026-05-20', 'DICÃO', 'GUILHERME'],
  ['2026-05-27', 'ADRIANO', 'NINIU'],
  ['2026-06-03', 'DICK', 'LUQUINHA'],
  ['2026-06-10', 'WILLIAM', 'TELO'],
  ['2026-06-17', 'VINÍ', 'PH'],
  ['2026-06-24', 'CAETANO', 'PAULO'],
  ['2026-07-01', 'BAHIA', 'TROCHINHO'],
  ['2026-07-08', 'DAVID', 'MATEUS'],
  ['2026-07-15', 'MARIO', 'VINICIUS'],
  ['2026-07-22', 'JÚNIOR', 'SAMUEL'],
  ['2026-07-29', 'BROCA', 'BROQUINHA'],
  ['2026-08-05', 'ANDRÉ', 'CAUÊ'],
  ['2026-08-12', 'GEDIMITO', 'VITOR'],
];

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function normalizeName(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
}

function formatScheduleDate(value) {
  if (!value) return '-';
  const [year, month, day] = String(value).split('-');
  if (!year || !month || !day) return escapeHtml(value);
  return `${day}/${month}`;
}

function getPlayerName(playersById, id) {
  if (isCarneGroupId(id)) return CARNE_GROUP_NAME;
  return playersById.get(String(id))?.name || 'Jogador não encontrado';
}

function getCarneScheduleEntries(snapshot, orderedPlayers) {
  const rawEntries = Array.isArray(snapshot?.carne) ? snapshot.carne : [];
  const savedSchedule = rawEntries
    .filter((entry) => entry?.type === 'carne_schedule')
    .map((entry, index) => ({
      id: String(entry.id || `carne_schedule_${index}`),
      type: 'carne_schedule',
      date: String(entry.date || ''),
      player1_id: String(entry.player1_id || ''),
      player2_id: String(entry.player2_id || ''),
      active: entry.active !== false,
      source: 'saved',
    }))
    .filter((entry) => entry.date && entry.player1_id && entry.player2_id);

  if (savedSchedule.length) {
    return savedSchedule.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }

  const playersByName = new Map();
  orderedPlayers.forEach((player) => {
    playersByName.set(normalizeName(player.name), player);
  });

  return DEFAULT_CARNE_SCHEDULE
    .map(([date, name1, name2], index) => {
      const player1 = playersByName.get(normalizeName(name1));
      const player2 = playersByName.get(normalizeName(name2));
      if (!player1 || !player2) return null;
      return {
        id: `seed_carne_schedule_${index}`,
        type: 'carne_schedule',
        date,
        player1_id: String(player1.id),
        player2_id: String(player2.id),
        active: true,
        source: 'seed',
      };
    })
    .filter(Boolean)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

function getNextScheduleEntry(schedule) {
  if (!schedule.length) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const next = schedule.find((entry) => {
    const date = new Date(`${entry.date}T00:00:00`);
    return !Number.isNaN(date.getTime()) && date >= today;
  });

  return next || schedule[0];
}

function renderPlayerOptions(players, selectedId = '', { includeGroup = false } = {}) {
  const options = players
    .map((player) => `<option value="${escapeHtml(player.id)}" ${String(player.id) === String(selectedId) ? 'selected' : ''}>${escapeHtml(player.name)}</option>`)
    .join('');
  // "Grupo" só aparece no rodízio (includeGroup), para quem sobrou de par ímpar.
  if (!includeGroup) return options;
  const groupOption = `<option value="${CARNE_GROUP_ID}" ${isCarneGroupId(selectedId) ? 'selected' : ''}>👥 ${CARNE_GROUP_NAME} (todos)</option>`;
  return `${groupOption}${options}`;
}

function renderCarneScheduleForm(currentPlayer, orderedPlayers) {
  if (!isAdmin(currentPlayer)) return '';

  return `
    <section class="card" id="carne-schedule-form-card">
      <div class="card-title" id="carne-schedule-form-title">Cadastrar dupla do churrasco</div>
      <div class="player-admin-form carne-schedule-form">
        <input id="carne-schedule-id" type="hidden" value="" />
        <input id="carne-schedule-date" class="input" type="tel" inputmode="numeric" placeholder="DD/MM/AAAA" maxlength="10" data-date-mask />
        <select id="carne-schedule-player-1" class="input">
          <option value="">Responsável 1</option>
          ${renderPlayerOptions(orderedPlayers)}
        </select>
        <select id="carne-schedule-player-2" class="input">
          <option value="">Responsável 2</option>
          ${renderPlayerOptions(orderedPlayers)}
        </select>
        <div class="player-admin-actions">
          <button class="btn btn-primary" type="button" data-action="save-carne-schedule">Salvar dupla</button>
          <button class="btn btn-secondary" type="button" data-action="cancel-carne-schedule-edit" id="cancel-carne-schedule-edit-button" style="display:none;">Cancelar</button>
        </div>
      </div>
      <p class="footer-note">Somente jogadores cadastrados podem ser selecionados. A sequência funciona como calendário recorrente: após a última dupla, o ciclo recomeça.</p>
    </section>
  `;
}

function renderCarneScheduleTable(schedule, orderedPlayers, currentPlayer) {
  const playersById = new Map(orderedPlayers.map((player) => [String(player.id), player]));
  const nextEntry = getNextScheduleEntry(schedule);
  const admin = isAdmin(currentPlayer);

  if (!schedule.length) {
    return `
      <section class="card carne-schedule-card">
        <div class="card-title">Tabela do churrasco Convocados</div>
        <div class="empty-inline">Nenhuma dupla cadastrada ainda. O admin pode criar a primeira dupla acima.</div>
      </section>
    `;
  }

  return `
    <section class="card carne-schedule-card">
      <div class="carne-schedule-header">
        <div>
          <div class="card-title carne-schedule-title">Tabela do churrasco Convocados</div>
          <p class="carne-schedule-subtitle">Rodízio semanal de quarta-feira em duplas.</p>
        </div>
        ${nextEntry ? `
          <div class="carne-next-pill">
            <span>Próxima</span>
            <strong>${formatScheduleDate(nextEntry.date)}</strong>
          </div>
        ` : ''}
      </div>

      <div class="carne-schedule-list ${admin ? 'has-actions' : 'no-actions'}" role="table" aria-label="Tabela do churrasco Convocados">
        <div class="carne-schedule-list-head" role="row">
          <div role="columnheader">Data</div>
          <div role="columnheader">Dupla responsável</div>
          ${admin ? '<div role="columnheader">Ações</div>' : ''}
        </div>

        ${schedule.map((entry) => {
          const isNext = nextEntry && String(nextEntry.id) === String(entry.id);
          const player1 = getPlayerName(playersById, entry.player1_id);
          const player2 = getPlayerName(playersById, entry.player2_id);
          return `
            <div class="carne-schedule-item ${isNext ? 'is-next' : ''} ${admin ? 'has-actions' : 'no-actions'}" role="row">
              <div class="carne-date-box" role="cell">
                <span>${formatScheduleDate(entry.date)}</span>
                <small>Quarta</small>
              </div>
              <div class="carne-pair-boxes" role="cell">
                <div class="carne-player-box">${escapeHtml(player1)}</div>
                <div class="carne-player-box">${escapeHtml(player2)}</div>
              </div>
              ${admin ? `
                <div class="carne-schedule-actions" role="cell">
                  <button class="btn btn-secondary btn-sm" type="button" data-action="edit-carne-schedule" data-id="${escapeHtml(entry.id)}">Editar</button>
                  <button class="btn btn-danger btn-sm" type="button" data-action="delete-carne-schedule" data-id="${escapeHtml(entry.id)}">Excluir</button>
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>

      <p class="footer-note carne-next-note">${nextEntry ? `Próxima dupla: ${formatScheduleDate(nextEntry.date)} · ${escapeHtml(getPlayerName(playersById, nextEntry.player1_id))} e ${escapeHtml(getPlayerName(playersById, nextEntry.player2_id))}.` : ''}</p>
    </section>
  `;
}


function renderCarneMemberRow(player, souEu = false) {
  return `
    <div class="carne-member-row">
      <div class="carne-member-main">
        ${getAvatarHtml(player)}
        <div>
          <div class="row-title">${escapeHtml(player.name)}${souEu ? ' · você' : ''}</div>
          <div class="row-subtitle">
            ${player.plays_football === false ? 'Somente churrasco' : getRoleLabel(player)}
            ${player.birthDate ? ` · Nasc. ${formatBirthDate(player.birthDate)}` : ''}
          </div>
        </div>
      </div>
      <div class="carne-member-tags">
        <span class="position-pill">${player.plays_football === false ? 'Somente churrasco' : getPositionLabel(player.position)}</span>
        ${player.plays_football !== false ? tagMensalidade(player) : ''}
      </div>
    </div>
  `;
}

function renderCarneSchedule(currentPlayer, orderedPlayers, rotation, dates, dirty = false, editingIndex = -1) {
  const admin = isAdmin(currentPlayer);
  const playersById = new Map(orderedPlayers.map((player) => [String(player.id), player]));
  const pairs = Array.isArray(rotation?.pairs) ? rotation.pairs : [];
  const isoDates = Array.isArray(dates) ? dates : [];
  const dateFor = (index) => isoDates[index] || '';
  const curtos = nomesCurtos(orderedPlayers);
  const nomeCurto = (id) => curtos.get(String(id)) || getPlayerName(playersById, id);
  const souEu = (id) => !!currentPlayer && String(id) === String(currentPlayer.id);
  const nomeNaDupla = (id) => `<span class="carne-nome">${souEu(id) ? 'Você' : escapeHtml(nomeCurto(id))}</span>`;
  // A ordem do rodízio é a das datas, então a sua linha não sobe: a sua próxima
  // data é que aparece em cima da lista.
  const minha = pairs.findIndex((pair) => souEu(pair.player1_id) || souEu(pair.player2_id));
  const minhaVez = minha < 0 ? '' : (() => {
    const { player1_id: a, player2_id: b } = pairs[minha];
    const parceiro = souEu(a) ? b : a;
    return `<p class="carne-minha-vez">Sua vez: <strong>${formatScheduleDate(dateFor(minha))}</strong>, com ${escapeHtml(nomeCurto(parceiro))}</p>`;
  })();

  // Jogadores que aparecem em mais de uma dupla (concorrência) — para alertar.
  const counts = new Map();
  pairs.forEach((pair) => [pair.player1_id, pair.player2_id].forEach((idv) => {
    if (isCarneGroupId(idv)) return; // o Grupo pode cobrir mais de uma semana
    counts.set(String(idv), (counts.get(String(idv)) || 0) + 1);
  }));
  const dupIds = new Set([...counts.entries()].filter(([, n]) => n > 1).map(([idv]) => idv));

  const dateCell = (index) => `
    <span class="carne-row-date ${index === 0 ? 'is-next' : ''}">
      <strong>${formatScheduleDate(dateFor(index))}</strong>
      ${index === 0 ? '<small>Próxima</small>' : ''}
    </span>
  `;

  const pairRow = (pair, index) => {
    if (admin && index === editingIndex) {
      return `
        <div class="carne-rotation-item is-editing" data-pair-index="${index}">
          ${dateCell(index)}
          <span class="carne-rotation-edit-fields">
            <select id="carne-pair-edit-1" class="input">${renderPlayerOptions(orderedPlayers, pair.player1_id, { includeGroup: true })}</select>
            <select id="carne-pair-edit-2" class="input">${renderPlayerOptions(orderedPlayers, pair.player2_id, { includeGroup: true })}</select>
          </span>
          <span class="carne-rotation-item-actions">
            <button class="icon-action-button is-ok" type="button" data-action="carne-pair-save" data-id="${index}" title="Salvar" aria-label="Salvar">✓</button>
            <button class="icon-action-button" type="button" data-action="carne-pair-cancel-edit" title="Cancelar" aria-label="Cancelar">✕</button>
            <button class="icon-action-button is-danger" type="button" data-action="carne-rotation-remove-pair" data-id="${index}" title="Remover dupla" aria-label="Remover dupla">🗑</button>
          </span>
        </div>
      `;
    }
    const dup = dupIds.has(String(pair.player1_id)) || dupIds.has(String(pair.player2_id));
    return `
      <div class="carne-rotation-item ${index === 0 ? 'is-next' : ''} ${index === minha ? 'is-minha' : ''} ${dup ? 'is-conflict' : ''} ${admin ? '' : 'no-actions'}" data-pair-index="${index}">
        ${dateCell(index)}
        <span class="carne-rotation-names">${nomeNaDupla(pair.player1_id)} <small>e</small> ${nomeNaDupla(pair.player2_id)}${dup ? ' <span class="carne-conflict-flag" title="Jogador repetido no rodízio">⚠️</span>' : ''}</span>
        ${admin ? `
        <span class="carne-rotation-item-actions">
          <button class="icon-action-button" type="button" data-action="carne-pair-edit" data-id="${index}" title="Editar dupla" aria-label="Editar dupla">✎</button>
          <button class="carne-drag-handle" type="button" title="Arraste para reordenar" aria-label="Arraste para reordenar">⠿</button>
        </span>` : ''}
      </div>
    `;
  };

  const listHtml = pairs.length
    ? pairs.map((pair, index) => pairRow(pair, index)).join('')
    : `<div class="empty-inline">${admin ? 'Nenhuma dupla no rodízio ainda. Adicione abaixo.' : 'Nenhuma dupla no rodízio ainda.'}</div>`;

  // Semana adiada que ainda vem pela frente (ver postponeCarneWeek).
  const adiado = String(rotation?.adiado || '');
  const adiadoNote = adiado
    ? `<p class="carne-rotation-adiado">Sem churrasco em <strong>${formatScheduleDate(adiado)}</strong>: o rodízio foi adiado uma semana.</p>`
    : '';

  if (!admin) {
    return `
      <section class="card carne-rotation-card">
        <div class="card-title">Calendário do churrasco</div>
        <p class="footer-note">Rodízio semanal automático. A dupla do topo é a próxima responsável.</p>
        ${adiadoNote}
        ${minhaVez}
      <div class="carne-rotation-list">${listHtml}</div>
      </section>
    `;
  }

  return `
    <section class="card carne-rotation-card" id="carne-rotation-card">
      <div class="card-title">Calendário do churrasco</div>
      <p class="footer-note">Arraste pelo ⠿ para mudar a data de uma dupla, toque em ✎ para trocar os integrantes. A dupla do topo é a próxima. Se o número de integrantes for ímpar, escale <strong>👥 ${CARNE_GROUP_NAME} (todos)</strong> como par de quem sobrou. <strong>Tudo salva automaticamente.</strong></p>

      ${dupIds.size ? '<div class="carne-rotation-warning">⚠️ Há jogador(es) em mais de uma dupla. Cada pessoa deve estar em só uma.</div>' : ''}

      <label class="field-label">
        Próxima quarta (data da dupla do topo)
        <input id="carne-rotation-start" class="input" type="tel" inputmode="numeric" placeholder="DD/MM/AAAA" maxlength="10" data-date-mask value="${isoToDisplay(rotation?.start_date || '')}" />
      </label>

      ${pairs.length && rotation?.start_date ? `
      <div class="carne-rotation-adiar">
        ${adiadoNote}
        <div class="carne-rotation-adiar-actions">
          <button class="btn btn-secondary" type="button" data-action="carne-rotation-postpone">Adiar uma semana</button>
          ${adiado ? '<button class="btn btn-secondary" type="button" data-action="carne-rotation-undo-postpone">Desfazer adiamento</button>' : ''}
        </div>
      </div>` : ''}

      ${minhaVez}
      <div class="carne-rotation-list">${listHtml}</div>

      <div class="carne-rotation-add">
        <select id="carne-rotation-player-1" class="input"><option value="">Responsável 1</option>${renderPlayerOptions(orderedPlayers, '', { includeGroup: true })}</select>
        <select id="carne-rotation-player-2" class="input"><option value="">Responsável 2</option>${renderPlayerOptions(orderedPlayers, '', { includeGroup: true })}</select>
        <button class="btn btn-primary" type="button" data-action="carne-rotation-add-pair">Adicionar dupla</button>
      </div>
    </section>
  `;
}

export function renderCarneScreen(snapshot, currentPlayer, projectedPlayers = null, editingPlayerId = null, rotation = null, calendar = null, dirty = false, editingPairIndex = -1) {
  const sourcePlayers = Array.isArray(projectedPlayers) && projectedPlayers.length
    ? projectedPlayers.filter((p) => !p.left_team)
    : listActivePlayers();
  const orderedPlayers = [...sourcePlayers].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const carneGroup = orderedPlayers.filter((player) => player.in_carne_group === true);
  const carneOnly = carneGroup.filter((player) => player.plays_football === false);
  const jogadoresNoCarne = carneGroup.filter((player) => player.plays_football !== false);
  const carneRotation = rotation || { pairs: [], start_date: '' };
  const carneDates = Array.isArray(calendar) ? calendar : [];
  const cycleLength = Array.isArray(carneRotation.pairs) ? carneRotation.pairs.length : 0;

  return `
    <section class="section-stack">
      ${renderCarneSchedule(currentPlayer, orderedPlayers, carneRotation, carneDates, dirty, editingPairIndex)}

      ${renderChurrascoRanking(snapshot, currentPlayer)}

      <section class="card">
        <div class="card-title">Resumo do churrasco</div>
        <div class="kpi-grid">
          <div class="kpi-box">
            <div class="kpi-value">${carneGroup.length}</div>
            <div class="kpi-label">Integrantes do grupo</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-value">${carneOnly.length}</div>
            <div class="kpi-label">Somente churrasco</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-value">${jogadoresNoCarne.length}</div>
            <div class="kpi-label">Jogadores também no churrasco</div>
          </div>
          <div class="kpi-box kpi-box--highlight">
            <div class="kpi-value">${cycleLength}</div>
            <div class="kpi-label">Duplas no rodízio</div>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-title">Somente churrasco</div>
        <div class="placeholder-list">
          ${carneOnly.length ? euPrimeiro(carneOnly, (p) => isCurrentPlayer(p, currentPlayer)).map((player) => renderCarneMemberRow(player, isCurrentPlayer(player, currentPlayer))).join('') : '<div class="empty-inline">Nenhum perfil somente churrasco cadastrado.</div>'}
        </div>
      </section>
    </section>
  `;
}

// Ranking dos churrascos: cada dupla do rodízio ATUAL com a nota do seu último
// churrasco (10/12/2026). Ex-dupla não aparece — o voto dela continua no banco —
// e dupla que ainda não teve churrasco votado fica no fim, sem posição.
// Vive na aba Carne (lar natural do rodízio de duplas).
function renderChurrascoRanking(snapshot, currentPlayer) {
  if (!isVotingEnabled()) return '';
  const pairs = (snapshot.carne || []).find((e) => e.type === 'carne_rotation')?.pairs || [];
  const keys = [...new Set(pairs
    .filter((p) => p?.player1_id && p?.player2_id)
    .map((p) => [String(p.player1_id), String(p.player2_id)].sort().join('|')))];
  const notas = latestDuoRatings(getCachedRatings());
  if (!keys.length || !keys.some((k) => notas[k])) {
    return `
      <section class="card">
        <div class="card-title">Ranking dos churrascos 🥩</div>
        <div class="empty-inline">${keys.length
          ? 'Nenhuma dupla do rodízio tem nota ainda. A votação abre às 23h do dia do jogo.'
          : 'Monte o rodízio de duplas para o ranking aparecer.'}</div>
      </section>`;
  }
  const curtos = nomesCurtos(snapshot.players);
  const souEu = (id) => !!currentPlayer && String(id) === String(currentPlayer.id);
  const minha = (d) => d.key.split('|').some(souEu);
  const name = (id) => (isCarneGroupId(id)
    ? CARNE_GROUP_NAME
    : souEu(id) ? 'Você' : curtos.get(String(id)) || 'Jogador');
  const nomes = (key) => { const [a, b] = key.split('|'); return `${name(a)} e ${name(b)}`; };
  const diaMes = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  const comNota = keys.filter((k) => notas[k])
    .map((k) => ({ ...notas[k], key: k, names: nomes(k) }))
    .sort((x, y) => (y.avg - x.avg) || y.gameKey.localeCompare(x.gameKey))
    .map((d, i) => ({ ...d, posicao: i + 1 }));
  const semNota = keys.filter((k) => !notas[k]).map((k) => ({ key: k, names: nomes(k) }));
  return `
    <section class="card">
      <div class="card-title">Ranking dos churrascos 🥩</div>
      <p class="footer-note">Nota do último churrasco de cada dupla do rodízio.</p>
      <div class="churrasco-rank-list">
        ${euPrimeiro(comNota, minha).map((d) => `
          <div class="churrasco-rank-row${minha(d) ? ' is-minha' : ''}">
            <span class="churrasco-rank-pos">${d.posicao}</span>
            <span class="churrasco-rank-name">${escapeHtml(d.names)}</span>
            <span class="churrasco-rank-avg">${d.avg.toFixed(1)} <small>${diaMes(d.date)} · ${d.votes} voto${d.votes === 1 ? '' : 's'}</small></span>
          </div>`).join('')}
        ${euPrimeiro(semNota, minha).map((d) => `
          <div class="churrasco-rank-row is-sem-nota${minha(d) ? ' is-minha' : ''}">
            <span class="churrasco-rank-pos">–</span>
            <span class="churrasco-rank-name">${escapeHtml(d.names)}</span>
            <span class="churrasco-rank-avg"><small>ainda sem nota</small></span>
          </div>`).join('')}
      </div>
    </section>
  `;
}

// Linha compacta unificada (jogadores e somente-carne): avatar + nome/subtítulo
// à esquerda; à direita, o controle de mensalidade e um menu de excesso.
//
// 08/09/2026: a linha carregava seis elementos disputando a largura e o NOME era
// o primeiro a ser cortado ("Caetano H...", "Fabiana D..."). Só o interruptor de
// mensalidade fica visível — é o que se usa toda semana; o resto foi para o menu.
// A exclusão saiu da linha de propósito: ela ficava a um toque das ações
// rotineiras, num alvo pequeno, e foi por aí que um testador excluiu o jogador
// errado em 24 e 27/08 e deixou outra pessoa 12 dias sem acesso.
function renderPlayerRow(player, snapshot, currentPlayer, editingPlayerId = null) {
  const admin = isAdmin(currentPlayer);
  const currentFlag = isCurrentPlayer(player, currentPlayer);
  const isEditing = player.id === editingPlayerId;
  const carneOnly = isCarneOnly(player);
  const leftTeam = player.left_team === true;
  const access = admin ? (player.auth_user_id ? 'Acesso criado' : 'Sem acesso') : '';
  const statusLabel = leftTeam ? 'Saiu do time' : (carneOnly ? 'Somente churrasco' : getPositionLabel(player.position));
  const subtitle = `${statusLabel}${!leftTeam && access ? ` · ${access}` : ''}`;
  const rowPeriodGame = { mens_expire_date: String(snapshot?.settings?.mens_expire_date || '').slice(0, 10) };

  const item = (action, label, destrutivo = false) =>
    `<button class="row-menu-item${destrutivo ? ' is-destructive' : ''}" type="button" role="menuitem"`
    + ` data-action="${action}" data-id="${player.id}">${label}</button>`;

  const itens = (leftTeam
    ? [!currentFlag ? item('delete-player', 'Excluir jogador', true) : '']
    : [
      item('edit-player', 'Editar cadastro'),
      player.auth_user_id ? item('reset-player-password', 'Resetar senha') : item('create-player-access', 'Criar acesso'),
      !currentFlag ? item('leave-team-player', 'Marcar que saiu do time') : '',
      !currentFlag ? item('delete-player', 'Excluir jogador', true) : '',
    ]).filter(Boolean).join('');

  // name= no <details> deixa só um menu aberto por vez, sem JS.
  const menu = itens ? `
    <details class="row-menu" name="player-row-menu">
      <summary class="row-menu-trigger" title="Mais ações" aria-label="Mais ações de ${escapeHtml(player.name || '')}">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>
      </summary>
      <div class="row-menu-items" role="menu">${itens}</div>
    </details>` : '';

  return `
    <div class="player-compact-row ${currentFlag ? 'is-current' : ''} ${isEditing ? 'is-editing' : ''} ${leftTeam ? 'is-left-team' : ''}" role="row">
      <div class="player-compact-main">
        ${getAvatarHtml(player)}
        <div class="player-compact-text">
          <div class="row-title">${escapeHtml(player.name || '')}${currentFlag ? ' · você' : ''}${leftTeam ? ' <span class="left-team-badge">Saiu</span>' : ''}</div>
          <div class="row-subtitle">${subtitle}</div>
        </div>
      </div>
      <div class="player-compact-right">
        ${!leftTeam && !carneOnly ? renderFinanceControls(player, currentPlayer, rowPeriodGame) : ''}
        ${admin ? `
          <div class="carne-edit-actions">
            ${leftTeam ? `<button class="access-action-button" type="button" data-action="reactivate-left-player" data-id="${player.id}">Reativar</button>` : ''}
            ${menu}
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

