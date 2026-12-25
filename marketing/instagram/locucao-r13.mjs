// R13 — "E o caixa, como tá?" · o Financeiro no celular e no computador.
//
// Tom: o mesmo da R8. Fala com o cara, não sobre o produto; tem graça, tem
// cutucada, lê a assinatura e termina mandando o reel para uma pessoa com nome
// e função.
//
// Três correções que vieram da segunda reprovação (25/12/2026):
//
//  1. "print de março" não dizia print DO QUÊ, e março era data inventada.
//     Agora é "comprovante", que é a palavra do produto, e "de meses atrás",
//     que não finge precisão.
//  2. "abre no computador" sozinho perde a proposta. A proposta é a DUPLA: o
//     clube inteiro vê pelo celular (fala 3) e quem administra resolve no
//     computador (fala 4). Uma fala para cada, nessa ordem.
//  3. O PIX com leitura automática é o gancho do Pro e estava de fora. Entra
//     na fala 5, que é a única em que o dinheiro entra no caixa sem ninguém
//     tocar em nada.
//
// "Pró" vai com acento DE PROPÓSITO: sem ele a voz lê "prô", que em português
// é a preposição, não o nome do plano. Na tela continua escrito "Pro".
//
// Preço (decidido em 25/12/2026): a peça NÃO diz "hoje tá liberado" — essa
// frase está aposentada, porque promete grandfathering que ninguém decidiu.
// Mas DIZ, na voz e na tela, que o financeiro é do Pro e quanto custa:
// R$39,90/mês pelo clube todo. Nada mudou sobre o financeiro ser pago; ele
// sempre foi.
export const NOME = 'r13';
export const VOZ = 'pt-BR-AntonioNeural';
export const TOM_PADRAO = 25;
export const VELOCIDADE_PADRAO = 8;

export const FALAS = [
  { cena: 1, nome: 'cobranca', teto: 5.0, texto: 'Aí alguém solta no grupo: e o caixa, como é que tá?' },
  { cena: 2, nome: 'planilha', teto: 6.0, texto: 'E lá vai você, domingo à noite, atrás de um comprovante de meses atrás.' },
  { cena: 3, nome: 'celular', teto: 6.2, texto: 'No Convocados, o clube inteiro vê o caixa pelo celular. Ninguém te pede print.' },
  { cena: 4, nome: 'computador', teto: 8.6, texto: 'E você, que administra, abre no computador e vê o ano inteiro numa tela só: quem pagou e quem não pagou, mês a mês.' },
  { cena: 5, nome: 'pix', teto: 9.0, texto: 'Quem paga por PIX nem te dá trabalho: manda o comprovante no aplicativo, a inteligência artificial lê, e a entrada cai no caixa sozinha.' },
  // "São dois toques, de propósito" era mecânica de software dita em voz alta:
  // ninguém entende do que se trata sem ter a tela na frente. O recado é o
  // EFEITO — marcar não move o saldo, lançar move.
  { cena: 6, nome: 'toques', teto: 7.6, texto: 'Quem pagou na mão você marca ali mesmo. E o saldo só muda quando você lança no caixa.' },
  { cena: 7, nome: 'confere', teto: 9.4, texto: 'No fim do mês você digita o saldo do banco. E se não bater, ele não fica calado: é o mesmo valor dos pagos que você ainda não lançou.' },
  { cena: 8, nome: 'assinatura', teto: 4.9, texto: 'Convocados. Convoca, joga, resenha.' },
  { cena: 9, nome: 'lojas', teto: 7.2, texto: 'No Android, está no Google Play. E no iPhone, é só abrir no navegador e adicionar à tela de início.' },
  // O preço é dito e escrito. Esconder quanto custa, numa peça que vende a
  // parte paga, deixa o perfil sem nunca dizer o valor — e o R$39,90 escrito é
  // justamente a arma contra quem esconde preço (seção 10).
  //
  // Esta fala já fechou, por um dia, com "convocar, sortear, fila de espera é
  // de graça". Não volte: o reel não fala de sorteio em nenhum momento, e
  // terminar nele é mudar de assunto no último segundo.
  { cena: 10, nome: 'fechamento', teto: 8.8, texto: 'O financeiro faz parte do Pró: trinta e nove e noventa por mês, pelo clube todo. Manda pro tesoureiro do seu grupo.' },
];
