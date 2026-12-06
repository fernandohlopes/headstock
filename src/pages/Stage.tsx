import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { ItemSheet } from '../components/ChordSheet';
import {
  AccidentalToggle,
  DEFAULT_SCROLL_SPEED,
  FontControls,
  ScrollControls,
  VisualMetronome,
  useAutoScroll,
  useSwipe,
  useWakeLock,
} from '../components/PlayTools';
import { useLibrary } from '../store/library';
import { ChordDiagramModal } from '../components/ChordDiagram';
import { navigate } from '../lib/router';
import { flattenSetlist, itemTitle } from '../lib/library';

const canFullscreen = typeof document !== 'undefined' && !!document.documentElement.requestFullscreen;

export function StagePage({ setlistId, index }: { setlistId: string; index: number }) {
  const lib = useLibrary();
  const sl = lib.setlists.find((s) => s.id === setlistId);
  const flat = useMemo(() => (sl ? flattenSetlist(sl, true) : []), [sl]);
  const i = Math.min(Math.max(0, index), Math.max(0, flat.length - 1));
  const cur = flat[i];
  const next = flat[i + 1];

  const bodyRef = useRef<HTMLElement>(null);
  const [tools, setTools] = useState(false);
  const [metro, setMetro] = useState(false);
  const [chord, setChord] = useState<string | null>(null);
  const [wakeNoticeClosed, setWakeNoticeClosed] = useState(false);
  const [isFull, setIsFull] = useState(!!document.fullscreenElement);
  const wake = useWakeLock(true);

  const firstSong = cur ? lib.songsById.get(cur.item.songIds[0]) : undefined;
  const bpm = cur?.item.songIds.map((id) => lib.songsById.get(id)?.bpm).find(Boolean);
  const speed = firstSong?.scrollSpeed ?? DEFAULT_SCROLL_SPEED;
  const scroll = useAutoScroll(bodyRef, speed);
  const showChords = lib.prefs.showChordsInStage;

  const go = (n: number) => {
    if (n < 0 || n >= flat.length) return;
    scroll.stop();
    navigate(`/palco/${setlistId}/${n}`, { replace: true });
  };
  const swipe = useSwipe(
    () => go(i + 1),
    () => go(i - 1),
  );

  // volta ao topo ao trocar de música
  useEffect(() => {
    bodyRef.current?.scrollTo(0, 0);
  }, [i]);

  // teclado / pedal bluetooth (setas, PageUp/PageDown, espaço)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') go(i + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(i - 1);
      else if (e.key === ' ') {
        e.preventDefault();
        scroll.toggle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    const onFs = () => setIsFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const exit = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    navigate(sl ? `/setlist/${sl.id}` : '/');
  };

  if (!sl || !cur) {
    return (
      <div className="stage" style={{ padding: 24 }}>
        <p>Este setlist está vazio.</p>
        <button className="btn" onClick={() => navigate('/')}>
          Voltar
        </button>
      </div>
    );
  }

  return (
    <div className="stage" style={{ ['--sheet-font' as string]: `${lib.prefs.stageFontSize}px` }}>
      <header className="stage-top">
        <button className="btn ghost icon" aria-label="Sair do modo palco" onClick={exit}>
          <Icon name="x" />
        </button>
        <div className="stage-title">
          <span className="stage-set">
            {cur.setIndex >= 0 ? `${cur.number}/${flat.filter((f) => f.setIndex >= 0).length}` : 'extra'} · {cur.setName} ·{' '}
            {cur.item.format}
          </span>
          <b>{itemTitle(cur.item, lib.songsById)}</b>
        </div>
        <button
          className={'btn icon' + (scroll.playing ? ' active' : '')}
          aria-label={scroll.playing ? 'Pausar rolagem' : 'Rolagem automática'}
          onClick={scroll.toggle}
        >
          <Icon name={scroll.playing ? 'pause' : 'play'} />
        </button>
        <button className={'btn icon' + (tools ? ' active' : '')} aria-label="Ferramentas" onClick={() => setTools((t) => !t)}>
          <Icon name="settings" />
        </button>
      </header>

      {metro && !!bpm && (
        <div className="stage-metro">
          <VisualMetronome bpm={bpm} beatsPerBar={lib.prefs.beatsPerBar} />
        </div>
      )}

      {tools && (
        <div className="stage-toolbar">
          <FontControls value={lib.prefs.stageFontSize} onChange={(v) => lib.setPrefs({ stageFontSize: v })} />
          <ScrollControls
            playing={scroll.playing}
            onToggle={scroll.toggle}
            speed={speed}
            onSpeed={(s) => firstSong && lib.setSongScrollSpeed(firstSong.id, s)}
          />
          <button className={'btn sm' + (metro ? ' active' : '')} onClick={() => setMetro((m) => !m)} disabled={!bpm}>
            <Icon name="metronome" /> {bpm ? `${bpm} BPM` : 'sem BPM'}
          </button>
          <button className={'btn sm' + (!showChords ? ' active' : '')} onClick={() => lib.setPrefs({ showChordsInStage: !showChords })}>
            {showChords ? 'Só letra' : 'Mostrar acordes'}
          </button>
          <AccidentalToggle />
          {canFullscreen && (
            <button
              className="btn sm"
              onClick={() =>
                isFull ? document.exitFullscreen().catch(() => {}) : document.documentElement.requestFullscreen().catch(() => {})
              }
            >
              <Icon name="fullscreen" /> {isFull ? 'Sair da tela cheia' : 'Tela cheia'}
            </button>
          )}
        </div>
      )}

      {!wakeNoticeClosed && (!wake.supported || wake.error) && (
        <div className="stage-warning" role="alert">
          <span>
            Este aparelho não deixa o app manter a tela acesa. Aumente o tempo de bloqueio da tela nas configurações do
            aparelho.
          </span>
          <button className="btn ghost sm icon" aria-label="Fechar aviso" onClick={() => setWakeNoticeClosed(true)}>
            <Icon name="x" />
          </button>
        </div>
      )}

      <main ref={bodyRef} className="stage-body" onClick={scroll.tapToggle} {...swipe}>
        <ItemSheet item={cur.item} songsById={lib.songsById} showChords={showChords} controls={tools} onChordClick={setChord} />
        {next && (
          <div className="stage-end">
            <span className="faint">A seguir:</span> {itemTitle(next.item, lib.songsById)}
            {next.setName !== cur.setName && <div className="faint small">{next.setName}</div>}
          </div>
        )}
      </main>

      <footer className="stage-nav">
        <button className="btn stage-btn" disabled={i === 0} onClick={() => go(i - 1)} aria-label="Anterior">
          <Icon name="back" />
        </button>
        <div className="stage-next">
          {next ? (
            <>
              <span className="faint">Próxima:</span> {itemTitle(next.item, lib.songsById)}
            </>
          ) : (
            <span className="faint">Fim do setlist</span>
          )}
        </div>
        <button className="btn stage-btn primary" disabled={!next} onClick={() => go(i + 1)} aria-label="Próxima">
          <Icon name="next" />
        </button>
      </footer>
      {chord && <ChordDiagramModal chord={chord} onClose={() => setChord(null)} />}
    </div>
  );
}
