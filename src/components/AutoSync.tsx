import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Icon } from './Icon';
import { useToast } from './ui';
import { useLibrary } from '../store/library';
import { syncOnce, type SyncOutcome } from '../lib/autoSync';
import {
  SCOPE_FILE,
  SCOPE_READ,
  downloadLibrary,
  driveConfigured,
  findLibraryFiles,
  getCachedToken,
  getToken,
  uploadLibrary,
} from '../lib/drive';

/* ---------------- Estado global da sincronização ---------------- */

export type AutoSyncStatus = 'off' | 'idle' | 'syncing' | 'needs-login' | 'offline' | 'no-file' | 'error';

let state: { status: AutoSyncStatus; error?: string } = { status: 'off' };
const listeners = new Set<() => void>();
function setState(s: typeof state) {
  state = s;
  listeners.forEach((l) => l());
}
let runner: ((interactive: boolean) => Promise<SyncOutcome | null>) | null = null;

export function useAutoSyncStatus() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  );
}

/** Sincroniza agora. interactive=true pode abrir o login do Google (use só em toque do usuário). */
export function syncNow(interactive = true) {
  return runner ? runner(interactive) : Promise.resolve(null);
}

const PERIOD_MS = 60_000; // checa o Drive a cada minuto com o app aberto
const AFTER_EDIT_MS = 4_000; // envia alguns segundos depois de uma edição

/* ---------------- Motor (montado uma vez no App) ---------------- */

export function AutoSync({ path, hideBanner }: { path: string; hideBanner: boolean }) {
  const lib = useLibrary();
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const libRef = useRef(lib);
  libRef.current = lib;
  const busy = useRef(false);
  const again = useRef(false);
  const inStage = path.startsWith('/palco');
  const stageRef = useRef(inStage);
  stageRef.current = inStage;

  const role = lib.meta.auto;
  const enabled = driveConfigured && !!role && lib.ready;

  useEffect(() => {
    if (!enabled) {
      runner = null;
      setState({ status: 'off' });
      return;
    }
    const scope = role === 'editor' ? SCOPE_FILE : SCOPE_READ;

    runner = async (interactive) => {
      if (!navigator.onLine) {
        setState({ status: 'offline' });
        return null;
      }
      // não troca o repertório no meio do show
      if (stageRef.current && !interactive) return null;
      if (busy.current) {
        again.current = true;
        return null;
      }
      let token = getCachedToken(scope);
      if (!token) {
        if (!interactive) {
          setState({ status: 'needs-login' });
          return null;
        }
        try {
          token = await getToken(scope);
        } catch (e) {
          setState({ status: 'needs-login', error: (e as Error).message });
          return null;
        }
      }
      busy.current = true;
      setState({ status: 'syncing' });
      try {
        const outcome = await syncOnce(token, {
          snapshot: () => libRef.current,
          replaceLibrary: (f, k) => libRef.current.replaceLibrary(f, k),
          updateMeta: (p) => libRef.current.updateMeta(p),
          list: findLibraryFiles,
          download: downloadLibrary,
          upload: uploadLibrary,
        });
        setState({ status: outcome === 'no-file' ? 'no-file' : 'idle' });
        if (outcome === 'received' || outcome === 'merged') toastRef.current('Repertório atualizado pelo Drive');
        if (outcome === 'retry') again.current = true;
        return outcome;
      } catch (e) {
        const msg = (e as Error).message;
        setState(/expirou/i.test(msg) ? { status: 'needs-login' } : { status: 'error', error: msg });
        return null;
      } finally {
        busy.current = false;
        if (again.current) {
          again.current = false;
          setTimeout(() => runner?.(false), 1500);
        }
      }
    };

    setState({ status: getCachedToken(scope) ? 'idle' : 'needs-login' });
    runner(false);
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible') runner?.(false);
    }, PERIOD_MS);
    const onVisible = () => document.visibilityState === 'visible' && runner?.(false);
    const onOnline = () => runner?.(false);
    const onOffline = () => setState({ status: 'offline' });
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [enabled, role]);

  // envia logo depois de editar (quem edita o repertório)
  useEffect(() => {
    if (!enabled || role !== 'editor' || !lib.meta.localDirty) return;
    const t = setTimeout(() => runner?.(false), AFTER_EDIT_MS);
    return () => clearTimeout(t);
  }, [enabled, role, lib.meta.localDirty, lib.meta.localModifiedAt]);

  // ao sair do modo palco, confere se há novidades
  useEffect(() => {
    if (enabled && !inStage) runner?.(false);
  }, [enabled, inStage]);

  const s = useAutoSyncStatus();
  if (!enabled || hideBanner || s.status !== 'needs-login') return null;
  return (
    <button className="sync-banner" onClick={() => syncNow(true)}>
      <Icon name="sync" size={18} />
      <span>
        <b>Toque para sincronizar</b>
        <small>O Google pede para reconectar de tempos em tempos.</small>
      </span>
    </button>
  );
}
