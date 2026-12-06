import { describe, expect, it } from 'vitest';
import {
  chordMapper,
  computeTranspose,
  isChordToken,
  keyPrefersFlats,
  normalizeSemis,
  noteIndex,
  parseChord,
  semitonesBetween,
  transposeChord,
  transposeChordText,
} from './chords';

describe('noteIndex', () => {
  it('reconhece naturais, sustenidos e bemóis', () => {
    expect(noteIndex('C')).toBe(0);
    expect(noteIndex('C#')).toBe(1);
    expect(noteIndex('Db')).toBe(1);
    expect(noteIndex('B')).toBe(11);
    expect(noteIndex('Cb')).toBe(11);
    expect(noteIndex('E#')).toBe(5);
    expect(noteIndex('H')).toBe(-1);
  });
});

describe('parseChord', () => {
  it('separa fundamental, qualidade e baixo', () => {
    expect(parseChord('D/F#')).toEqual({ root: 'D', quality: '', bass: 'F#' });
    expect(parseChord('Am7(b5)')).toEqual({ root: 'A', quality: 'm7(b5)', bass: undefined });
    expect(parseChord('Bbmaj7')).toEqual({ root: 'Bb', quality: 'maj7', bass: undefined });
    expect(parseChord('C6/9')).toEqual({ root: 'C', quality: '6/9', bass: undefined });
    expect(parseChord('G7M/B')).toEqual({ root: 'G', quality: '7M', bass: 'B' });
  });
  it('rejeita palavras comuns', () => {
    expect(parseChord('Amor')).toBeNull();
    expect(parseChord('Bom')).toBeNull();
    expect(parseChord('Xyz')).toBeNull();
  });
});

describe('transposeChord', () => {
  it('transpõe acordes simples', () => {
    expect(transposeChord('G', 2, 'sharp')).toBe('A');
    expect(transposeChord('E', 1, 'sharp')).toBe('F');
    expect(transposeChord('B', 1, 'sharp')).toBe('C');
    expect(transposeChord('C', -1, 'sharp')).toBe('B');
    expect(transposeChord('A', 1, 'flat')).toBe('Bb');
    expect(transposeChord('A', 1, 'sharp')).toBe('A#');
  });
  it('preserva a qualidade do acorde', () => {
    expect(transposeChord('Am7', 2, 'sharp')).toBe('Bm7');
    expect(transposeChord('Csus4', 2, 'sharp')).toBe('Dsus4');
    expect(transposeChord('Dadd9', 2, 'sharp')).toBe('Eadd9');
    expect(transposeChord('F#dim', 1, 'sharp')).toBe('Gdim');
    expect(transposeChord('Caug', 3, 'flat')).toBe('Ebaug');
    expect(transposeChord('Bm7(b5)', 1, 'sharp')).toBe('Cm7(b5)');
    expect(transposeChord('E7(9)', 5, 'sharp')).toBe('A7(9)');
    expect(transposeChord('Gmaj7', -2, 'sharp')).toBe('Fmaj7');
  });
  it('transpõe o baixo', () => {
    expect(transposeChord('D/F#', 2, 'sharp')).toBe('E/G#');
    expect(transposeChord('D/F#', 1, 'flat')).toBe('Eb/G');
    expect(transposeChord('C/E', 7, 'sharp')).toBe('G/B');
    expect(transposeChord('Am/G', 3, 'sharp')).toBe('Cm/A#');
    expect(transposeChord('Am/G', 3, 'flat')).toBe('Cm/Bb');
  });
  it('troca a grafia sem mudar o tom', () => {
    expect(transposeChord('A#m', 0, 'flat')).toBe('Bbm');
    expect(transposeChord('Eb', 0, 'sharp')).toBe('D#');
  });
  it('dá a volta completa em 12 semitons', () => {
    expect(transposeChord('F#m7', 12, 'sharp')).toBe('F#m7');
    expect(transposeChord('F#m7', -12, 'sharp')).toBe('F#m7');
  });
  it('não altera o que não é acorde', () => {
    expect(transposeChord('N.C.', 2, 'sharp')).toBe('N.C.');
    expect(transposeChord('x2', 2, 'sharp')).toBe('x2');
  });
});

describe('transposeChordText', () => {
  it('lida com parênteses e vários acordes', () => {
    expect(transposeChordText('(G)', 2, 'sharp')).toBe('(A)');
    expect(transposeChordText('(D/F#)', 2, 'sharp')).toBe('(E/G#)');
    expect(transposeChordText('Am7(b5)', 2, 'sharp')).toBe('Bm7(b5)');
    expect(transposeChordText('C  G', 2, 'sharp')).toBe('D  A');
    expect(transposeChordText('| C | G |', 2, 'sharp')).toBe('| D | A |');
  });
});

describe('tons', () => {
  it('calcula a distância entre tons', () => {
    expect(semitonesBetween('G', 'A')).toBe(2);
    expect(semitonesBetween('A', 'G')).toBe(10);
    expect(semitonesBetween('Em', 'F#m')).toBe(2);
    expect(semitonesBetween(undefined, 'A')).toBe(0);
  });
  it('sabe quais tons usam bemóis', () => {
    expect(keyPrefersFlats('F')).toBe(true);
    expect(keyPrefersFlats('Bb')).toBe(true);
    expect(keyPrefersFlats('A#')).toBe(true);
    expect(keyPrefersFlats('G')).toBe(false);
    expect(keyPrefersFlats('Dm')).toBe(true);
    expect(keyPrefersFlats('F#m')).toBe(false);
  });
  it('normaliza o deslocamento', () => {
    expect(normalizeSemis(10)).toBe(-2);
    expect(normalizeSemis(-1)).toBe(-1);
    expect(normalizeSemis(6)).toBe(6);
  });
  it('abre a cifra no tom da banda a partir do tom original', () => {
    const t = computeTranspose({ originalKey: 'G', bandKey: 'A' }, 0, 'auto');
    expect(t.semis).toBe(2);
    expect(t.displayKey).toBe('A');
    const map = chordMapper(t, 'auto');
    expect(map('G')).toBe('A');
    expect(map('D/F#')).toBe('E/G#');
  });
  it('aplica o ajuste extra salvo por música', () => {
    const t = computeTranspose({ originalKey: 'G', bandKey: 'A' }, 1, 'auto');
    expect(t.semis).toBe(3);
    expect(t.displayKey).toBe('Bb');
    expect(chordMapper(t, 'auto')('C')).toBe('Eb');
  });
  it('mantém a grafia original no modo automático sem transposição', () => {
    const t = computeTranspose({ originalKey: 'C' }, 0, 'auto');
    expect(chordMapper(t, 'auto')('Bb')).toBe('Bb');
    expect(chordMapper(computeTranspose({ originalKey: 'C' }, 0, 'sharp'), 'sharp')('Bb')).toBe('A#');
  });
});

describe('isChordToken', () => {
  it('reconhece acordes', () => {
    for (const c of ['G', 'D/F#', 'Am7(b5)', 'C7M', 'Bbmaj7', 'Esus4', 'F#m7', '(E7)', 'A7(9)', 'Cadd9', 'Bº', 'G5', 'D4', 'E7/G#'])
      expect(isChordToken(c), c).toBe(true);
  });
  it('rejeita palavras', () => {
    for (const w of ['Amor', 'Eu', 'Deus', 'Bom', 'Gente', 'Ah', 'Cada', 'x2', 'Intro'])
      expect(isChordToken(w), w).toBe(false);
  });
});
