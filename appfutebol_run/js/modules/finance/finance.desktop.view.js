// Financeiro no computador (só admin, a partir de 1024px): o ano inteiro por
// jogador e o caixa em forma de extrato. No celular vale finance.ledger.view.js.
import { getCachedLedger, getPublicSummary, ledgerSummary, resumoDesatualizado } from './finance.ledger.service.js';
import { brl, dataDoResumo, esc, renderAvisoResumo } from './finance.ledger.view.js';
import { isoToDisplay } from '../players/players.service.js';
import { mensalidadeDefinida, mesDasMarcas, nomeDoMes, oQueFaltaDefinir, pagamentosDoMes } from '../../domain/mensalidade.js';
import { diaLocalIso } from '../../domain/proximo-jogo.js';
import { CATEGORIAS, anosDoCaixa, conferirComBanco, extrato, gradeDoAno, numero } from './finance.desktop.service.js';

const inteiro = (v) => numero(v).replace(/,00$/, '');
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const nomesDe = (snapshot) => new Map((snapshot?.players || []).map((p) => [String(p.id), p.name || '']));
const opcoes = (lista, atual) => lista.map(([v, t]) => `<option value="${esc(v)}"${v === atual ? ' selected' : ''}>${esc(t)}</option>`).join('');

const LEITURA = { pago: 'pago e lançado', fora: 'pago fora do caixa', aberto: 'falta pagar', vazio: 'sem lançamento' };

function celula(linha, c, sel) {
  if (c.estado === 'futuro' || (linha.antigo && c.estado === 'vazio')) return '<td></td>';
  const escolhida = sel && sel.id === linha.id && sel.ym === c.ym;
  const texto = { pago: inteiro(c.valor), fora: 'Lançar', aberto: 'Aberto', vazio: '–' }[c.estado];
  return `<td><button type="button" id="fpc-${esc(linha.id)}-${c.ym}" class="fpc-celula is-${c.estado}" data-fpc="celula" data-id="${esc(linha.id)}" data-ym="${c.ym}" aria-pressed="${!!escolhida}" aria-label="${esc(linha.nome)}, ${nomeDoMes(c.ym)}: ${LEITURA[c.estado]}">${texto}</button></td>`;
}

function detalhe(grade, ui, valor) {
  const linha = ui.sel && grade.linhas.find((l) => l.id === ui.sel.id);
  const c = linha?.celulas.find((x) => x.ym === ui.sel.ym);
  if (!c) return '<p class="fpc-nota">Clique num mês da tabela para ver o pagamento, lançar no caixa ou cobrar.</p>';
  const id = esc(linha.id);
  const corrente = c.ym === grade.corrente && !linha.antigo;
  const lancar = valor > 0 ? `<button class="btn btn-primary" type="button" data-action="finance-launch-mens" data-id="${id}" data-ym="${c.ym}">Lançar no caixa</button>` : '';
  const desmarcar = corrente ? `<button class="btn btn-secondary" type="button" data-action="mark-debt" data-id="${id}">Desmarcar pago</button>` : '';
  const partes = {
    pago: ['Pago', c.lancamento && `${brl(c.valor)} em ${isoToDisplay(c.lancamento.date)}.`,
      `<button class="btn btn-secondary" type="button" data-fpc="ver-no-caixa" data-id="${esc(c.lancamento?.id || '')}">Ver no caixa</button>${desmarcar}`],
    fora: ['Pago fora do caixa', 'Está marcado como pago, mas o dinheiro não entrou no saldo. Se você já lançou o total do mês de uma vez, não lance de novo.', lancar + desmarcar],
    aberto: ['Falta pagar', c.lancamento ? 'Há um lançamento deste mês no caixa, mas o jogador está como não pago.' : 'Ao marcar como pago, você escolhe se lança no caixa.',
      `<button class="btn btn-primary" type="button" data-action="mark-paid" data-id="${id}">Marcar como pago</button>
       <button class="btn btn-secondary" type="button" data-action="finance-charge" data-id="${id}" data-name="${esc(linha.nome)}">Cobrar pelo app</button>`],
    vazio: ['Sem lançamento', 'De meses anteriores, o app só sabe o que foi lançado no caixa. A pessoa pode não ter pago, ter pago sem ninguém lançar ou ainda não estar no grupo.', lancar],
  }[c.estado];
  return `
    <h2 class="fpc-titulo">${esc(linha.nome)}</h2>
    <p class="fpc-nota">${maiuscula(nomeDoMes(c.ym))} de ${c.ym.slice(0, 4)}</p>
    <p class="fpc-estado is-${c.estado}">${partes[0]}</p>
    <p class="fpc-nota">${partes[1] || ''}</p>
    ${partes[2]}`;
}

