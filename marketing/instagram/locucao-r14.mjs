// R14 — "A tradução do grupo do zap" · peça fria, pilar 1.
//
// POR QUE ESTA PEÇA EXISTE. A medição de 25/12/2026 (seção 9 do plano) mostrou
// que a única peça que saiu da conta — 124 views, 103 alcançados, 119 deles de
// não seguidores — não falava do produto: era lista de tipos de jogador, 22s.
// Os reels de produto da mesma quinzena fizeram 23, 4 e 3. Esta peça copia o
// formato que funcionou, não o que a gente queria que funcionasse.
//
// REGRA DA PEÇA FRIA: o produto NÃO aparece. Nem nome, nem tela, nem preço. O
// que ela vende é o reconhecimento — "é exatamente o meu grupo" — e o que ela
// pede é um envio. A marca fica no carimbo de canto e na legenda, e basta.
//
// O inimigo do produto é a bagunça do grupo do zap (marca-comunicacao.md). Esta
// peça é o inimigo inteiro, em 20 segundos, sem uma palavra sobre a solução.
export const NOME = 'r14';
export const VOZ = 'pt-BR-AntonioNeural';
export const TOM_PADRAO = 25;
export const VELOCIDADE_PADRAO = 8;

export const FALAS = [
  { cena: 1, nome: 'abre', teto: 5.0, texto: 'Todo grupo de pelada tem idioma próprio. Deixa eu traduzir.' },
  { cena: 2, nome: 'dentro', teto: 3.6, texto: 'Tô dentro. Esse é o bom.' },
  { cena: 3, nome: 'tentar', teto: 4.2, texto: 'Vou tentar. Tradução: não vai.' },
  { cena: 4, nome: 'avisa', teto: 6.0, texto: 'Me avisa se faltar alguém. Ou seja: quer jogar, mas não quer confirmar.' },
  { cena: 5, nome: 'campeao', teto: 5.0, texto: 'E o campeão de todos: visualiza e não responde nada.' },
  { cena: 6, nome: 'cta', teto: 4.6, texto: 'Marca aí o tradutor oficial do teu grupo.' },
  { cena: 7, nome: 'assinatura', teto: 5.4, texto: 'Convocados. Convoca, joga, resenha.' },
];
