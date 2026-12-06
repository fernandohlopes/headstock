import { useEffect } from 'react';
import type { ThemePref } from '../types';

const META_COLOR = { light: '#ffffff', dark: '#0d0d0f' } as const;

/** Resolve "auto" pelo tema do aparelho. */
export function resolveTheme(pref: ThemePref, systemDark: boolean): 'light' | 'dark' {
  if (pref === 'auto') return systemDark ? 'dark' : 'light';
  return pref === 'escuro' ? 'dark' : 'light';
}

/** Aplica o tema no <html> e guarda no localStorage (lido pelo index.html antes de carregar). */
export function useApplyTheme(pref: ThemePref) {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const t = resolveTheme(pref, mq.matches);
      document.documentElement.dataset.theme = t;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR[t]);
    };
    apply();
    try {
      localStorage.setItem('headstock-theme', pref);
    } catch {
      /* modo privado */
    }
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [pref]);
}
