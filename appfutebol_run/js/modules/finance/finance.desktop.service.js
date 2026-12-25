// Contas da tela do Financeiro no computador: ano por jogador, extrato com saldo
// linha a linha, conferência com o banco e CSV. Puro, sem DOM nem rede.
import { jogadoresPagantes, mesDaMensalidade, mesDasMarcas } from '../../domain/mensalidade.js';
import { isMensOkEffective } from '../../domain/rules.engine.js';

export const CATEGORIAS = { mensalidade: 'Mensalidade', diaria: 'Diária', quadra: 'Quadra', material: 'Material', outro: 'Outro' };

const centavos = (v) => Math.round((Number(v) || 0) * 100);
const comSinal = (r) => (r.kind === 'receita' ? 1 : -1) * centavos(r.amount);
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const contem = (texto, busca) => semAcento(texto).includes(semAcento(busca).trim());

export function numero(v) {
  return (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// "1.234,56", "1234.56" e "-450,00" (caixa no vermelho). Vazio ou lixo: null.
export function lerValor(texto) {
  let t = String(texto ?? '').replace(/R\$|\s/g, '').replace('−', '-');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}

export function mesesDoAno(ano) {
  return Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`);
}

export function anosDoCaixa(lancamentos, hoje = new Date()) {
  const atual = hoje.getFullYear();
  const primeiro = (lancamentos || []).reduce((menor, r) => {
    const anos = [String(r.date), r.category === 'mensalidade' ? mesDaMensalidade(r) : ''].map((d) => Number(d.slice(0, 4))).filter((a) => a > 2000);
    return Math.min(menor, ...anos);
  }, atual);
  return { primeiro, atual };
}

// Estados de um mês: 'pago' (no caixa), 'fora' (marcado como pago, sem
// lançamento), 'aberto' (falta pagar), 'vazio' (mês passado sem lançamento) e
// 'futuro'. Só o mês corrente tem 'aberto': a marca "Pago" zera na virada, então
// de mês passado não se sabe se a pessoa não pagou ou se ninguém lançou. Dizer
// "aberto" cobraria quem está em dia.
export function gradeDoAno(snapshot, lancamentos, ano, { busca = '', soAbertos = false } = {}, hoje = new Date()) {
  const meses = mesesDoAno(ano);
  const corrente = mesDasMarcas(snapshot, hoje);
  const doAno = (lancamentos || []).filter((r) => r.kind === 'receita' && r.category === 'mensalidade' && mesDaMensalidade(r).slice(0, 4) === String(ano));
  const pagantes = jogadoresPagantes(snapshot?.players);
  const ids = new Set(pagantes.map((p) => String(p.id)));
  // Quem saiu ou virou isento continua na conta do ano em que pagou.
  const antigos = [...new Set(doAno.filter((r) => r.player_id && !ids.has(String(r.player_id))).map((r) => String(r.player_id)))]
    .map((id) => ({ id, name: (snapshot?.players || []).find((p) => String(p.id) === id)?.name || 'Jogador removido', antigo: true }));

  const linhas = [...pagantes, ...antigos]
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'))
    .map((p) => {
      const celulas = meses.map((ym) => {
        const dela = doAno.filter((r) => String(r.player_id) === String(p.id) && mesDaMensalidade(r) === ym);
        const valor = dela.reduce((s, r) => s + centavos(r.amount), 0) / 100;
        let estado = dela.length ? 'pago' : 'vazio';
        if (ym > corrente && !dela.length) estado = 'futuro';
        else if (ym === corrente && !p.antigo) {
          if (!isMensOkEffective(p)) estado = 'aberto';
          else if (!dela.length) estado = 'fora';
        }
        return { ym, estado, valor, lancamento: dela[0] || null };
      });
      return { id: String(p.id), nome: p.name || '', antigo: !!p.antigo, celulas, total: celulas.reduce((s, c) => s + centavos(c.valor), 0) / 100 };
    })
    .filter((l) => contem(l.nome, busca) && (!soAbertos || l.celulas.some((c) => c.estado === 'aberto')));

  const filtrando = !!String(busca).trim() || soAbertos;
  const avulsos = filtrando ? [] : doAno.filter((r) => !r.player_id);
  const semJogador = avulsos.length
    ? meses.map((ym) => avulsos.filter((r) => mesDaMensalidade(r) === ym).reduce((s, r) => s + centavos(r.amount), 0) / 100)
    : null;
  const recebido = meses.map((_, i) => (linhas.reduce((s, l) => s + centavos(l.celulas[i].valor), 0) + centavos(semJogador?.[i])) / 100);
  return { meses, corrente, linhas, semJogador, recebido, total: recebido.reduce((s, v) => s + centavos(v), 0) / 100 };
}

// Extrato em ordem de data, com o saldo real do caixa depois de cada lançamento.
// `mes` é "AAAA-MM" ou '' (ano inteiro). Busca e categoria escondem linhas, mas
// não mudam o saldo delas.
export function extrato(lancamentos, nomes, { ano, mes = '', categoria = '', busca = '' }) {
  const periodo = mes || String(ano);
  let saldo = 0;
  let anterior = 0;
  const doPeriodo = [];
  [...(lancamentos || [])]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.created_at || '').localeCompare(String(b.created_at || '')) || String(a.id).localeCompare(String(b.id)))
    .forEach((r) => {
      saldo += comSinal(r);
      const quando = String(r.date).slice(0, periodo.length);
      if (quando < periodo) anterior = saldo;
      if (quando !== periodo) return;
      const nome = r.player_id ? nomes.get(String(r.player_id)) || '' : '';
      const descricao = r.category === 'mensalidade' && nome ? `Mensalidade · ${nome}` : (r.description || CATEGORIAS[r.category] || 'Lançamento');
      doPeriodo.push({ ...r, descricao, saldo: saldo / 100 });
    });
  const linhas = doPeriodo.filter((r) => (!categoria || r.category === categoria) && contem(r.descricao, busca));
  const soma = (kind) => linhas.filter((r) => r.kind === kind).reduce((s, r) => s + centavos(r.amount), 0) / 100;
  return {
    linhas, anterior: anterior / 100, entradas: soma('receita'), saidas: soma('despesa'),
    final: doPeriodo.length ? doPeriodo[doPeriodo.length - 1].saldo : anterior / 100,
    filtrado: !!categoria || !!String(busca).trim(),
  };
}

// Compara o saldo do extrato do banco com o do caixa. `foraDoCaixa` é o valor
// marcado como pago e ainda não lançado: quando é ele a diferença, a tela diz.
export function conferirComBanco(texto, saldo, foraDoCaixa = 0) {
  const banco = lerValor(texto);
  if (banco === null) return { estado: String(texto || '').trim() ? 'invalido' : 'vazio', diferenca: 0 };
  const dif = centavos(banco) - centavos(saldo);
  if (!dif) return { estado: 'bate', diferenca: 0 };
  return { estado: 'difere', diferenca: dif / 100, explicada: dif > 0 && dif === centavos(foraDoCaixa) };
}

// Ponto e vírgula e vírgula decimal: é o que o Excel em português abre certo.
// Texto que começa com = + - @ viraria fórmula, e nome de jogador é digitado por
// qualquer um no cadastro: ganha um apóstrofo. Número negativo passa.
export function paraCsv(linhas) {
  const campo = (v) => {
    let t = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(t) && !/^-[\d.]+(,\d+)?$/.test(t)) t = `'${t}`;
    return /[;"\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return `\ufeff${linhas.map((l) => l.map(campo).join(';')).join('\r\n')}\r\n`;
}

export function csvDaGrade(grade, nomeDoMes) {
  const celula = (c) => ({ pago: numero(c.valor), aberto: 'em aberto', fora: 'pago fora do caixa' }[c.estado] || '');
  return paraCsv([
    ['Jogador', ...grade.meses.map(nomeDoMes), 'Total no ano'],
    ...grade.linhas.map((l) => [l.nome, ...l.celulas.map(celula), numero(l.total)]),
    ...(grade.semJogador ? [['Sem jogador informado', ...grade.semJogador.map(numero), numero(grade.semJogador.reduce((s, v) => s + v, 0))]] : []),
    ['Recebido', ...grade.recebido.map(numero), numero(grade.total)],
  ]);
}

export function csvDoExtrato(ext, dataBr) {
  return paraCsv([
    ['Data', 'Descrição', 'Categoria', 'Entrada', 'Saída', 'Saldo'],
    ['', 'Saldo anterior', '', '', '', numero(ext.anterior)],
    ...ext.linhas.map((r) => [dataBr(r.date), r.descricao, CATEGORIAS[r.category] || r.category,
      r.kind === 'receita' ? numero(r.amount) : '', r.kind === 'receita' ? '' : numero(r.amount), numero(r.saldo)]),
  ]);
}

