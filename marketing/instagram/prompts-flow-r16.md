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

## Os clipes chegaram (30/12/2026)

`Empty_soccer_field_at_night` virou `jan_quadra_vazia.mp4` e
`Empty_soccer_field_at_noon` virou `jan_quadra_sol.mp4`. Os dois vieram como o
resto do Flow do William: 720×1280, 4,03 s, 24 fps. Vieram certos — quadra vazia,
rede rasgada, garrafa caída, refletor com insetos; nenhuma pessoa, nenhuma marca.

**E "não há linha de código para mexer" estava errado.** Trocar o arquivo é só
copiar por cima, mas o véu **não** sobrevive à troca, e foi preciso mexer em três
lugares:

- **As duas cenas de footage escureceram de 0,34 e 0,42 para 0,10 e 0,18.** O
  clipe da noite tem um refletor só e já é quase preto; o véu antigo, calibrado
  no acervo antigo, apagava a rede, a garrafa e o gramado e deixava um borrão.
- **A `Capa` ganhou a prop `veu`**, com o gradiente de sempre como padrão. O
  gradiente da casa é mais pesado no pé (0,92) do que no topo, porque foi feito
  para clipe noturno. Na capa clara isso apagava justamente o gramado no sol: a
  capa lia como noite, contra a frase "e não é o calor".
- **O véu da capa da R16 inverteu**: 0,20 no topo, 0,80 em 31%, 0,34 no pé. Assim
  o céu estourado continua céu de meio-dia, o gramado continua verde, e o título
  branco ainda tem fundo escuro embaixo dele.

Duas tentativas antes dessa falharam e valem como aviso. Um véu chapado de 0,82
no topo deixou o céu cinza-chumbo: lia como dia nublado. E uma rampa curta (0,30
até 27%) criou uma **emenda horizontal visível** no céu, que lê como defeito. O
céu só aceita rampa longa.

## Quando trocar o clipe de novo

Copiar por cima, com os mesmos nomes:

```bash
cp ~/Downloads/<arquivo-do-flow>.mp4 ~/Downloads/convocados-video/public/jan_quadra_vazia.mp4
```

Depois rode `npx remotion render R16Janeiro out/r16-janeiro.mp4` e
`npx remotion still R16Capa out/r16-capa.png` — e **olhe um quadro de cada antes
de confiar nos números acima**. O véu é do clipe, nunca da peça: clipe mais claro
pede véu mais pesado, clipe mais escuro pede véu mais leve, e o da capa tem ainda
a conta extra de deixar o título branco legível.
