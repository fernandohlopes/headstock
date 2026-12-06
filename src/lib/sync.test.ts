import { describe, expect, it } from 'vitest';
import { decideDownload, remoteHasUnseenVersion } from './sync';

const T1 = '2026-01-01T10:00:00.000Z';
const T2 = '2026-02-01T10:00:00.000Z';

describe('decideDownload', () => {
  it('substitui quando o Drive é mais novo e não há edições locais', () => {
    expect(decideDownload({ localDirty: false, syncedExportedAt: T1 }, T2)).toEqual({ decision: 'replace', remoteNewer: true });
  });
  it('primeiro download sempre substitui', () => {
    expect(decideDownload({ localDirty: false }, T1).decision).toBe('replace');
  });
  it('avisa que já está atualizado', () => {
    expect(decideDownload({ localDirty: false, syncedExportedAt: T2 }, T2).decision).toBe('up-to-date');
  });
  it('pergunta quando há edições locais não enviadas', () => {
    expect(decideDownload({ localDirty: true, syncedExportedAt: T1 }, T2)).toEqual({ decision: 'conflict', remoteNewer: true });
    expect(decideDownload({ localDirty: true, syncedExportedAt: T2 }, T2)).toEqual({ decision: 'conflict', remoteNewer: false });
  });
});

describe('remoteHasUnseenVersion', () => {
  it('detecta versão no Drive que o aparelho não viu', () => {
    expect(remoteHasUnseenVersion({ localDirty: true, syncedExportedAt: T1 }, T2)).toBe(true);
    expect(remoteHasUnseenVersion({ localDirty: true, syncedExportedAt: T2 }, T2)).toBe(false);
    expect(remoteHasUnseenVersion({ localDirty: true }, undefined)).toBe(false);
    expect(remoteHasUnseenVersion({ localDirty: true }, T1)).toBe(true);
  });
});
