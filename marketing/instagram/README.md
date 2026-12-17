# Operação do Instagram — @convocados.app

A estratégia está em [`docs/plano-instagram.md`](../../docs/plano-instagram.md).
Este diretório é a **execução**: a fonte das artes, o gerador de PNG e o combinado
de quem faz o quê.

```
artes.css     tokens e estilo de todas as peças (navy + ouro)
pecas.mjs     o texto e o markup de cada peça — é AQUI que se muda uma legenda
render.mjs    gera os PNGs no tamanho exato, com o Chrome headless
saida/        os PNGs (não versionados: são derivados, rode o render)
```

## Gerar as artes

```bash
node marketing/instagram/render.mjs
```

```bash
node marketing/instagram/render.mjs 01-lancamento 02-pix-1
```

Precisa do Google Chrome instalado (ou aponte outro com `CHROME=/caminho/do/binario`).
Nenhuma dependência de npm. O script confere o tamanho de cada PNG e falha se algum
sair fora da medida ou em branco.

As dez peças:

| id | medida | onde entra |
|---|---|---|
| `01-lancamento` | 1080×1080 | semana 1, seg 23/11 |
| `02-pix-1` … `02-pix-5` | 1080×1350 | carrossel do PIX com IA, semana 1, qua 25/11 |
| `03-story-cta` | 1080×1920 | fecha qualquer sequência de stories |
| `03-story-enquete` | 1080×1920 | abre a sequência D |
| `04-capa-reel` | 1080×1920 | capa dos R1, R2, R3, R6 e R7 |
| `04-card-feed` | 1080×1080 | mesma frase da capa, em card de feed |

Para uma capa nova, troque o objeto `TEMPLATE` em `pecas.mjs` (etiqueta, duas linhas
de título e apoio) e rode o render. Os ganchos dos R1–R8 estão na seção 5 do plano.

### Armadilhas que já morderam estas artes

- **Entrelinha abaixo de 1.0 quebra acento em caixa alta.** O título vira "LESÃO",
  "DÁ", "CÊ" e o acento encosta na linha de cima. Mínimo 1.06.
- **A assinatura é absoluta no rodapé.** Conteúdo que cresce passa por cima dela se o
  `padding-bottom` do slide não reservar ~200 px.
- **Na capa de reel o texto tem que ficar no quadrado central.** O que vaza desse
  recorte some na grade do perfil. É por isso que `.tall.centro` existe.
- **Confira o PNG, não o HTML.** Três desses defeitos passaram pela revisão na tela e
  só apareceram no PNG exportado.
- **A legenda fala com quem organiza a pelada DELE, não com o nosso grupo.** Primeira
  pessoa do plural só para dizer quem fez o app ("feito por quem joga pelada"); nunca
  para pôr o leitor dentro de um grupo que não é dele. O post de lançamento saiu com
  "o Convocados saiu do nosso grupo de pelada": para quem conhece o William lê como
  origem do produto, para o admin que nunca ouviu falar — exatamente quem o post tem
  que alcançar — "nosso grupo" é um grupo do qual ele não faz parte, e o convite vira
  aviso interno. O teste antes de publicar: *um admin que nunca ouviu falar do app lê
  essa frase e se sente convidado ou excluído?* Essa passou pela revisão e só apareceu
  com o post no ar.
- **Legenda de Instagram não se edita por API.** O `edit_post` do Upload-Post cobre
  Facebook, LinkedIn, X, Google Business, Telegram e YouTube — Instagram, TikTok e
  Threads, não. Legenda errada no ar só se corrige à mão, no app. Mais uma razão para
  o pente passar antes do agendamento, não depois.

## Gerar os prints de tela do app

Para os reels que mostram o app por dentro. Não são mockups: o markup sai dos
templates de `appfutebol_run/js/core/app.js` e a folha de estilo é a do app
(`css/app.css`), carregada inteira. Só os dados são fictícios — nomes e fotos do
clube de demonstração, que não são de pessoa real.

```bash
node marketing/instagram/render-telas.mjs
```

