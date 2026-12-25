// Estado e eventos da tela do Financeiro no computador. O app redesenha tudo com
// innerHTML (inclusive quando o sync traz novidade), então o que a pessoa está
// digitando é guardado antes e devolvido depois de cada desenho.
import { getCachedLedger, getLedgerStatus, updateLedgerEntry } from './finance.ledger.service.js';
import { renderFinanceDesktop } from './finance.desktop.view.js';
import { CATEGORIAS, csvDaGrade, csvDoExtrato, extrato, gradeDoAno, lerValor } from './finance.desktop.service.js';
import { displayToIso, isoToDisplay } from '../players/players.service.js';
import { mesDaMensalidade, nomeDoMes } from '../../domain/mensalidade.js';
import { diaLocalIso } from '../../domain/proximo-jogo.js';

const LARGA = '(min-width: 1024px)';
const ui = { visao: 'mensalidades', ano: 0, mes: '', categoria: '', busca: '', soAbertos: false, sel: null, editando: '', destaque: '', banco: '' };

export function telaLarga() {
  return typeof window.matchMedia === 'function' && window.matchMedia(LARGA).matches;
}

export function desenharFinanceDesktop(snapshot) {
  if (!ui.ano) { const hoje = diaLocalIso(); ui.ano = Number(hoje.slice(0, 4)); ui.mes = hoje.slice(0, 7); }
  return renderFinanceDesktop(snapshot, ui);
}

// Sem o caixa carregado, quem desenha é a tela de sempre, que explica a espera.
export function usarFinanceDesktop() {
  return telaLarga() && getLedgerStatus().ok;
}

export function guardarDigitacao(raiz) {
  const foco = document.activeElement;
  const campos = [...raiz.querySelectorAll('.content--finance [data-guarda][id]')].map((el) => [el.id, el.value]);
  if (!foco?.id || !foco.closest?.('.content--finance')) return { campos };
  let cursor = null;
  try { cursor = [foco.selectionStart, foco.selectionEnd]; } catch (_) { /* select não tem cursor */ }
  return { campos, foco: foco.id, cursor };
}

export function devolverDigitacao({ campos = [], foco = '', cursor = null } = {}) {
  campos.forEach(([id, valor]) => { const el = document.getElementById(id); if (el?.closest('.content--finance')) el.value = valor; });
  const el = foco ? document.getElementById(foco) : null;
  if (!el?.closest('.content--finance')) return;
  el.focus({ preventScroll: true });
  if (cursor && cursor[0] !== null) { try { el.setSelectionRange(cursor[0], cursor[1]); } catch (_) { /* idem */ } }
}

export function limparNovoLancamento() {
  ['fin-desc', 'fin-amount'].forEach((id) => { const el = document.getElementById(id); if (el) el.value = ''; });
}

function baixar(nome, texto) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function exportar(snapshot) {
  const rows = getCachedLedger();
  if (ui.visao === 'mensalidades') {
    baixar(`mensalidades-${ui.ano}.csv`, csvDaGrade(gradeDoAno(snapshot, rows, ui.ano, ui), nomeDoMes));
    return;
  }
  const nomes = new Map((snapshot?.players || []).map((p) => [String(p.id), p.name || '']));
  baixar(`caixa-${ui.mes || ui.ano}.csv`, csvDoExtrato(extrato(rows, nomes, ui), isoToDisplay));
}

async function salvar(id, botao, { redesenhar, avisar }) {
  const atual = getCachedLedger().find((r) => String(r.id) === id);
  if (!atual) { ui.editando = ''; redesenhar(); return; }
  const campo = (nome) => document.getElementById(`fpc-ed-${nome}-${id}`);
  const date = displayToIso(campo('data')?.value || '');
  const amount = lerValor(campo('valor')?.value);
  if (!date) { avisar('Informe a data no formato DD/MM/AAAA.', 'error'); return; }
  if (!(amount > 0)) { avisar('Informe um valor maior que zero.', 'error'); return; }
  const mudanca = { date, amount };
  if (campo('desc')) mudanca.description = campo('desc').value.trim() || null;
  if (campo('cat') && CATEGORIAS[campo('cat').value]) mudanca.category = campo('cat').value;
  // Corrigir o dia não muda o mês pago.
  if (atual.category === 'mensalidade' && atual.player_id) mudanca.cycle_id = mesDaMensalidade(atual);
  botao.disabled = true;
  const res = await updateLedgerEntry(id, mudanca);
  botao.disabled = false;
  if (!res.ok) { avisar('Não deu para salvar. Tente de novo.', 'error'); return; }
  ui.editando = '';
  ui.destaque = id;
  // Se a data foi para outro mês, a tela vai junto: a linha não pode "sumir".
  ui.ano = Number(date.slice(0, 4));
  if (ui.mes) ui.mes = date.slice(0, 7);
  avisar('Lançamento corrigido.', 'success');
  redesenhar();
}

export function ligarFinanceDesktop({ raiz, redesenhar, lerEstado, avisar }) {
  window.matchMedia?.(LARGA)?.addEventListener?.('change', () => redesenhar());

  raiz.addEventListener('click', (e) => {
    const alvo = e.target.closest('[data-fpc]');
    if (!alvo) return;
    const { fpc, id = '', ym = '' } = alvo.dataset;
    if (fpc === 'csv') { exportar(lerEstado()); return; }
    if (fpc === 'salvar') { salvar(id, alvo, { redesenhar, avisar }); return; }
    if (fpc === 'visao') Object.assign(ui, { visao: alvo.dataset.visao, busca: '', editando: '', destaque: '' });
    if (fpc === 'ano') {
      ui.ano += Number(alvo.dataset.delta);
      Object.assign(ui, { mes: ui.mes ? `${ui.ano}${ui.mes.slice(4)}` : '', sel: null, editando: '' });
    }
    if (fpc === 'celula') ui.sel = { id, ym };
    if (fpc === 'editar') Object.assign(ui, { editando: id, destaque: '' });
    if (fpc === 'cancelar') ui.editando = '';
    if (fpc === 'ver-no-caixa') {
      const r = getCachedLedger().find((x) => String(x.id) === id);
      if (r) Object.assign(ui, { visao: 'caixa', ano: Number(r.date.slice(0, 4)), mes: r.date.slice(0, 7), categoria: '', busca: '', editando: '', destaque: id });
    }
    redesenhar();
    if (fpc === 'editar') document.getElementById(`fpc-ed-data-${id}`)?.focus();
    if (fpc === 'ver-no-caixa') document.getElementById(`fpc-l-${id}`)?.scrollIntoView({ block: 'center' });
  });

  const mudou = (e) => {
    const nome = e.target.dataset?.fpcCampo;
    if (!nome) return;
    ui[nome] = nome === 'soAbertos' ? e.target.value === '1' : e.target.value;
    if (nome === 'mes' || nome === 'categoria') ui.editando = '';
    redesenhar();
  };
  raiz.addEventListener('input', (e) => { if (e.target.tagName === 'INPUT') mudou(e); });
  raiz.addEventListener('change', (e) => { if (e.target.tagName === 'SELECT') mudou(e); });

  raiz.addEventListener('keydown', (e) => {
    if (!e.target.closest?.('.is-editando')) return;
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); raiz.querySelector('[data-fpc="salvar"]')?.click(); }
    if (e.key === 'Escape') { ui.editando = ''; redesenhar(); }
  });
}
