import { memo, useMemo, type ReactNode } from 'react';
import { chordsUsed, guessKey, parseChordPro, type Line, type Section, type Segment } from '../lib/chordpro';
import { lookupChord } from '../lib/chordShapes';
import { ChordDiagram } from './ChordDiagram';
import { chordMapper, computeTranspose, simplifyChordText, type TransposeInfo } from '../lib/chords';
import { useLibrary } from '../store/library';
import type { SetItem, Song } from '../types';
import { TransposeControls } from './PlayTools';

type ChordClick = (chord: string) => void;

const SECTION_LABEL: Record<string, string> = { chorus: 'Refrão', bridge: 'Ponte', verse: '', tab: 'Tab', plain: '' };

/** Renderiza um texto ChordPro já com os acordes convertidos por `mapChord`. */
export const ChordSheet = memo(function ChordSheet({
  source,
  mapChord = (c) => c,
  onChordClick,
  showChords = true,
}: {
  source: string;
  mapChord?: (c: string) => string;
  onChordClick?: ChordClick;
  showChords?: boolean;
}) {
  const parsed = useMemo(() => parseChordPro(source), [source]);
  return (
    <div className={'cp-sheet' + (showChords ? '' : ' no-chords')}>
      {parsed.sections.map((s, i) => (
        <SectionView key={i} section={s} mapChord={mapChord} onChordClick={onChordClick} showChords={showChords} />
      ))}
    </div>
  );
});

function SectionView({
  section,
  mapChord,
  onChordClick,
  showChords,
}: {
  section: Section;
  mapChord: (c: string) => string;
  onChordClick?: ChordClick;
  showChords: boolean;
}) {
  const label = section.label ?? SECTION_LABEL[section.kind];
  if (section.kind === 'tab') {
    return (
      <div className="cp-section cp-tab">
        {label && <div className="cp-label">{label}</div>}
        <pre>{section.lines.map((l) => (l.kind === 'tab' ? l.text : '')).join('\n')}</pre>
      </div>
    );
  }
  return (
    <div className={`cp-section cp-${section.kind}`}>
      {label && <div className="cp-label">{label}</div>}
      {section.lines.map((l, i) => (
        <LineView key={i} line={l} mapChord={mapChord} onChordClick={onChordClick} showChords={showChords} />
      ))}
    </div>
  );
}

function ChordButton({ chord, onClick }: { chord: string; onClick?: ChordClick }) {
  if (!onClick) return <span className="cp-chord">{chord}</span>;
  return (
    <span
      className="cp-chord clickable"
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        onClick(chord);
      }}
      onKeyDown={(e) => e.key === 'Enter' && onClick(chord)}
    >
      {chord}
    </span>
  );
}

interface Piece {
  chord?: string;
  text: string;
}

