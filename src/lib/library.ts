import {
  SCHEMA_VERSION,
  type LibraryFile,
  type SetItem,
  type Setlist,
  type Song,
} from '../types';

export function toLibraryFile(songs: Song[], setlists: Setlist[], deleted?: Record<string, string>): LibraryFile {
  return {
    app: 'headstock',
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    songs,
    setlists,
    ...(deleted && Object.keys(deleted).length ? { deleted } : {}),
  };
}

/** Valida e normaliza um arquivo de repertório. Lança Error com mensagem amigável. */
export function parseLibraryFile(raw: unknown): LibraryFile {
  if (!raw || typeof raw !== 'object') throw new Error('Arquivo inválido.');
  const f = raw as Partial<LibraryFile>;
  if (f.app !== 'headstock') throw new Error('Este arquivo não é um repertório do Headstock.');
  if (typeof f.version !== 'number') throw new Error('Arquivo sem versão.');
  if (f.version > SCHEMA_VERSION)
    throw new Error('Este arquivo foi feito por uma versão mais nova do app. Atualize o app.');
  if (!Array.isArray(f.songs) || !Array.isArray(f.setlists))
    throw new Error('Arquivo incompleto (faltam músicas ou setlists).');
  const songs: Song[] = f.songs
    .filter((s) => s && typeof s.id === 'string' && typeof s.title === 'string')
    .map((s) => ({
      ...s,
      status: s.status ?? 'pronta',
      chordpro: s.chordpro ?? '',
      updatedAt: s.updatedAt ?? new Date().toISOString(),
    }));
  const setlists: Setlist[] = f.setlists
    .filter((s) => s && typeof s.id === 'string')
    .map((s) => ({
      ...s,
      name: s.name ?? 'Setlist',
      sets: Array.isArray(s.sets) ? s.sets : [],
      extras: Array.isArray(s.extras) ? s.extras : [],
      updatedAt: s.updatedAt ?? new Date().toISOString(),
    }));
  return {
    app: 'headstock',
    version: f.version,
    exportedAt: f.exportedAt ?? new Date(0).toISOString(),
    songs,
    setlists,
    ...(f.deleted && typeof f.deleted === 'object' ? { deleted: f.deleted } : {}),
  };
}

export function itemDuration(item: SetItem, songsById: Map<string, Song>): number {
  return item.songIds.reduce((acc, id) => acc + (songsById.get(id)?.durationSec ?? 0), 0);
}

export function itemsDuration(items: SetItem[], songsById: Map<string, Song>): number {
  return items.reduce((acc, it) => acc + itemDuration(it, songsById), 0);
}

export function setlistDuration(sl: Setlist, songsById: Map<string, Song>): number {
  return sl.sets.reduce((acc, b) => acc + itemsDuration(b.items, songsById), 0);
}

/** Quantas músicas do setlist (sem extras) estão sem duração cadastrada. */
export function missingDurations(sl: Setlist, songsById: Map<string, Song>): number {
  let n = 0;
  for (const b of sl.sets)
    for (const it of b.items)
      for (const id of it.songIds) if (!songsById.get(id)?.durationSec) n++;
  return n;
}

export interface FlatItem {
  item: SetItem;
  setName: string;
  setIndex: number; // -1 = extras
  number: number; // numeração contínua no show (1..n); extras continuam a contagem
}

/** Lista linear dos itens do setlist, na ordem do show. */
export function flattenSetlist(sl: Setlist, includeExtras = false): FlatItem[] {
  const out: FlatItem[] = [];
  let n = 0;
  sl.sets.forEach((b, i) => {
    for (const item of b.items) out.push({ item, setName: b.name, setIndex: i, number: ++n });
  });
  if (includeExtras)
    for (const item of sl.extras)
      out.push({ item, setName: 'Músicas adicionais', setIndex: -1, number: ++n });
  return out;
}

export function itemTitle(item: SetItem, songsById: Map<string, Song>): string {
  const names = item.songIds.map((id) => songsById.get(id)?.title ?? '(música removida)');
  return names.length ? names.join(' / ') : '(vazio)';
}

/** Gera cópia profunda com novos ids (para duplicar setlists). */
export function cloneSetlist(sl: Setlist, newId: string, name: string, mkId: (p: string) => string): Setlist {
  return {
    id: newId,
    name,
    updatedAt: new Date().toISOString(),
    sets: sl.sets.map((b) => ({
      id: mkId('set-'),
      name: b.name,
      items: b.items.map((it) => ({ ...it, id: mkId('item-'), songIds: [...it.songIds] })),
    })),
    extras: sl.extras.map((it) => ({ ...it, id: mkId('item-'), songIds: [...it.songIds] })),
  };
}

/** Remove uma música de todos os itens; itens que ficarem vazios são removidos. */
export function removeSongFromSetlist(sl: Setlist, songId: string): Setlist {
  const clean = (items: SetItem[]) =>
    items
      .map((it) => ({ ...it, songIds: it.songIds.filter((id) => id !== songId) }))
      .filter((it) => it.songIds.length > 0);
  return {
    ...sl,
    sets: sl.sets.map((b) => ({ ...b, items: clean(b.items) })),
    extras: clean(sl.extras),
  };
}
