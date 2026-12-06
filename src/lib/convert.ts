/**
 * Conversor do formato "acordes na linha de cima da letra" (Cifra Club etc.) para ChordPro.
 *
 *   G          D
 *   Letra com acorde      ->   [G]Letra com [D]acorde
 */
import { isChordToken } from './chords';

/**
 * Remove caracteres invisíveis que os sites colocam no texto copiado
 * (o Cifra Club põe um "espaço de largura zero" no início de cada linha)
 * e troca o espaço inquebrável por espaço comum.
 */
export function cleanPastedText(text: string): string {
  return text.replace(/[​-‍⁠﻿­]/g, '').replace(/[   ]/g, ' ');
}

type Kind = 'empty' | 'chords' | 'lyrics' | 'label' | 'tab' | 'key' | 'capo' | 'skip' | 'directive';

interface Classified {
  kind: Kind;
  text: string;
  label?: string; // para 'label'
  rest?: string; // texto após o rótulo, ex: "[Intro] G D"
  key?: string;
  capo?: number;
}

// tokens que podem aparecer numa linha de acordes sem serem acordes
const FILLER_RE = /^(\||\|\||-+|\/|%|\.{2,}|x\d+|\(x\d+\)|\d+x|\(\d+x\))$/i;
const REPEAT_RE = /^(x\d+|\(x\d+\)|\d+x|\(\d+x\))$/i;
const TAB_RE = /^\s*[A-Ga-g][#b]?\s*\|.*[-–]/;
const LABEL_RE = /^\s*\[([^\]]+)\]\s*(.*)$/;
const CHORUS_LABEL_RE = /^(refr(a|ã)o|chorus|coro)(\s|$|\d|:)/i;
// "Tom: G", "Tom: E (forma dos acordes no tom de D)"
const KEY_RE = /^\s*tom\s*:\s*([A-G][#b]?m?)(?![#\w])(.*)$/i;
const SHAPE_KEY_RE = /forma\s+dos\s+acordes\s+no\s+tom\s+de\s+([A-G][#b]?m?)(?![#\w])/i;
// "Capotraste na 2ª casa", "Capo: 3"
const CAPO_RE = /^\s*capo(?:traste)?\s*(?:na|no|:)?\s*(\d{1,2})/i;
// "Parte 1 de 3" (paginação do site)
const PART_RE = /^\s*parte\s+\d+\s+de\s+\d+\s*$/i;

/** Linha de tablatura: "E|---3---" */
export function isTabLine(line: string): boolean {
  return TAB_RE.test(line);
}

export function isChordLine(line: string): boolean {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return false;
  let chords = 0;
  for (const t of tokens) {
    if (isChordToken(t)) chords++;
    else if (!FILLER_RE.test(t)) return false;
  }
  return chords > 0;
}

function classify(raw: string): Classified {
  const text = raw.replace(/\t/g, '    ').replace(/\s+$/, '');
  if (!text.trim()) return { kind: 'empty', text: '' };
  if (/^\s*\{.*\}\s*$/.test(text)) return { kind: 'directive', text: text.trim() };
  const key = text.match(KEY_RE);
  if (key) {
    const shape = key[2].match(SHAPE_KEY_RE);
    // com capotraste, os acordes estão escritos no tom da "forma"
    return { kind: 'key', text, key: shape ? shape[1] : key[1] };
  }
  const capo = text.match(CAPO_RE);
  if (capo) return { kind: 'capo', text, capo: Number(capo[1]) };
  if (PART_RE.test(text)) return { kind: 'skip', text };
  if (TAB_RE.test(text)) return { kind: 'tab', text };
  const label = text.match(LABEL_RE);
  if (label && !isChordToken(label[1])) return { kind: 'label', text, label: label[1].trim(), rest: label[2] };
  if (isChordLine(text)) return { kind: 'chords', text };
  return { kind: 'lyrics', text };
}

/** Insere os acordes da linha de cima na letra, respeitando a coluna de cada um. */
export function mergeChordLine(chordLine: string, lyric: string): string {
  const found: { pos: number; chord: string }[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(chordLine))) {
    if (isChordToken(m[0])) found.push({ pos: m.index, chord: m[0] });
  }
  let out = lyric;
  for (let i = found.length - 1; i >= 0; i--) {
    const { pos, chord } = found[i];
    if (out.length < pos) out = out.padEnd(pos, ' ');
    out = out.slice(0, pos) + `[${chord}]` + out.slice(pos);
  }
  return out.replace(/\s+$/, '');
}

/** Linha só de acordes -> "[G] [D] [Em]" (mantém marcações de repetição). */
export function chordsOnlyLine(line: string): string {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  const parts: string[] = [];
  for (const t of tokens) {
    if (isChordToken(t)) parts.push(`[${t}]`);
    else if (REPEAT_RE.test(t)) parts.push(t);
  }
  return parts.join(' ');
}

/** Detecta se o texto colado está no formato "acordes em cima da letra". */
export function looksLikeChordsOverLyrics(text: string): boolean {
  text = cleanPastedText(text);
  if (/\[[A-G][^\]]*\]\S/.test(text)) return false; // já parece ChordPro
  const lines = text.replace(/\r\n?/g, '\n').split('\n').map(classify);
  let chordLines = 0;
  for (const l of lines) if (l.kind === 'chords') chordLines++;
  return chordLines >= 1 && lines.some((l) => l.kind === 'lyrics' || l.kind === 'label' || l.kind === 'tab');
}

export interface ConvertResult {
  chordpro: string;
  key?: string; // tom detectado ("Tom: G")
  capo?: number; // casa do capotraste, se informada
}

export function convertChordsOverLyrics(text: string): ConvertResult {
  text = cleanPastedText(text);
  const lines = text.replace(/\r\n?/g, '\n').split('\n').map(classify);
  const out: string[] = [];
  let key: string | undefined;
  let capo: number | undefined;
  let inTab = false;
  let inChorus = false;

  const closeChorus = () => {
    if (!inChorus) return;
    let blanks = 0;
    while (out.length && out[out.length - 1] === '') {
      out.pop();
      blanks++;
    }
    out.push('{end_of_chorus}');
    if (blanks) out.push('');
    inChorus = false;
  };

  const closeTab = () => {
    if (inTab) {
      out.push('{end_of_tab}');
      inTab = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.kind === 'tab') {
      if (!inTab) {
        closeChorus();
        out.push('{start_of_tab}');
        inTab = true;
      }
      out.push(l.text);
      continue;
    }
    closeTab();

    switch (l.kind) {
      case 'empty':
        out.push('');
        break;
      case 'directive':
        out.push(l.text);
        break;
      case 'key':
        key = l.key;
        out.push(`{key: ${l.key}}`);
        break;
      case 'capo':
        capo = l.capo;
        break;
      case 'skip':
        break;
      case 'label': {
        closeChorus();
        if (CHORUS_LABEL_RE.test(l.label!.normalize("NFC"))) {
          out.push(`{start_of_chorus: ${l.label}}`);
          inChorus = true;
        } else {
          out.push(`{c: ${l.label}}`);
        }
        const rest = l.rest?.trim();
        if (rest) {
          if (isChordLine(rest)) out.push(chordsOnlyLine(rest));
          else out.push(rest);
        }
        break;
      }
      case 'chords': {
        const next = lines[i + 1];
        if (next && next.kind === 'lyrics') {
          out.push(mergeChordLine(l.text, next.text));
          i++;
        } else {
          out.push(chordsOnlyLine(l.text));
        }
        break;
      }
      case 'lyrics':
        out.push(l.text);
        break;
    }
  }
  closeTab();
  closeChorus();

  // remove linhas vazias repetidas e nas pontas
  const cleaned: string[] = [];
  for (const line of out) {
    if (line === '' && (cleaned.length === 0 || cleaned[cleaned.length - 1] === '')) continue;
    cleaned.push(line);
  }
  while (cleaned.length && cleaned[cleaned.length - 1] === '') cleaned.pop();
  return { chordpro: cleaned.join('\n'), key, capo };
}
