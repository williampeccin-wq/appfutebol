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

E todos terminam com as duas travas:

- **vertical 9:16, enquadramento de celular** — o Flow do William já está nessa
  configuração (todo clipe de `public/` é `720x1280`), mas escrever no prompt é de
  graça e protege contra o dia em que a configuração voltar ao padrão
- **sem escudo, sem marca, camisa lisa** — sem isso o Veo inventa brasão de clube de
  verdade; já aconteceu com `c2_bloqueio.mp4`, que saiu com escudo da CBF no peito e
  ficou inutilizável

## A armadilha do 9:16, que é maior que o formato do arquivo

Pedir vertical não basta: **o enquadramento também tem de ser vertical**. A primeira
versão destes prompts pedia "plano aberto que cabe a fila inteira" e "plano muito
aberto que mostra a quadra inteira em volta" — descrições de quadro **deitado**. Em
9:16 uma fila de dez jogadores lado a lado não cabe: ou eles ficam do tamanho de
formiga, ou as pontas somem.

A regra, que vale para toda peça daqui em diante: **em vertical, profundidade no
lugar de largura.** O que estaria lado a lado passa a estar um atrás do outro, a
câmera olha *para dentro* da cena, e o assunto empilha de cima para baixo. É o mesmo
aprendizado que a R13 já tinha registrado para tela de computador em 9:16 — lá a
saída foram três tomadas em vez de um pan.

> Se um clipe sair errado duas vezes, tente o mesmo prompt em inglês: o Veo foi
> treinado com muito mais descrição de câmera em inglês do que em português.

---

## 1. `d5_joelho.mp4` — "tô com dor no joelho"

```
Vídeo vertical 9:16, enquadramento de celular. Homem de uns 35 anos sentado na
beira da quadra de society, massageando o joelho
com as duas mãos e fazendo careta de dor. Câmera na altura do joelho dele, parada,
plano médio fechado. Teleobjetiva, fundo completamente desfocado com os refletores
virando círculos de luz. Noite, luz de refletor de quadra vindo de cima e de trás,
recortando o ombro. Grão fino de filme, leve estouro nas luzes. Plano único de 4
segundos, sem corte. Camisa de time lisa, sem escudo, sem marca, sem texto.
```

## 2. `d4_compromisso.mp4` — "surgiu um compromisso"

```
Vídeo vertical 9:16, enquadramento de celular. Homem sentado à mesa de um almoço
de família, prato servido na frente, olhando de
lado para o celular na mão embaixo da mesa com cara de culpa. Câmera do outro lado
da mesa, altura dos olhos, levíssimo movimento de aproximação. Lente normal, foco
raso no rosto dele, família conversando desfocada ao fundo. Luz de fim de tarde
entrando pela janela, quente, lateral. Grão suave. Plano único de 4 segundos, sem
corte. Roupa lisa, sem estampa, sem marca, sem texto.
```

## 3. `d3_carro.mp4` — "tô sem carro"

```
Vídeo vertical 9:16, enquadramento de celular. Carro velho de frente para a
câmera numa rua residencial à noite, capô aberto levantado, e atrás do capô um
homem de pé olhando para o motor sem fazer nada, mãos na cintura. Câmera baixa e
bem de frente, parada, o capô aberto ocupando a parte de baixo do quadro e o homem
em pé acima dele. Lente normal. Luz de poste alaranjada vindo de cima, sombra dura
no chão molhado. Grão visível, um pouco de névoa no ar. Plano único de 4 segundos,
sem corte. Carro genérico, sem logo de montadora, sem placa legível, sem texto.
```

## 4. `d2_numero.mp4` — "achei que não ia dar número"

```
Vídeo vertical 9:16, enquadramento de celular. Três homens de chuteira parados no
meio de uma quadra de society vazia, de braços cruzados, olhando para os lados
esperando mais gente chegar. Câmera atrás de um dos gols, na altura do peito,
parada, olhando ao longo do comprimento da quadra: a quadra vazia se estende para
o fundo do quadro, os três homens pequenos lá no meio dela, e o gol vazio em
primeiro plano embaixo. Lente normal. Noite, refletores acesos, a quadra brilhando
e as arquibancadas no escuro. Grão fino. Plano único de 4 segundos, sem corte.
Camisas lisas de cores diferentes, sem escudo, sem marca, sem texto.
```

## 5. `d1_nove.mp4` — "confirmou, não foi, e não avisou ninguém"

> Esse é o clipe mais importante do reel. É a número 1, e é o único momento em que
> a imagem precisa doer.

```
Vídeo vertical 9:16, enquadramento de celular. Jogadores de futebol society
perfilados de braços dados para a foto antes do jogo, filmados **de uma ponta da
fila**, em diagonal, de modo que a fila se afasta para o fundo do quadro. No meio
dela há um buraco: um espaço vazio do tamanho de uma pessoa, e os jogadores ao
lado olham para esse espaço. Câmera na altura do peito, parada, bem na ponta da
fila. Lente normal, foco no espaço vazio. Noite, refletor de quadra, sombras
compridas no gramado sintético. Grão de filme. Plano único de 4 segundos, sem
corte. Camisas lisas iguais, sem escudo, sem número, sem marca, sem texto.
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
