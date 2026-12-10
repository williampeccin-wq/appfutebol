# Convocados na App Store — avaliação de início de planejamento

Escrito em 09/12/2026, a partir do código do main (v1.218.1) e dos documentos de loja em `docs/`. É uma avaliação para decidir o caminho, não um plano fechado. Os itens marcados **conferir** são regras da Apple que mudam com frequência: leia o texto atual da Apple antes de agir em cima deles.

> Conferido de novo contra o main na v1.219.0 (10/12/2026). As 7 Edge Functions com `web-push`, o `share_target` e a ausência de denúncia e bloqueio continuam como descritos. A seção 4.3 ganhou o segundo guard de ambiente (`js/domain/environment.guard.js`), que a primeira versão não citava.

## 1. Resumo

- **Não existe "TWA do iPhone".** O caminho do Android (Bubblewrap embrulhando o site no Chrome) não tem equivalente no iOS. Lá, o app é um WKWebView dentro de um projeto Xcode, na prática via Capacitor.
- **O site embrulhado sozinho tende a ser recusado.** A diretriz 4.2 (Minimum Functionality) recusa app que "não é diferente de abrir o site no celular". O app só passa se tiver recursos nativos de verdade.
- **A boa notícia é que o que falta são justamente os recursos nativos que o iPhone já pede.** Hoje o Web Push no iPhone só funciona se a pessoa instalar o PWA pela Tela de Início (`isIosNeedsInstall` em `push.service.js`), e o "Compartilhar comprovante" não existe no iPhone. O app nativo resolve as duas coisas, e são elas que o tornam diferente do site.
- **O maior trabalho é o push.** As 7 Edge Functions que mandam notificação usam Web Push (VAPID). O WKWebView não tem service worker, então no app iOS o push tem de ser APNs, com um segundo canal de envio no servidor.
- **A cobrança do Pro é decisão de negócio, não de código**, e trava o iOS do mesmo jeito que trava o Play. Desbloquear recurso digital dentro do app iOS exige a compra da Apple (IAP), ou, no Brasil desde o iOS 26.5, pagamento alternativo ou link para o site, sempre ao lado da IAP e com comissão. A recomendação é lançar o iOS **sem compra dentro do app**, como manda a Fase 0 do `freemium-plano.md`.
- **Estimativa:** de 6 a 9 semanas de calendário, no ritmo atual, da decisão ao app na loja. Boa parte é burocracia da Apple e espera de revisão, não código.

## 2. Onde estamos

| Frente | Estado |
|---|---|
| PWA | Pronto: manifest, ícones até 1024, `apple-touch-icon`, metas `apple-mobile-web-app-*`, safe-area. |
| Android | TWA empacotada, em teste fechado. O acesso de produção foi reprovado três vezes (até 16/09), e está em andamento a conta de organização (D-U-N-S 630024079), que não tem a regra dos 12 testadores por 14 dias. |
| iPhone hoje | Só pelo Safari, "Adicionar à Tela de Início". Push só funciona instalado (iOS 16.4 ou mais novo). Sem share target. |
| Rótulos de privacidade da Apple | Já mapeados em `docs/store-privacy-labels.md`. |
| Exclusão de conta (5.1.1(v)) | Pronta (`delete-account`). |
| Cobrança do Pro | Não construída. `clubs.plan` muda à mão. O trilho (loja ou externo) está em aberto. |

## 3. As opções

| Opção | O que é | Custo | Risco de recusa | Veredito |
|---|---|---|---|---|
| A. Só PWA no iPhone | Continuar como hoje e melhorar o guia de instalação | zero | nenhum | Vale enquanto o iOS não for prioridade. Não põe o app na loja. |
| B. Capacitor "casca fina" | WKWebView abrindo convocados.app.br e mais nada | baixo | alto (4.2) | Não recomendo. Tem risco alto de recusa e ainda deixa o app sem push. |
| **C. Capacitor com camada nativa** | O mesmo PWA, mais push APNs, extensão de compartilhamento, passkey nativa, câmera, tela offline | médio | médio-baixo | **Recomendado.** |
| D. Reescrever nativo (Swift ou React Native) | App novo | muito alto | baixo | Não faz sentido: duplicaria cada tela e cada correção. |

### Dentro da opção C: site remoto ou arquivos dentro do pacote?

