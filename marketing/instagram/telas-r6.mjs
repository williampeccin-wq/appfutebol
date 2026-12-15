// Telas do app para o reel R6 ("A fila de espera"), roteiro em
// docs/plano-instagram.md.
//
// NÃO é mockup: o markup abaixo é copiado dos templates de js/core/app.js e a
// folha de estilo é a do app (appfutebol_run/css/app.css), carregada inteira
// pelo render-telas.mjs. Só os dados são fictícios — nomes e fotos são os do
// clube de demonstração (Nova Resenha FC), que não são de pessoa real
// (appfutebol_run/img/demo/LEIAME.md).
//
// Mexeu num desses templates no app.js? Copie para cá, senão o print passa a
// mostrar uma tela que não existe mais.
//
// `__RAIZ__` é trocado pelo caminho absoluto de appfutebol_run no render.

import {
  DATA, HORA, USUARIO, avatar, POSICAO, LINHA, GOLEIROS, casca,
} from './telas-comum.mjs';

const VAGAS = 14;

const FILA_4 = [
  USUARIO,
  { nome: 'Vinicius Rocha', pos: 'atk', n: 22 },
  { nome: 'Otavio Ramalho', pos: 'zag', n: 24 },
  { nome: 'Juliano Bastos', pos: 'meia', n: 25 },
];

const FILA_3 = FILA_4.slice(1);

const CONTADOR = `<div style="padding:10px;font-weight:bold;">
${VAGAS} / ${VAGAS} jogadores de linha confirmados
</div>`;

// ── Home, app.js:5651 ───────────────────────────────────────────────────────

function home({ status, classe, acao, fila = FILA_4.length }) {
  const avatares = [...LINHA].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    .map((p) => avatar(p, 'home-v2-avatar')).join('');
  const avataresGol = GOLEIROS.map((p) => avatar(p, 'home-v2-avatar')).join('');

  return casca('home', `
      <section class="home-v2">
      <section class="home-v2-hero">
        <div class="home-v2-hero-main">
          <div>
            <div class="home-v2-kicker">Hoje no Convocados</div>
            <div class="home-v2-date">${DATA}</div>
            <div class="home-v2-time">${HORA} · Aberto</div>
          </div>
          <div class="home-v2-status ${classe}">${status}</div>
        </div>

        <div class="home-v2-big-number">
          <strong>${VAGAS}/${VAGAS}</strong>
          <span>confirmados de linha</span>
        </div>

        <div class="home-v2-progress" aria-label="Ocupação do jogo">
          <div class="home-v2-progress-track">
            <div class="home-v2-progress-bar" style="width:100%"></div>
          </div>
          <div class="home-v2-progress-caption">
            <span>100% preenchido</span>
            <span>0 vagas restantes</span>
          </div>
        </div>

        <div class="home-v2-actions">
          <button class="home-v2-primary" type="button" id="confirm-btn">${acao}</button>
          <button class="home-v2-secondary" type="button" data-tab="weekly_game">Ver jogo</button>
        </div>
      </section>

      <section class="home-v2-metrics">
        <div class="home-v2-metric">
          <strong>${VAGAS}</strong>
          <span>Linha</span>
        </div>
        <div class="home-v2-metric">
          <strong>${GOLEIROS.length}/2</strong>
          <span>Goleiros</span>
        </div>
        <div class="home-v2-metric">
          <strong>${fila}</strong>
          <span>Fila</span>
        </div>
        <div class="home-v2-metric">
          <strong>Aberto</strong>
          <span>Status</span>
        </div>
      </section>

      <section class="home-v2-card home-v2-confirmed-card">
        <div class="home-v2-card-head">
          <div>
            <strong>Convocados</strong>
            <span>0 vagas de linha</span>
          </div>
          <button class="home-v2-link" type="button" data-tab="weekly_game">Lista</button>
        </div>

        <div class="home-v2-confirmed-group">
          <div class="home-v2-confirmed-group-title">Linha (${VAGAS})</div>
          <div class="home-v2-avatar-row">
            ${avatares}
          </div>
        </div>

        <div class="home-v2-confirmed-group home-v2-confirmed-goalkeepers">
          <div class="home-v2-confirmed-group-title">🧤 Goleiros (${GOLEIROS.length}/2)</div>
          <div class="home-v2-avatar-row">
            ${avataresGol}
          </div>
          <div class="home-v2-goalie-names">${GOLEIROS.map((p) => p.nome).join(', ')}</div>
        </div>
      </section>

      <section class="home-v2-card">
        <div class="home-v2-card-head">
          <div>
            <strong>Notificações</strong>
            <span>Resumo da semana</span>
          </div>
        </div>
        <div class="home-v2-notices">
          <div class="home-v2-notice"><span>🥩</span><div><strong>Dupla do churrasco</strong><small>Gustavo Lemos, Pedro Valente</small></div></div>
        </div>
      </section>
      </section>
  `, CONTADOR);
}

// ── Jogo da semana, app.js:5855 + renderPresenceList, app.js:6476 ───────────

// renderGoalkeeperRow, app.js:6390.
const linhaGoleiro = (p) => `
    <div class="weekly-player-row goalkeeper-player-row">
      <div class="players-switch-player">
        ${avatar(p)}
        <div>
          <div class="row-title">🧤 ${p.nome}</div>
          <div class="row-subtitle">Goleiro confirmado · não ocupa vaga de linha</div>
        </div>
      </div>
      <div class="weekly-player-meta">
        <span class="tag is-ok">Goleiro</span>
      </div>
    </div>`;

