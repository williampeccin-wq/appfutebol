# Prompts de Flow para as aberturas da R14 e da R15

Dois clipes novos, um para a primeira cena de cada peça. Rodar no **Flow** e salvar
em `~/Downloads/convocados-video/public/` com o nome que cada bloco indica.

## Por que trocar

As três peças da fila abriam no **mesmo** `discussao.mp4` — R14 em 29/12, R13 em
05/01 e R15 em 07/01 — e ele ainda é fundo da R7, que já foi publicada. Três posts
seguidos começando nos mesmos cinco caras, na mesma roda, na mesma noite.

As capas são diferentes entre si (R14 `discussao`, R13 `c1_planilha`, R15
`comemoracao`), então a **grade do perfil não repete**. O que repete são os cinco
primeiros segundos, que é justamente onde o reel ganha ou perde o dedo.

**A R13 fica como está.** Nela a roda *é* a cena: "e o caixa, como é que tá?" /
"sempre tem um que pergunta". O clipe é o assunto, não papel de parede. Quem precisa
trocar são as outras duas, onde a roda só preenche o quadro.

## Além de não repetir, as duas aberturas estavam genéricas

Vale mais do que evitar a repetição: nenhuma das duas mostrava o assunto da peça.

- A **R14** fala do que o grupo *escreve* — e abria em gente **conversando**, que é
  o oposto. A piada do reel é o WhatsApp.
- A **R15** fala de quem **não** apareceu — e abria em cinco que apareceram.

Os dois prompts abaixo corrigem isso: cada abertura passa a mostrar o assunto da
peça já no primeiro segundo.

## Onde o texto cai, e o que isso exige do clipe

Nas duas aberturas o texto ocupa a **faixa do meio** — título por volta de y=520 e
carimbo entre y=1040 e y=1100, em quadro de 1920 de altura. Por isso os dois prompts
pedem a mesma coisa: **assunto embaixo, escuro em cima.** A luz fica na parte de
baixo do quadro e o alto fica livre para o título.

É a terceira lição de enquadramento aplicada ao contrário do caso da R15: lá o
assunto estava no meio e a frase subiu; aqui a frase está fixa e quem desce é o
assunto.

E seguem valendo as duas travas de sempre:

- **vertical 9:16, enquadramento de celular**
- **sem escudo, sem marca, camisa lisa** — sem isso o Veo inventa brasão de clube de
  verdade, como no `c2_bloqueio.mp4`, que saiu com escudo da CBF e ficou inutilizável

> Se um clipe sair errado duas vezes, tente o mesmo prompt em inglês: o Veo foi
> treinado com muito mais descrição de câmera em inglês do que em português.

---

## 1. `abre_celulares.mp4` — abertura da R14, "o idioma do grupo"

O reel é sobre o que as pessoas digitam no grupo. Então a abertura é o grupo inteiro
calado, cada um no seu celular — o contrário da roda conversando que estava lá.

```
Vídeo vertical 9:16, enquadramento de celular. Cinco homens de chuteira em roda na
beira de uma quadra de society à noite, todos calados e olhando para baixo, cada um
para o seu próprio celular. A luz das telas bate de baixo para cima no rosto de
cada um. Câmera alta, acima da cabeça deles, olhando para baixo em diagonal: a roda
ocupa a metade de baixo do quadro e a metade de cima é o gramado escuro em volta.
Lente normal. Noite, refletor de quadra distante ao fundo, bem fraco; a luz
principal é a das telas dos celulares. Grão fino de filme, sombras fechadas. Plano
único de 4 segundos, sem corte, ninguém fala. Camisas de time lisas, sem escudo,
sem marca, sem texto, e nenhuma tela de celular legível.
```

**Por que a câmera alta:** de cima, os cinco viram uma roda fechada e as telas viram
cinco pontos de luz no escuro. É uma imagem que se lê em meio segundo, e empilha o
assunto embaixo, que é onde o título da R14 precisa que ele esteja.

## 2. `abre_sofa.mp4` — abertura da R15, "as 5 desculpas"

O reel é sobre quem furou. Então a abertura é o cara que furou, em casa, com o
celular tocando do lado e ele sem pegar.

