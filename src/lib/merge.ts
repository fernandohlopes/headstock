/**
 * Junta duas versões do repertório (deste aparelho e do Drive) item a item:
 * para cada música/setlist fica a versão editada por último. Exclusões são
 * lembradas por um tempo ("lápides") para não reaparecerem na próxima junção.
 */
import { SCHEMA_VERSION, type LibraryFile } from '../types';

export type Tombstones = Record<string, string>; // id -> quando foi excluído (ISO)

const TOMBSTONE_TTL_MS = 120 * 24 * 3600 * 1000; // 120 dias

export function mergeTombstones(...all: (Tombstones | undefined)[]): Tombstones {
  const out: Tombstones = {};
  for (const t of all)
    for (const [id, at] of Object.entries(t ?? {})) if (!out[id] || at > out[id]) out[id] = at;
  return out;
}

export function pruneTombstones(t: Tombstones, now = Date.now()): Tombstones {
  const out: Tombstones = {};
  for (const [id, at] of Object.entries(t)) if (now - Date.parse(at) < TOMBSTONE_TTL_MS) out[id] = at;
  return out;
}

function mergeById<T extends { id: string; updatedAt: string }>(local: T[], remote: T[], deleted: Tombstones): T[] {
  const byId = new Map<string, T>();
  const order: string[] = [];
  for (const item of local) {
    byId.set(item.id, item);
    order.push(item.id);
  }
  for (const item of remote) {
    const cur = byId.get(item.id);
    if (!cur) {
      byId.set(item.id, item);
      order.push(item.id);
    } else if (item.updatedAt > cur.updatedAt) {
      byId.set(item.id, item);
    }
  }
  return order
    .map((id) => byId.get(id)!)
    .filter((item) => !(deleted[item.id] && deleted[item.id] >= item.updatedAt));
}

export function mergeLibraries(local: LibraryFile, remote: LibraryFile, now = new Date()): LibraryFile {
  const deleted = pruneTombstones(mergeTombstones(local.deleted, remote.deleted), now.getTime());
  return {
    app: 'headstock',
    version: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    songs: mergeById(local.songs, remote.songs, deleted),
    setlists: mergeById(local.setlists, remote.setlists, deleted),
    deleted,
  };
}
