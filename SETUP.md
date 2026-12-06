# Configuração do Headstock (passo a passo)

Este guia é para quem nunca mexeu com Google Cloud ou GitHub. Siga na ordem.
Você vai precisar de: uma conta Google (a que guarda o repertório) e uma conta no GitHub.

> Resumo do que vamos fazer: criar um "projeto" no Google para o app poder ler/gravar no Drive,
> publicar o app no GitHub Pages (de graça) e instalar no celular de cada músico.

---

## 1. Criar o projeto no Google Cloud Console

1. Acesse <https://console.cloud.google.com/> com a conta Google que vai guardar o repertório.
2. Se aparecer, aceite os termos de uso.
3. No topo da página, clique no seletor de projetos (ao lado do logo "Google Cloud") e depois em **Novo projeto**.
4. Nome do projeto: `Headstock`. Clique em **Criar**.
5. Espere alguns segundos e confira se o projeto **Headstock** está selecionado no topo da página.

## 2. Ativar a Google Drive API

1. No menu (☰), vá em **APIs e serviços › Biblioteca**.
2. Pesquise por **Google Drive API**, abra o resultado e clique em **Ativar**.

## 3. Configurar a tela de consentimento OAuth (modo de teste)

É a tela que aparece quando alguém faz login com o Google no app.

> O Google mudou os nomes deste menu algumas vezes. Ele pode aparecer como
> **"Google Auth Platform"** ou como **"Tela de consentimento OAuth"**. Os passos são os mesmos.

1. No menu (☰), vá em **APIs e serviços › Tela de consentimento OAuth** (ou **Google Auth Platform**).
2. Clique em **Começar** / **Configurar**.
3. Preencha:
   - **Nome do app:** `Headstock`
   - **E-mail de suporte do usuário:** o seu e-mail
   - **Público-alvo:** **Externo**
   - **Informações de contato:** o seu e-mail
4. Aceite a política e clique em **Criar**.
5. Vá em **Público-alvo** (ou "Usuários de teste") e confira que o status de publicação é **Teste**.
   **Não** clique em "Publicar app".
6. Em **Usuários de teste**, clique em **Adicionar usuários** e coloque o **e-mail Google de cada músico**
   (e o seu também). Salve. Dá para adicionar até 100 pessoas.
7. **(Opcional — pode pular)** Em **Acesso a dados** (ou "Escopos") › **Adicionar ou remover escopos**,
   cadastre as permissões que o app usa. No modo de teste isso **não é obrigatório**: o app pede as
   permissões na hora do login e o Google mostra a tela de autorização normalmente. Só seria exigido
   para publicar o app e passar pela verificação do Google.

   Se quiser cadastrar mesmo assim:
   - `.../auth/drive.file` — permite ao app criar e atualizar **só os arquivos que ele mesmo criou**
   - `.../auth/drive.readonly` — permite ao app **ler** o arquivo do repertório compartilhado com cada músico

   Se não aparecerem na lista:
   - confira se a **Google Drive API** está ativada (passo 2) **no projeto Headstock** (seletor no topo);
   - use o campo **Filtrar** do painel e digite `drive`;
   - ou, no fim do painel, em **"Adicionar escopos manualmente"**, cole as duas linhas abaixo e clique em
     **Adicionar à tabela**:

     ```text
     https://www.googleapis.com/auth/drive.file
     https://www.googleapis.com/auth/drive.readonly
     ```

   Clique em **Atualizar** e depois em **Salvar**.

**Sobre o modo de teste:**

- Na primeira vez, o Google mostra o aviso **"O Google não verificou este app"**. É normal para apps
  em teste. Clique em **Avançado** › **Acessar Headstock (não seguro)** e depois em **Continuar**.
- Só os e-mails cadastrados como usuários de teste conseguem entrar. Músico novo? Adicione o e-mail lá.
- No modo de teste, o Google pode pedir para fazer o login de novo depois de alguns dias. É só tocar
  em "Atualizar do Google Drive" e entrar outra vez.

## 4. Criar o Client ID OAuth (aplicativo Web)

1. Vá em **APIs e serviços › Credenciais** (ou **Google Auth Platform › Clientes**).
2. Clique em **Criar credenciais › ID do cliente OAuth** (ou **Criar cliente**).
3. **Tipo de aplicativo:** **Aplicativo da Web**. Nome: `Headstock web`.
4. Em **Origens JavaScript autorizadas**, clique em **Adicionar URI** duas vezes e coloque:
   - `https://SEU-USUARIO.github.io` (troque `SEU-USUARIO` pelo seu nome de usuário do GitHub, **sem** barra e
     **sem** o nome do repositório no final)
   - `http://localhost:5173` (para testar no computador)
5. **URIs de redirecionamento autorizados:** deixe em branco (não precisa).
6. Clique em **Criar**. Vai aparecer o **ID do cliente**, algo como
   `123456789-abcdefg.apps.googleusercontent.com`. Copie e guarde.
   (O "Chave secreta do cliente" **não** é usada; não coloque ela em lugar nenhum.)

