import { describe, expect, it } from 'vitest';
import { fixPlainChordLines, guessKey, parseChordPro } from './chordpro';
import { convertChordsOverLyrics, looksLikeChordsOverLyrics } from './convert';
import { simplifyChord, simplifyChordText, transposeChordText } from './chords';

describe('acordes salvos como texto', () => {
  it('linha de acordes + letra viram acordes de verdade', () => {
    expect(fixPlainChordLines(['G' + ' '.repeat(8) + 'D', 'Letra de teste'])).toEqual(['[G]Letra de [D]teste']);
  });
  it('linha só de acordes vira acordes', () => {
    expect(fixPlainChordLines(['C7M  G7(4)  A7(9)'])).toEqual(['[C7M] [G7(4)] [A7(9)]']);
  });
  it('rótulo com acordes vira comentário + acordes', () => {
    expect(fixPlainChordLines(['[Intro] C7M  G7(4)', '[Refrão]'])).toEqual(['{c: Intro}', '[C7M] [G7(4)]', '{c: Refrão}']);
  });
  it('tom provável ignora rótulos', () => {
    expect(guessKey('[Intro] Em  C\nG   D\nLetra')).toBe('Em');
  });
  it('não mexe em ChordPro, diretivas e tablatura', () => {
    const src = ['[G]Já ok', '{c: Intro}', '{start_of_tab}', 'A  D', '{end_of_tab}'];
    expect(fixPlainChordLines(src)).toEqual(src);
  });
  it('acordes de texto aparecem no parser (e portanto transpõem)', () => {
    const p = parseChordPro('Am      F\nUma linha qualquer');
    const line = p.sections[0].lines[0];
    expect(line.kind === 'lyrics' && line.segments.map((s) => s.chord).filter(Boolean)).toEqual(['Am', 'F']);
  });
});

describe('conversão estilo Cifra Club', () => {
  it('usa o tom da forma quando há capotraste', () => {
    const r = convertChordsOverLyrics('Tom: E (forma dos acordes no tom de D)\nCapotraste na 2ª casa\n\nD     G\nLetra de teste');
    expect(r.key).toBe('D');
    expect(r.capo).toBe(2);
    expect(r.chordpro).not.toMatch(/Capotraste/);
  });
  it('ignora "Parte 1 de 2"', () => {
    const r = convertChordsOverLyrics('G    D\nLetra\n\nParte 1 de 2\n\nC   G\nOutra');
    expect(r.chordpro).not.toMatch(/Parte 1/);
  });
});

describe('tom provável e simplificar', () => {
  it('adivinha o tom pelo primeiro acorde', () => {
    expect(guessKey('{c: Intro}\n[Am7]la [G]la')).toBe('Am');
    expect(guessKey('C7M    G\nLetra')).toBe('C');
    expect(guessKey('sem acordes')).toBeUndefined();
  });
  it('simplifica para a tríade', () => {
    expect(simplifyChord('C7M(9)')).toBe('C');
    expect(simplifyChord('Am7(11)')).toBe('Am');
    expect(simplifyChord('D/F#')).toBe('D');
    expect(simplifyChord('Bm7(b5)')).toBe('Bº');
    expect(simplifyChordText('(G7(4)  C9)')).toBe('(G  C)');
  });
  it('acordes do Cifra Club transpõem', () => {
    expect(transposeChordText('C7M', 2, 'sharp')).toBe('D7M');
    expect(transposeChordText('Bm7(b5)', 2, 'sharp')).toBe('C#m7(b5)');
    expect(transposeChordText('D7/F#', 2, 'sharp')).toBe('E7/G#');
  });
});

describe('texto copiado do Cifra Club (caracteres invisíveis)', () => {
  const ZW = '​';
  const copied = [
    ZW + '[Intro] C7M  Am7  Bm7  Em',
    ZW + '        C  Am7',
    '',
    '[Primeira Parte]',
    '',
    ZW + 'Em          C',
    ZW + 'Uma linha de teste',
  ].join('\n');

  it('é reconhecido e convertido', () => {
    expect(looksLikeChordsOverLyrics(copied)).toBe(true);
    const r = convertChordsOverLyrics(copied);
    expect(r.chordpro).toContain('[C7M] [Am7] [Bm7] [Em]');
    expect(r.chordpro).toContain('[Em]Uma linha de[C] teste');
    expect(r.chordpro).not.toContain(ZW);
  });

  it('cifra já salva como texto passa a ter acordes (transpõem)', () => {
    const p = parseChordPro(copied);
    const chords = p.sections.flatMap((s) =>
      s.lines.flatMap((l) => (l.kind === 'lyrics' ? l.segments.map((g) => g.chord).filter(Boolean) : [])),
    );
    expect(chords).toEqual(['C7M', 'Am7', 'Bm7', 'Em', 'C', 'Am7', 'Em', 'C']);
  });

  it('tablatura salva como texto vira bloco de tab, e o acorde de cima não gruda nela', () => {
    expect(fixPlainChordLines(['   C7M', 'E|---12---| ', 'B|-12-----| ', '', 'G   D', 'Letra'])).toEqual([
      '[C7M]',
      '{start_of_tab}',
      'E|---12---| ',
      'B|-12-----| ',
      '{end_of_tab}',
      '',
      '[G]Letr[D]a',
    ]);
  });

  it('espaço inquebrável também funciona', () => {
    expect(fixPlainChordLines(['G   D'.replace(/ /g, ' ')])).toEqual(['[G] [D]']);
    expect(parseChordPro('G  D\nLetra').sections[0].lines[0].kind).toBe('lyrics');
  });
});