function renderMensalidades(snapshot, rows, ui) {
  const grade = gradeDoAno(snapshot, rows, ui.ano, { busca: ui.busca, soAbertos: ui.soAbertos });
  const valor = Number(snapshot?.settings?.mens_amount) || 0;
  return `
    <div class="fpc-colunas">
      <div class="fpc-principal">
        <div class="fpc-rolagem">
          <table class="fpc-tabela fpc-grade">
            <thead><tr><th scope="col" class="fpc-nome">Jogador</th>${grade.meses.map((ym) => `<th scope="col">${maiuscula(nomeDoMes(ym).slice(0, 3))}</th>`).join('')}<th scope="col" class="fpc-num">No ano</th></tr></thead>
            <tbody>
              ${grade.linhas.map((l) => `<tr><th scope="row" class="fpc-nome">${esc(l.nome)}${l.antigo ? ' <small>(não paga mais)</small>' : ''}</th>${l.celulas.map((c) => celula(l, c, ui.sel)).join('')}<td class="fpc-num">${numero(l.total)}</td></tr>`).join('')}
              ${grade.semJogador ? `<tr><th scope="row" class="fpc-nome">Sem jogador informado</th>${grade.semJogador.map((v) => `<td>${v ? inteiro(v) : ''}</td>`).join('')}<td class="fpc-num">${numero(grade.semJogador.reduce((s, v) => s + v, 0))}</td></tr>` : ''}
            </tbody>
            <tfoot><tr><th scope="row" class="fpc-nome">Recebido</th>${grade.recebido.map((v) => `<td>${v ? inteiro(v) : '–'}</td>`).join('')}<td class="fpc-num">${numero(grade.total)}</td></tr></tfoot>
          </table>
        </div>
        ${grade.linhas.length ? '' : `<p class="fpc-nota">${ui.busca || ui.soAbertos ? 'Ninguém aparece com esse filtro. Limpe a busca ou mostre todos os jogadores.' : 'Nenhum jogador paga mensalidade ainda. Cadastre em Jogadores.'}</p>`}
        <p class="fpc-legenda">
          <span><b>80</b> pago e lançado no caixa</span>
          <span><b class="is-aberto">Aberto</b> falta pagar neste mês</span>
          <span><b class="is-fora">Lançar</b> pago, mas fora do caixa</span>
          <span><b>–</b> mês passado sem lançamento</span>
        </p>
      </div>
      <aside class="fpc-detalhe" aria-label="Detalhe da mensalidade" aria-live="polite">${detalhe(grade, ui, valor)}</aside>
    </div>`;
}

function linhaDoCaixa(r, ui) {
  const entrada = r.kind === 'receita';
  const id = esc(r.id);
  if (ui.editando === String(r.id)) {
    const campoValor = `<input class="input" id="fpc-ed-valor-${id}" data-guarda data-mask="currency" inputmode="numeric" aria-label="Valor" value="${numero(r.amount)}">`;
    const deJogador = r.category === 'mensalidade' && r.player_id;
    return `
      <tr class="is-editando">
        <td><input class="input" id="fpc-ed-data-${id}" data-guarda data-date-mask type="tel" inputmode="numeric" maxlength="10" aria-label="Data" value="${isoToDisplay(r.date)}"></td>
        <td>${deJogador ? esc(r.descricao) : `<input class="input" id="fpc-ed-desc-${id}" data-guarda aria-label="Descrição" value="${esc(r.description || '')}">`}</td>
        <td>${deJogador ? 'Mensalidade' : `<select class="input" id="fpc-ed-cat-${id}" data-guarda aria-label="Categoria">${opcoes(Object.entries(CATEGORIAS), r.category)}</select>`}</td>
        <td class="fpc-num">${entrada ? campoValor : ''}</td><td class="fpc-num">${entrada ? '' : campoValor}</td>
        <td class="fpc-num">${numero(r.saldo)}</td>
        <td class="fpc-acoes">
          <button class="btn btn-primary btn-sm" type="button" data-fpc="salvar" data-id="${id}">Salvar</button>
          <button class="btn btn-secondary btn-sm" type="button" data-fpc="cancelar">Cancelar</button>
        </td>
      </tr>`;
  }
  // Valor e data do PIX vêm do comprovante: não se corrige, só se exclui.
  const editar = r.source === 'pix_ia' ? '<span class="fpc-nota">PIX</span>'
    : `<button class="btn btn-secondary btn-sm" type="button" data-fpc="editar" data-id="${id}" aria-label="Editar ${esc(r.descricao)}">Editar</button>`;
  return `
    <tr id="fpc-l-${id}"${ui.destaque === String(r.id) ? ' class="is-destaque"' : ''}>
      <td>${isoToDisplay(r.date)}</td><td>${esc(r.descricao)}</td><td>${esc(CATEGORIAS[r.category] || r.category)}</td>
      <td class="fpc-num fpc-entrada">${entrada ? numero(r.amount) : ''}</td><td class="fpc-num">${entrada ? '' : numero(r.amount)}</td>
      <td class="fpc-num"><strong>${numero(r.saldo)}</strong></td>
      <td class="fpc-acoes">${editar}<button class="btn btn-secondary btn-sm" type="button" data-action="finance-delete-entry" data-id="${id}" aria-label="Excluir ${esc(r.descricao)}">Excluir</button></td>
    </tr>`;
}

