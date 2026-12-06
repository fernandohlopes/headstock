import { useState } from 'react';
import { Icon } from './Icon';
import { useToast } from './ui';
import { ConvertModal } from './ConvertModal';
import { useLibrary } from '../store/library';
import { convertChordsOverLyrics, looksLikeChordsOverLyrics } from '../lib/convert';
import type { Song } from '../types';

/** Link de busca da cifra na internet (abre em outra aba). */
export function cifraSearchUrl(song: Pick<Song, 'title' | 'artist'>): string {
  const q = ['cifra', song.title, song.artist].filter(Boolean).join(' ');
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}

/** Lê a área de transferência; devolve '' se o navegador não permitir. */
export async function readClipboard(): Promise<string> {
  try {
    return (await navigator.clipboard.readText()) ?? '';
  } catch {
    return '';
  }
}

/**
 * Cartão mostrado na música sem cifra: buscar na internet e colar em um toque.
 * A cifra copiada é convertida e salva direto, sem passar pelo editor.
 */
export function QuickCifraCard({ song }: { song: Song }) {
  const lib = useLibrary();
  const toast = useToast();
  const [modal, setModal] = useState<string | null>(null);

  async function apply(chordpro: string, key?: string, capo?: number) {
    await lib.saveSong({ ...song, chordpro, originalKey: song.originalKey || key, capo: song.capo ?? capo });
    setModal(null);
    toast(key && !song.originalKey ? `Cifra salva · tom ${key}` : 'Cifra salva');
  }

  async function pasteNow() {
    const text = await readClipboard();
    if (text.trim() && looksLikeChordsOverLyrics(text)) {
      const r = convertChordsOverLyrics(text);
      await apply(r.chordpro, r.key, r.capo);
    } else {
      // Sem permissão ou formato não reconhecido: abre a janela para colar/conferir.
      setModal(text);
    }
  }

  return (
    <section className="card quick-cifra">
      <h2>Esta música ainda não tem cifra</h2>
      <ol className="quick-steps">
        <li>
          <a className="btn" href={cifraSearchUrl(song)} target="_blank" rel="noopener noreferrer">
            <Icon name="search" /> Buscar cifra
          </a>
          <span className="small muted">Abra a cifra, selecione tudo e copie.</span>
        </li>
        <li>
          <button className="btn primary" onClick={pasteNow}>
            <Icon name="download" /> Colar cifra copiada
          </button>
          <span className="small muted">O app converte e salva sozinho.</span>
        </li>
      </ol>
      {modal !== null && (
        <ConvertModal initial={modal} onClose={() => setModal(null)} onInsert={(t, k) => apply(t, k)} />
      )}
    </section>
  );
}
