import { describe, expect, it } from 'vitest';
import { mergeLibraries } from './merge';
import { syncOnce, type LibSnapshot, type SyncDeps } from './autoSync';
import type { LibraryFile, Setlist, Song, SyncMeta } from '../types';

const T = (n: number) => `2026-12-0${n}T10:00:00.000Z`;
const song = (id: string, at: string, title = id): Song => ({ id, title, status: 'pronta', chordpro: '', updatedAt: at });
const file = (songs: Song[], setlists: Setlist[] = [], deleted?: Record<string, string>): LibraryFile => ({
  app: 'headstock',
  version: 1,
  exportedAt: T(1),
  songs,
  setlists,
  ...(deleted ? { deleted } : {}),
});

describe('mergeLibraries', () => {
  it('fica a versão editada por último de cada música', () => {
    const local = file([song('a', T(3), 'A local'), song('b', T(1), 'B local')]);
    const remote = file([song('a', T(2), 'A drive'), song('b', T(4), 'B drive'), song('c', T(2))]);
    const m = mergeLibraries(local, remote, new Date(T(5)));
    expect(m.songs.map((s) => s.title)).toEqual(['A local', 'B drive', 'c']);
  });
  it('exclusão não volta, a menos que editem depois', () => {
    const local = file([song('a', T(1))], [], { b: T(3) });
    const remote = file([song('a', T(1)), song('b', T(2)), song('c', T(4))], [], { c: T(3) });
    const m = mergeLibraries(local, remote, new Date(T(5)));
    expect(m.songs.map((s) => s.id)).toEqual(['a', 'c']);
  });
});

function fakeDrive(initial?: LibraryFile, meta: Partial<SyncMeta> = {}) {
  let lib: LibSnapshot = { songs: [song('a', T(1))], setlists: [], meta: { localDirty: false, ...meta } };
  let remote = initial;
  let rev = 1;
  const calls: string[] = [];
  const deps: SyncDeps = {
    snapshot: () => lib,
    async replaceLibrary(f) {
      lib = { songs: f.songs, setlists: f.setlists, meta: { ...lib.meta, localDirty: false, syncedExportedAt: f.exportedAt } };
    },
    async updateMeta(p) {
      lib = { ...lib, meta: { ...lib.meta, ...p } };
    },
    async list() {
      return remote ? [{ id: 'F', name: 'x', modifiedTime: 'rev' + rev }] : [];
    },
    async download() {
      calls.push('download');
      return remote!;
    },
    async upload(_t, f) {
      calls.push('upload');
      remote = f;
      rev++;
      return { id: 'F', name: 'x', modifiedTime: 'rev' + rev };
    },
  };
  return {
    deps,
    calls,
    get lib() {
      return lib;
    },
    set lib(v) {
      lib = v;
    },
    get remote() {
      return remote;
    },
    set remote(f) {
      remote = f;
      rev++;
    },
  };
}

describe('syncOnce', () => {
  it('editor sem arquivo no Drive: cria', async () => {
    const d = fakeDrive(undefined, { auto: 'editor' });
    expect(await syncOnce('t', d.deps)).toBe('sent');
    expect(d.remote?.songs.map((s) => s.id)).toEqual(['a']);
    expect(d.lib.meta.localDirty).toBe(false);
  });

  it('nada mudou: não baixa nem envia', async () => {
    const d = fakeDrive(file([song('a', T(1))]), { auto: 'editor', remoteModifiedAt: 'rev1' });
    expect(await syncOnce('t', d.deps)).toBe('nothing');
    expect(d.calls).toEqual([]);
  });

  it('editou aqui: envia', async () => {
    const d = fakeDrive(file([song('a', T(1))]), { auto: 'editor', remoteModifiedAt: 'rev1', localDirty: true });
    expect(await syncOnce('t', d.deps)).toBe('sent');
    expect(d.calls).toEqual(['upload']);
  });

  it('mudou no Drive: recebe', async () => {
    const d = fakeDrive(file([song('a', T(1)), song('novo', T(2))]), { auto: 'reader', remoteModifiedAt: 'rev0' });
    expect(await syncOnce('t', d.deps)).toBe('received');
    expect(d.lib.songs.map((s) => s.id)).toEqual(['a', 'novo']);
  });

  it('mudou nos dois lados: junta e envia', async () => {
    const d = fakeDrive(file([song('a', T(1)), song('outro', T(2))]), {
      auto: 'editor',
      remoteModifiedAt: 'rev0',
      localDirty: true,
    });
    d.lib = { ...d.lib, songs: [song('a', T(3), 'A editada aqui')] };
    expect(await syncOnce('t', d.deps)).toBe('merged');
    expect(d.lib.songs.map((s) => s.title)).toEqual(['A editada aqui', 'outro']);
    expect(d.remote?.songs.map((s) => s.title)).toEqual(['A editada aqui', 'outro']);
  });

  it('quem só recebe e ainda não tem arquivo compartilhado', async () => {
    const d = fakeDrive(undefined, { auto: 'reader' });
    expect(await syncOnce('t', d.deps)).toBe('no-file');
  });
});
