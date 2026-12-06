import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as db from '../db/db';
import { buildSeed } from '../db/seed';
import { cloneSetlist, removeSongFromSetlist } from '../lib/library';
import { nowISO, uid } from '../lib/util';
import {
  DEFAULT_PREFS,
  type LibraryFile,
  type Prefs,
  type Setlist,
  type Song,
  type SongPrefs,
  type SyncMeta,
} from '../types';

interface LibraryState {
  ready: boolean;
  songs: Song[];
  songsById: Map<string, Song>;
  setlists: Setlist[];
  prefs: Prefs;
  meta: SyncMeta;
  songPrefs: Map<string, SongPrefs>;
}

interface LibraryActions {
  saveSong(song: Song): Promise<void>;
  deleteSong(id: string): Promise<void>;
  setSongScrollSpeed(id: string, speed: number): Promise<void>;
  saveSetlist(sl: Setlist): Promise<void>;
  createSetlist(name: string): Promise<Setlist>;
  duplicateSetlist(id: string): Promise<Setlist | undefined>;
  deleteSetlist(id: string): Promise<void>;
  setPrefs(p: Partial<Prefs>): Promise<void>;
  setTranspose(songId: string, transpose: number): Promise<void>;
  updateMeta(p: Partial<SyncMeta>): Promise<void>;
  /** Substitui todo o repertório local pelo arquivo informado. */
  replaceLibrary(file: LibraryFile, kind: SyncMeta['lastSyncKind']): Promise<void>;
  resetAll(): Promise<void>;
}

type Ctx = LibraryState & LibraryActions;

const LibraryContext = createContext<Ctx | null>(null);

