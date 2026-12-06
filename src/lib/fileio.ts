import { parseLibraryFile } from './library';
import type { LibraryFile } from '../types';

export function libraryFileName(prefix = 'headstock-repertorio') {
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `${prefix}-${stamp}.json`;
}

/** Baixa o arquivo .json (ou abre o menu de compartilhar no celular, se `share`). */
export async function exportLibraryFile(file: LibraryFile, opts: { share?: boolean; name?: string } = {}) {
  const name = opts.name ?? libraryFileName();
  const json = JSON.stringify(file, null, 1);
  const blob = new Blob([json], { type: 'application/json' });
  if (opts.share) {
    const f = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [f] })) {
      await navigator.share({ files: [f], title: 'Repertório Headstock' });
      return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const canShareFiles = (() => {
  try {
    return (
      typeof navigator !== 'undefined' &&
      !!navigator.canShare?.({ files: [new File(['{}'], 'x.json', { type: 'application/json' })] })
    );
  } catch {
    return false;
  }
})();

/** Abre o seletor de arquivos do sistema e lê um repertório .json. */
export function pickLibraryFile(): Promise<LibraryFile | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      try {
        const text = await f.text();
        resolve(parseLibraryFile(JSON.parse(text)));
      } catch (e) {
        reject(e instanceof SyntaxError ? new Error('O arquivo não é um JSON válido.') : e);
      }
    };
    input.click();
  });
}
