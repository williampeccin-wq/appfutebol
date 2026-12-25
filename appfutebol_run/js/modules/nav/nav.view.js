// Menu inferior: no máximo cinco itens, cada um com o nome embaixo. O que não
// cabe fica na tela "Mais". Até a v1.225.0 eram sete ícones sem nome.
import { campeonatoDisponivel, isModuleOn } from '../../domain/club-profile.js';
import { canAccessConfig, canManageFinance } from '../../domain/authz.js';
import { isPro } from '../../domain/gating.js';

export const ICONES = {
  home: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/></svg>',
  weekly_game: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="12,8.8 15,11 13.9,14.6 10.1,14.6 9,11" fill="currentColor" stroke="currentColor"/><path d="M12 8.8V3"/><path d="M15 11l5.6-1.8"/><path d="M13.9 14.6l3.4 4.7"/><path d="M10.1 14.6l-3.4 4.7"/><path d="M9 11 3.4 9.2"/></svg>',
  players: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6"/><path d="M18 13.7a5.5 5.5 0 0 1 3.5 6.3"/></svg>',
  carne: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g transform="translate(6.9 0.4) scale(0.42)"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></g><path d="M16.5 21.5 8 11"/><path d="M8 11 5.4 9.8M8 11 6.4 9M8 11 7.4 8.2"/><path d="M7.5 21.5 16 11"/><path d="M16 11 18.2 8.4 16.7 12 Z"/></svg>',
  championship: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11"/><path d="M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11"/><path d="M9 21h6"/><path d="M12 14v7"/></svg>',
  finance: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/><path d="M21 12h-5a2 2 0 0 0 0 4h5a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1z"/></svg>',
  config: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  mais: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>',
  perfil: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/></svg>',
};

// O que o clube não usa some, em vez de virar uma aba vazia.
function itensDoMais(currentPlayer, snapshot) {
  const itens = [];
  if (isModuleOn(snapshot, 'churrasco')) itens.push(['carne', 'Churrasco', 'Duplas, datas e notas']);
  if (campeonatoDisponivel(snapshot).ok) itens.push(['championship', 'Campeonato', 'Classificação e resultados']);
  itens.push(['perfil', 'Meu perfil', 'Cadastro, senha e avisos']);
  if (canAccessConfig(currentPlayer)) itens.push(['config', 'Config', 'Jogos, regras, mensalidade e avisos']);
  return itens;
}

export function renderBottomNav(activeTab, currentPlayer, snapshot) {
  const itens = [['home', 'Início'], ['weekly_game', 'Jogo'], ['players', 'Jogadores']];
  if (canManageFinance(currentPlayer) || isPro()) itens.push(['finance', 'Financeiro']);
  itens.push(['mais', 'Mais']);
  const ativa = itens.some(([tab]) => tab === activeTab) ? activeTab : 'mais';
  return `
    <nav class="bottom-nav" aria-label="Navegação principal">
      ${itens.map(([tab, nome]) => `
        <button class="bnav-btn ${tab === ativa ? 'is-active' : ''}" type="button" data-tab="${tab}"${tab === ativa ? ' aria-current="page"' : ''}>
          ${ICONES[tab]}
          <span>${nome}</span>
        </button>`).join('')}
    </nav>`;
}

export function renderMaisScreen(snapshot, currentPlayer) {
  return `
    <section class="section-stack mais-lista">
      ${itensDoMais(currentPlayer, snapshot).map(([tab, nome, texto]) => `
        <button class="mais-item" type="button" data-tab="${tab}">
          ${ICONES[tab]}
          <span><strong>${nome}</strong><small>${texto}</small></span>
        </button>`).join('')}
    </section>`;
}
