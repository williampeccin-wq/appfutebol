// Falas do R8 — "O churrasco", na ordem das cenas do roteiro
// (docs/plano-instagram.md, seção 5). Gerar com:
//
//   node marketing/instagram/gerar-locucao.mjs --falas=locucao-r8.mjs
//
// O `teto` é a duração da cena em segundos, tirada da coluna "Cena" do roteiro.
// É teto mesmo: dentro do Remotion cada locução toca na sua cena e é CORTADA no
// fim dela — o que passa some, não vaza para a seguinte. Por isso o gerador
// acelera a fala até caber, e grita quando nem no limite ela cabe.
//
// Mexeu no roteiro, mexa aqui: estas falas e as da tabela do plano têm de ser
// as mesmas, senão a voz diz uma coisa e o texto na tela promete outra.

export const NOME = 'r8';

// Voz do sistema (`say -v '?'` lista as de pt_BR). A Luciana é a única que
// coube nos tetos do R6 sem acelerar; as outras servem, é questão de gosto.
export const VOZ = 'Luciana';

export const FALAS = [
  {
    cena: 1,
    nome: 'é sempre o mesmo',
    teto: 4.0,
    texto: 'É sempre o mesmo coitado que faz o churrasco, né?',
  },
  {
    cena: 2,
    nome: 'um assa, doze comem',
    teto: 7.0,
    texto: 'Um compra, um assa, e doze comem. Toda semana.',
  },
  {
    cena: 3,
    nome: 'o rodízio',
    teto: 7.0,
    texto: 'O Convocados tem o rodízio do churrasco. Fica escrito de quem é a vez.',
  },
  {
    cena: 4,
    nome: 'a nota',
    teto: 8.0,
    texto: 'E depois o grupo dá nota. Anônimo — então vai ter nota baixa.',
  },
  {
    cena: 5,
    nome: 'fechamento',
    teto: 12.0,
    texto: 'Pelada não é só jogo. Manda pro coitado que fez o churrasco das últimas cinco.',
  },
];
