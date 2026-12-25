// Trocar de clube, entrar em outro e abrir no clube do aviso.

import { clubeAtivo, escolherClube } from '../../services/clube-ativo.js';
import { getMeusClubes } from '../../services/storage.supabase.js';
import { aguardarGravacoes } from '../../domain/storage.adapter.js';
import { addClub } from '../../services/auth.service.js';
import { renderFormOutroClube, renderListaDeClubes } from './clubes.view.js';

export function dadosDosClubes() {
  return { clubes: getMeusClubes(), ativoId: clubeAtivo() };
}

// Recarrega o app no outro clube: estado, notas, caixa, sorteio e rascunhos em
// memória são todos do clube aberto, e recarregar é o único jeito de não esquecer
// nenhum. Antes, espera o que ainda está subindo para o servidor.
export async function trocarDeClube(clubId) {
  const clube = getMeusClubes().find((c) => c.id === clubId);
  if (!clube || clube.pending || clubId === clubeAtivo()) return false;
  await aguardarGravacoes();
  escolherClube(clubId);
  window.location.reload();
  return true;
}

function abrirModal(titulo, conteudo) {
  const overlay = document.createElement('div');
  overlay.className = 'confirm-modal-overlay';
  overlay.innerHTML = `
    <div class="confirm-modal clubes-modal" role="dialog" aria-modal="true" aria-label="${titulo}">
      <div class="confirm-modal-title">${titulo}</div>
      ${conteudo}
    </div>`;
  const fechar = () => { document.removeEventListener('keydown', aoTeclar); overlay.remove(); };
  const aoTeclar = (event) => { if (event.key === 'Escape') fechar(); };
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay || event.target.closest('[data-fechar]')) fechar();
  });
  document.addEventListener('keydown', aoTeclar);
  document.body.appendChild(overlay);
  return { overlay, fechar };
}

export function abrirSeletorDeClubes({ aoEntrarEmOutro }) {
  const { overlay, fechar } = abrirModal('Trocar de clube', `
    ${renderListaDeClubes(dadosDosClubes())}
    <div class="confirm-modal-actions">
      <button type="button" class="btn btn-secondary" data-outro>Entrar em outro clube</button>
      <button type="button" class="btn btn-secondary" data-fechar>Fechar</button>
    </div>`);
  overlay.addEventListener('click', async (event) => {
    if (event.target.closest('[data-outro]')) { fechar(); aoEntrarEmOutro(); return; }
    const item = event.target.closest('[data-action="trocar-clube"]');
    if (!item) return;
    event.stopPropagation();
    item.disabled = true;
    item.querySelector('.clubes-item-estado').textContent = 'Abrindo...';
    await trocarDeClube(item.dataset.id);
  });
}

export function abrirFormOutroClube({ avisar }) {
  const { overlay, fechar } = abrirModal('Entrar em outro clube', renderFormOutroClube());
  const form = overlay.querySelector('[data-outro-clube]');
  const botao = form.querySelector('[type="submit"]');
  form.querySelector('[name="inviteCode"]').focus();
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const inviteCode = form.inviteCode.value.trim().toUpperCase();
    const clubName = form.querySelector('.clubes-criar').open ? form.clubName.value.trim() : '';
    if (inviteCode.length < 4 && clubName.length < 2) {
      avisar('Informe o código do clube que você recebeu.', 'error');
      return;
    }
    botao.disabled = true;
    botao.textContent = 'Enviando...';
    const res = await addClub(inviteCode ? { clubMode: 'join', inviteCode } : { clubMode: 'create', clubName });
    botao.disabled = false;
    botao.textContent = 'Continuar';
    if (!res.ok) { avisar(res.message, 'error'); return; }
    fechar();
    if (res.pending) {
      avisar('Pedido enviado. Quando o administrador aprovar, o clube aparece no seu perfil.', 'success');
      return;
    }
    await aguardarGravacoes();
    escolherClube(res.club_id);
    window.location.reload();
  });
}

// O service worker avisa quando a pessoa toca numa notificação de outro clube
// com o app já aberto.
export function ouvirAvisosDeOutroClube() {
  navigator.serviceWorker?.addEventListener?.('message', (event) => {
    if (event.data?.tipo === 'abrir-clube') trocarDeClube(String(event.data.clube || ''));
  });
}
