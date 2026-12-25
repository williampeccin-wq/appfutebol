// Telas do app para o reel R8 ("O churrasco"), roteiro em
// docs/plano-instagram.md.
//
// NÃO é mockup: o markup abaixo é copiado dos templates do app e a folha de
// estilo é a do app (appfutebol_run/css/app.css), carregada inteira pelo
// render-telas.mjs. Só os dados são fictícios — nomes e fotos são os do clube
// de demonstração (Nova Resenha FC), que não são de pessoa real
// (appfutebol_run/img/demo/LEIAME.md).
//
// Mexeu num desses templates? Copie para cá, senão o print passa a mostrar uma
// tela que não existe mais. De onde veio cada pedaço:
//
//   rodízio   renderCarneSchedule, modules/players/players.view.js:543
//             (o ramo de quem NÃO é admin — o jogador comum, que é quem o reel
//             mostra: sem arrastar, sem editar, sem o campo de data)
//   ranking   renderChurrascoRanking, players.view.js:685
//   resumo    renderCarneScreen, players.view.js:633
//   somente   renderCarneMemberRow, players.view.js:522
//   votação   renderCarneVoteCard, core/app.js:4138, dentro do
//             <div id="carne-vote-overlay" class="vote-overlay"> de app.js:4115

import { avatar, casca, LINHA, GOLEIROS } from './telas-comum.mjs';

// formatScheduleDate (players.view.js:350) mostra só DD/MM.
const data = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);

// O rodízio é semanal, de quarta. 16/12/2026 é a quarta seguinte ao jogo de
// 13/12 que as telas do R6 mostram.
const ELENCO = [...LINHA, ...GOLEIROS];

const DUPLAS = [
  { iso: '2026-12-16', a: 0, b: 1 },
  { iso: '2026-12-23', a: 2, b: 3 },
  { iso: '2026-12-30', a: 4, b: 5 },
  { iso: '2027-01-06', a: 6, b: 7 },
  { iso: '2027-01-13', a: 8, b: 9 },
  { iso: '2027-01-20', a: 10, b: 11 },
  { iso: '2027-01-27', a: 12, b: 13 },
  { iso: '2027-02-03', a: 14, b: 15 },
];

const nomes = (d) => [ELENCO[d.a].nome, ELENCO[d.b].nome];

// Quem só vai ao churrasco e não joga (plays_football === false).
const SOMENTE = [
  { nome: 'Nelson Prates', n: 26 },
  { nome: 'Walter Ferraz', n: 27 },
];

// ── Rodízio, players.view.js:543 (ramo !admin) ──────────────────────────────

const linhaRodizio = (d, i) => `
      <div class="carne-rotation-item ${i === 0 ? 'is-next' : ''} no-actions" data-pair-index="${i}">
        <span class="carne-row-date ${i === 0 ? 'is-next' : ''}">
      <strong>${data(d.iso)}</strong>
      ${i === 0 ? '<small>Próxima</small>' : ''}
    </span>
        <span class="carne-rotation-names">${nomes(d)[0]} <small>e</small> ${nomes(d)[1]}</span>
      </div>`;

const rodizio = `
      <section class="card carne-rotation-card">
        <div class="card-title">Calendário do churrasco</div>
        <p class="footer-note">Rodízio semanal automático. A dupla do topo é a próxima responsável.</p>
        <div class="carne-rotation-list">${DUPLAS.map(linhaRodizio).join('')}</div>
      </section>`;

// ── Ranking, players.view.js:685 ────────────────────────────────────────────
//
// A média é plana (soma / nº de votos) e o voto é anônimo: a nota baixa lá
// embaixo é de propósito, é o que o roteiro promete na cena 4.

const RANKING = [
  { dupla: 0, avg: '9.4', votes: 12 },
  { dupla: 3, avg: '8.9', votes: 11 },
  { dupla: 7, avg: '8.1', votes: 13 },
  { dupla: 1, avg: '7.6', votes: 10 },
  { dupla: 5, avg: '6.8', votes: 12 },
  { dupla: 4, avg: '6.2', votes: 9 },
  { dupla: 6, avg: '5.4', votes: 11 },
  { dupla: 2, avg: '4.1', votes: 12 },
];

