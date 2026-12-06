# Headstock — repertório da banda

App web instalável (PWA) com o repertório do show, letras com cifras e ferramentas de palco.
Funciona **100% offline** depois que o repertório é baixado. Feito para celular e tablet (Android e iOS).

- Repertório-mestre com busca e status (pronta / ensaiando / a definir)
- Vários setlists em blocos (sets), arrastar para reordenar, medleys, tempo estimado por set e total
- Editor de cifras em ChordPro, com conversão automática do formato "acordes em cima da letra" (Cifra Club)
- Transposição (−½ / +½, sustenidos ou bemóis), tom da banda aplicado automaticamente
- Rolagem automática com velocidade salva por música; toque na tela pausa/retoma
- Modo palco: tela cheia, fonte grande, tela sempre acesa, deslizar para trocar de música, próxima música visível
- Metrônomo visual (sem som) e tap tempo
- Diagramas de acordes (toque no acorde)
- Setlist para imprimir / salvar em PDF
- Sincronização pelo Google Drive (sem servidor) ou por arquivo `.json`

**Configuração do Google e publicação: veja o [SETUP.md](SETUP.md).**

---

## Rodar no computador

Requisitos: [Node.js](https://nodejs.org/) 20.19+ ou 22+.

```bash
npm install
cp .env.example .env.local     # opcional: coloque o VITE_GOOGLE_CLIENT_ID para testar o Drive
npm run dev
```

Abra <http://localhost:5173/headstock/>.

Outros comandos:

| Comando | O que faz |
| --- | --- |
| `npm test` | Testes unitários (Vitest): transposição, parser ChordPro, conversor de colagem, diagramas e sincronização |
| `npm run build` | Gera a versão de produção em `dist/` |
| `npm run preview` | Serve o `dist/` localmente (com service worker, para testar offline) |
| `npm run icons` | Regera os ícones PNG a partir de `public/icon.svg` |

## Publicar

Todo `git push` na branch `main` roda o workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):
instala, roda os testes, faz o build (com `base` = nome do repositório e o Client ID vindo do secret
`VITE_GOOGLE_CLIENT_ID`) e publica no GitHub Pages. O passo a passo inicial está no [SETUP.md](SETUP.md).

## Como usar

### Telas

- **Início** — setlist ativo, tempo total, última sincronização e atalhos.
- **Setlists** — criar, duplicar, renomear, excluir e escolher o setlist ativo.
- **Setlist** — sets em blocos. Arraste pela alça (⋮⋮) para reordenar ou mover entre sets. O botão “⋯” de
  cada item muda o formato (Abertura, Medley, Final, Bis…), a nota de transição e monta/separa medleys.
  Toque no item para abri-lo no modo palco. Botão de impressora gera a folha para o chão do palco.
- **Repertório** — todas as músicas, com busca por título/artista e filtro por status.
- **Música** — cifra com transposição, rolagem automática, metrônomo e diagramas (toque num acorde).
- **Editor** — ficha (tom original, tom da banda, BPM com tap tempo, capo, voz, afinação, duração, status,
  observações) + cifra em ChordPro + prévia (lado a lado no tablet, em abas no celular).
- **Modo palco** — botões grandes ‹ ›, deslizar o dedo para os lados, A−/A+ na engrenagem, “Só letra”
  para quem canta, metrônomo e tela cheia. Funciona também com teclado/pedal Bluetooth (setas ou Page Up/Down;
  espaço liga a rolagem).
- **Configurações** — fonte padrão, sustenidos/bemóis, tempos por compasso, sincronização, importar/exportar,
  apagar dados locais.

### Escrevendo cifras (ChordPro)

```text
{c: Intro: G D Em C}

[G]Quando a noite che[D]gar
Vou [Em]tocar até o sol [C]raiar

{start_of_chorus}
[C]É só mais uma can[G]ção
{end_of_chorus}

{start_of_tab}
e|-----3---2---0-----|
{end_of_tab}
```

| Diretiva | Efeito |
| --- | --- |
| `[G]` | acorde em cima da sílaba seguinte |
| `{title}` `{artist}` `{key}` | informações (opcionais; a ficha da música é que vale) |
| `{comment: ...}` ou `{c: ...}` | comentário em itálico |
| `{start_of_chorus}` / `{end_of_chorus}` (`{soc}` / `{eoc}`) | refrão destacado |
| `{start_of_verse}` / `{start_of_bridge}` | estrofe / ponte (com `{end_of_...}`) |
| `{start_of_tab}` / `{end_of_tab}` | tablatura em fonte monoespaçada |
| `# texto` | anotação que não aparece na cifra |

Escreva a cifra **no tom original**. Se o "tom da banda" for diferente na ficha, a música abre já transposta.
Os botões −½/+½ fazem ajustes extras, que ficam salvos só naquele aparelho.

**Colar do Cifra Club:** no editor, toque em **Colar cifra** (ou cole direto no campo). O app detecta as
linhas de acordes, encaixa cada acorde na posição certa da letra, transforma `[Refrão]` em bloco de refrão,
`[Intro]`/`[Solo]` em comentários, tablaturas em `{start_of_tab}` e `Tom: G` no tom original. Uma prévia
aparece antes de confirmar.

### Sincronização

- Quem mantém o repertório: **Enviar para o Google Drive** (cria/atualiza `Headstock/headstock-repertorio.json`).
- Músicos: **Atualizar do Google Drive** antes do ensaio/show. Depois disso, funciona sem internet.
- Se houver edições locais não enviadas e o Drive tiver outra versão, o app pergunta: manter, substituir
  ou baixar um backup antes de substituir.
- Sem login: **Exportar arquivo** / **Importar arquivo** (`.json`).

O formato do arquivo é o `LibraryFile` descrito em [`src/types.ts`](src/types.ts).

## Personalizar a identidade visual

- **Cores:** todas em variáveis CSS em [`src/styles/theme.css`](src/styles/theme.css).
- **Ícone/logo:** troque [`public/icon.svg`](public/icon.svg) e rode `npm run icons` para gerar os PNGs.

## Estrutura do projeto

```text
src/
  types.ts              modelo de dados (Song, SetItem, SetBlock, Setlist, LibraryFile)
  db/db.ts              IndexedDB (idb)
  db/seed.ts            repertório inicial ("Show padrão")
  store/library.tsx     estado global + persistência
  lib/chords.ts         leitura e transposição de acordes
  lib/chordpro.ts       parser ChordPro
  lib/convert.ts        conversor "acordes em cima da letra" -> ChordPro
  lib/chordShapes.ts    dicionário de diagramas de acordes
  lib/drive.ts          Google Identity Services + Drive API v3
  lib/sync.ts           regras de conflito da sincronização
  lib/setlistOps.ts     operações de setlist (mover, medley, sets)
  components/           ChordSheet, ChordDiagram, PlayTools (transposição, rolagem, metrônomo, wake lock)
  pages/                Home, Repertoire, Setlists, SetlistView, SongView, SongEditor, Stage, PrintSetlist, Settings
```

## Testar offline

1. `npm run build && npm run preview` (ou use a versão publicada).
2. Abra o app uma vez com internet e espere o aviso “App pronto para funcionar sem internet”.
3. Ative o modo avião (ou desligue a rede) e recarregue: o app deve abrir normalmente com todas as músicas.