async function ensureSeed() {
  const seeded = await db.getKV<boolean>(db.KV_SEEDED);
  if (seeded) return;
  const existing = await db.getAllSongs();
  if (existing.length === 0) {
    const seed = buildSeed();
    await db.replaceLibrary(seed.songs, seed.setlists);
    await db.setKV(db.KV_PREFS, { ...DEFAULT_PREFS, activeSetlistId: seed.setlists[0].id });
  }
  await db.setKV(db.KV_SEEDED, true);
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [songs, setSongs] = useState<Song[]>([]);
  const [setlists, setSetlists] = useState<Setlist[]>([]);
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS);
  const [meta, setMeta] = useState<SyncMeta>({ localDirty: false });
  const [songPrefs, setSongPrefs] = useState<Map<string, SongPrefs>>(new Map());

  const load = useCallback(async () => {
    await ensureSeed();
    const [s, sl, p, m, sp] = await Promise.all([
      db.getAllSongs(),
      db.getAllSetlists(),
      db.getKV<Prefs>(db.KV_PREFS),
      db.getKV<SyncMeta>(db.KV_META),
      db.getAllSongPrefs(),
    ]);
    setSongs(s);
    setSetlists(sl);
    setPrefsState({ ...DEFAULT_PREFS, ...(p ?? {}) });
    setMeta(m ?? { localDirty: false });
    setSongPrefs(new Map(sp.map((x) => [x.songId, x])));
    setReady(true);
  }, []);

  useEffect(() => {
    load().catch((e) => {
      console.error(e);
      alert('Não foi possível abrir o banco de dados do aparelho: ' + (e as Error).message);
    });
    // Pede ao navegador para não apagar os dados em caso de pouco espaço.
    navigator.storage?.persist?.().catch(() => {});
  }, [load]);

  const songsById = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs]);

  const markDirty = useCallback(async () => {
    const next: Partial<SyncMeta> = { localDirty: true, localModifiedAt: nowISO() };
    setMeta((m) => {
      const merged = { ...m, ...next };
      db.setKV(db.KV_META, merged);
      return merged;
    });
  }, []);

  /** Lembra a exclusão para a sincronização não trazer o item de volta. */
  const addTombstone = useCallback(async (id: string) => {
    setMeta((m) => {
      const merged = { ...m, deleted: { ...(m.deleted ?? {}), [id]: nowISO() } };
      db.setKV(db.KV_META, merged);
      return merged;
    });
  }, []);

  const actions: LibraryActions = useMemo(
    () => ({
      async saveSong(song) {
        const s = { ...song, updatedAt: nowISO() };
        setSongs((all) => {
          const i = all.findIndex((x) => x.id === s.id);
          if (i < 0) return [...all, s];
          const copy = all.slice();
          copy[i] = s;
          return copy;
        });
        await db.putSong(s);
        await markDirty();
      },
      async deleteSong(id) {
        await db.deleteSongRow(id);
        setSongs((all) => all.filter((s) => s.id !== id));
        const current = await db.getAllSetlists();
        const updated = current.map((sl) => ({ ...removeSongFromSetlist(sl, id), updatedAt: nowISO() }));
        for (const sl of updated) await db.putSetlist(sl);
        setSetlists(updated);
        await addTombstone(id);
        await markDirty();
      },
      async setSongScrollSpeed(id, speed) {
        // preferência de uso: não marca como "edição não enviada"
        setSongs((all) =>
          all.map((s) => {
            if (s.id !== id) return s;
            const n = { ...s, scrollSpeed: speed };
            db.putSong(n);
            return n;
          }),
        );
      },
      async saveSetlist(sl) {
        const s = { ...sl, updatedAt: nowISO() };
        setSetlists((all) => {
          const i = all.findIndex((x) => x.id === s.id);
          if (i < 0) return [...all, s];
          const copy = all.slice();
          copy[i] = s;
          return copy;
        });
        await db.putSetlist(s);
        await markDirty();
      },
      async createSetlist(name) {
        const sl: Setlist = {
          id: uid('setlist-'),
          name,
          sets: [{ id: uid('set-'), name: 'SET 1', items: [] }],
          extras: [],
          updatedAt: nowISO(),
        };
        await db.putSetlist(sl);
        setSetlists((all) => [...all, sl]);
        await markDirty();
        return sl;
      },
      async duplicateSetlist(id) {
        const src = (await db.getAllSetlists()).find((s) => s.id === id);
        if (!src) return undefined;
        const copy = cloneSetlist(src, uid('setlist-'), src.name + ' (cópia)', uid);
        await db.putSetlist(copy);
        setSetlists((all) => [...all, copy]);
        await markDirty();
        return copy;
      },
      async deleteSetlist(id) {
        await db.deleteSetlistRow(id);
        setSetlists((all) => all.filter((s) => s.id !== id));
        await addTombstone(id);
        await markDirty();
      },
      async setPrefs(p) {
        setPrefsState((cur) => {
          const n = { ...cur, ...p };
          db.setKV(db.KV_PREFS, n);
          return n;
        });
      },
      async setTranspose(songId, transpose) {
        const p = { songId, transpose };
        await db.putSongPrefs(p);
        setSongPrefs((m) => new Map(m).set(songId, p));
      },
      async updateMeta(p) {
        setMeta((m) => {
          const n = { ...m, ...p };
          db.setKV(db.KV_META, n);
          return n;
        });
      },
      async replaceLibrary(file, kind) {
        await db.replaceLibrary(file.songs, file.setlists);
        setSongs(file.songs);
        setSetlists(file.setlists);
        const n: SyncMeta = {
          ...(await db.getKV<SyncMeta>(db.KV_META)),
          lastSyncAt: nowISO(),
          lastSyncKind: kind,
          syncedExportedAt: file.exportedAt,
          localDirty: false,
          deleted: file.deleted ?? {},
        };
        await db.setKV(db.KV_META, n);
        setMeta(n);
        setPrefsState((cur) => {
          if (cur.activeSetlistId && file.setlists.some((s) => s.id === cur.activeSetlistId)) return cur;
          const next = { ...cur, activeSetlistId: file.setlists[0]?.id };
          db.setKV(db.KV_PREFS, next);
          return next;
        });
      },
      async resetAll() {
        await db.clearAll();
        setReady(false);
        await load();
      },
    }),
    [markDirty, addTombstone, load],
  );

  const value: Ctx = { ready, songs, songsById, setlists, prefs, meta, songPrefs, ...actions };
  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary fora do LibraryProvider');
  return ctx;
}

/** Setlist ativo (ou o primeiro). */
export function useActiveSetlist() {
  const { setlists, prefs } = useLibrary();
  return setlists.find((s) => s.id === prefs.activeSetlistId) ?? setlists[0];
}
