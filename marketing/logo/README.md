# Escudo do Convocados, com fundo transparente

Três PNGs do escudo prontos para usar fora do app — post, apresentação, papel
timbrado, foto de perfil, camisa, o que for.

| Arquivo | Tamanho | Para quê |
|---|---|---|
| `convocados-logo-transparente.png` | 881 × 913 | o padrão; cortado rente ao escudo |
| `convocados-logo-quadrado-1024.png` | 1024 × 1024 | onde o espaço exige quadrado: avatar, foto de perfil, ícone |
| `convocados-logo-512.png` | 512 × 531 | quando o arquivo grande for exagero |

## De onde vieram

Todos saem de **`appfutebol_run/img/convocados-crest.png`**, o mesmo escudo que o
app mostra na tela de login, no boot e na notificação push. Não é um desenho
parecido: é o mesmo arquivo, com dois ajustes.

**1. O fundo fantasma saiu.** O original tem o canal alfa certo, mas o RGB por baixo
dos pixels transparentes ainda guardava o fundo antigo — um degradê escuro com brilho
dourado. Programa que ignora o alfa (editor mais simples, Canva em alguns fluxos,
pré-visualização de mensageiro) mostra esse fundo. Aqui esses pixels viraram branco
com alfa zero.

**2. A borda vazia saiu.** O original é 1024 × 1024 com transparência sobrando de todo
lado; o conteúdo ocupa 881 × 913. Os arquivos daqui estão cortados na borda do escudo,
então escalar não deixa margem invisível.

Para refazer, a partir da raiz do repositório:

```python
from PIL import Image
im = Image.open('appfutebol_run/img/convocados-crest.png').convert('RGBA')
px = im.load()
for y in range(im.height):
    for x in range(im.width):
        if px[x, y][3] == 0:
            px[x, y] = (255, 255, 255, 0)
im.crop(im.split()[-1].getbbox()).save('marketing/logo/convocados-logo-transparente.png', optimize=True)
```

## Uma ressalva de marca

O escudo é **preto, branco e dourado**. Ele não usa o Navy (`#0d1f3c`) da paleta que
a landing, as artes do Instagram e os artifacts aplicam. As duas coisas convivem hoje:
o escudo é o escudo, a paleta é do material ao redor dele. Uma variante navy do escudo
seria redesenho, não conversão de cor — não existe e não está decidida.

## Por que estes PNGs estão versionados

As artes do Instagram **não** estão: `marketing/instagram/saida/` é ignorada porque sai
de `pecas.mjs` + `render.mjs`, que estão no repositório. O escudo não tem gerador aqui —
a receita acima é curta, mas depende do Pillow, que o projeto não usa para mais nada.
Guardar os três arquivos sai mais barato do que criar essa dependência.
