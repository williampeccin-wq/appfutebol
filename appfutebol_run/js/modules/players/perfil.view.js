// Tela "Meu perfil" (abre pelo avatar do cabeçalho ou por Mais). Até a v1.225.0
// era um card no fim do Início, com "Excluir minha conta" colado em "Sair".
import { formatPhone, isoToDisplay } from './players.service.js';
import { tagMensalidade } from './players.view.js';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderPerfilTopo() {
  return `
    <div class="perfil-topo">
      <button class="btn btn-secondary" type="button" data-action="close-profile">Voltar</button>
      <h1>Meu perfil</h1>
    </div>`;
}

// As partes em HTML (avatar, PIX, clubes, exclusão) chegam prontas: dependem de estado que mora no app.js.
export function renderPerfil(jogador, { avatar = '', papel = '', blocoPix = '', podeEntrarComDigital = false, excluindo = false, meusClubes = '', exclusao = '' } = {}) {
  const soChurrasco = jogador.plays_football === false;
  const nascimento = isoToDisplay(jogador.birthDate) || jogador.birthDate || '—';
  return `
    ${renderPerfilTopo()}
    <section class="card self-profile-card" id="self-profile-card">
      <div class="profile-view-head">
        ${avatar}
        <div class="profile-view-id">
          <strong>${escapeHtml(jogador.name || '')}</strong>
          <span>${escapeHtml(papel)}</span>
        </div>
      </div>

      <div class="profile-view-rows">
        <div class="profile-view-row"><span>Telefone</span><strong>${escapeHtml(formatPhone(jogador.phone || '')) || '—'}</strong></div>
        <div class="profile-view-row"><span>Nascimento</span><strong>${escapeHtml(nascimento)}</strong></div>
        ${soChurrasco ? '' : `<div class="profile-view-row"><span>Mensalidade</span>${tagMensalidade(jogador)}</div>`}
      </div>

      ${blocoPix}

      ${meusClubes}

      <div class="profile-view-actions">
        <button class="btn btn-primary" type="button" data-action="toggle-self-profile-edit">Editar cadastro</button>
        ${podeEntrarComDigital ? '<button class="btn btn-secondary" type="button" data-action="register-passkey">Entrar com digital ou rosto</button>' : ''}
        <button class="btn btn-secondary" type="button" id="logout-button">Sair</button>
      </div>
    </section>

    <footer class="perfil-rodape">
      <p class="footer-note profile-legal">
        <a href="./privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a>
        · <a href="./termos.html" target="_blank" rel="noopener">Termos de Uso</a>
      </p>
      ${excluindo ? `
        <div class="self-delete-zone" id="self-delete-zone">
          ${exclusao}
          <label class="form-label" for="self-delete-password">Confirme com sua senha</label>
          <input class="input" id="self-delete-password" type="password" autocomplete="current-password" placeholder="Sua senha" />
          <div class="self-delete-actions">
            <button class="btn btn-secondary" type="button" data-action="toggle-self-delete">Cancelar</button>
            <button class="btn btn-danger" type="button" id="self-delete-confirm">Excluir definitivamente</button>
          </div>
        </div>` : '<button class="perfil-excluir" type="button" data-action="toggle-self-delete">Excluir minha conta</button>'}
    </footer>`;
}