```bash
node marketing/instagram/render-telas.mjs r6-03-fila-4
```

```bash
node marketing/instagram/render-telas.mjs --telas=telas-r8.mjs
```

Saem em `saida/`, 1440×3249 (tela de celular, 3×), prontos para entrar na timeline
do Remotion.

| Arquivo | Telas |
|---|---|
| `telas-comum.mjs` | casca (cabeçalho, barra de baixo), elenco e fotos do clube de demonstração |
| `telas-r6.mjs` | R6, a fila de espera — é o padrão quando não se passa `--telas` |
| `telas-r8.mjs` | R8, o churrasco: rodízio, votação da nota e ranking do ciclo |

- **Mexeu numa tela no `app.js`? Copie o template para o `telas-*.mjs`.** Nada
  avisa: o print continua gerando, só que de uma tela que não existe mais. O
  comentário no topo de cada arquivo diz de que função veio cada pedaço.
- **O churrasco mora no `players.view.js`, não no `app.js`.** O rodízio, o
  ranking e o resumo são de `modules/players/players.view.js`; só a votação é do
  `core/app.js`. Classe e chave de aba dizem `carne`; todo texto visível diz
  churrasco.
- **O Chrome não abre janela com menos de 500 px CSS.** Pedir 390 faz ele desenhar
  em 500 e capturar só os 390 da esquerda — foi assim que o quinto ícone da barra de
  baixo sumiu do primeiro lote. Por isso a janela é de 500, o app fica nos 480 do
  `max-width` e o `sips` recorta as faixas.
- **Telefone fica de fora.** A linha do confirmado mostra o telefone no app
  (`app.js:6359`); nos prints, não. É dado de pessoa, mesmo fictícia, e num print
  que vai para o Instagram não tem o que fazer ali.
- **Tela "rolada" não usa `window.scrollTo`**: o headless ignora na captura. O
  enquadramento vem de `ancora`, que sobe o `#app` até o elemento cair onde se quer.

## Quem faz o quê

| Etapa | Quem |
|---|---|
| Calendário, gancho, legenda, hashtag, texto alternativo | Claude |
| Gerar as artes | Claude |
| Gerar os prints de tela e a locução | Claude |
| **Publicar o post** | **precisa do seu ok, a cada vez** |
| Ler comentários e DMs | Claude |
| Redigir as respostas | Claude |
| **Mandar a resposta** | **precisa do seu ok, a cada vez** |
| Ler Insights e Play Console, diagnosticar, trazer decisão | Claude |

O ok vai em lote, não peça por peça: segunda, as três peças da semana prontas para um
"manda"; de manhã, as respostas do dia redigidas para um "manda". Dois ok por semana e
a conta roda. O que não acontece é post saindo sem você ter lido o texto — o nome na
conta é o seu, e a marca se sustenta justamente na promessa de que quem responde é
gente ([`docs/marca-comunicacao.md`](../../docs/marca-comunicacao.md)).

## O que falta ligar

1. **Converter @convocados.app para conta Business ou Creator.** Sem isso não há API,
   não há Insights e não há indexação no Google.
2. **Conectar o Upload-Post** (plugin já habilitado na conta) ao Instagram, pelo OAuth
   dele. O servidor do plugin **ainda não aparece nesta sessão** — plugins carregam na
   abertura da sessão, então vale conferir numa sessão nova.
3. **Decidir o grandfathering** antes de qualquer fala pública sobre preço: se quem
   entrou no lançamento mantém o PIX com IA quando o gating chegar. Até decidir, a
   fala é "hoje tá liberado pra quem está começando com a gente" — nunca "grátis".
   Seção 10 do plano.
4. **Tarefa recorrente** (segunda prepara a semana, manhã redige respostas, sexta lê os
   números) — montar depois que o pipe de publicação estiver de pé.

## Locução

A voz dos reels sai daqui, com o **`edge-tts`** — as vozes neurais da Microsoft,
sem chave e sem custo. Três em pt-BR: `pt-BR-AntonioNeural`,
`pt-BR-FranciscaNeural` e `pt-BR-ThalitaMultilingualNeural`.