- **Remoto** (`server.url` apontando para convocados.app.br): continua valendo "push no main = deploy", e o aviso de "há versão nova" continua igual. **Recomendo começar assim.**
- **Dentro do pacote:** toda mudança de tela passa a depender de uma versão nova na loja, ou de um serviço de atualização remota (Capgo, Appflow). Isso quebra o ritmo atual de várias versões por semana.
- A Apple julga a experiência, não de onde vem o HTML. O risco de recusa é o mesmo nos dois casos se a camada nativa existir.
- Mesmo no remoto, o pacote precisa de uma **tela própria para quando não houver rede**. O revisor testa em modo avião, e uma tela branca é recusa certa.

## 4. O que muda no código (mapeado no repositório)

### 4.1 Push: o item mais caro

- **No cliente:** `js/services/push.service.js` usa `PushManager` e VAPID. No app iOS, ele passa a usar `@capacitor/push-notifications` e pede o token APNs. É preciso detectar a plataforma (`Capacitor.isNativePlatform()`).
- **No servidor:** `register-push` passa a guardar o tipo da inscrição (`web` ou `apns`). As 7 funções que importam `web-push` precisam de um segundo ramo de envio:
  - `auto-open-games`
  - `notify-draw-dropout`
  - `notify-waitlist-promotion`
  - `register-player`
  - `send-birthday-push`
  - `send-overdue-reminders`
  - `send-push`
- **Recomendação:** primeiro extrair um `_shared/enviar-push.ts` com os dois canais, e só depois mexer nas 7. Hoje cada uma tem a sua cópia do tratamento de erro (404/410, VAPID rotacionada), e duplicar isso para o APNs sete vezes é como os canais vão divergir.
- O APNs pode ser chamado direto (chave `.p8`, HTTP/2, JWT) ou via FCM. Direto evita mais um terceiro nos rótulos de privacidade.
- A regra "Edge Function não sobe com o push" vale aqui: o deploy é nos dois projetos Supabase, e o Harmonia só precisa do ramo APNs se também for para a loja (ver a seção 8).

### 4.2 Comprovante PIX pelo "Compartilhar"

- Hoje o `share_target` do manifest e o `receipt-inbox.js` dependem do service worker, que não existe no WKWebView.
- No iOS isso vira uma **Share Extension** nativa. Ela recebe a imagem do app do banco, guarda num App Group, e o app a entrega ao `receipt-inbox`.
- É um recurso que o iPhone nunca teve (o doc do Android diz "iPhone: não existe") e é o melhor argumento contra a diretriz 4.2.

### 4.3 Origem e guarda de ambiente

- Com site remoto, a origem continua `https://convocados.app.br` e nada muda.
- Com arquivos no pacote, a origem vira `capacitor://localhost`, e o `hostname` lido pelo JS é `localhost`. Há **dois** guards que leem só o `hostname`, sem olhar o esquema, e os dois disparam:
  - `isLocalRuntime()` em `js/services/environment.guard.js` bloqueia as gravações críticas quando o Supabase é o de produção.
  - `assertRuntimeEnvironmentAllowed()` em `js/domain/environment.guard.js`, chamado no carregamento do `core/app.js`, é pior: com `localhost` e ambiente de produção ele desenha a tela fatal de ambiente e lança erro, e **o app publicado nem abre**.
  
  Seria preciso excluir o esquema `capacitor:` nos dois. É mais um motivo para começar pelo remoto.
- O CORS do Supabase e as URLs de redirecionamento do Auth precisam aceitar a origem que for escolhida.

### 4.4 Passkey

- O WebAuthn dentro do app só funciona com **Associated Domains** (`webcredentials:convocados.app.br`) e o arquivo `/.well-known/apple-app-site-association` publicado. É o irmão do `assetlinks.json`.
- O arquivo precisa sair como `application/json` e sem redirecionamento, com a regra no `_headers`, como foi feito para o `assetlinks`.
- O mesmo arquivo habilita os **Universal Links**: o link do convite abre direto no app.

### 4.5 Detalhes menores

- O status bar e a safe-area já estão tratados no CSS. Falta conferir no aparelho com o Dynamic Island.
- Câmera e galeria para foto de perfil e comprovante: `@capacitor/camera` e os textos de permissão no `Info.plist`, em português.
- Háptica no sorteio e na confirmação é barato e conta a favor na revisão.

## 5. Regras da Apple que mordem este app

