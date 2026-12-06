import { useState } from 'react';
import { Icon } from '../components/Icon';
import { StatusBadge, TopBar } from '../components/ui';
import { SongSheet } from '../components/ChordSheet';
import {
  AccidentalToggle,
  DEFAULT_SCROLL_SPEED,
  FontControls,
  ScrollControls,
  VisualMetronome,
  useAutoScroll,
} from '../components/PlayTools';
import { useLibrary } from '../store/library';
import { ChordDiagramModal } from '../components/ChordDiagram';
import { navigate } from '../lib/router';
import { isEmptyChordPro } from '../lib/chordpro';
import { QuickCifraCard } from '../components/QuickCifra';

export function SongPage({ id }: { id: string }) {
  const lib = useLibrary();
  const song = lib.songsById.get(id);
  const [metro, setMetro] = useState(false);
  const [chord, setChord] = useState<string | null>(null);
  const speed = song?.scrollSpeed ?? DEFAULT_SCROLL_SPEED;
  const scroll = useAutoScroll(null, speed);

  if (!song) {
    return (
      <div className="screen">
        <TopBar title="Música não encontrada" back="/repertorio" />
      </div>
    );
  }

  return (
    <div className="screen with-playbar" style={{ ['--sheet-font' as string]: `${lib.prefs.fontSize}px` }}>
      <TopBar title={song.title} sub={song.artist} back="/repertorio">
        {metro && <VisualMetronome bpm={song.bpm} beatsPerBar={lib.prefs.beatsPerBar} />}
        <button className="btn" onClick={() => navigate(`/musica/${song.id}/editar`)}>
          <Icon name="edit" /> Editar
        </button>
      </TopBar>
      <div className="row" style={{ marginBottom: 8 }}>
        <StatusBadge status={song.status} />
      </div>
      {isEmptyChordPro(song.chordpro) && <QuickCifraCard song={song} />}
      <div onClick={scroll.tapToggle}>
        <SongSheet song={song} controls onChordClick={setChord} />
      </div>

      <nav className="playbar" aria-label="Ferramentas">
        <ScrollControls
          playing={scroll.playing}
          onToggle={scroll.toggle}
          speed={speed}
          onSpeed={(s) => lib.setSongScrollSpeed(song.id, s)}
        />
        <FontControls value={lib.prefs.fontSize} onChange={(v) => lib.setPrefs({ fontSize: v })} />
        <AccidentalToggle />
        <button
          className={'btn sm' + (metro ? ' active' : '')}
          onClick={() => setMetro((m) => !m)}
          disabled={!song.bpm}
          title={song.bpm ? 'Metrônomo visual' : 'Cadastre o BPM na ficha'}
        >
          <Icon name="metronome" /> {song.bpm ?? '—'}
        </button>
      </nav>
      {chord && <ChordDiagramModal chord={chord} onClose={() => setChord(null)} />}
    </div>
  );
}
