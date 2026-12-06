import { useMemo, useState } from 'react';
import { Modal } from './ui';
import { lookupChord, type Voicing } from '../lib/chordShapes';

const STRINGS = 6;
const FRETS_SHOWN = 5;
const LEFT = 40;
const TOP = 44;
const GAP_X = 28;
const GAP_Y = 34;
const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'E'];

/** Desenho de um diagrama de acorde (violão/guitarra). */
export function ChordDiagram({ voicing, size = 220 }: { voicing: Voicing; size?: number }) {
  const fretted = voicing.frets.filter((f): f is number => f !== null && f > 0);
  const max = fretted.length ? Math.max(...fretted) : 0;
  const min = fretted.length ? Math.min(...fretted) : 0;
  const baseFret = max <= FRETS_SHOWN ? 1 : min;
  const width = LEFT + GAP_X * (STRINGS - 1) + 30;
  const height = TOP + GAP_Y * FRETS_SHOWN + 30;
  const x = (s: number) => LEFT + s * GAP_X;
  const y = (f: number) => TOP + (f - baseFret + 0.5) * GAP_Y;

  return (
    <svg
      className="chord-diagram"
      viewBox={`0 0 ${width} ${height}`}
      width={size}
      height={(size * height) / width}
      role="img"
      aria-label={'Casas: ' + voicing.frets.map((f) => (f === null ? 'x' : f)).join(' ')}
    >
      {/* pestana do braço (nut) ou número da casa */}
      {baseFret === 1 ? (
        <rect x={x(0) - 2} y={TOP - 6} width={GAP_X * 5 + 4} height={6} rx={2} fill="var(--text)" />
      ) : (
        <text x={x(0) - 12} y={TOP + GAP_Y * 0.5 + 5} textAnchor="end" fontSize="15" fill="var(--text-dim)">
          {baseFret}ª
        </text>
      )}
      {/* trastes */}
      {Array.from({ length: FRETS_SHOWN + 1 }, (_, i) => (
        <line key={'f' + i} x1={x(0)} x2={x(5)} y1={TOP + i * GAP_Y} y2={TOP + i * GAP_Y} stroke="var(--text-faint)" strokeWidth={1.5} />
      ))}
      {/* cordas */}
      {Array.from({ length: STRINGS }, (_, s) => (
        <line key={'s' + s} x1={x(s)} x2={x(s)} y1={TOP} y2={TOP + GAP_Y * FRETS_SHOWN} stroke="var(--text-dim)" strokeWidth={1 + (5 - s) * 0.25} />
      ))}
      {/* pestana */}
      {voicing.barre && (
        <rect
          x={x(voicing.barre.from) - 11}
          y={y(voicing.barre.fret) - 11}
          width={x(voicing.barre.to) - x(voicing.barre.from) + 22}
          height={22}
          rx={11}
          fill="var(--accent)"
        />
      )}
      {/* dedos, cordas soltas e abafadas */}
      {voicing.frets.map((f, s) => {
        if (f === null)
          return (
            <text key={'m' + s} x={x(s)} y={TOP - 14} textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--text-dim)">
              ×
            </text>
          );
        if (f === 0)
          return <circle key={'o' + s} cx={x(s)} cy={TOP - 19} r={6} fill="none" stroke="var(--text)" strokeWidth={2} />;
        if (voicing.barre && f === voicing.barre.fret && s >= voicing.barre.from && s <= voicing.barre.to) return null;
        return <circle key={'d' + s} cx={x(s)} cy={y(f)} r={11} fill="var(--accent)" />;
      })}
      {/* nomes das cordas */}
      {STRING_NAMES.map((n, s) => (
        <text key={'n' + s} x={x(s)} y={TOP + GAP_Y * FRETS_SHOWN + 22} textAnchor="middle" fontSize="12" fill="var(--text-faint)">
          {n}
        </text>
      ))}
    </svg>
  );
}

/** Janela com o diagrama do acorde tocado; permite ver outras posições. */
export function ChordDiagramModal({ chord, onClose }: { chord: string; onClose: () => void }) {
  const lookup = useMemo(() => lookupChord(chord), [chord]);
  const [i, setI] = useState(0);
  const v = lookup.voicings[i];
  return (
    <Modal
      title={<span style={{ color: 'var(--chord)', fontSize: '1.6rem' }}>{lookup.name}</span>}
      onClose={onClose}
      footer={
        lookup.voicings.length > 1 ? (
          <>
            <span className="muted small" style={{ marginRight: 'auto', alignSelf: 'center' }}>
              Posição {i + 1} de {lookup.voicings.length}
            </span>
            <button className="btn" onClick={() => setI((i + 1) % lookup.voicings.length)}>
              Outra posição
            </button>
          </>
        ) : undefined
      }
    >
      {v ? (
        <div className="center">
          <ChordDiagram voicing={v} size={240} />
          <div className="muted small">{v.frets.map((f) => (f === null ? 'x' : f)).join(' ')}</div>
        </div>
      ) : (
        <div className="center" style={{ padding: '24px 0' }}>
          <p style={{ fontSize: '1.1rem' }}>Ainda não temos o desenho de “{lookup.name}”.</p>
          <p className="muted small">
            O dicionário cobre acordes maiores, menores, 7, m7, 7M, sus2, sus4, add9, dim, m7(b5), aug, 6, 9 e com baixo.
          </p>
        </div>
      )}
    </Modal>
  );
}
