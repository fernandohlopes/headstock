import { describe, expect, it } from 'vitest';
import { lookupChord, normalizeQuality, voicingNotes } from './chordShapes';
import { noteIndex } from './chords';

const TONES: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  add9: [0, 2, 4, 7],
  madd9: [0, 2, 3, 7],
  dim: [0, 3, 6],
  dim7: [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10],
  aug: [0, 4, 8],
  '6': [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  '9': [0, 2, 4, 7, 10],
  '7sus4': [0, 5, 7, 10],
  '5': [0, 7],
};
const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

describe('normalizeQuality', () => {
  it('entende as grafias brasileiras e internacionais', () => {
    expect(normalizeQuality('7M')).toBe('maj7');
    expect(normalizeQuality('maj7')).toBe('maj7');
    expect(normalizeQuality('m7(b5)')).toBe('m7b5');
    expect(normalizeQuality('º')).toBe('dim');
    expect(normalizeQuality('(9)')).toBe('add9');
    expect(normalizeQuality('7(9)')).toBe('9');
    expect(normalizeQuality('4')).toBe('sus4');
    expect(normalizeQuality('2')).toBe('sus2');
    expect(normalizeQuality('+')).toBe('aug');
    expect(normalizeQuality('7(b9)')).toBeNull();
  });
});

describe('lookupChord', () => {
  for (const root of ROOTS) {
    for (const [q, tones] of Object.entries(TONES)) {
      const name = root + (q === 'maj7' ? '7M' : q);
      it(`${name} tem digitação correta`, () => {
        const r = lookupChord(name);
        expect(r.voicings.length, name).toBeGreaterThan(0);
        const rootIdx = noteIndex(root);
        const allowed = new Set(tones.map((t) => (rootIdx + t) % 12));
        for (const v of r.voicings) {
          const notes = voicingNotes(v);
          for (const n of notes) expect(allowed.has(n), `${name} ${JSON.stringify(v.frets)}`).toBe(true);
          expect(notes[0], `${name} baixo ${JSON.stringify(v.frets)}`).toBe(rootIdx);
          const fretted = v.frets.filter((f): f is number => f !== null && f > 0);
          if (fretted.length) expect(Math.max(...fretted) - Math.min(...fretted)).toBeLessThanOrEqual(4);
        }
      });
    }
  }

  it('acordes com baixo', () => {
    for (const c of ['D/F#', 'G/B', 'C/E', 'Am/G', 'A/C#', 'E/G#', 'F/A', 'Bb/D', 'Eb/G', 'F#m/E', 'B/D#']) {
      const r = lookupChord(c);
      expect(r.voicings.length, c).toBeGreaterThan(0);
      const bass = noteIndex(c.split('/')[1]);
      for (const v of r.voicings) expect(voicingNotes(v)[0], `${c} ${JSON.stringify(v.frets)}`).toBe(bass);
    }
  });

  it('usa a forma aberta quando existe', () => {
    expect(lookupChord('C').voicings[0].frets).toEqual([null, 3, 2, 0, 1, 0]);
    expect(lookupChord('Em').voicings[0].frets).toEqual([0, 2, 2, 0, 0, 0]);
    expect(lookupChord('F').voicings[0]).toEqual({ frets: [1, 3, 3, 2, 1, 1], barre: { fret: 1, from: 0, to: 5 } });
  });

  it('acorde desconhecido retorna lista vazia', () => {
    expect(lookupChord('C7(#11)').voicings).toEqual([]);
    expect(lookupChord('N.C.').voicings).toEqual([]);
  });
});