function renderCaixa(snapshot, rows, ui) {
  const ext = extrato(rows, nomesDe(snapshot), ui);
  const periodo = ui.mes ? `${nomeDoMes(ui.mes)} de ${ui.ano}` : String(ui.ano);
  return `
    <div class="fpc-novo" role="group" aria-label="Novo lançamento">
      <label>Data<input id="fin-date" class="input" data-guarda data-date-mask type="tel" inputmode="numeric" maxlength="10" placeholder="DD/MM/AAAA" value="${isoToDisplay(diaLocalIso())}"></label>
      <label class="fpc-largo">Descrição<input id="fin-desc" class="input" data-guarda type="text" placeholder="Ex.: aluguel da quadra"></label>
      <label>Tipo<select id="fin-kind" class="input" data-guarda><option value="despesa">Despesa</option><option value="receita">Entrada</option></select></label>
      <label>Categoria<select id="fin-category" class="input" data-guarda>${opcoes(Object.entries(CATEGORIAS), 'quadra')}</select></label>
      <label>Valor<input id="fin-amount" class="input" data-guarda data-mask="currency" type="text" inputmode="numeric" placeholder="0,00" autocomplete="off"></label>
      <button class="btn btn-primary" type="button" data-action="finance-submit">Adicionar</button>
    </div>
    <div class="fpc-rolagem">
      <table class="fpc-tabela fpc-extrato">
        <thead><tr><th scope="col">Data</th><th scope="col">Descrição</th><th scope="col">Categoria</th><th scope="col" class="fpc-num">Entrada</th><th scope="col" class="fpc-num">Saída</th><th scope="col" class="fpc-num">Saldo</th><th scope="col"><span class="fpc-oculto">Ações</span></th></tr></thead>
        <tbody>
          <tr class="fpc-anterior"><td></td><td>Saldo anterior</td><td></td><td></td><td></td><td class="fpc-num">${numero(ext.anterior)}</td><td></td></tr>
          ${ext.linhas.map((r) => linhaDoCaixa(r, ui)).join('')}
        </tbody>
        <tfoot><tr><th scope="row" colspan="3">${ext.linhas.length} ${ext.linhas.length === 1 ? 'lançamento' : 'lançamentos'} em ${esc(periodo)}</th><td class="fpc-num fpc-entrada">${numero(ext.entradas)}</td><td class="fpc-num">${numero(ext.saidas)}</td><td class="fpc-num">${numero(ext.final)}</td><td></td></tr></tfoot>
      </table>
    </div>
    ${ext.filtrado ? '<p class="fpc-nota">Com busca ou categoria, os totais somam só o que aparece. A coluna Saldo continua sendo o saldo real do caixa.</p>' : ''}`;
}

function conferencia(ui, saldo, fora) {
  const r = conferirComBanco(ui.banco, saldo, fora);
  const [titulo, nota] = {
    vazio: ['Confira com o banco', 'Digite o saldo do extrato e veja se bate com o caixa.'],
    invalido: ['Valor não reconhecido', 'Digite só o número, como 1.250,00.'],
    bate: ['Bate com o caixa', 'Banco e caixa têm o mesmo valor.'],
    difere: [`Banco com ${brl(Math.abs(r.diferenca))} a ${r.diferenca > 0 ? 'mais' : 'menos'}`,
      r.explicada ? 'É o mesmo valor dos pagos fora do caixa.' : 'Confira se falta ou sobra algum lançamento.'],
  }[r.estado];
  return `<div class="fpc-conferencia is-${r.estado}" role="status"><strong>${titulo}</strong><p class="fpc-nota">${nota}</p></div>`;
}

