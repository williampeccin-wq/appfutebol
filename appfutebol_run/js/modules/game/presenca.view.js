// Ação de presença do próprio jogador. O MESMO bloco aparece no Início e no
// topo do Jogo da semana: se a regra mudar, muda nos dois.
//
// Antes, o botão dourado "Confirmar presença" virava "Cancelar presença" no
// mesmo lugar e cancelava sem perguntar: um segundo toque sem querer tirava a
// pessoa do jogo. Agora quem está dentro vê um estado, e sair é um link
// discreto que pede confirmação (24/12/2026).
//
// `presenca` vem de `estadoDaPresenca` (core/app.js).
export function renderAcaoPresenca(presenca, { classeBotao = 'btn btn-primary' } = {}) {
  switch (presenca?.estado) {
    case 'comecou':
      return '<p class="footer-note presenca-nota">O jogo já começou: a presença não muda mais pelo app. Se precisar, fale com o admin.</p>';
    case 'dentro':
      return `
        <div class="presenca-estado is-dentro" role="status">Você está dentro</div>
        <button class="presenca-sair" type="button" data-presenca-sair="dentro">Não vou mais poder ir</button>`;
    case 'fila':
      return `
        <div class="presenca-estado is-fila" role="status">Você está na fila${presenca.posicao ? ` · ${presenca.posicao}º lugar` : ''}</div>
        <button class="presenca-sair" type="button" data-presenca-sair="fila">Sair da fila</button>`;
    case 'bloqueado':
      return `
        <button class="${classeBotao} is-blocked" type="button" disabled>Bloqueado · Inadimplente</button>
        <p class="footer-note presenca-nota">Falta pagar a mensalidade e o vencimento já passou. Regularize com o administrador para confirmar presença.</p>`;
    case 'confirmar':
      return `<button class="${classeBotao}" type="button" id="confirm-btn">${presenca.rotulo}</button>`;
    default:
      return '';
  }
}
