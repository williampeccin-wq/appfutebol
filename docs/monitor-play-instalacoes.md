# Instalações do Play no resumo diário

O resumo das 8h (tarefa local `convocados-cadastros-diario`) lê os cadastros no
Supabase. Para ele trazer também as instalações do Play, o script
`scripts/play-instalacoes.sh` lê o relatório diário que o Play grava num bucket
do Cloud Storage.

**Por que uma conta de serviço, e não o `gcloud` pessoal:** o Workspace da Tambre
exige que você se autentique de novo no Google Cloud de tempos em tempos. Uma
tarefa que roda sozinha não consegue fazer isso, e o token da conta pessoal é
recusado ("Reauthentication failed").

## 1. Criar a conta de serviço (Google Cloud)

1. Abra <https://console.cloud.google.com/iam-admin/serviceaccounts> e escolha um
   projeto (pode ser um que já existe, ou crie `convocados-relatorios`).
2. **Criar conta de serviço** → nome `play-relatorios` → **Concluir**. Não
   precisa dar nenhum papel no Google Cloud: o acesso vem do Play.
3. Anote o e-mail dela (`play-relatorios@<projeto>.iam.gserviceaccount.com`).
4. Abra a conta → aba **Chaves** → **Adicionar chave → Criar nova chave → JSON**.
   O navegador baixa um `.json`.

   *Se aparecer "A criação de chaves está desativada"*: é a política
   `iam.disableServiceAccountKeyCreation`, ligada por padrão em organizações
   novas. Em **IAM → Políticas da organização**, desative-a só nesse projeto
   (requer o papel de administrador de políticas da organização) e tente de novo.

5. Guarde a chave fora do repositório e feche a permissão:

   ```bash
   mkdir -p ~/.config/convocados && mv ~/Downloads/<arquivo-baixado>.json ~/.config/convocados/play-relatorios.json && chmod 600 ~/.config/convocados/play-relatorios.json
   ```

## 2. Dar acesso no Play Console

1. Play Console → **Usuários e permissões** → **Convidar novos usuários**.
2. E-mail: o da conta de serviço.
3. Em **Permissões da conta**, marque só **Ver informações do app e baixar
   relatórios em massa (somente leitura)**.
4. **Convidar usuário**. Não há e-mail para aceitar: a conta de serviço já entra
   como ativa. O acesso ao bucket pode levar **até 24–48h** para valer.

## 3. Endereço do bucket

Play Console → **Baixar relatórios → Estatísticas** → **Copiar URI do Cloud
Storage** (começa com `gs://pubsite_prod_rev_`). Grave numa linha:

```bash
echo 'gs://pubsite_prod_rev_COLE_AQUI' > ~/.config/convocados/play-bucket
```

## 4. Testar

```bash
scripts/play-instalacoes.sh
```

Sai uma tabela do pacote publicado (`br.app.convocados.android`)
com instalações, desinstalações e dispositivos ativos por dia. Se ainda disser
"Nenhum relatório" ou der 403, espere a propagação do passo 2.

## Notas

- O relatório chega com 1–2 dias de atraso; o "último dia no relatório" mostra
  até onde ele vai.
- O script usa um `CLOUDSDK_CONFIG` próprio (`~/.config/convocados/gcloud`), então
  não troca a conta ativa do seu `gcloud`.
- A chave é segredo: nunca dentro do repositório. Para revogar, apague a chave na
  aba **Chaves** da conta de serviço e remova o usuário no Play Console.
