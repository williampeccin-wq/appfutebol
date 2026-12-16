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

// Voz neural do edge-tts. As de pt-BR são três: AntonioNeural (masculina),
// FranciscaNeural e ThalitaMultilingualNeural. Masculina aqui porque a peça é a
// piada do coitado da grelha; trocar é um `--voz=` na linha de comando.
export const VOZ = 'pt-BR-AntonioNeural';

// A leitura padrão da voz neural é plana — "parece de velório" foi o veredito de
// 15/12 sobre a primeira versão desta peça. Tom e velocidade acima do natural
// são o que dão energia de anúncio. Passar de +40Hz vira desenho animado.
export const TOM_PADRAO = 25;
export const VELOCIDADE_PADRAO = 8;

// As falas são escritas para serem DITAS, não lidas. Frase curta, verbo na
// frente e o nome do produto na boca do locutor — numa peça de 38 segundos,
// quem assiste sem som até entende, mas quem ouve tem que sair sabendo como o
// app se chama e o que ele faz.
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
    texto: 'Um compra, um assa… e doze comem. Toda santa semana.',
  },
  {
    // "Fica escrito de quem é a vez" saiu: descreve a tela em vez de vender o
    // que ela resolve. A briga do churrasco não é não saber, é discutir.
    cena: 3,
    nome: 'o rodízio',
    teto: 7.0,
    texto: 'No Convocados tem rodízio. O aplicativo mostra de quem é a vez, e acabou a discussão.',
  },
  {
    cena: 4,
    nome: 'a nota',
    teto: 8.0,
    texto: 'E depois o grupo dá nota. Anônima, hein? Então prepara o coração.',
  },
  {
    // A assinatura da marca tem de ser DITA, não só aparecer no cartão do fim.
    cena: 5,
    nome: 'fechamento',
    teto: 12.0,
    texto: 'Pelada não é só jogo. Convocados: convoca, joga, resenha. Manda pro coitado que fez o churrasco das últimas cinco.',
  },
];
