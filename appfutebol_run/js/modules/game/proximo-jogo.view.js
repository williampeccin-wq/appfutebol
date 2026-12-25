// Card de "não há jogo vigente", o mesmo no Início e no Jogo da semana.
// `situacao` vem de situacaoDoJogo (domain/proximo-jogo).
import { rotuloDoDia } from '../../domain/proximo-jogo.js';

export function renderSemJogoVigente(situacao, { admin = false, dataFormatada = '', abertura = '' } = {}) {
  const { tipo, jogo } = situacao;
  const outro = tipo === 'outro';
  const titulo = outro ? `${dataFormatada}${jogo.game_time ? ` · ${jogo.game_time}` : ''}` : 'Nenhum jogo marcado';
  let texto = admin ? 'Marque o próximo para abrir a lista de presença.' : 'O próximo jogo ainda não foi marcado.';
  if (outro) {
    texto = abertura
      ? `Abre automaticamente: ${abertura}`
      : (admin ? 'Já está cadastrado. Ative-o em Config › Jogos para abrir a lista de presença.' : 'As inscrições ainda não abriram.');
  }
  const botao = outro
    ? '<button class="btn btn-primary" type="button" data-tab="config">Ir para Config</button>'
    : '<button class="btn btn-primary" type="button" data-marcar-jogo>Marcar próximo jogo</button>';
  return `
    <section class="sem-jogo-card">
      ${outro ? `<div class="sem-jogo-rotulo">${rotuloDoDia(jogo)}</div>` : ''}
      <strong class="sem-jogo-titulo">${titulo}</strong>
      <p class="sem-jogo-texto">${texto}</p>
      ${admin ? botao : ''}
    </section>`;
}
