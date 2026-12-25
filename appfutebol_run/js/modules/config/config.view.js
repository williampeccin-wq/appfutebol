// Config abre com quatro linhas, e cada uma leva a uma tela. Até a v1.227.0 eram
// sete blocos numa página só, e o admin rolava tudo para achar a mensalidade.
import { ICONES } from '../nav/nav.view.js';

const traco = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

const SECOES = [
  ['jogos', 'Jogos', 'Datas, inscrições, convite e uniformes', ICONES.weekly_game],
  ['regras', 'Regras', 'Formato, presença, pontuação e votação', traco('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>')],
  ['mensalidade', 'Mensalidade', 'Vencimento, valor, PIX e inadimplentes', ICONES.finance],
  ['avisos', 'Avisos', 'Notificações e recado para todos', traco('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/>')],
];

// `secao` vazia ou desconhecida mostra a lista. `conteudo` é { chave: html }.
export function renderConfigScreen(secao, conteudo) {
  const aberta = SECOES.find(([chave]) => chave === secao);
  if (!aberta) {
    return `
      <section class="section-stack">
        <div class="tela-topo">
          <button class="btn btn-secondary" type="button" data-tab="mais">Voltar</button>
          <h1>Config</h1>
        </div>
        <div class="mais-lista">
          ${SECOES.map(([chave, nome, texto, icone]) => `
            <button class="mais-item" type="button" data-config-secao="${chave}">
              ${icone}
              <span><strong>${nome}</strong><small>${texto}</small></span>
            </button>`).join('')}
        </div>
      </section>`;
  }
  return `
    <section class="section-stack">
      <div class="tela-topo">
        <button class="btn btn-secondary" type="button" data-config-secao="">Voltar</button>
        <h1>${aberta[1]}</h1>
      </div>
      ${conteudo[aberta[0]]}
    </section>`;
}
