import { useState } from 'react';
import { Icon } from '../components/Icon';
import { TopBar } from '../components/ui';
import { useLibrary } from '../store/library';
import { computeTranspose } from '../lib/chords';
import { itemsDuration, setlistDuration } from '../lib/library';
import { formatTotal } from '../lib/util';
import type { SetItem } from '../types';

export function PrintSetlistPage({ id }: { id: string }) {
  const lib = useLibrary();
  const sl = lib.setlists.find((s) => s.id === id);
  const [font, setFont] = useState(30);
  const [extras, setExtras] = useState(false);
  const [keys, setKeys] = useState(true);
  const [notes, setNotes] = useState(true);
  const [pageBreak, setPageBreak] = useState(false);
  const [times, setTimes] = useState(false);

  if (!sl) {
    return (
      <div className="screen">
        <TopBar title="Setlist não encontrado" back="/setlists" />
      </div>
    );
  }

  const keyOf = (songId: string) => {
    const s = lib.songsById.get(songId);
    if (!s) return undefined;
    return computeTranspose(s, lib.songPrefs.get(songId)?.transpose ?? 0, lib.prefs.accidentals).displayKey;
  };

  let n = 0;
  const renderItem = (it: SetItem, numbered: boolean) => {
    const num = numbered ? ++n : undefined;
    return (
      <li key={it.id} className="p-item">
        <span className="p-num">{num ?? '•'}</span>
        <div className="p-body">
          <div className="p-title">
            {it.songIds.map((sid, i) => {
              const s = lib.songsById.get(sid);
              const k = keys ? keyOf(sid) : undefined;
              return (
                <span key={sid + i} className="p-song">
                  {i > 0 && <span className="p-sep"> / </span>}
                  {s?.title ?? '?'}
                  {k && <span className="p-key"> ({k})</span>}
                </span>
              );
            })}
            {it.format && it.format !== 'Inteira' && <span className="p-format"> · {it.format}</span>}
          </div>
          {notes && it.transitionNote && <div className="p-note">↪ {it.transitionNote}</div>}
        </div>
      </li>
    );
  };

  return (
    <div className="screen print-screen">
      <div className="no-print">
        <TopBar title="Imprimir setlist" sub={sl.name} back={`/setlist/${sl.id}`}>
          <button className="btn primary" onClick={() => window.print()}>
            <Icon name="print" /> Imprimir / PDF
          </button>
        </TopBar>
        <div className="card stack" style={{ marginBottom: 16 }}>
          <div className="field">
            <label htmlFor="pf">Tamanho da letra: {font}pt</label>
            <input id="pf" type="range" min={16} max={48} step={2} value={font} onChange={(e) => setFont(Number(e.target.value))} />
          </div>
          <div className="row wrap">
            <Check label="Mostrar tons" value={keys} onChange={setKeys} />
            <Check label="Notas de transição" value={notes} onChange={setNotes} />
            <Check label="Músicas adicionais" value={extras} onChange={setExtras} />
            <Check label="Tempo de cada set" value={times} onChange={setTimes} />
            <Check label="Um set por página" value={pageBreak} onChange={setPageBreak} />
          </div>
          <p className="small faint" style={{ margin: 0 }}>
            Para salvar em PDF, escolha “Salvar como PDF” como impressora. No iPhone/iPad: Compartilhar › Imprimir, depois
            amplie a prévia com dois dedos e compartilhe o PDF.
          </p>
        </div>
      </div>

      <article className={'paper' + (pageBreak ? ' break-sets' : '')} style={{ fontSize: `${font}pt` }}>
        <header className="p-head">
          <h1>{sl.name}</h1>
          {times && <span>{formatTotal(setlistDuration(sl, lib.songsById))}</span>}
        </header>
        {sl.sets.map((b) => (
          <section key={b.id} className="p-set">
            <h2>
              {b.name}
              {times && <span className="p-time"> — {formatTotal(itemsDuration(b.items, lib.songsById))}</span>}
            </h2>
            <ol className="p-list">{b.items.map((it) => renderItem(it, true))}</ol>
          </section>
        ))}
        {extras && sl.extras.length > 0 && (
          <section className="p-set">
            <h2>Músicas adicionais</h2>
            <ol className="p-list">{sl.extras.map((it) => renderItem(it, false))}</ol>
          </section>
        )}
      </article>
    </div>
  );
}

function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
