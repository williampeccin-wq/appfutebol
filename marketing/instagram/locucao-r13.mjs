// R13 — "E o caixa, como tá?" · o Financeiro no computador.
//
// Tom: o mesmo da R8. Fala com o cara, não sobre o produto; tem graça, tem
// cutucada, lê a assinatura e termina mandando o reel para uma pessoa com nome
// e função. A primeira versão desta locução descrevia tela ("abre no
// computador: o ano inteiro numa tela") e ficou fria — descrição de software,
// não conversa de pelada.
//
// A trava de preço da seção 10 do plano vale aqui: o Financeiro é Pro, e a
// única frase permitida é a que está na fala 8, literal.
export const NOME = 'r13';
export const VOZ = 'pt-BR-AntonioNeural';
export const TOM_PADRAO = 25;
export const VELOCIDADE_PADRAO = 8;

export const FALAS = [
  { cena: 1, nome: 'cobranca', teto: 5.0, texto: 'Aí alguém solta no grupo: e o caixa, como é que tá?' },
  { cena: 2, nome: 'planilha', teto: 5.5, texto: 'E lá vai você, domingo à noite, procurando um print de março.' },
  { cena: 3, nome: 'ano', teto: 8.0, texto: 'No Convocados você abre no computador e vê o ano inteiro numa tela só. Quem pagou, quem não pagou, mês a mês.' },
  // Dois passos, não um: marcar como pago não mexe no caixa. É o que faz a
  // conferência da cena 6 ter o que explicar.
  { cena: 4, nome: 'toques', teto: 7.8, texto: 'Clica no mês em aberto e marca pago. O caixa só muda quando você lança: são dois toques, de propósito.' },
  { cena: 5, nome: 'bate', teto: 5.6, texto: 'Aí você digita o saldo que está no banco, e o app diz se bate.' },
  { cena: 6, nome: 'porque', teto: 6.8, texto: 'E quando não bate, ele não fica calado: é o mesmo valor dos pagos que você ainda não lançou.' },
  { cena: 7, nome: 'todomundo', teto: 7.0, texto: 'Você lança aqui e o caixa de todo mundo já está atualizado. Acabou o "manda o print".' },
  // O fechamento vai em duas falas, não numa. Junto, dava nove segundos e meio
  // de teto e o gerador acelerava 34% para caber — voz apressada soa artificial,
  // que é o defeito que derrubou a primeira montagem desta peça.
  { cena: 8, nome: 'assinatura', teto: 4.9, texto: 'Convocados. Convoca, joga, resenha.' },
  { cena: 9, nome: 'fechamento', teto: 8.6, texto: 'O financeiro é do Pro, e hoje tá liberado pra quem está começando com a gente. Manda pro tesoureiro do seu grupo.' },
];
