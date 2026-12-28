// R15 — "As cinco desculpas pra furar a pelada" · peça fria, pilar 1.
//
// Irmã da R14, e pelo mesmo motivo: ver o cabeçalho de locucao-r14.mjs. Esta
// copia mais de perto o formato exato da peça que andou em 10/12 — contagem
// regressiva de cinco itens, CTA de marcar alguém nos comentários.
//
// REGRA DA PEÇA FRIA: o produto não aparece. Nem nome, nem tela, nem preço.
//
// A desculpa número um é de propósito a única que não é desculpa: é o cara que
// confirmou e não foi. É o que de fato estraga a pelada, e é o que o produto
// resolve — mas isso a peça não diz. Quem sentiu na pele já sabe.
export const NOME = 'r15';
export const VOZ = 'pt-BR-AntonioNeural';
export const TOM_PADRAO = 25;
export const VELOCIDADE_PADRAO = 8;

export const FALAS = [
  { cena: 1, nome: 'abre', teto: 5.8, texto: 'As cinco desculpas pra furar a pelada. Você já usou pelo menos duas.' },
  { cena: 2, nome: 'cinco', teto: 3.8, texto: 'Cinco: tô com dor no joelho.' },
  { cena: 3, nome: 'quatro', teto: 3.8, texto: 'Quatro: surgiu um compromisso.' },
  { cena: 4, nome: 'tres', teto: 3.4, texto: 'Três: tô sem carro.' },
  { cena: 5, nome: 'dois', teto: 4.2, texto: 'Dois: achei que não ia dar número.' },
  { cena: 6, nome: 'um', teto: 6.0, texto: 'E a número um, campeã absoluta: confirmou, não foi, e não avisou ninguém.' },
  { cena: 7, nome: 'cta', teto: 5.0, texto: 'Marca o campeão de desculpa do teu grupo.' },
  { cena: 8, nome: 'assinatura', teto: 5.4, texto: 'Convocados. Convoca, joga, resenha.' },
];
