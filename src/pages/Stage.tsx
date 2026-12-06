import { useMemo } from 'react';
import { Icon } from '../components/Icon';
import { ItemSheet } from '../components/ChordSheet';
import { useLibrary } from '../store/library';
import { navigate } from '../lib/router';
import { flattenSetlist, itemTitle } from '../lib/library';

export function StagePage({ setlistId, index }: { setlistId: string; index: number }) {
  const lib = useLibrary();
  const sl = lib.setlists.find((s) => s.id === setlistId);
  const flat = useMemo(() => (sl ? flattenSetlist(sl, true) : []), [sl]);
  const i = Math.min(Math.max(0, index), Math.max(0, flat.length - 1));
  const cur = flat[i];
  const next = flat[i + 1];

  const go = (n: number) => {
    if (n < 0 || n >= flat.length) return;
    navigate(`/palco/${setlistId}/${n}`, { replace: true });
  };

  if (!sl || !cur) {
    return (
      <div className="stage">
        <p>Setlist vazio.</p>
        <button className="btn" onClick={() => navigate('/')}>Voltar</button>
      </div>
    );
  }

  return (
    <div className="stage" style={{ ['--sheet-font' as string]: `${lib.prefs.stageFontSize}px` }}>
      <header className="stage-top">
        <button className="btn ghost icon" aria-label="Sair do modo palco" onClick={() => navigate(`/setlist/${sl.id}`)}>
          <Icon name="x" />
        </button>
        <div className="stage-title">
          <span className="stage-set">
            {cur.setName} · {cur.setIndex >= 0 ? `#${cur.number}` : 'extra'} · {cur.item.format}
          </span>
          <b>{itemTitle(cur.item, lib.songsById)}</b>
        </div>
      </header>

      <main className="stage-body">
        <ItemSheet item={cur.item} songsById={lib.songsById} />
      </main>

      <footer className="stage-nav">
        <button className="btn stage-btn" disabled={i === 0} onClick={() => go(i - 1)} aria-label="Anterior">
          <Icon name="back" />
        </button>
        <div className="stage-next">
          {next ? (
            <>
              <span className="faint">Próxima</span> {itemTitle(next.item, lib.songsById)}
            </>
          ) : (
            <span className="faint">Fim do setlist</span>
          )}
        </div>
        <button className="btn stage-btn primary" disabled={!next} onClick={() => go(i + 1)} aria-label="Próxima">
          <Icon name="next" />
        </button>
      </footer>
    </div>
  );
}