/** "ab  cd e" -> ["ab  ", "cd ", "e"] (sem regex lookbehind, por compatibilidade com iOS antigo) */
function splitKeepingSpaces(text: string): string[] {
  const out: string[] = [];
  const re = /\S*\s+/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) && m[0].length) {
    out.push(m[0]);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Quebra os segmentos em palavras para permitir quebra de linha natural. */
function toWords(segments: Segment[]): Piece[][] {
  const words: Piece[][] = [];
  let current: Piece[] = [];
  for (const seg of segments) {
    const parts = splitKeepingSpaces(seg.text); // mantém o espaço no fim de cada parte
    if (parts.length === 0 || (parts.length === 1 && parts[0] === '')) {
      current.push({ chord: seg.chord, text: '' });
      continue;
    }
    parts.forEach((p, i) => {
      current.push({ chord: i === 0 ? seg.chord : undefined, text: p });
      if (/\s$/.test(p)) {
        words.push(current);
        current = [];
      }
    });
  }
  if (current.length) words.push(current);
  return words;
}

function LineView({
  line,
  mapChord,
  onChordClick,
  showChords,
}: {
  line: Line;
  mapChord: (c: string) => string;
  onChordClick?: ChordClick;
  showChords: boolean;
}): ReactNode {
  switch (line.kind) {
    case 'empty':
      return <div className="cp-empty" />;
    case 'comment':
      return <div className={`cp-comment cp-comment-${line.style}`}>{line.text}</div>;
    case 'tab':
      return <pre className="cp-tabline">{line.text}</pre>;
    case 'lyrics': {
      if (!line.hasChords || !showChords) {
        if (line.chordsOnly) return null;
        return <div className="cp-line cp-lyrics-only">{line.segments.map((s) => s.text).join('')}</div>;
      }
      if (line.chordsOnly) {
        return (
          <div className="cp-line cp-chords-only">
            {line.segments.map((s, i) =>
              s.chord ? <ChordButton key={i} chord={mapChord(s.chord)} onClick={onChordClick} /> : null,
            )}
          </div>
        );
      }
      return (
        <div className="cp-line">
          {toWords(line.segments).map((word, wi) => (
            <span className="cp-word" key={wi}>
              {word.map((p, pi) => (
                <span className="cp-seg" key={pi}>
                  {p.chord ? (
                    <ChordButton chord={mapChord(p.chord)} onClick={onChordClick} />
                  ) : (
                    <span className="cp-chord cp-chord-empty">{' '}</span>
                  )}
                  <span className="cp-lyric">{p.text || ' '}</span>
                </span>
              ))}
            </span>
          ))}
        </div>
      );
    }
  }
}

/* ---------------- Música completa (cabeçalho + cifra) ---------------- */

export function useSongTranspose(song: Song): TransposeInfo & { extra: number; mapChord: (c: string) => string } {
  const { songPrefs, prefs } = useLibrary();
  const extra = songPrefs.get(song.id)?.transpose ?? 0;
  return useMemo(() => {
    // sem tom cadastrado, usa o primeiro acorde da cifra como referência
    const keyed = song.originalKey || song.bandKey ? song : { ...song, originalKey: guessKey(song.chordpro) };
    const info = computeTranspose(keyed, extra, prefs.accidentals);
    const base = chordMapper(info, prefs.accidentals);
    const mapChord = prefs.simplifyChords ? (c: string) => simplifyChordText(base(c)) : base;
    return { ...info, extra, mapChord };
  }, [song, extra, prefs.accidentals, prefs.simplifyChords]);
}

export function SongHeader({ song, displayKey }: { song: Song; displayKey?: string }) {
  const parts: ReactNode[] = [];
  if (displayKey) parts.push(<span key="k">Tom <b>{displayKey}</b></span>);
  if (song.bpm) parts.push(<span key="b"><b>{song.bpm}</b> BPM</span>);
  if (song.capo) parts.push(<span key="c">Capo <b>{song.capo}</b></span>);
  if (song.singer) parts.push(<span key="s">Voz <b>{song.singer}</b></span>);
  if (song.tuning && song.tuning !== 'Padrão') parts.push(<span key="t">Afinação <b>{song.tuning}</b></span>);
  if (!parts.length) return null;
  return <div className="song-meta" style={{ margin: displayKey ? undefined : 0 }}>{parts}</div>;
}

export function SongSheet({
  song,
  onChordClick,
  showChords = true,
  showTitle = false,
  controls = false,
  index,
  total,
}: {
  song: Song;
  onChordClick?: ChordClick;
  showChords?: boolean;
  showTitle?: boolean;
  controls?: boolean;
  index?: number;
  total?: number;
}) {
  const t = useSongTranspose(song);
  const empty = useMemo(() => parseChordPro(song.chordpro).sections.length === 0, [song.chordpro]);
  return (
    <article className="song-sheet">
      {showTitle && (
        <div className="medley-divider">
          {total && total > 1 && <span className="medley-count">{(index ?? 0) + 1}/{total}</span>}
          <h2>{song.title}</h2>
          {song.artist && <span className="muted">{song.artist}</span>}
        </div>
      )}
      {controls ? (
        <div className="row wrap" style={{ marginBottom: 12 }}>
          <TransposeControls song={song} displayKey={t.displayKey} extra={t.extra} />
          <SheetOptions />
          <SongHeader song={song} />
        </div>
      ) : (
        <SongHeader song={song} displayKey={t.displayKey} />
      )}
      {controls && !empty && <ChordStrip source={song.chordpro} mapChord={t.mapChord} onChordClick={onChordClick} />}
      {song.notes && <p className="song-notes">{song.notes}</p>}
      {empty ? (
        <p className="faint cp-missing">Letra e cifra ainda não cadastradas.</p>
      ) : (
        <ChordSheet source={song.chordpro} mapChord={t.mapChord} onChordClick={onChordClick} showChords={showChords} />
      )}
    </article>
  );
}

/** Um item do setlist: música inteira ou medley em página única. */
export function ItemSheet({
  item,
  songsById,
  onChordClick,
  showChords = true,
  controls = false,
}: {
  item: SetItem;
  songsById: Map<string, Song>;
  onChordClick?: ChordClick;
  showChords?: boolean;
  controls?: boolean;
}) {
  const songs = item.songIds.map((id) => songsById.get(id)).filter((s): s is Song => !!s);
  return (
    <div className="item-sheet">
      {item.transitionNote && <TransitionNote text={item.transitionNote} />}
      {songs.map((s, i) => (
        <SongSheet
          key={s.id + i}
          song={s}
          showTitle
          index={i}
          total={songs.length}
          onChordClick={onChordClick}
          showChords={showChords}
          controls={controls}
        />
      ))}
    </div>
  );
}

export function TransitionNote({ text }: { text: string }) {
  return (
    <div className="transition-note" role="note">
      <span className="transition-label">Transição</span>
      {text}
    </div>
  );
}

/* ---------------- Opções da cifra (simplificar / desenhos) ---------------- */

function SheetOptions() {
  const { prefs, setPrefs } = useLibrary();
  return (
    <div className="sheet-options" onClick={(e) => e.stopPropagation()}>
      <button
        className={'chip' + (prefs.simplifyChords ? ' on' : '')}
        aria-pressed={prefs.simplifyChords}
        onClick={() => setPrefs({ simplifyChords: !prefs.simplifyChords })}
      >
        Simplificar
      </button>
      <button
        className={'chip' + (prefs.showChordDiagrams ? ' on' : '')}
        aria-pressed={prefs.showChordDiagrams}
        onClick={() => setPrefs({ showChordDiagrams: !prefs.showChordDiagrams })}
      >
        Acordes
      </button>
    </div>
  );
}

/** Faixa com o desenho de cada acorde usado na música (já no tom exibido). */
function ChordStrip({
  source,
  mapChord,
  onChordClick,
}: {
  source: string;
  mapChord: (c: string) => string;
  onChordClick?: ChordClick;
}) {
  const { prefs } = useLibrary();
  const chords = useMemo(() => {
    const seen = new Set<string>();
    for (const raw of chordsUsed(parseChordPro(source)))
      for (let tok of mapChord(raw).split(/\s+/)) {
        // tira parênteses externos: "(G7(4)" -> "G7(4)"
        const open = (tok.match(/\(/g) ?? []).length;
        const close = (tok.match(/\)/g) ?? []).length;
        if (tok.startsWith('(') && open > close) tok = tok.slice(1);
        if (tok.endsWith(')') && close > open) tok = tok.slice(0, -1);
        if (tok && lookupChord(tok).voicings.length) seen.add(tok);
      }
    return [...seen];
  }, [source, mapChord]);
  if (!prefs.showChordDiagrams || !chords.length) return null;
  return (
    <div className="chord-strip" onClick={(e) => e.stopPropagation()}>
      {chords.map((c) => {
        const v = lookupChord(c).voicings[0];
        return (
          <button key={c} className="chord-card" onClick={() => onChordClick?.(c)} aria-label={`Ver acorde ${c}`}>
            <b>{c}</b>
            <ChordDiagram voicing={v} size={86} />
          </button>
        );
      })}
    </div>
  );
}
