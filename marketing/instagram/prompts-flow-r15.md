# Prompts de Flow para a R15 — "As 5 desculpas pra furar a pelada"

Cinco clipes novos, um por desculpa, mais um da número 1. Rodar no **Flow** e salvar
em `~/Downloads/convocados-video/public/` com o nome que cada bloco indica.

## Por que trocar o footage

A primeira montagem da R15 reaproveitou o que já havia em `public/`: gol na rede,
churrasco, galera comemorando. Funciona, mas **nenhum clipe tem a ver com a desculpa
que está escrita por cima**. A piada fica só no texto, e a imagem vira papel de parede.

Com clipe certo, a imagem conta a mesma piada que a legenda — e aí o reel para o dedo.

## Como está escrito, e por quê

Prompt de vídeo que rende não descreve só **o quê**; descreve **como a câmera vê**.
Cada bloco abaixo traz, nesta ordem:

1. **sujeito e ação** — o que acontece, em uma frase
2. **câmera** — altura, distância, movimento
3. **lente** — teleobjetiva comprime e isola; grande-angular abre e distorce
4. **luz e hora** — refletor de quadra à noite, fim de tarde, luz de cozinha
5. **textura** — grão, estouro de luz, foco raso
6. **duração** — plano curto, sem corte interno

E todos terminam com a mesma trava: **sem escudo, sem marca, camisa lisa**. Sem isso
o Veo inventa brasão de clube de verdade — já aconteceu com `c2_bloqueio.mp4`, que
saiu com escudo da CBF no peito e ficou inutilizável.

> Se um clipe sair errado duas vezes, tente o mesmo prompt em inglês: o Veo foi
> treinado com muito mais descrição de câmera em inglês do que em português.

---

## 1. `d5_joelho.mp4` — "tô com dor no joelho"

```
Homem de uns 35 anos sentado na beira da quadra de society, massageando o joelho
com as duas mãos e fazendo careta de dor. Câmera na altura do joelho dele, parada,
plano médio fechado. Teleobjetiva, fundo completamente desfocado com os refletores
virando círculos de luz. Noite, luz de refletor de quadra vindo de cima e de trás,
recortando o ombro. Grão fino de filme, leve estouro nas luzes. Plano único de 4
segundos, sem corte. Camisa de time lisa, sem escudo, sem marca, sem texto.
```

## 2. `d4_compromisso.mp4` — "surgiu um compromisso"

```
Homem sentado à mesa de um almoço de família, prato servido na frente, olhando de
lado para o celular na mão embaixo da mesa com cara de culpa. Câmera do outro lado
da mesa, altura dos olhos, levíssimo movimento de aproximação. Lente normal, foco
raso no rosto dele, família conversando desfocada ao fundo. Luz de fim de tarde
entrando pela janela, quente, lateral. Grão suave. Plano único de 4 segundos, sem
corte. Roupa lisa, sem estampa, sem marca, sem texto.
```

## 3. `d3_carro.mp4` — "tô sem carro"

```
Carro velho parado numa rua residencial à noite, capô aberto, um homem de pé ao
lado olhando para o motor sem fazer nada, mãos na cintura. Câmera baixa, atrás do
carro, parada, plano aberto. Grande-angular, o carro grande no quadro e o homem
pequeno ao lado. Luz de poste alaranjada vindo de cima, sombra dura no chão
molhado. Grão visível, um pouco de névoa no ar. Plano único de 4 segundos, sem
corte. Carro genérico, sem logo de montadora, sem placa legível, sem texto.
```

## 4. `d2_numero.mp4` — "achei que não ia dar número"

```
Três homens de chuteira parados no meio de uma quadra de society vazia, de braços
cruzados, olhando para os lados esperando mais gente chegar. Câmera alta e distante,
parada, plano muito aberto que mostra a quadra inteira vazia em volta deles. Lente
grande-angular, os três pequenos no centro do quadro. Noite, refletores acesos, a
quadra brilhando e as arquibancadas no escuro. Grão fino. Plano único de 4 segundos,
sem corte. Camisas lisas de cores diferentes, sem escudo, sem marca, sem texto.
```

## 5. `d1_nove.mp4` — "confirmou, não foi, e não avisou ninguém"

> Esse é o clipe mais importante do reel. É a número 1, e é o único momento em que
> a imagem precisa doer.

```
Time de futebol society perfilado para a foto antes do jogo, mas com um buraco
visível na fila: um espaço vazio no meio da linha, do tamanho de uma pessoa. Os
jogadores olham para o lado do espaço vazio. Câmera de frente, altura do peito,
parada, plano aberto que cabe a fila inteira. Lente normal. Noite, refletor de
quadra de frente, sombras compridas no gramado sintético. Grão de filme. Plano
único de 4 segundos, sem corte. Camisas lisas iguais, sem escudo, sem número, sem
marca, sem texto.
```

---

## Depois de gerar

Salvar os cinco em `~/Downloads/convocados-video/public/` com exatamente esses nomes.
A composição `R15Desculpas` em `src/MemesPelada.tsx` já está escrita esperando por
eles: a constante `FOOTAGE_R15` no topo do arquivo lista qual clipe vai em qual cena,
e enquanto os arquivos novos não existirem ela aponta para os antigos. Trocar é
mexer em cinco linhas.

**Não precisa gerar os seis de uma vez.** Cada clipe trocado já melhora a cena dele
sozinho — o reel não quebra com footage misturado.
