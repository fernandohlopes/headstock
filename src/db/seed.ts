import type { SetBlock, SetItem, Setlist, Song, SongStatus } from '../types';
import { slugify } from '../lib/util';

/** Modelo exibido no campo de cifra enquanto a música não tem letra. */
export const CHORDPRO_TEMPLATE = `# ------------------------------------------------------------
# Cole aqui a letra com cifras no formato ChordPro.
# Linhas que começam com # são comentários e não aparecem.
#
# Acorde entre colchetes, logo antes da sílaba:
#   [G]Letra com [D]acorde na [Em]posição certa
#
# Diretivas úteis:
#   {c: Intro: G D Em C}         comentário (itálico)
#   {start_of_chorus} ... {end_of_chorus}   refrão (ou {soc} / {eoc})
#   {start_of_verse} ... {end_of_verse}     estrofe
#   {start_of_bridge} ... {end_of_bridge}   ponte
#   {start_of_tab} ... {end_of_tab}         tablatura
#
# Dica: copiou do Cifra Club (acordes em cima da letra)?
# Use o botão "Colar cifra" no editor que ele converte sozinho.
# ------------------------------------------------------------
`;

const SEED_DATE = '2026-01-01T00:00:00.000Z';

const songs = new Map<string, Song>();

function song(title: string, opts: { artist?: string; status?: SongStatus } = {}): string {
  const id = 'song-' + slugify(title);
  if (!songs.has(id)) {
    songs.set(id, {
      id,
      title,
      artist: opts.artist,
      status: opts.status ?? 'pronta',
      chordpro: CHORDPRO_TEMPLATE,
      updatedAt: SEED_DATE,
    });
  }
  return id;
}

let itemCounter = 0;
function item(
  titles: (string | [string, { artist?: string; status?: SongStatus }])[],
  format: string,
  transitionNote?: string,
): SetItem {
  itemCounter++;
  return {
    id: `item-seed-${itemCounter}`,
    songIds: titles.map((t) => (Array.isArray(t) ? song(t[0], t[1]) : song(t))),
    format,
    transitionNote,
  };
}

const AD = { status: 'a_definir' as SongStatus };

function block(n: number, name: string, items: SetItem[]): SetBlock {
  return { id: `set-seed-${n}`, name, items };
}

export function buildSeed(): { songs: Song[]; setlists: Setlist[] } {
  songs.clear();
  itemCounter = 0;

  const sets: SetBlock[] = [
    block(1, 'SET 1 — ABERTURA / HAPPY HOUR', [
      item(['Borracho y Loco'], 'Abertura'),
      item(['Nova Iorque', "Who'll Stop the Rain"], 'Medley'),
      item(['Você Me Faz Tão Bem'], 'Inteira'),
      item(['Gostava Tanto de Você', 'Burguesinha'], 'Medley'),
      item([['Andei Só', { artist: 'Natiruts' }]], 'Inteira'),
      item(['Não Olhe Pra Trás'], 'Inteira'),
      item([['Você Vai Lembrar de Mim', AD]], 'Medley', 'Segunda música do medley a definir.'),
      item(['Lugar ao Sol'], 'Inteira'),
    ]),
    block(2, 'SET 2 — BRASIL / CANTORIA', [
      item(['Acima do Sol', 'Camila'], 'Medley'),
      item(['Segredo', 'Cowboy Fora da Lei'], 'Medley'),
      item(['Que Sorte a Nossa'], 'Inteira'),
      item(['Fundo da Grota', 'Capricha Gaiteiro'], 'Medley'),
      item(['Batendo Água', 'Gritos de Liberdade'], 'Medley'),
      item([['Farol', AD]], 'A definir'),
    ]),
    block(3, 'SET 3 — ROCK / CLÁSSICOS', [
      item(['Sultans of Swing'], 'Inteira'),
      item(["Still Haven't Found", 'Palácio dos Enfeites'], 'Medley'),
      item(['Minha Alma', 'Dívida'], 'Medley'),
      item(['Só os Loucos Sabem'], 'Inteira'),
      item([['Meu Erro', { artist: 'Os Paralamas do Sucesso' }]], 'Inteira'),
      item(['Route 66'], 'Inteira'),
    ]),
    block(4, 'SET 4 — GRANDE FINAL', [
      item(['Convite de Casamento', 'Deus Me Livre', 'Você Virou Saudade'], 'Medley'),
      item(
        ['Whisky a Go-Go', 'Proud Mary'],
        'Final',
        'Whisky a Go-Go > Instrumental > Proud Mary > Último refrão > Parada seca.',
      ),
    ]),
    block(5, 'BIS', [
      item(
        [['Ana Júlia', { artist: 'Los Hermanos' }]],
        'Bis',
        'Reservada para o retorno após o pedido de bis.',
      ),
    ]),
  ];

  const extras: SetItem[] = [
    item([['A Estrada', AD]], 'A definir'),
    item([['Born to Be Wild', AD]], 'A definir'),
    item([['Palpite', AD]], 'A definir'),
    item([['Rivers of Babylon', AD]], 'A definir'),
    item([['Caso Indefinido', AD]], 'A definir'),
    item([['Amo Noite e Dia', AD], ['Olhos Certos', AD]], 'Medley'),
    item([['Black Night', AD]], 'A definir'),
    item([['Wicked Game', AD]], 'A definir'),
  ];

  const setlist: Setlist = {
    id: 'setlist-show-padrao',
    name: 'Show padrão',
    sets,
    extras,
    updatedAt: SEED_DATE,
  };

  return { songs: [...songs.values()], setlists: [setlist] };
}
