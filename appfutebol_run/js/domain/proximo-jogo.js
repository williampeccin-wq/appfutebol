// Que jogo a tela deve anunciar: regra pura, usada pelo Início e pelo Jogo da
// semana.
//
// O jogo "ativo" continua ativo até alguém criar o próximo. Sem olhar a data, o
// Início anunciava "Hoje no Convocados · Aberto" para um jogo de semanas atrás,
// e "Hoje" para um jogo da semana que vem (24/12/2026).
//
// Tudo aqui é texto 'AAAA-MM-DD' no dia LOCAL do aparelho. `toISOString()` não
// serve: ele dá o dia em UTC, que no Brasil vira amanhã às 21h.
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export function diaLocalIso(data = new Date()) {
  const d = data instanceof Date ? data : new Date(data);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const diaDoJogo = (jogo) => (String(jogo?.game_date || '').match(/^\d{4}-\d{2}-\d{2}/) || [''])[0];

// O jogo vale até o fim do próprio dia.
export function jogoVencido(jogo, hoje = diaLocalIso()) {
  const dia = diaDoJogo(jogo);
  return !!dia && dia < hoje;
}

// 'vigente': o jogo ativo ainda vale. 'outro': o ativo passou (ou não tem data),
// mas há um jogo futuro cadastrado e não ativado. 'nenhum': nada marcado.
export function situacaoDoJogo(ativo, jogos = [], hoje = diaLocalIso()) {
  if (diaDoJogo(ativo) && !jogoVencido(ativo, hoje)) return { tipo: 'vigente', jogo: ativo };
  const futuro = (Array.isArray(jogos) ? jogos : [])
    .filter((jogo) => diaDoJogo(jogo) && !jogoVencido(jogo, hoje))
    .sort((a, b) => `${diaDoJogo(a)} ${a.game_time || ''}`.localeCompare(`${diaDoJogo(b)} ${b.game_time || ''}`))[0];
  return futuro ? { tipo: 'outro', jogo: futuro } : { tipo: 'nenhum', jogo: null };
}

export function rotuloDoDia(jogo, hoje = diaLocalIso()) {
  const dia = diaDoJogo(jogo);
  if (!dia) return 'Próximo jogo';
  if (dia === hoje) return 'Hoje';
  return `Próximo jogo · ${DIAS[new Date(`${dia}T12:00:00`).getDay()]}`;
}

// Quase nenhuma pelada é entre meia-noite e 6h: é "2 da tarde" digitado como
// 02:00. O horário se propagava sozinho, porque o formulário de jogo novo sugere
// o do jogo anterior (clube demo: 23/09, 09/12 e 30/12/2026, todos às 02:00).
export function horarioDeMadrugada(horario) {
  const m = String(horario || '').match(/^(\d{2}):\d{2}/);
  return !!m && Number(m[1]) < 6;
}