export function renderFinanceDesktop(snapshot, ui) {
  const rows = getCachedLedger();
  const pub = getPublicSummary();
  const corrente = mesDasMarcas(snapshot);
  const { saldo } = ledgerSummary(rows, corrente);
  const mens = pagamentosDoMes(snapshot, rows, corrente);
  const valor = Number(snapshot?.settings?.mens_amount) || 0;
  const defasagem = resumoDesatualizado(pub, rows);
  const { primeiro, atual } = anosDoCaixa(rows);
  const mensal = ui.visao === 'mensalidades';
  const faltam = mens.faltam.length;
  const hoje = diaLocalIso().slice(0, 7);
  return `
    <section class="fpc">
      <header class="fpc-topo">
        <div class="fpc-ano">
          <h1>Financeiro de ${ui.ano}</h1>
          <button class="btn btn-secondary" type="button" data-fpc="ano" data-delta="-1" aria-label="Ano anterior"${ui.ano <= primeiro ? ' disabled' : ''}>‹</button>
          <button class="btn btn-secondary" type="button" data-fpc="ano" data-delta="1" aria-label="Próximo ano"${ui.ano >= atual ? ' disabled' : ''}>›</button>
        </div>
        <div class="fpc-botoes">
          <button class="btn btn-secondary" type="button" data-fpc="csv">Exportar para Excel (CSV)</button>
          ${defasagem ? '' : `<button class="btn btn-secondary" type="button" data-action="finance-publish" data-ym="${hoje}"${pub ? ` title="O grupo vê o resumo de ${esc(nomeDoMes(pub.ym))}, publicado em ${esc(dataDoResumo(pub))}."` : ''}>Publicar resumo de ${esc(nomeDoMes(hoje))}</button>`}
        </div>
      </header>
      ${defasagem ? renderAvisoResumo(pub, defasagem) : ''}
      <div class="fpc-resumo">
        <div><p class="fpc-nota">Saldo em caixa</p><p class="fpc-grande">${brl(saldo)}</p></div>
        <div>${mensalidadeDefinida(snapshot?.settings)
          ? `<p class="fpc-nota">Falta receber de ${esc(nomeDoMes(corrente))}</p><p class="fpc-grande${faltam ? ' is-aberto' : ''}">${brl(faltam * valor)}</p><p class="fpc-nota">${faltam ? `${faltam} de ${mens.pagantes.length} jogadores` : 'Todos em dia'}</p>`
          : `<p class="mens-definir">${oQueFaltaDefinir(snapshot?.settings)}</p><button class="btn btn-primary" type="button" data-definir-mensalidade>Definir mensalidade</button>`}</div>
        <label class="fpc-nota">Saldo no extrato do banco<input id="fpc-banco" class="input" data-fpc-campo="banco" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(ui.banco)}"></label>
        ${conferencia(ui, saldo, mens.semLancamento.length * valor)}
      </div>
      <div class="fpc-barra">
        <div class="fpc-abas">
          <button type="button" data-fpc="visao" data-visao="mensalidades" aria-pressed="${mensal}">Mensalidades</button>
          <button type="button" data-fpc="visao" data-visao="caixa" aria-pressed="${!mensal}">Caixa</button>
        </div>
        <div class="fpc-filtros">
          <input id="fpc-busca" class="input" type="search" data-fpc-campo="busca" aria-label="${mensal ? 'Buscar jogador' : 'Buscar lançamento'}" placeholder="${mensal ? 'Buscar jogador' : 'Buscar lançamento'}" value="${esc(ui.busca)}">
          ${mensal
            ? `<select id="fpc-quem" class="input" data-fpc-campo="soAbertos" aria-label="Quais jogadores">${opcoes([['', 'Todos os jogadores'], ['1', 'Só quem falta pagar']], ui.soAbertos ? '1' : '')}</select>`
            : `<select id="fpc-mes" class="input" data-fpc-campo="mes" aria-label="Mês">${opcoes([['', 'Ano inteiro'], ...Array.from({ length: 12 }, (_, i) => `${ui.ano}-${String(i + 1).padStart(2, '0')}`).map((ym) => [ym, maiuscula(nomeDoMes(ym))])], ui.mes)}</select>
               <select id="fpc-cat" class="input" data-fpc-campo="categoria" aria-label="Categoria">${opcoes([['', 'Todas as categorias'], ...Object.entries(CATEGORIAS)], ui.categoria)}</select>`}
        </div>
      </div>
      ${mensal ? renderMensalidades(snapshot, rows, ui) : renderCaixa(snapshot, rows, ui)}
    </section>`;
}