// A linha do confirmado mostra o telefone do jogador (app.js:6359). Nos prints
// o telefone fica de fora de propósito: é dado de pessoa, mesmo fictícia, e num
// print que vai para o Instagram não tem o que fazer ali.
const linhaConfirmado = (p) => `
    <div class="weekly-player-row">
      <div class="players-switch-player">
        ${avatar(p)}
        <div>
          <div class="row-title">${p.nome}</div>
          <div class="row-subtitle">${POSICAO[p.pos]}</div>
        </div>
      </div>
      <div class="weekly-player-meta">
        <span class="tag is-ok">Pago</span>
      </div>
    </div>`;

// A linha da fila, app.js:6540 — é essa a tela da cena 3.
const linhaFila = (p, i) => `
              <div class="weekly-player-row waitlist-player-row">
                <div class="players-switch-player">
                  ${avatar(p)}
                  <div>
                    <div class="row-title">#${i + 1} · ${p.nome}</div>
                    <div class="row-subtitle">${POSICAO[p.pos]} · aguardando vaga</div>
                  </div>
                </div>
                <div class="weekly-player-meta">
                  <span class="tag is-warn">Fila</span>
                </div>
              </div>`;

function jogo({ fila, linha = LINHA, destaque = null }) {
  const listaLinha = [...linha].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return casca('weekly_game', `
      <section class="section-stack weekly-game-screen">
      <section class="weekly-summary-grid">
        <div class="weekly-game-card">
          <div class="hero-label">Próximo jogo</div>
          <div class="hero-date">${DATA}</div>
          <div class="hero-meta">${HORA} · Inscrições abertas</div>
          <div class="weekly-progress"><div style="width:100%"></div></div>
          <div class="weekly-game-stats">
            <strong>${linha.length} / ${VAGAS}</strong> confirmados
            <span>0 vagas restantes</span>
          </div>
        </div>
      </section>

      <section class="weekly-presence-card">
        <div class="card-title weekly-presence-main-title">Lista de presença</div>

        <div class="weekly-presence-section goalkeeper-section">
          <div class="weekly-presence-title">🧤 Goleiros (${GOLEIROS.length}/2)</div>
          <div class="weekly-presence-stack">
            ${GOLEIROS.map(linhaGoleiro).join('')}
          </div>
        </div>

        <div class="weekly-presence-section">
          <div class="weekly-presence-title">Convocados na linha (${linha.length})</div>
          <div class="weekly-presence-stack">
            ${listaLinha.map((p) => linhaConfirmado(p)
              + (destaque && p.nome === destaque
                ? '<p class="footer-note" style="margin:-4px 0 8px">Entrou pela fila de espera.</p>' : '')).join('')}
          </div>
          <div class="weekly-copy-presence-actions">
            <button class="btn btn-secondary btn-sm" type="button" id="copy-confirmed-btn">Copiar presença para WhatsApp</button>
          </div>
        </div>

        <div class="weekly-presence-section waitlist-section">
          <div class="weekly-presence-title">Fila de espera (${fila.length})</div>
          <div class="weekly-presence-stack">
            ${fila.map(linhaFila).join('')}
          </div>
        </div>
      </section>
      </section>
  `, CONTADOR);
}

// ── Push, texto real de supabase/functions/notify-waitlist-promotion ────────

function push() {
  const notificacao = `
  <div class="print-push-shade">
    <div class="print-push-hora">19:04</div>
    <div class="print-push-card">
      <div class="print-push-head">
        <img src="__RAIZ__/img/convocados-crest.png" alt="">
        <span>Convocados</span>
        <span class="print-push-sep">· agora</span>
      </div>
      <div class="print-push-titulo">Você está dentro! ⚽</div>
      <div class="print-push-corpo">Murilo, abriu uma vaga e você saiu da fila! Você está confirmado no jogo de ${DATA}. Te esperamos em campo! 💛</div>
    </div>
  </div>`;
  return home({ status: 'Confirmado', classe: 'is-ok', acao: 'Cancelar presença', fila: FILA_3.length }) + notificacao;
}

export const TELAS = [
  {
    id: 'r6-01-lotou',
    nome: 'Cena 1 · Home lotada, 14/14, você na fila',
    html: home({ status: 'Na fila', classe: 'is-wait', acao: 'Sair da fila' }),
  },
  {
    id: 'r6-02-jogo-lotado',
    nome: 'Cena 1 · Jogo da semana, 14/14, 0 vagas',
    html: jogo({ fila: FILA_4 }),
  },
  {
    id: 'r6-03-fila-4',
    nome: 'Cena 3 · Fila de espera com 4, por ordem de chegada',
    html: jogo({ fila: FILA_4 }),
    ancora: { seletor: '.waitlist-section', alvo: 230 },
  },
  {
    id: 'r6-04-fila-3',
    nome: 'Cena 4 · Desistiu um: a fila cai para 3',
    html: jogo({
      fila: FILA_3,
      // Thiago desistiu; o banco promoveu o primeiro da fila (Murilo) no
      // trigger presence_promove_fila. Continua 14/14.
      linha: [...LINHA.filter((p) => p.nome !== 'Thiago Barros'), FILA_4[0]],
      destaque: 'Murilo Pacheco',
    }),
    ancora: { seletor: '.waitlist-section', alvo: 230 },
  },
  {
    id: 'r6-05-push',
    nome: 'Cena 4 · Push de promoção (texto real da Edge Function)',
    html: push(),
  },
  {
    id: 'r6-06-dentro',
    nome: 'Cena 4 · Home de quem subiu: Confirmado',
    html: home({ status: 'Confirmado', classe: 'is-ok', acao: 'Cancelar presença', fila: FILA_3.length }),
  },
];
