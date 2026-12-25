// Falas do R13 ("E se pedirem a conta?"), roteiro em docs/plano-instagram.md.
//
// Mexeu aqui? Mexa na tabela do roteiro também: a voz e o texto na tela têm de
// dizer a mesma coisa.

export const NOME = 'r13';

// Masculina, como no R8. É peça de credibilidade — a mesma voz nas peças de
// admin ajuda a conta a soar como uma pessoa só, que é o que ela é.
export const VOZ = 'pt-BR-AntonioNeural';

// Energia padrão da casa (README, seção Locução). Sem isso a voz neural lê
// plano e o anúncio sai de velório.
export const TOM_PADRAO = 25;
export const VELOCIDADE_PADRAO = 8;

export const FALAS = [
  {
    cena: 1,
    nome: 'e se pedirem a conta',
    teto: 4.6,
    texto: 'Você cuida do dinheiro da pelada. E se pedirem a conta?',
  },
  {
    cena: 2,
    nome: 'o print de março',
    teto: 4.5,
    texto: 'Trinta caras pagando, e você procurando um print de março.',
  },
  {
    cena: 3,
    nome: 'o ano inteiro',
    teto: 7.0,
    texto: 'Abre no computador: o ano inteiro numa tela, quem pagou e quem não pagou, mês a mês.',
  },
  {
    // A primeira versão dizia "marca pago e já lança no caixa". A tela não faz
    // isso: marcar como pago e lançar no caixa são dois passos, e o app diz em
    // letra miúda que o dinheiro não entrou no saldo. Essa separação é o que
    // faz a cena 6 existir, então virou argumento em vez de ser escondida.
    cena: 4,
    nome: 'dois toques',
    teto: 8.0,
    texto: 'Clica no mês em aberto e marca como pago. O caixa só muda quando você lança: são dois toques, de propósito.',
  },
  {
    cena: 5,
    nome: 'bate com o caixa',
    teto: 6.0,
    texto: 'Você digita o saldo do banco e o app diz se bate com o caixa.',
  },
  {
    cena: 6,
    nome: 'e diz o porquê',
    teto: 6.5,
    texto: 'E quando não bate, ele diz o porquê: é o mesmo valor dos pagos que ainda não foram lançados.',
  },
  {
    cena: 7,
    nome: 'fechamento',
    teto: 9.0,
    texto: 'Você lança aqui, e o caixa de todo mundo já está atualizado. Isso é do Pro, e hoje tá liberado pra quem está começando com a gente.',
  },
];
