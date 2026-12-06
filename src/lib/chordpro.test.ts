import { describe, expect, it } from 'vitest';
import { chordsUsed, isEmptyChordPro, parseChordPro, parseLyricsLine } from './chordpro';
import { CHORDPRO_TEMPLATE } from '../db/seed';

describe('parseLyricsLine', () => {
  it('separa acordes e sílabas', () => {
    const l = parseLyricsLine('[G]Letra com [D]acorde');
    expect(l.kind).toBe('lyrics');
    if (l.kind !== 'lyrics') return;
    expect(l.segments).toEqual([
      { chord: 'G', text: 'Letra com ' },
      { chord: 'D', text: 'acorde' },
    ]);
    expect(l.hasChords).toBe(true);
    expect(l.chordsOnly).toBe(false);
  });
  it('mantém texto antes do primeiro acorde', () => {
    const l = parseLyricsLine('Eu [Am]vou');
    if (l.kind !== 'lyrics') throw new Error();
    expect(l.segments).toEqual([{ chord: undefined, text: 'Eu ' }, { chord: 'Am', text: 'vou' }]);
  });
  it('acorde no meio da palavra', () => {
    const l = parseLyricsLine('Sau[C]dade');
    if (l.kind !== 'lyrics') throw new Error();
    expect(l.segments).toEqual([{ chord: undefined, text: 'Sau' }, { chord: 'C', text: 'dade' }]);
  });
  it('linha só de acordes', () => {
    const l = parseLyricsLine('[G] [D] [Em] [C]');
    if (l.kind !== 'lyrics') throw new Error();
    expect(l.chordsOnly).toBe(true);
    expect(l.segments.map((s) => s.chord)).toEqual(['G', 'D', 'Em', 'C']);
  });
  it('acordes seguidos sem texto', () => {
    const l = parseLyricsLine('[G][D]Oi');
    if (l.kind !== 'lyrics') throw new Error();
    expect(l.segments).toEqual([{ chord: 'G', text: '' }, { chord: 'D', text: 'Oi' }]);
  });
  it('linha sem acordes', () => {
    const l = parseLyricsLine('Só letra');
    if (l.kind !== 'lyrics') throw new Error();
    expect(l.hasChords).toBe(false);
    expect(l.segments).toEqual([{ chord: undefined, text: 'Só letra' }]);
  });
});

describe('parseChordPro', () => {
  const src = `{title: Minha Música}
{artist: Banda}
{key: G}
# comentário interno
{c: Intro: G D}

[G]Primeira [D]linha
Segunda linha

{start_of_chorus: Refrão final}
[C]Refrão [G]aqui
{end_of_chorus}
{soc}
[Em]Outro
{eoc}
{sov}
Verso
{eov}
{start_of_bridge}
Ponte
{end_of_bridge}
{chorus}
{start_of_tab}
e|---0---|
{c: isto não é diretiva dentro da tab? é sim}
{end_of_tab}
{diretiva_desconhecida: x}`;

  const song = parseChordPro(src);

  it('lê os metadados', () => {
    expect(song.meta).toMatchObject({ title: 'Minha Música', artist: 'Banda', key: 'G' });
  });
  it('ignora comentários com #', () => {
    const texts = JSON.stringify(song);
    expect(texts).not.toContain('comentário interno');
  });
  it('cria seções na ordem certa', () => {
    expect(song.sections.map((s) => s.kind)).toEqual(['plain', 'chorus', 'chorus', 'verse', 'bridge', 'plain', 'tab']);
    expect(song.sections[1].label).toBe('Refrão final');
    expect(song.sections[2].label).toBeUndefined();
  });
  it('comentários {c} e {chorus}', () => {
    expect(song.sections[0].lines[0]).toEqual({ kind: 'comment', text: 'Intro: G D', style: 'italic' });
    expect(song.sections[5].lines[0]).toEqual({ kind: 'comment', text: 'Refrão', style: 'chorus-ref' });
  });
  it('linhas de tab ficam cruas', () => {
    expect(song.sections[6].lines).toEqual([
      { kind: 'tab', text: 'e|---0---|' },
      { kind: 'tab', text: '{c: isto não é diretiva dentro da tab? é sim}' },
    ]);
  });
  it('colapsa linhas vazias', () => {
    const p = parseChordPro('a\n\n\n\nb\n\n');
    expect(p.sections[0].lines.map((l) => l.kind)).toEqual(['lyrics', 'empty', 'lyrics']);
  });
  it('aceita CRLF', () => {
    const p = parseChordPro('{soc}\r\n[G]x\r\n{eoc}\r\n');
    expect(p.sections[0].kind).toBe('chorus');
  });
  it('lista os acordes usados', () => {
    expect(chordsUsed(song)).toEqual(['G', 'D', 'C', 'Em']);
  });
});

describe('isEmptyChordPro', () => {
  it('o modelo vazio conta como vazio', () => {
    expect(isEmptyChordPro(CHORDPRO_TEMPLATE)).toBe(true);
    expect(isEmptyChordPro('')).toBe(true);
    expect(isEmptyChordPro('[G]oi')).toBe(false);
  });
});
