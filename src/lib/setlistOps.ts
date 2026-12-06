import type { SetItem, Setlist } from '../types';

/** Chave usada para a seção "Músicas adicionais" nas operações de contêiner. */
export const EXTRAS = '__extras';

export type Containers = Record<string, SetItem[]>;

export function toContainers(sl: Setlist): Containers {
  const c: Containers = {};
  for (const b of sl.sets) c[b.id] = b.items;
  c[EXTRAS] = sl.extras;
  return c;
}

export function fromContainers(sl: Setlist, c: Containers): Setlist {
  return {
    ...sl,
    sets: sl.sets.map((b) => ({ ...b, items: c[b.id] ?? [] })),
    extras: c[EXTRAS] ?? [],
  };
}

export function findContainer(c: Containers, itemId: string): string | undefined {
  if (itemId in c) return itemId;
  return Object.keys(c).find((k) => c[k].some((i) => i.id === itemId));
}

/** Aplica uma transformação na lista de itens de cada contêiner. */
export function mapItems(sl: Setlist, fn: (items: SetItem[], key: string) => SetItem[]): Setlist {
  return {
    ...sl,
    sets: sl.sets.map((b) => ({ ...b, items: fn(b.items, b.id) })),
    extras: fn(sl.extras, EXTRAS),
  };
}

export function updateItem(sl: Setlist, itemId: string, patch: Partial<SetItem>): Setlist {
  return mapItems(sl, (items) => items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)));
}

export function removeItem(sl: Setlist, itemId: string): Setlist {
  return mapItems(sl, (items) => items.filter((i) => i.id !== itemId));
}

/** Separa um medley em itens individuais ("Inteira"). */
export function splitItem(sl: Setlist, itemId: string, mkId: () => string): Setlist {
  return mapItems(sl, (items) =>
    items.flatMap((i) =>
      i.id !== itemId || i.songIds.length < 2
        ? [i]
        : i.songIds.map((sid, n) => ({
            id: n === 0 ? i.id : mkId(),
            songIds: [sid],
            format: 'Inteira',
            transitionNote: n === 0 ? i.transitionNote : undefined,
          })),
    ),
  );
}

/** Junta o item com o seguinte (no mesmo set), formando um medley. */
export function mergeWithNext(sl: Setlist, itemId: string): Setlist {
  return mapItems(sl, (items) => {
    const idx = items.findIndex((i) => i.id === itemId);
    if (idx < 0 || idx >= items.length - 1) return items;
    const a = items[idx];
    const b = items[idx + 1];
    const merged: SetItem = {
      ...a,
      songIds: [...a.songIds, ...b.songIds],
      format: a.format === 'Inteira' || a.format === 'A definir' ? 'Medley' : a.format,
      transitionNote: [a.transitionNote, b.transitionNote].filter(Boolean).join(' ') || undefined,
    };
    return [...items.slice(0, idx), merged, ...items.slice(idx + 2)];
  });
}

export function moveItemTo(sl: Setlist, itemId: string, target: string): Setlist {
  const c = toContainers(sl);
  const from = findContainer(c, itemId);
  if (!from || from === target || !(target in c)) return sl;
  const item = c[from].find((i) => i.id === itemId)!;
  c[from] = c[from].filter((i) => i.id !== itemId);
  c[target] = [...c[target], item];
  return fromContainers(sl, c);
}

export function addItem(sl: Setlist, target: string, item: SetItem): Setlist {
  return mapItems(sl, (items, key) => (key === target ? [...items, item] : items));
}

export function moveSet(sl: Setlist, setId: string, delta: number): Setlist {
  const i = sl.sets.findIndex((s) => s.id === setId);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= sl.sets.length) return sl;
  const sets = sl.sets.slice();
  [sets[i], sets[j]] = [sets[j], sets[i]];
  return { ...sl, sets };
}

/** Exclui um set; os itens vão para "Músicas adicionais". */
export function deleteSet(sl: Setlist, setId: string): Setlist {
  const b = sl.sets.find((s) => s.id === setId);
  if (!b) return sl;
  return { ...sl, sets: sl.sets.filter((s) => s.id !== setId), extras: [...sl.extras, ...b.items] };
}
