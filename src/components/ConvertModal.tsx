import { useMemo, useState } from 'react';
import { Icon } from './Icon';
import { Modal } from './ui';
import { ChordSheet } from './ChordSheet';
import { convertChordsOverLyrics, looksLikeChordsOverLyrics } from '../lib/convert';

/** Janela para colar uma cifra "acordes em cima da letra" e converter para ChordPro. */
export function ConvertModal({
  initial,
  onInsert,
  onClose,
}: {
  initial: string;
  onInsert: (text: string, key?: string) => void;
  onClose: () => void;
}) {
  const [src, setSrc] = useState(initial);
  const detected = looksLikeChordsOverLyrics(src);
  const result = useMemo(() => convertChordsOverLyrics(src), [src]);
  return (
    <Modal
      title="Colar cifra"
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn" onClick={() => onInsert(src)} disabled={!src.trim()}>
            Inserir sem converter
          </button>
          <button className="btn primary" onClick={() => onInsert(result.chordpro, result.key)} disabled={!src.trim()}>
            <Icon name="check" /> Inserir convertido
          </button>
        </>
      }
    >
      <p className="small muted" style={{ margin: 0 }}>
        Cole abaixo a cifra no formato “acordes em cima da letra” (como no Cifra Club). Confira a prévia antes de
        inserir.{' '}
        {src.trim() && (detected ? <b style={{ color: 'var(--ok)' }}>Formato reconhecido.</b> : <b>Nenhuma linha de acordes encontrada.</b>)}
      </p>
      <div className="convert-grid">
        <textarea
          className="input chordpro-input"
          placeholder="Cole aqui…"
          spellCheck={false}
          autoFocus={!initial}
          value={src}
          onChange={(e) => setSrc(e.target.value)}
        />
        <div className="convert-preview">
          <ChordSheet source={result.chordpro} />
        </div>
      </div>
      {result.key && <p className="small muted">Tom detectado: {result.key} (preenche o tom original se estiver vazio)</p>}
    </Modal>
  );
}