| Regra | O que pede | Situação | Esforço |
|---|---|---|---|
| 4.2 Minimum Functionality | Ser mais que o site | Coberta pela opção C (push, extensão de compartilhamento, passkey, offline) | já contado |
| 3.1.1 Compra in-app | Recurso digital desbloqueado no app tem de ser IAP. No Brasil, desde o iOS 26.5, é possível oferecer também pagamento alternativo ou link para o site, com comissão (**conferir** as taxas) | Pro não existe ainda | decisão (seção 6) |
| Mensalidade por PIX | Pagamento entre pessoas por serviço do mundo real fica fora da IAP | Ok. O PIX vai ao clube, não à Apple nem ao Convocados | nenhum |
| 1.2 Conteúdo de usuário | App com conteúdo de usuário precisa de denúncia, bloqueio e moderação | Notas, votos e foto de perfil são de usuário. Não achei denúncia nem bloqueio no código | pequeno-médio |
| 5.1.2 Dados para IA de terceiros | Avisar e pedir consentimento explícito antes de mandar dado pessoal a uma IA de terceiro (**conferir** o texto atual) | O comprovante vai à Anthropic. Hoje está na política, mas não há consentimento na hora de enviar | pequeno |
| 5.1.1(v) Exclusão de conta | Excluir dentro do app | Pronta | nenhum |
| 4.8 Sign in with Apple | Obrigatório só se houver login social de terceiros | Login por telefone e senha: não se aplica | nenhum |
| Classificação etária | Questionário novo (13+, 16+, 18+) | Os Termos aceitam menor com responsável. Responder com coerência | pequeno |
| Conta de demonstração | Login e senha para o revisor, com clube cheio | `ADHOC_anonimiza_clube_demo.sql` já existe: reaproveitar | pequeno |
| Rótulos de privacidade | Nutrition Labels | Mapeados. Somar o token APNs em "Device ID" | pequeno |

## 6. A decisão da cobrança

O iOS antecipa a pendência "Regras do Play Billing → define o trilho" do `freemium-plano.md`. Agora são duas lojas, e o trilho deveria ser decidido uma vez para as duas.

| Caminho | No iPhone | Observação |
|---|---|---|
| **Lançar sem compra no app** (recomendado agora) | O Pro continua mudando à mão. O app iOS não mostra preço, botão de assinar nem link para pagar | Segue a Fase 0 ("lançar grátis"). O cadeado e o upsell do gating precisam de uma versão "sem chamada para compra" no iOS |
| IAP da Apple | Assinatura auto-renovável por clube | Comissão da Apple. O admin paga no aparelho dele, e o plano é do clube: dá para casar, mas exige um webhook de servidor para `clubs.plan` |
| Brasil: pagamento alternativo ou link para o site | Ao lado da IAP, nunca no lugar dela | Comissão menor no link (**conferir**). Não vale na categoria Kids, e menor de idade exige parental gate |

## 7. Contas, máquinas e custos

| Item | Custo | Observação |
|---|---|---|
| Apple Developer Program, organização | US$ 99/ano | Reaproveita o D-U-N-S 630024079. O nome precisa bater com a D&B, como no Google. A Apple verifica por telefone e leva de dias a duas semanas |
| Mac com Xcode | ter um, ou CI na nuvem | Este container é Linux e não compila iOS. Saídas: um Mac seu, Xcode Cloud (25 h/mês grátis), GitHub Actions macos ou Codemagic |
| iPhone físico | já tem? | Push APNs não funciona no simulador para teste de ponta a ponta |
| Chave APNs `.p8` | grátis | Vai como segredo nas Edge Functions dos projetos Supabase |
| Bundle ID | grátis | `br.app.convocados`, o mesmo do Android, para manter a coerência |
| Capturas de tela | tempo | iPhone 6,9". Para iPad, só se ele for suportado: recomendo só iPhone na primeira versão |

A Apple **não tem** a regra dos 12 testadores por 14 dias. O TestFlight aceita até 10 mil testadores externos e pede só uma revisão leve da primeira versão beta. Os testadores do Harmonia podem ser reaproveitados.

## 8. Harmonia FC

O Harmonia é outra branch, outro Supabase e outro domínio. **Recomendo levar à App Store só o Convocados.** O Harmonia segue no PWA do iPhone até migrar para o Convocados publicado, como o `publicacao-runway.md` já prevê para o Android. Isso evita dois apps quase iguais na loja, que a Apple recusa como spam (4.3).