> Pode levar alguns minutos até o Google aceitar as origens novas. Se der erro de "origin" logo
> depois de criar, espere 5–10 minutos e tente de novo.

## 5. Publicar no GitHub Pages

### 5.1 Criar o repositório e enviar o código

1. Em <https://github.com/new>, crie um repositório chamado **`headstock`** (pode ser público ou privado*).
   Não marque para criar README.
2. No computador, dentro da pasta do projeto, rode (troque `SEU-USUARIO`):

   ```bash
   git remote add origin https://github.com/SEU-USUARIO/headstock.git
   git push -u origin main
   ```

\* GitHub Pages em repositório privado exige plano pago. Em conta gratuita, use repositório público
(o repertório **não** fica no repositório; ele fica só no seu Google Drive).

> Se usar outro nome de repositório, não tem problema: o endereço do app muda para
> `https://SEU-USUARIO.github.io/OUTRO-NOME/` e o build se ajusta sozinho.

### 5.2 Cadastrar o Client ID como secret

1. No repositório, vá em **Settings › Secrets and variables › Actions**.
2. Clique em **New repository secret**.
3. **Name:** `VITE_GOOGLE_CLIENT_ID`
4. **Secret:** cole o ID do cliente do passo 4.
5. Clique em **Add secret**.

### 5.3 Ligar o GitHub Pages

1. Vá em **Settings › Pages**.
2. Em **Build and deployment › Source**, escolha **GitHub Actions**.
3. Vá na aba **Actions** do repositório. Se o workflow "Deploy" ainda não rodou (ou falhou antes de
   você configurar o Pages), clique nele e em **Run workflow** / **Re-run all jobs**.
4. Quando ficar verde (✓), o app estará em `https://SEU-USUARIO.github.io/headstock/`.

Daqui para frente, **todo `git push` na branch `main` publica uma versão nova automaticamente**.
Quem estiver com o app aberto vê o aviso "Nova versão disponível" e toca em **Atualizar**.

## 6. Instalar o app nos aparelhos

Abra o endereço do app **com internet**, uma vez, em cada aparelho.

### Android (Chrome)

1. Abra `https://SEU-USUARIO.github.io/headstock/` no **Chrome**.
2. Toque no menu **⋮** (canto superior direito) › **Instalar app** (ou **Adicionar à tela inicial**).
3. Confirme. O ícone do Headstock aparece junto com os outros apps.

### iPhone / iPad (Safari)

1. Abra o endereço no **Safari** (precisa ser o Safari).
2. Toque no botão **Compartilhar** (quadrado com seta para cima).
3. Role e toque em **Adicionar à Tela de Início** › **Adicionar**.
4. Abra o app pelo ícone novo na tela de início (não pelo Safari).

### Primeiro uso de cada músico

1. Abra o app pelo ícone › **Sincronizar** › **Atualizar do Google Drive**.
2. Faça login com o e-mail que foi cadastrado como usuário de teste e autorize.
3. Pronto: o repertório fica guardado no aparelho. Teste ligando o **modo avião** e abrindo o app.

---

## Como funciona a sincronização no dia a dia

**Quem mantém o repertório (administrador):**

1. Edite as músicas e setlists no app.
2. Toque em **Sincronizar › Enviar para o Google Drive**.
   - Na primeira vez o app cria a pasta **Headstock** com o arquivo `headstock-repertorio.json` no seu Drive.
3. No Google Drive, compartilhe a pasta **Headstock** com os músicos (botão direito › **Compartilhar** ›
   adicionar os e-mails como **Leitor**). Só precisa fazer isso uma vez.

**Músicos:**

- Antes do ensaio/show, com internet: **Sincronizar › Atualizar do Google Drive**.
- Se alguém editou algo no próprio aparelho e não enviou, o app avisa e pergunta o que fazer:
  manter o que está no aparelho, substituir pela versão do Drive, ou baixar um backup antes de substituir.

**Sem login (alternativa):** em **Configurações**, use **Exportar arquivo** e **Importar arquivo**.
No celular, o seletor de arquivos já mostra o Google Drive, WhatsApp etc.

---

## Problemas comuns

| Mensagem / situação | O que fazer |
| --- | --- |
| "Google Drive não configurado" | O secret `VITE_GOOGLE_CLIENT_ID` não estava cadastrado quando o app foi publicado. Cadastre (passo 5.2) e rode o workflow de novo. |
| Erro `origin_mismatch` / "redirect_uri_mismatch" | A origem no passo 4 está errada. Use exatamente `https://SEU-USUARIO.github.io`, sem `/headstock`. |
| Erro "access_denied" / "app em teste" | O e-mail não está na lista de usuários de teste (passo 3.6). |
| Músico não encontra o arquivo | A pasta Headstock não foi compartilhada com o e-mail dele, ou ele entrou com outra conta Google. |
| Janela de login não abre | O navegador bloqueou o pop-up. Permita pop-ups para o site e tente de novo. |
| Tela apaga no palco | Alguns aparelhos não permitem manter a tela acesa por app. Aumente o "tempo de bloqueio da tela" nas configurações do aparelho. |
