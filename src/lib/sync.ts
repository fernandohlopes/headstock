import type { SyncMeta } from '../types';

export type DownloadDecision =
  | 'replace' // Drive mais novo e nada local pendente: substitui direto
  | 'up-to-date' // já está com esta versão
  | 'conflict'; // há edições locais não enviadas: perguntar

/** Decide o que fazer ao baixar do Drive. */
export function decideDownload(meta: SyncMeta, remoteExportedAt: string): { decision: DownloadDecision; remoteNewer: boolean } {
  const remoteNewer = !meta.syncedExportedAt || remoteExportedAt > meta.syncedExportedAt;
  if (meta.localDirty) return { decision: 'conflict', remoteNewer };
  return { decision: remoteNewer ? 'replace' : 'up-to-date', remoteNewer };
}

/** Ao enviar: o Drive tem uma versão que este aparelho ainda não baixou? */
export function remoteHasUnseenVersion(meta: SyncMeta, remoteExportedAt?: string): boolean {
  if (!remoteExportedAt) return false;
  if (!meta.syncedExportedAt) return true;
  return remoteExportedAt > meta.syncedExportedAt;
}