## 9. Fases propostas

| Fase | O quê | Prazo |
|---|---|---|
| 0 | Decisões da seção 10. Matrícula na Apple (organização). Escolher Mac ou CI | 1–2 semanas (espera da Apple) |
| 1 | Projeto Capacitor (`ios/` no repositório), site remoto, tela offline, ícones e splash, Associated Domains e AASA, CORS | ~1 semana |
| 2 | Push APNs: cliente, `register-push`, `_shared/enviar-push.ts` e as 7 funções, deploy nos projetos | 1–2 semanas |
| 3 | Share Extension do comprovante, câmera, háptica, passkey testada no aparelho | ~1 semana |
| 4 | Conformidade: denunciar e bloquear, consentimento da IA, iOS sem chamada para compra, classificação etária, rótulos, conta demo | ~1 semana |
| 5 | TestFlight com testadores reais em pelo menos dois jogos | 1–2 semanas |
| 6 | Envio. Contar com uma ou duas recusas (4.2 e 1.2 são as prováveis) | 1–2 semanas |

## 10. O que precisa de decisão do William

1. **iOS agora ou depois do Android em produção?** Recomendo começar a Fase 0 já (a matrícula demora) e o código depois que o Play sair da produção. Assim não se abrem duas frentes de revisão ao mesmo tempo.
2. **Cobrança:** confirmar "iOS sem compra no app" na primeira versão.
3. **Mac:** há um Mac disponível, ou vamos de CI na nuvem?
4. **Harmonia fora da App Store:** confirmar.
5. **Conteúdo de usuário:** qual o mínimo aceitável de denúncia e bloqueio (ocultar uma nota? bloquear um membro? avisar o admin?).

### Decidido em 10/12/2026

| # | Decisão |
|---|---|
| 1 | **Matrícula na Apple já** (Developer Program como organização, D-U-N-S 630024079). O código iOS começa depois que o Play aprovar o acesso de produção. |
| 2 | **Primeira versão sem compra dentro do app.** O Pro continua mudando à mão em `clubs.plan`. No iOS, cadeado e upsell não mostram preço, botão de assinar nem link para pagar. O trilho de cobrança (IAP, pagamento alternativo ou link) fica para quando o Pro tiver preço, e será decidido uma vez para as duas lojas. |
| 3 | **Build no Mac do William, testes no iPhone dele.** O VPS da Hostinger (Ubuntu 22.04, x86_64) não roda Xcode e já está ocupado com os robôs. Xcode Cloud fica como opção futura para gerar o TestFlight sem o Mac ligado. |
| 4 | **Harmonia fora da App Store.** Segue no PWA do iPhone até migrar para o Convocados. |
| 5 | **Mínimo de conteúdo de usuário:** (a) *denunciar* no perfil de um membro (foto imprópria, nome ofensivo, outro), avisando o admin do clube por push e numa lista na tela de admin, com uma linha numa tabela `reports` (RLS por clube, `club_id` na gravação); (b) *ocultar* o membro só para quem denunciou (foto e nome viram genéricos naquele aparelho); (c) o admin resolve com o que já existe (remover foto, tirar do clube); (d) contato de suporte nos Termos e na ficha da loja. Fora de propósito: denunciar nota (é anônima e agregada) e filtro automático de foto. Vale também para o Android. |

## Fontes consultadas

- Apple: mudanças do iOS no Brasil (acordo com o CADE, 18/06/2026): https://www.apple.com/pt/newsroom/2026/06/apple-announces-changes-to-ios-in-brazil/
- Recusas por 4.2 em apps embrulhados (relatos de desenvolvedores, não política oficial): https://developer.apple.com/forums/thread/835422 · https://developer.apple.com/forums/thread/829592 · https://www.mobiloud.com/blog/app-store-review-guidelines-webview-wrapper
- No repositório: `docs/android-twa.md`, `docs/freemium-plano.md`, `docs/gating-plano.md`, `docs/store-privacy-labels.md`, `docs/publicacao-runway.md`, `docs/play-producao-respostas.md`, `appfutebol_run/js/services/push.service.js`, `appfutebol_run/js/services/environment.guard.js`, `appfutebol_run/js/domain/environment.guard.js`, `appfutebol_run/manifest.webmanifest`, `supabase/functions/*`.
