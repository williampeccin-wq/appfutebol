// R16 — "Janeiro mata pelada" · peça fria, pilar 1.
//
// POR QUE ESTA PEÇA EXISTE. A seção 4 do plano diz, com todas as letras, que
// "janeiro é a semana mais importante das oito": é quando grupo de pelada
// reinicia, troca de quadra, redefine mensalidade e o admin está receptivo a
// trocar de método. Só que as três peças já prontas para janeiro — R13, R14 e
// R15 — não falam de janeiro. Esta fala, e é a única da fila que tem razão de
// existir *naquela data*.
//
// REGRA DA PEÇA FRIA: o produto não aparece. Nem nome, nem tela, nem preço, nem
// "link na bio" na voz. Ver o cabeçalho de locucao-r15.mjs.
//
// O ARCO. A pelada não morre de uma vez, morre por desistência, e o roteiro é
// só um calendário: 3, 10, 17, 24 de janeiro, e março. A cena do dia 24 não tem
// balão nenhum de propósito — é o silêncio, que é como a coisa de fato acaba.
//
// A VIRADA, que é o que faz a peça ser mandável: ela não morreu de calor,
// morreu porque ninguém marcou. Quem recebe isso é o cara que sempre marca.
export const NOME = 'r16';
export const VOZ = 'pt-BR-AntonioNeural';
export const TOM_PADRAO = 25;
export const VELOCIDADE_PADRAO = 8;

export const FALAS = [
  // Os tetos saem das durações reais medidas em +8% (a voz da casa) com folga de
  // meio segundo, e não o contrário: nenhuma fala desta peça é acelerada. Quando
  // a primeira versão não coube, quem cedeu foi a cena, não a leitura.
  //
  // A GRAMÁTICA É A DA R14: o balão diz o que a pessoa escreve, a VOZ dá o
  // veredito. Por isso a locução não lê a pergunta do balão — ler as duas coisas
  // é o que estourava o tempo e deixava a leitura afobada.
  { cena: 1, nome: 'abre',       teto: 5.3, texto: 'Janeiro é o mês que mais mata pelada. E não é o calor.' },
  { cena: 2, nome: 'dia3',       teto: 4.2, texto: 'Dia três. Responderam dois.' },
  { cena: 3, nome: 'dia10',      teto: 3.2, texto: 'Dia dez. Metade tá na praia.' },
  { cena: 4, nome: 'dia17',      teto: 4.9, texto: 'Dia dezessete. Visualizado por catorze.' },
  { cena: 5, nome: 'dia24',      teto: 4.7, texto: 'Dia vinte e quatro. Ninguém pergunta mais.' },
  { cena: 6, nome: 'marco',      teto: 3.8, texto: 'Em março: que saudade da nossa pelada.' },
  { cena: 7, nome: 'cta',        teto: 4.1, texto: 'Não morreu de calor. Morreu porque ninguém marcou.' },
  { cena: 8, nome: 'assinatura', teto: 5.4, texto: 'Convocados. Convoca, joga, resenha.' },
];
