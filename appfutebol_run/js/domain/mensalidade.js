// Quem paga mensalidade e quem já pagou: conta única para Jogadores, Financeiro
// e a lista copiada para o grupo.
//
// Em 24/12/2026 a aba Jogadores dizia "24 pagos" e o Financeiro "0 de 26 ·
// faltam 26" no mesmo dia. Uma lia a marca "Pago" do jogador, a outra só os
// comprovantes lançados no caixa, e o Financeiro ainda contava goleiro isento.
import { isMensalidadeExempt } from './authz.js';
import { getMensCycleMonth, isMensOkEffective } from './rules.engine.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function nomeDoMes(ym) {
  return MESES[Number(String(ym || '').slice(5, 7)) - 1] || '';
}

// Mês a que as marcas "Pago" se referem. Elas zeram quando o primeiro admin abre
// o app no mês novo; até lá ainda são do mês carimbado, não do calendário.
export function mesDasMarcas(snapshot, hoje = new Date()) {
  const carimbo = String(snapshot?.settings?.mens_last_reset_month || '');
  return /^\d{4}-\d{2}$/.test(carimbo) ? carimbo : getMensCycleMonth(hoje);
}

// Fora: cadastro aguardando aprovação, quem saiu do time, goleiro isento e quem
// é só do churrasco.
export function jogadoresPagantes(players) {
  return (Array.isArray(players) ? players : []).filter((p) => p && !p.deleted
    && p.pending !== true && p.left_team !== true && !isMensalidadeExempt(p));
}

export function mensalidadeDefinida(settings) {
  return Number(settings?.mens_amount) > 0 && !!String(settings?.mens_expire_date || '').trim();
}

export function oQueFaltaDefinir(settings) {
  const semValor = !(Number(settings?.mens_amount) > 0);
  const semVencimento = !String(settings?.mens_expire_date || '').trim();
  if (semValor && semVencimento) return 'Defina o valor e o vencimento';
  if (semValor) return 'Defina o valor';
  return semVencimento ? 'Defina o vencimento' : '';
}

// A que mês pertence uma mensalidade lançada. `cycle_id` ("2026-12") manda: quem
// paga dezembro no dia 28 de novembro pagou dezembro, e a data continua sendo o
// dia em que o dinheiro entrou, para bater com o extrato. O PIX lido pela IA não
// grava o ciclo: vale o mês da data.
export function mesDaMensalidade(lancamento) {
  const ciclo = String(lancamento?.cycle_id || '');
  return /^\d{4}-\d{2}$/.test(ciclo) ? ciclo : String(lancamento?.date || '').slice(0, 7);
}

export function mensalidadeLancada(lancamentos, playerId, ym) {
  return (Array.isArray(lancamentos) ? lancamentos : []).find((r) => r.kind === 'receita' && r.category === 'mensalidade'
    && r.player_id && String(r.player_id) === String(playerId) && mesDaMensalidade(r) === ym) || null;
}

// No mês corrente vale a marca "Pago". De mês passado ela já foi zerada, então
// só resta o que foi lançado no caixa (`peloCaixa`): quem o admin marcou à mão
// não aparece, e a tela precisa dizer isso.
export function pagamentosDoMes(snapshot, lancamentos, ym, hoje = new Date()) {
  const pagantes = jogadoresPagantes(snapshot?.players);
  const peloCaixa = String(ym) < mesDasMarcas(snapshot, hoje);
  const noCaixa = (p) => !!mensalidadeLancada(lancamentos, p.id, ym);
  const pagou = (p) => (peloCaixa ? noCaixa(p) : isMensOkEffective(p));
  const pagos = pagantes.filter(pagou);
  // Marcado como pago, mas o dinheiro não está no saldo.
  const semLancamento = pagos.filter((p) => !noCaixa(p));
  return { peloCaixa, pagantes, pagos, faltam: pagantes.filter((p) => !pagou(p)), semLancamento };
}
