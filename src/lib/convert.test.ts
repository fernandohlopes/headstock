import { describe, expect, it } from 'vitest';
import { chordsOnlyLine, convertChordsOverLyrics, looksLikeChordsOverLyrics, mergeChordLine } from './convert';

describe('mergeChordLine', () => {
  it('coloca cada acorde na coluna certa', () => {
    expect(mergeChordLine('G' + ' '.repeat(9) + 'D', 'Letra com acorde')).toBe('[G]Letra com [D]acorde');
  });
  it('acorde no meio da palavra', () => {
    expect(mergeChordLine('   C', 'Saudade')).toBe('Sau[C]dade');
  });
  it('acorde depois do fim da letra', () => {
    expect(mergeChordLine('G        D', 'Oi')).toBe('[G]Oi       [D]');
  });
  it('acordes com baixo e extensões', () => {
    expect(mergeChordLine('D/F#  Am7(b5)', 'Vem    comigo')).toBe('[D/F#]Vem   [Am7(b5)] comigo');
  });
});

describe('chordsOnlyLine', () => {
  it('converte linha só de acordes', () => {
    expect(chordsOnlyLine('G   D   Em  C')).toBe('[G] [D] [Em] [C]');
    expect(chordsOnlyLine('| G | D |  (x2)')).toBe('[G] [D] (x2)');
  });
});

describe('looksLikeChordsOverLyrics', () => {
  it('detecta o formato do Cifra Club', () => {
    expect(looksLikeChordsOverLyrics('G       D\nUma letra qualquer\n')).toBe(true);
  });
  it('não detecta ChordPro nem texto puro', () => {
    expect(looksLikeChordsOverLyrics('[G]Uma [D]letra')).toBe(false);
    expect(looksLikeChordsOverLyrics('Só uma letra\nsem acordes')).toBe(false);
  });
});

describe('convertChordsOverLyrics', () => {
  const input = [
    'Tom: G',
    '',
    '[Intro] G  D  Em  C',
    '',
    '[Primeira Parte]',
    '',
    'G' + ' '.repeat(14) + 'D',
    'Quando a noite chegar',
    '    Em' + ' '.repeat(11) + 'C',
    'Vou cantar pra você',
    '',
    '',
    '[Refrão]',
    'C     G',
    'Lá lá lá',
    'D',
    '',
    '[Solo]',
    'e|-------0---|',
    'B|---1-------|',
    '',
    'Final sem acorde',
  ].join('\n');

  const { chordpro, key } = convertChordsOverLyrics(input);
  const lines = chordpro.split('\n');

  it('detecta o tom', () => {
    expect(key).toBe('G');
    expect(lines[0]).toBe('{key: G}');
  });
  it('converte rótulos em comentários e acordes da introdução', () => {
    expect(lines).toContain('{c: Intro}');
    expect(lines).toContain('[G] [D] [Em] [C]');
    expect(lines).toContain('{c: Primeira Parte}');
  });
  it('rótulo de refrão vira bloco de refrão, fechado antes do próximo rótulo', () => {
    const a = lines.indexOf('{start_of_chorus: Refrão}');
    const b = lines.indexOf('{end_of_chorus}');
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(lines[b - 1]).toBe('[D]');
    expect(lines.indexOf('{c: Solo}')).toBeGreaterThan(b);
  });
  it('mescla acordes na letra', () => {
    expect(lines).toContain('[G]Quando a noite [D]chegar');
    expect(lines).toContain('Vou [Em]cantar pra vo[C]cê');
    expect(lines).toContain('[C]Lá lá [G]lá');
  });
  it('linha de acorde sem letra embaixo vira linha só de acordes', () => {
    expect(lines).toContain('[D]');
  });
  it('agrupa tablatura', () => {
    const i = lines.indexOf('{start_of_tab}');
    expect(i).toBeGreaterThan(0);
    expect(lines.slice(i, i + 4)).toEqual(['{start_of_tab}', 'e|-------0---|', 'B|---1-------|', '{end_of_tab}']);
  });
  it('mantém letra sem acordes e não duplica linhas vazias', () => {
    expect(lines[lines.length - 1]).toBe('Final sem acorde');
    expect(chordpro).not.toMatch(/\n\n\n/);
  });
  it('não confunde letra que começa com palavra parecida com acorde', () => {
    const r = convertChordsOverLyrics('A' + ' '.repeat(6) + 'E\nA vida é bela\nE eu sigo');
    expect(r.chordpro).toBe('[A]A vida [E]é bela\nE eu sigo');
  });
});
