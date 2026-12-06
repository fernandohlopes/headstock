import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Prefs, Setlist, Song, SongPrefs, SyncMeta } from '../types';

interface HeadstockDB extends DBSchema {
  songs: { key: string; value: Song };
  setlists: { key: string; value: Setlist };
  songPrefs: { key: string; value: SongPrefs };
  kv: { key: string; value: unknown };
}

let dbPromise: Promise<IDBPDatabase<HeadstockDB>> | null = null;

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<HeadstockDB>('headstock', 1, {
      upgrade(db) {
        db.createObjectStore('songs', { keyPath: 'id' });
        db.createObjectStore('setlists', { keyPath: 'id' });
        db.createObjectStore('songPrefs', { keyPath: 'songId' });
        db.createObjectStore('kv');
      },
    });
  }
  return dbPromise;
}

export async function getAllSongs() {
  return (await getDB()).getAll('songs');
}
export async function getAllSetlists() {
  return (await getDB()).getAll('setlists');
}
export async function putSong(song: Song) {
  await (await getDB()).put('songs', song);
}
export async function deleteSongRow(id: string) {
  await (await getDB()).delete('songs', id);
}
export async function putSetlist(s: Setlist) {
  await (await getDB()).put('setlists', s);
}
export async function deleteSetlistRow(id: string) {
  await (await getDB()).delete('setlists', id);
}

/** Substitui todo o repertório (músicas e setlists) numa única transação. */
export async function replaceLibrary(songs: Song[], setlists: Setlist[]) {
  const db = await getDB();
  const tx = db.transaction(['songs', 'setlists'], 'readwrite');
  await tx.objectStore('songs').clear();
  await tx.objectStore('setlists').clear();
  for (const s of songs) await tx.objectStore('songs').put(s);
  for (const s of setlists) await tx.objectStore('setlists').put(s);
  await tx.done;
}

export async function getAllSongPrefs() {
  return (await getDB()).getAll('songPrefs');
}
export async function putSongPrefs(p: SongPrefs) {
  await (await getDB()).put('songPrefs', p);
}

export async function getKV<T>(key: string): Promise<T | undefined> {
  return (await (await getDB()).get('kv', key)) as T | undefined;
}
export async function setKV<T>(key: string, value: T) {
  await (await getDB()).put('kv', value, key);
}

export const KV_PREFS = 'prefs';
export const KV_META = 'syncMeta';
export const KV_SEEDED = 'seeded';

export type { Prefs, SyncMeta };

/** Apaga todos os dados locais. */
export async function clearAll() {
  const db = await getDB();
  const tx = db.transaction(['songs', 'setlists', 'songPrefs', 'kv'], 'readwrite');
  await Promise.all([
    tx.objectStore('songs').clear(),
    tx.objectStore('setlists').clear(),
    tx.objectStore('songPrefs').clear(),
    tx.objectStore('kv').clear(),
  ]);
  await tx.done;
}