```bash
node marketing/instagram/gerar-locucao.mjs --falas=locucao-r8.mjs
```

```bash
node marketing/instagram/gerar-locucao.mjs --falas=locucao-r8.mjs --voz=pt-BR-FranciscaNeural
```

As falas e o teto de cada cena ficam num `locucao-<reel>.mjs`, que é a **mesma**
lista da tabela do roteiro no plano. Os MP3 saem em `saida/locucao-<reel>/`.

**Energia: +25Hz de tom e +8% de velocidade, e esse é o padrão da casa.** Ficam no
`locucao-<reel>.mjs` como `TOM_PADRAO` e `VELOCIDADE_PADRAO`; dá para variar na
linha de comando com `--tom=` e `--base=`. Comece uma peça nova por esses
números — foram ouvidos e aprovados no R8, em 15/12, depois de a primeira versão
ser reprovada com "parece de velório".

- **Não troque pelo `say` do macOS.** As vozes de sistema são compactas e soam
  robóticas: reprovadas em 15/12 para locução de reel, depois de um lote gerado e
  ouvido. As "enhanced" nem estão instaladas, e ainda assim não chegariam perto
  das neurais. Fica escrito para ninguém "simplificar" de volta — o `say` é
  nativo e tentador, e a diferença só aparece no ouvido, não no script.
- **O texto sai da máquina.** O edge-tts sintetiza no servidor da Microsoft. Para
  legenda de anúncio tanto faz, mas não mande por ali nada que não possa sair, e
  sem internet não roda. Essa é a única dependência externa do diretório.
- **O teto é teto.** No Remotion cada locução toca dentro da sua cena e é cortada
  no fim dela: o que passa some, não vaza para a seguinte. O gerador mede o que
  saiu e, se passou, refaz na velocidade que a sobra pede (`--rate`). Se nem a
  +40% couber, ele avisa em vez de entregar uma fala decapitada — aí ou a frase
  encurta, ou a cena estica no `dur` da lista `CENAS` do `.tsx`.
- **O nome leva o reel junto: `r8-f1.mp3`, não `f1.mp3`.** O `public/` do projeto
  Remotion é um só para todos, e já tem `f1`…`f6` (R6), `r1`…`r7`, `v1`…`v6` e
  `voz1`…`voz5` de peças antigas. Sem o prefixo, gerar a locução de um reel novo
  apaga a de outro.
- **A voz neural lê plano, e plano soa fúnebre.** No tom natural a locução sai
  correta e sem vida — serve para tutorial, não para anúncio. Subir tom e
  velocidade é o que dá energia; passar de +40Hz vira desenho animado. É a
  primeira coisa a conferir quando uma peça "está certa mas não empolga".
- **A fala tem de dizer o nome do produto e a assinatura.** O cartão do fim não
  basta: quem assiste de ouvido precisa sair sabendo como o app se chama.
  "Convocados: convoca, joga, resenha" entra na boca do locutor, não só na tela.
- **Fala vende o que a tela resolve, não descreve a tela.** "Fica escrito de quem
  é a vez" foi reprovado por isso: narra a interface. "O aplicativo mostra de
  quem é a vez, e acabou a discussão" nomeia a dor — a briga do churrasco nunca
  foi não saber, foi discutir.
- **Peça que promete gente de verdade não leva voz gerada.** O R7b diz "sou uma
  pessoa de verdade, pode confiar"; dizer isso com voz sintética é o único lugar do
  plano em que a ferramenta contradiz a mensagem. Está anotado no `R7bCarta.tsx`.

## Vídeo

O reel é montado em Remotion, fora do repositório, em `~/Downloads/convocados-video`
(um `.tsx` por peça, `npx remotion render`). Este diretório entrega o que entra
nele: a **capa** (`04-capa-reel`), os **prints de tela** e a **locução**. Roteiro,
cena a cena e legenda estão na seção 5 do plano.
