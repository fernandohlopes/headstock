/**
 * Parser ChordPro simplificado.
 * Suporta: [Acorde]letra, {title}, {subtitle}, {artist}, {key}, {capo}, {tempo},
 * {comment}/{c}, {comment_italic}/{ci}, {comment_box}/{cb}, {chorus},
 * {start_of_chorus}/{soc}, {start_of_verse}/{sov}, {start_of_bridge}/{sob},
 * {start_of_tab}/{sot} e os respectivos {end_of_...}. Linhas iniciadas por # são ignoradas.
 */
import { chordsOnlyLine, cleanPastedText, isChordLine, isTabLine, mergeChordLine } from './convert';
import { isChordToken, parseChord } from './chords';

export interface Segment {
  chord?: string;
  text: string;
}

export type Line =
  | { kind: 'lyrics'; segments: Segment[]; hasChords: boolean; chordsOnly: boolean }
  | { kind: 'comment'; text: string; style: 'italic' | 'box' | 'chorus-ref' }
  | { kind: 'tab'; text: string }
  | { kind: 'empty' };

export type SectionKind = 'plain' | 'verse' | 'chorus' | 'bridge' | 'tab';

export interface Section {
  kind: SectionKind;
  label?: string;
  lines: Line[];
}

export interface ParsedSong {
  meta: Record<string, string>; // title, artist, key, capo, tempo...
  sections: Section[];
}

const DIRECTIVE_RE = /^\{\s*([a-zA-Z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/;

const ALIASES: Record<string, string> = {
  t: 'title',
  st: 'subtitle',
  c: 'comment',
  ci: 'comment_italic',
  cb: 'comment_box',
  soc: 'start_of_chorus',
  eoc: 'end_of_chorus',
  sov: 'start_of_verse',
  eov: 'end_of_verse',
  sob: 'start_of_bridge',
  eob: 'end_of_bridge',
  sot: 'start_of_tab',
  eot: 'end_of_tab',
};

const META_KEYS = new Set(['title', 'subtitle', 'artist', 'key', 'capo', 'tempo', 'time', 'duration', 'album', 'composer']);

export function parseLyricsLine(line: string): Line {
  const segments: Segment[] = [];
  const re = /\[([^\]]*)\]/g;
  let last = 0;
  let pendingChord: string | undefined;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const text = line.slice(last, m.index);
    if (pendingChord !== undefined || text) segments.push({ chord: pendingChord, text });
    pendingChord = m[1].trim();
    last = m.index + m[0].length;
  }
  const rest = line.slice(last);
  if (pendingChord !== undefined || rest) segments.push({ chord: pendingChord, text: rest });
  const hasChords = segments.some((s) => s.chord);
  const chordsOnly = hasChords && segments.every((s) => !s.text.trim());
  return { kind: 'lyrics', segments, hasChords, chordsOnly };
}

export function parseChordPro(source: string): ParsedSong {
  const meta: Record<string, string> = {};
  const sections: Section[] = [];
  let current: Section = { kind: 'plain', lines: [] };
  sections.push(current);

  const open = (kind: SectionKind, label?: string) => {
    current = { kind, label: label || undefined, lines: [] };
    sections.push(current);
  };
  const close = () => {
    current = { kind: 'plain', lines: [] };
    sections.push(current);
  };

  const rawLines = cleanPastedText(source).replace(/\r\n?/g, '\n').split('\n');
  const lines = fixPlainChordLines(rawLines);
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    const d = line.trim().match(DIRECTIVE_RE);

    if (current.kind === 'tab') {
      if (d && (ALIASES[d[1].toLowerCase()] ?? d[1].toLowerCase()) === 'end_of_tab') close();
      else current.lines.push({ kind: 'tab', text: raw.replace(/\s+$/, '') });
      continue;
    }

    if (line.trimStart().startsWith('#')) continue;

    if (d) {
      const name = ALIASES[d[1].toLowerCase()] ?? d[1].toLowerCase();
      const value = (d[2] ?? '').trim();
      if (META_KEYS.has(name)) {
        meta[name] = value;
      } else if (name === 'comment' || name === 'comment_italic' || name === 'highlight') {
        current.lines.push({ kind: 'comment', text: value, style: 'italic' });
      } else if (name === 'comment_box') {
        current.lines.push({ kind: 'comment', text: value, style: 'box' });
      } else if (name === 'chorus') {
        current.lines.push({ kind: 'comment', text: value || 'Refrão', style: 'chorus-ref' });
      } else if (name.startsWith('start_of_')) {
        const kind = name.slice(9);
        open(kind === 'chorus' || kind === 'verse' || kind === 'bridge' || kind === 'tab' ? kind : 'plain', value);
      } else if (name.startsWith('end_of_')) {
        close();
      }
      // diretivas desconhecidas são ignoradas
      continue;
    }

    if (!line.trim()) {
      current.lines.push({ kind: 'empty' });
      continue;
    }
    current.lines.push(parseLyricsLine(line));
  }

  // limpa seções vazias e linhas vazias nas pontas
  const cleaned = sections
    .map((s) => ({ ...s, lines: trimEmpty(s.lines) }))
    .filter((s) => s.lines.length > 0 || s.label);
  return { meta, sections: cleaned };
}

