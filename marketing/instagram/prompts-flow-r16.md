# Prompts do Flow — R16, "Janeiro mata pelada"

Dois clipes, e os dois são **a mesma quadra vazia**: um à noite, que abre e fecha
o reel, e um no sol do meio-dia, que vira a capa.

## Por que a peça não se monta sem eles

A R16 é a primeira peça que existe por causa de uma data: janeiro é quando grupo
de pelada reinicia, troca de quadra e redefine mensalidade, e é a semana que a
seção 4 do plano chama de mais importante das oito. O assunto dela é uma pelada
que morreu, e a imagem disso é uma coisa só — **a quadra sem ninguém**.

Nenhum clipe em `public/` serve. O acervo inteiro tem gente: gol, comemoração,
churrasco, discussão, celular. Clipe com jogador na tela diz o contrário do que a
peça diz. Por isso estes dois são gerados, e não reaproveitados.

As seis cenas do meio — o calendário que vai esvaziando — **não usam footage
nenhum**: rodam no gradiente navy com balão, carimbo e o número fantasma da data.
É de propósito, e é o que faz as duas cenas de quadra pesarem.

## As duas travas, iguais às dos clipes anteriores

1. **Vertical 9:16, enquadramento de celular.** O Flow do William já está em 9:16
   e entrega 720×1280; a composição é 1080×1920 e o `OffthreadVideo` dá conta.
2. **Sem escudo, sem marca, sem texto, sem placa.** Já mordeu: o `c2_bloqueio.mp4`
   ficou inutilizável por causa de um escudo da CBF no peito da camisa.

E a regra de enquadramento da casa: **assunto embaixo, escuro em cima.** O texto
entra no terço de cima, então o quadro precisa de céu, alambrado ou breu ali.
Quadra no meio do quadro faz o título cair em cima do assunto.

## Clipe 1 — `jan_quadra_vazia.mp4` (abertura e virada final)

```
Vídeo vertical 9:16, enquadramento de celular. Uma quadra de society vazia à
noite, vista de trás de um dos gols. A rede do gol está rasgada e solta num
canto. Nenhuma pessoa em lugar nenhum. Uma garrafa plástica caída perto da linha
lateral. Câmera na altura do peito, parada, olhando reto para a quadra: o gramado
sintético ocupa a metade de baixo do quadro e a metade de cima é o alambrado e o
breu atrás. Lente normal. Noite, um único refletor de quadra aceso ao longe, luz
fria e fraca, o resto no escuro, nuvem de insetos em volta do refletor. Grão fino
de filme, sombras fechadas. Plano único de 4 segundos, sem corte, câmera imóvel,
nada se move além de um pedaço da rede balançando no vento. Sem nenhuma pessoa,
sem texto, sem placa, sem logotipo, sem marca.
```

## Clipe 2 — `jan_quadra_sol.mp4` (capa)

```
Vídeo vertical 9:16, enquadramento de celular. A mesma quadra de society vazia,
agora ao meio-dia de sol forte de verão. Gramado sintético desbotado, sombra
curta embaixo da trave, o ar tremendo de calor logo acima do chão. Nenhuma
pessoa. Câmera na altura do peito, parada, olhando reto para a quadra, com o gol
inteiro no quadro: a quadra ocupa a metade de baixo e o céu, branco de tanto sol,
ocupa a metade de cima. Lente normal. Luz dura de meio-dia, estourada, sem nuvem.
Plano único de 4 segundos, sem corte, câmera imóvel. Sem nenhuma pessoa, sem
texto, sem placa, sem logotipo, sem marca.
```

**Por que a capa é a quadra no sol, e não a da noite.** Duas razões. A primeira é
a lição de 29/12: *capa pede clipe claro* — a capa da R14 saiu preta quando levou
um clipe noturno, porque o gradiente da `Capa` é pesado. A segunda é que o sol
estourado joga contra a frase da capa, que é **"e não é o calor"**. A imagem diz
calor, o texto diz que não é isso que mata.

## Quando os clipes chegarem

Os dois arquivos em `public/` hoje são **cópias de clipes antigos**, postas ali só
para conferir tipografia e tempo. Trocar é copiar por cima, com os mesmos nomes —
não há linha de código para mexer:

```bash
cp ~/Downloads/<arquivo-do-flow>.mp4 ~/Downloads/convocados-video/public/jan_quadra_vazia.mp4
```

Depois rode `npx remotion render R16Janeiro out/r16-janeiro.mp4` e
`npx remotion still R16Capa out/r16-capa.png`, e **confira o quadro da capa antes
de subir**. O véu de cada cena é calibrado por clipe, nunca por peça: a abertura
está em 0,34 e a virada em 0,42, valores pensados para um clipe noturno e escuro.
Se o que chegar do Flow vier mais claro, esses dois números sobem.
