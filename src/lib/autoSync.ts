/**
 * Um ciclo da sincronização automática com o Google Drive.
 * - editor: envia as alterações deste aparelho e recebe as do Drive (junta item a item).
 * - reader: só recebe.
 * As dependências são injetadas para poder testar sem rede.
 */
import { toLibraryFile } from './library';
import { mergeLibraries } from './merge';
import type { DriveFileInfo } from './drive';
import type { LibraryFile, Setlist, Song, SyncMeta } from '../types';

export interface LibSnapshot {
  songs: Song[];
  setlists: Setlist[];
  meta: SyncMeta;
}

export interface SyncDeps {
  /** Estado atual do aparelho (sempre o mais recente). */
  snapshot(): LibSnapshot;
  replaceLibrary(file: LibraryFile, kind: 'download' | 'upload'): Promise<void>;
  updateMeta(p: Partial<SyncMeta>): Promise<void>;
  list(token: string): Promise<DriveFileInfo[]>;
  download(token: string, id: string): Promise<LibraryFile>;
  upload(token: string, file: LibraryFile, id?: string): Promise<DriveFileInfo>;
}

export type SyncOutcome =
  | 'nothing' // já estava em dia
  | 'received' // recebeu mudanças do Drive
  | 'sent' // enviou mudanças
  | 'merged' // recebeu e enviou
  | 'no-file' // ninguém publicou o repertório ainda (modo "só recebo")
  | 'retry'; // houve edição durante a sincronização: tentar de novo

export async function syncOnce(token: string, deps: SyncDeps): Promise<SyncOutcome> {
  const start = deps.snapshot();
  const { meta } = start;
  const role = meta.auto ?? 'reader';
  const startMod = meta.localModifiedAt;
  const editedMeanwhile = () => deps.snapshot().meta.localModifiedAt !== startMod;
  const now = () => new Date().toISOString();

  const files = await deps.list(token);
  const info = files.find((f) => f.id === meta.driveFileId) ?? files[0];
  const local = toLibraryFile(start.songs, start.setlists, meta.deleted);

  if (!info) {
    if (role === 'reader') return 'no-file';
    const saved = await deps.upload(token, local);
    await deps.updateMeta({
      driveFileId: saved.id,
      remoteModifiedAt: saved.modifiedTime,
      syncedExportedAt: local.exportedAt,
      localDirty: editedMeanwhile(),
      deleted: {},
      lastSyncAt: now(),
      lastSyncKind: 'upload',
    });
    return 'sent';
  }

  const remoteChanged = info.modifiedTime !== meta.remoteModifiedAt;

  if (!remoteChanged) {
    if (!meta.localDirty || role === 'reader') {
      await deps.updateMeta({ lastSyncAt: now() });
      return 'nothing';
    }
    const saved = await deps.upload(token, local, info.id);
    await deps.updateMeta({
      driveFileId: saved.id,
      remoteModifiedAt: saved.modifiedTime,
      syncedExportedAt: local.exportedAt,
      localDirty: editedMeanwhile(),
      deleted: editedMeanwhile() ? deps.snapshot().meta.deleted : {},
      lastSyncAt: now(),
      lastSyncKind: 'upload',
    });
    return 'sent';
  }

  const remote = await deps.download(token, info.id);
  if (editedMeanwhile()) return 'retry';

  if (!meta.localDirty) {
    await deps.replaceLibrary(remote, 'download');
    await deps.updateMeta({ driveFileId: info.id, remoteModifiedAt: info.modifiedTime });
    return 'received';
  }

  const merged = mergeLibraries(local, remote);
  if (role === 'reader') {
    // quem só recebe mantém as próprias edições neste aparelho
    await deps.replaceLibrary(merged, 'download');
    await deps.updateMeta({ driveFileId: info.id, remoteModifiedAt: info.modifiedTime, localDirty: true });
    return 'received';
  }

  const saved = await deps.upload(token, merged, info.id);
  // se editou durante o envio, a próxima rodada baixa o que foi enviado e junta de novo
  if (editedMeanwhile()) return 'retry';
  await deps.replaceLibrary(merged, 'upload');
  await deps.updateMeta({ driveFileId: saved.id, remoteModifiedAt: saved.modifiedTime });
  return 'merged';
}