const isTabStart = (l: string) => /^\{\s*(start_of_tab|sot)\b/i.test(l.trim());
const isTabEnd = (l: string) => /^\{\s*(end_of_tab|eot)\b/i.test(l.trim());
const isPlainText = (l: string) =>
  !!l.trim() && !l.includes('[') && !l.trim().startsWith('{') && !l.trim().startsWith('#');

/**
 * Linhas de acordes que ficaram como texto (ex.: cifra colada sem converter) viram
 * acordes de verdade, para transpor junto com o resto:
 *   "G      D"  + "Letra aqui"  ->  "[G]Letra a[D]qui"
 */
export function fixPlainChordLines(lines: string[]): string[] {
  const out: string[] = [];
  let inTab = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (inTab) {
      if (isTabEnd(line)) inTab = false;
      out.push(line);
      continue;
    }
    if (isTabStart(line)) {
      inTab = true;
      out.push(line);
      continue;
    }
    // "[Intro] C7M  G7(4)" ou "[Refrão]": rótulo de seção (não é acorde)
    const label = line.match(/^\s*\[([^\]]+)\]\s*(.*)$/);
    if (label && !isChordToken(label[1]) && (!label[2].trim() || isChordLine(label[2]))) {
      out.push(`{c: ${label[1].trim()}}`);
      if (label[2].trim()) out.push(chordsOnlyLine(label[2]));
      continue;
    }
    // tablatura colada como texto: agrupa num bloco de tab (fonte fixa)
    if (isPlainText(line) && isTabLine(line)) {
      out.push('{start_of_tab}');
      while (i < lines.length && isPlainText(lines[i]) && isTabLine(lines[i])) out.push(lines[i++]);
      out.push('{end_of_tab}');
      i--;
      continue;
    }
    const expanded = line.replace(/\t/g, '    ');
    if (isPlainText(line) && isChordLine(expanded)) {
      const next = lines[i + 1];
      if (next !== undefined && isPlainText(next) && !isChordLine(next) && !isTabLine(next)) {
        out.push(mergeChordLine(expanded, next));
        i++;
      } else {
        out.push(chordsOnlyLine(expanded));
      }
      continue;
    }
    out.push(line);
  }
  return out;
}

/** Tom provável pela primeira nota da cifra (quando a música não tem tom cadastrado). */
export function guessKey(source: string): string | undefined {
  const fixed = fixPlainChordLines(cleanPastedText(source).replace(/\r\n?/g, '\n').split('\n')).join('\n');
  const re = /\[([^\]]+)\]/g;
  let m: RegExpExecArray | null;
  let p: ReturnType<typeof parseChord> = null;
  while (!p && (m = re.exec(fixed))) p = parseChord(m[1].replace(/[()]/g, ' ').trim().split(/\s+/)[0]);
  if (!p) return undefined;
  const minor = /^(m(?!aj|M)|min|-)/.test(p.quality);
  return p.root + (minor ? 'm' : '');
}

function trimEmpty(lines: Line[]): Line[] {
  let a = 0;
  let b = lines.length;
  while (a < b && lines[a].kind === 'empty') a++;
  while (b > a && lines[b - 1].kind === 'empty') b--;
  // colapsa várias linhas vazias seguidas em uma
  const out: Line[] = [];
  for (const l of lines.slice(a, b)) {
    if (l.kind === 'empty' && out[out.length - 1]?.kind === 'empty') continue;
    out.push(l);
  }
  return out;
}

/** Verdadeiro se a cifra só tem o modelo/comentários (nenhuma letra ou acorde). */
export function isEmptyChordPro(source: string): boolean {
  return parseChordPro(source).sections.every((s) => s.lines.length === 0);
}

/** Lista de acordes distintos usados na música (na ordem em que aparecem). */
export function chordsUsed(song: ParsedSong): string[] {
  const seen = new Set<string>();
  for (const s of song.sections)
    for (const l of s.lines)
      if (l.kind === 'lyrics') for (const seg of l.segments) if (seg.chord) seen.add(seg.chord);
  return [...seen];
}
