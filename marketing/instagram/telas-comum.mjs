// Casca e elenco compartilhados pelos prints de tela dos reels.
//
// NÃO é mockup: o markup é copiado dos templates de js/core/app.js e a folha de
// estilo é a do app (appfutebol_run/css/app.css), carregada inteira pelo
// render-telas.mjs. Só os dados são fictícios — nomes e fotos são os do clube de
// demonstração (Nova Resenha FC), que não são de pessoa real
// (appfutebol_run/img/demo/LEIAME.md).
//
// Mexeu num desses templates no app.js? Copie para cá, senão o print passa a
// mostrar uma tela que não existe mais.
//
// `__RAIZ__` é trocado pelo caminho absoluto de appfutebol_run no render.
//
// Quem usa: telas-r6.mjs (fila de espera) e telas-r8.mjs (churrasco).

export const VERSAO = '1.218.1';          // getDisplayVersion() da v1.218.1
export const DATA = '13/12/2026';         // formatDate('2026-12-13')
export const HORA = '19:00';

export const foto = (n) => `__RAIZ__/img/demo/jogador-${String(n).padStart(2, '0')}.jpg`;

export const iniciais = (nome) => String(nome)
  .split(' ').filter(Boolean).slice(0, 2)
  .map((p) => p[0].toUpperCase()).join('');

// renderAvatarForApp(), app.js:631 — caminho da foto.
export const avatar = (p, extra = '') => p.n
  ? `<div class="avatar avatar-photo ${extra}"><img src="${foto(p.n)}" alt="Foto de ${p.nome}" /></div>`
  : `<div class="avatar ${extra}">${iniciais(p.nome)}</div>`;

// getPositionLabel(), app.js:7259.
// Dono do aparelho: é a foto do avatar do cabeçalho, em toda tela.
export const USUARIO = { nome: 'Murilo Pacheco', pos: 'meia', n: 21 };

export const POSICAO = { gol: 'Goleiro', zag: 'Zagueiro', meia: 'Meia', atk: 'Atacante' };

export const LINHA = [
  { nome: 'Bruno Teixeira', pos: 'meia', n: 2 },
  { nome: 'Caio Bitencourt', pos: 'zag', n: 4 },
  { nome: 'Diego Nogueira', pos: 'atk', n: 5 },
  { nome: 'Eduardo Farias', pos: 'meia', n: 6 },
  { nome: 'Felipe Moraes', pos: 'zag', n: 7 },
  { nome: 'Gabriel Fontes', pos: 'atk', n: 9 },
  { nome: 'Gustavo Lemos', pos: 'meia', n: 10 },
  { nome: 'Henrique Vilela', pos: 'zag', n: 11 },
  { nome: 'Igor Brandao', pos: 'meia', n: 12 },
  { nome: 'Lucas Peixoto', pos: 'atk', n: 14 },
  { nome: 'Marcelo Antunes', pos: 'meia', n: 15 },
  { nome: 'Pedro Valente', pos: 'zag', n: 16 },
  { nome: 'Rafael Andrade', pos: 'atk', n: 17 },
  { nome: 'Thiago Barros', pos: 'meia', n: 19 },
];

export const GOLEIROS = [
  { nome: 'Anderson Reis', pos: 'gol', n: 1 },
  { nome: 'Samuel Cardoso', pos: 'gol', n: 20 },
];


// ── Casca: header + content + bottom-nav, app.js:4364 ────────────────────────

// BOTTOM_NAV_ICONS, app.js:5335.
export const ICONES = {
  home: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/></svg>',
  weekly_game: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="12,8.8 15,11 13.9,14.6 10.1,14.6 9,11" fill="currentColor" stroke="currentColor"/><path d="M12 8.8V3"/><path d="M15 11l5.6-1.8"/><path d="M13.9 14.6l3.4 4.7"/><path d="M10.1 14.6l-3.4 4.7"/><path d="M9 11 3.4 9.2"/></svg>',
  players: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6"/><path d="M18 13.7a5.5 5.5 0 0 1 3.5 6.3"/></svg>',
  carne: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g transform="translate(6.9 0.4) scale(0.42)"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></g><path d="M16.5 21.5 8 11"/><path d="M8 11 5.4 9.8M8 11 6.4 9M8 11 7.4 8.2"/><path d="M7.5 21.5 16 11"/><path d="M16 11 18.2 8.4 16.7 12 Z"/></svg>',
  championship: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11"/><path d="M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11"/><path d="M9 21h6"/><path d="M12 14v7"/></svg>',
};

export const navegacao = (ativa) => `
    <nav class="bottom-nav" aria-label="Navegação principal">
      ${['home', 'weekly_game', 'players', 'carne', 'championship'].map((tab) => `
        <button class="bnav-btn ${tab === ativa ? 'is-active' : ''}" type="button" data-tab="${tab}">
          ${ICONES[tab]}
        </button>
      `).join('')}
    </nav>`;

export const casca = (aba, corpo, contador = '') => `
<div id="app" class="app-shell">
    <div class="header">
      <div class="header-row">
        <div class="brand-lockup">
          <img class="brand-crest" src="__RAIZ__/img/convocados-crest.png" alt="Escudo Convocados">
          <div>
            <div class="header-title">CONVOCADOS <span style='font-size:12px;opacity:0.7;'>${VERSAO}</span></div>
            <div class="header-subtitle">Jogador</div>
          </div>
        </div>
        <div class="header-actions">
          <button class="header-avatar-btn" type="button" aria-label="Meu perfil">
            ${avatar(USUARIO, 'header-avatar')}
          </button>
        </div>
      </div>
    </div>

    <main class="content content--${aba}">
      ${contador}
${corpo}
    </main>

    ${navegacao(aba)}
</div>`;