const ranking = `
      <section class="card">
        <div class="card-title">Ranking dos churrascos 🥩</div>
        <p class="footer-note">Média da dupla no ciclo atual do rodízio (${DUPLAS.length} duplas).</p>
        <div class="churrasco-rank-list">
          ${RANKING.map((r, i) => `
          <div class="churrasco-rank-row">
            <span class="churrasco-rank-pos">${i + 1}</span>
            <span class="churrasco-rank-name">${nomes(DUPLAS[r.dupla]).join(' e ')}</span>
            <span class="churrasco-rank-avg">${r.avg} <small>${r.votes} voto${r.votes === 1 ? '' : 's'}</small></span>
          </div>`).join('')}
        </div>
      </section>`;

// ── Resumo e "Somente churrasco", players.view.js:633 e :522 ────────────────

const resumo = `
      <section class="card">
        <div class="card-title">Resumo do churrasco</div>
        <div class="kpi-grid">
          <div class="kpi-box">
            <div class="kpi-value">${ELENCO.length + SOMENTE.length}</div>
            <div class="kpi-label">Integrantes do grupo</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-value">${SOMENTE.length}</div>
            <div class="kpi-label">Somente churrasco</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-value">${ELENCO.length}</div>
            <div class="kpi-label">Jogadores também no churrasco</div>
          </div>
          <div class="kpi-box kpi-box--highlight">
            <div class="kpi-value">${DUPLAS.length}</div>
            <div class="kpi-label">Duplas no rodízio</div>
          </div>
        </div>
      </section>`;

const somente = `
      <section class="card">
        <div class="card-title">Somente churrasco</div>
        <div class="placeholder-list">
          ${SOMENTE.map((p) => `
    <div class="carne-member-row">
      <div class="carne-member-main">
        ${avatar(p)}
        <div>
          <div class="row-title">${p.nome}</div>
          <div class="row-subtitle">
            Somente churrasco
          </div>
        </div>
      </div>
      <div class="carne-member-tags">
        <span class="position-pill">Somente churrasco</span>
      </div>
    </div>`).join('')}
        </div>
      </section>`;

const carne = () => casca('carne', `
    <section class="section-stack">
      ${rodizio}

      ${ranking}

      ${resumo}

      ${somente}
    </section>`);

// ── Votação do churrasco, core/app.js:4138 ──────────────────────────────────
//
// perfScoreClass(9) === 'is-top' (app.js:3970).

function votacao(nota = 9) {
  const [a, b] = nomes(DUPLAS[0]);
  const classe = nota <= 3 ? 'is-low' : nota <= 6 ? 'is-mid' : nota <= 8 ? 'is-good' : 'is-top';
  return carne() + `
<div id="carne-vote-overlay" class="vote-overlay">
    <div class="perf-vote-backdrop"></div>
    <div class="perf-vote-modal carne-vote-modal" role="dialog" aria-modal="true">
      <div class="perf-vote-head">
        <div class="perf-vote-kicker">Avalie o churrasco 🥩</div>
      </div>
      <div class="carne-vote-duo">
        ${avatar(ELENCO[DUPLAS[0].a], 'perf-vote-avatar')}
        ${avatar(ELENCO[DUPLAS[0].b], 'perf-vote-avatar')}
      </div>
      <div class="perf-vote-name">${a} e ${b}</div>

      <div class="perf-vote-rate">
        <div class="perf-vote-value ${classe}" data-score-badge>${nota}</div>
        <input class="perf-vote-slider ${classe}" type="range" min="1" max="10" step="1"
               value="${nota}" data-carne-slider aria-label="Nota do churrasco" />
        <div class="perf-vote-scale-labels"><span>1</span><span>5</span><span>10</span></div>
      </div>

      <div class="perf-vote-actions">
        <span></span>
        <button type="button" class="btn btn-primary" data-carne-submit>Enviar nota</button>
      </div>
      <p class="perf-vote-hint">Sua nota é anônima. Nota do churrasco da dupla.</p>
    </div>
</div>`;
}

export const TELAS = [
  {
    id: 'r8-01-rodizio',
    nome: 'Cena 3 · Rodízio do churrasco, a próxima dupla no topo',
    html: carne(),
    ancora: { seletor: '.carne-rotation-card', alvo: 150 },
  },
  {
    id: 'r8-02-nota',
    nome: 'Cena 4 · Dando a nota do churrasco (anônima)',
    html: votacao(),
  },
  {
    id: 'r8-03-ranking',
    nome: 'Cena 4 · Ranking do ciclo — com a nota baixa lá embaixo',
    html: carne(),
    ancora: { seletor: '.churrasco-rank-list', alvo: 260 },
  },
];
