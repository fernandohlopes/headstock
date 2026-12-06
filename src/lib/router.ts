import { useEffect, useSyncExternalStore } from 'react';

/**
 * Roteador mínimo baseado em hash (#/rota). Ideal para GitHub Pages,
 * onde não há reescrita de URLs no servidor.
 */

type Blocker = () => boolean; // retorna true se pode sair
let blocker: Blocker | null = null;
let lastHash = typeof window !== 'undefined' ? window.location.hash : '';
let ignoreNext = false;

function currentPath() {
  const h = window.location.hash.replace(/^#/, '');
  return h || '/';
}

function subscribe(cb: () => void) {
  const handler = () => {
    if (ignoreNext) {
      ignoreNext = false;
      return;
    }
    if (blocker && !blocker()) {
      // desfaz a navegação
      ignoreNext = true;
      window.location.hash = lastHash;
      return;
    }
    lastHash = window.location.hash;
    window.scrollTo(0, 0);
    cb();
  };
  window.addEventListener('hashchange', handler);
  return () => window.removeEventListener('hashchange', handler);
}

export function usePath() {
  return useSyncExternalStore(subscribe, currentPath, () => '/');
}

export function navigate(path: string, opts: { replace?: boolean } = {}) {
  const target = '#' + path;
  if (opts.replace) {
    if (blocker && !blocker()) return;
    const url = window.location.pathname + window.location.search + target;
    window.history.replaceState(null, '', url);
    lastHash = target;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    return;
  }
  window.location.hash = target;
}

export function goBack(fallback = '/') {
  if (window.history.length > 1) window.history.back();
  else navigate(fallback);
}

/** Pede confirmação antes de sair da tela quando `when` for verdadeiro. */
export function useNavigationBlocker(when: boolean, message: string) {
  useEffect(() => {
    if (!when) return;
    blocker = () => window.confirm(message);
    const beforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      blocker = null;
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [when, message]);
}

/** Libera a navegação sem perguntar (ex.: depois de salvar). */
export function clearBlocker() {
  blocker = null;
}

/** Faz o match de "/musica/:id" contra um caminho. */
export function match(pattern: string, path: string): Record<string, string> | null {
  const [pathname] = path.split('?');
  const pp = pattern.split('/').filter(Boolean);
  const ap = pathname.split('/').filter(Boolean);
  if (pp.length !== ap.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < pp.length; i++) {
    if (pp[i].startsWith(':')) params[pp[i].slice(1)] = decodeURIComponent(ap[i]);
    else if (pp[i] !== ap[i]) return null;
  }
  return params;
}

export function queryParam(path: string, name: string): string | null {
  const q = path.split('?')[1];
  if (!q) return null;
  return new URLSearchParams(q).get(name);
}