```
Vídeo vertical 9:16, enquadramento de celular. Homem de uns 35 anos largado no
sofá de casa à noite, de bermuda e chinelo, lata de cerveja na mão, assistindo
televisão. Na mesinha de centro em primeiro plano o celular dele está virado para
cima, com a tela acesa de notificação, e ele não pega. Câmera baixa, quase na
altura da mesinha, olhando levemente para cima: o celular aceso em primeiro plano
embaixo, o homem afundado no sofá logo atrás, e acima dele a parede escura da sala
vazia. Lente normal, foco no celular e o homem levemente desfocado atrás. Noite,
luz azulada piscante de televisão vindo da lateral, resto da sala no escuro. Grão
suave. Plano único de 4 segundos, sem corte. Roupa lisa, sem estampa, sem marca,
sem texto, e nenhuma tela legível.
```

**Por que o celular em primeiro plano:** é ele que conta a história. O grupo está
chamando e o cara não responde — que é literalmente a desculpa número 1 do reel
("confirmou, não foi, e não avisou ninguém"). A abertura passa a plantar o fim.

---

## O que os dois clipes exigiram quando chegaram (29/12/2026)

Os dois saíram do Flow **como o prompt pediu**, na primeira rodada: `720x1280`,
4,03s, 24 fps, como todos os outros. Mas montar não foi só trocar o nome do arquivo.

**O véu teve de cair quase pela metade.** A R14 estava em `escurece 0.52` e a R15 em
`0.54`, calibrados para o `discussao.mp4`, que é um clipe de refletor. Os dois novos
são escuros de propósito — a única luz é a tela do celular —, e com o véu antigo a
roda e o sofá sumiam. Foram para **0,30 na R14 e 0,32 na R15**. É a mesma armadilha
que já tinha mordido nos cinco clipes das desculpas: **véu é por clipe, nunca por
peça.**

**O texto subiu nas duas.** Com o assunto na metade de baixo, o título no lugar de
sempre caía justamente em cima dele — na R14 o carimbo pousava nos celulares, que
são a piada inteira. Título e carimbo foram para o alto, no escuro:

| Peça | Título | Carimbo |
|---|---|---|
| R14 | 560 → **250** | 1060 → **540** |
| R15 | 520 → **230** | 1040 → **560** |

**E a capa da R14 teve de mudar duas vezes.** Como o `discussao.mp4` deixou de
aparecer na peça, a capa foi junto para `abre_celulares.mp4` — e saiu **preta**: o
degradê da `Capa` é pesado e sobre um clipe sem luz não sobra imagem, só um bloco
escuro na grade. Ficou em `c3_gol.mp4`, que está no próprio reel e aguenta o
degradê. **Capa pede clipe claro**, e isso se confere no still antes de subir.

## Depois de gerar

Salvar os dois em `~/Downloads/convocados-video/public/` com exatamente esses nomes.
Trocar é uma linha em cada composição, em `src/MemesPelada.tsx`:

| Peça | Onde | De | Para |
|---|---|---|---|
| R14 | cena `abre` de `R14Traducao` | `discussao.mp4` | `abre_celulares.mp4` |
| R15 | `FOOTAGE_R15.abre` | `discussao.mp4` | `abre_sofa.mp4` |

Depois é renderizar de novo, conferir o quadro da abertura (o texto tem de cair no
escuro de cima) e reagendar as duas — agendamento novo primeiro, cancelar o antigo
depois, que é a ordem que não perde o horário.

**Um de cada vez serve.** As duas peças são independentes: trocar só a da R15 já
desfaz a sequência de três, porque sobram R14 e R13 com sete dias entre elas.

**Em 29/12 só a R14 chegou a subir.** Os dois clipes foram instalados e as duas
peças renderizadas, mas o staging do Upload-Post tem limite de **20 arquivos por
mês** e a R14 (vídeo + capa) gastou os dois últimos de dezembro. O limite zera em
**01/01/2027** e a R15 só sai em 07/01. O `out/r15-desculpas.mp4` já está pronto com
a abertura nova; falta subir e trocar o agendado `fe5907092f8343998d676f2b273be9cc`,
que ainda carrega o vídeo velho.

## A regra que fica

Daqui em diante, **duas peças seguidas não abrem no mesmo clipe**. O footage pode se
repetir no meio de um reel — ninguém liga —, mas a primeira cena é a única que todo
mundo vê, e é ela que diz "isto aqui eu já assisti". Antes de agendar, conferir com
que clipe abrem as duas peças anteriores da fila.
