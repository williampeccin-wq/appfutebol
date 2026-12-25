function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const nomeDe = (clube) => escapeHtml(clube?.name || 'Clube');

// Linha de baixo do cabeçalho. Com um clube só, o papel da pessoa, como sempre;
// com mais de um, o clube aberto, que é também o botão de trocar.
export function renderClubeNoCabecalho({ clubes, ativoId, papel }) {
  if (clubes.length < 2) return `<div class="header-subtitle">${escapeHtml(papel)}</div>`;
  const ativo = clubes.find((c) => c.id === ativoId);
  return `
    <button class="header-clube" type="button" data-action="abrir-clubes" aria-label="Trocar de clube. Aberto: ${nomeDe(ativo)}">
      <span class="header-clube-nome">${nomeDe(ativo)}</span>
      <span class="header-clube-seta" aria-hidden="true"></span>
    </button>`;
}

export function renderListaDeClubes({ clubes, ativoId }) {
  return `
    <div class="clubes-lista">
      ${clubes.map((clube) => {
        const ativo = clube.id === ativoId;
        const estado = ativo ? 'Aberto' : (clube.pending ? 'Aguardando aprovação' : 'Abrir');
        return `
          <button class="clubes-item ${ativo ? 'is-ativo' : ''}" type="button" data-action="trocar-clube" data-id="${escapeHtml(clube.id)}" ${ativo || clube.pending ? 'disabled' : ''}>
            <span class="clubes-item-nome">${nomeDe(clube)}</span>
            <span class="clubes-item-estado">${estado}</span>
          </button>`;
      }).join('')}
    </div>`;
}

export function renderMeusClubes({ clubes, ativoId }) {
  return `
    <div class="clubes-perfil">
      <div class="clubes-titulo">Meus clubes</div>
      ${renderListaDeClubes({ clubes, ativoId })}
      <button class="btn btn-secondary" type="button" data-action="outro-clube">Entrar em outro clube</button>
    </div>`;
}

export function renderFormOutroClube() {
  return `
    <form class="clubes-form" data-outro-clube novalidate>
      <label class="confirm-modal-field">
        <span>Código do clube</span>
        <input class="input clubes-codigo" name="inviteCode" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="ABC234" />
      </label>
      <p class="footer-note">Peça o código ao administrador. Você entra quando ele aprovar, com a mesma senha de hoje.</p>
      <details class="clubes-criar">
        <summary>Não tem código? Crie um clube</summary>
        <label class="confirm-modal-field">
          <span>Nome do clube novo</span>
          <input class="input" name="clubName" type="text" autocapitalize="words" maxlength="60" placeholder="Pelada da Firma" />
        </label>
      </details>
      <div class="confirm-modal-actions">
        <button type="button" class="btn btn-secondary" data-fechar>Cancelar</button>
        <button type="submit" class="btn btn-primary">Continuar</button>
      </div>
    </form>`;
}

// Zona de exclusão: quem está em mais de um clube escolhe o que apagar.
export function renderEscolhaDeSaida({ clubes, ativoId }) {
  if (clubes.length < 2) return '';
  const ativo = clubes.find((c) => c.id === ativoId);
  return `
    <fieldset class="clubes-saida">
      <legend class="form-label">O que você quer excluir?</legend>
      <label class="checkbox-line"><input type="radio" name="self-delete-scope" value="club" checked /> Só o meu cadastro neste clube (${nomeDe(ativo)})</label>
      <label class="checkbox-line"><input type="radio" name="self-delete-scope" value="account" /> Minha conta, em todos os clubes</label>
    </fieldset>`;
}

export function renderAvisoDeExclusao({ clubes }) {
  if (clubes.length < 2) {
    return `<p class="footer-note"><strong>Atenção: esta ação é permanente.</strong> Sua conta e seus dados pessoais (nome, telefone, foto) serão removidos e você não poderá mais entrar. Registros históricos do grupo (escalações, ranking) ficam anônimos.</p>`;
  }
  return `<p class="footer-note"><strong>Atenção: esta ação é permanente.</strong> Seus dados pessoais (nome, telefone, foto) serão removidos do que você escolher abaixo. Registros históricos do grupo (escalações, ranking) ficam anônimos.</p>`;
}
