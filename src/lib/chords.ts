/**
 * Acordes: leitura, transposição e preferência sustenido/bemol.
 */

export type Accidental = 'sharp' | 'flat';

const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const NATURAL: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Índice cromático (0 = C) de uma nota como "C#", "Bb", "E". Retorna -1 se inválida. */
export function noteIndex(note: string): number {
  const m = note.trim().match(/^([A-G])([#b♯♭]*)$/);
  if (!m) return -1;
  let i = NATURAL[m[1]];
  for (const ch of m[2]) i += ch === '#' || ch === '♯' ? 1 : -1;
  return ((i % 12) + 12) % 12;
}

export function noteName(index: number, acc: Accidental): string {
  const i = ((index % 12) + 12) % 12;
  return (acc === 'flat' ? FLATS : SHARPS)[i];
}

export interface ParsedChord {
  root: string;
  quality: string; // tudo entre a fundamental e o baixo: "m7(b5)", "sus4", "7M", "6/9"...
  bass?: string;
}

const CHORD_RE = /^([A-G])([#b♯♭]?)(.*?)(?:\/([A-G][#b♯♭]?))?$/;
// caracteres permitidos na "qualidade" do acorde
const QUALITY_RE = /^[a-zA-Z0-9#b♯♭+\-()º°øΔ/,.*']*$/;

export function parseChord(chord: string): ParsedChord | null {
  const m = chord.trim().match(CHORD_RE);
  if (!m) return null;
  const quality = m[3] ?? '';
  if (!QUALITY_RE.test(quality)) return null;
  // evita confundir palavras com acordes ("Bom", "Amor" etc.)
  const lead = quality.match(/^[a-zA-Z]+/)?.[0];
  if (lead && !/^(m|M|maj|min|mi|dim|aug|sus|add|madd|msus|mmaj|mM|alt|o)$/.test(lead)) return null;
  return { root: m[1] + (m[2] ?? '').replace('♯', '#').replace('♭', 'b'), quality, bass: m[4] };
}

export function transposeNote(note: string, semis: number, acc: Accidental): string {
  const i = noteIndex(note);
  if (i < 0) return note;
  return noteName(i + semis, acc);
}

/** Transpõe um acorde. Se não for reconhecido, devolve o texto original. */
export function transposeChord(chord: string, semis: number, acc: Accidental): string {
  const p = parseChord(chord);
  if (!p) return chord;
  const root = transposeNote(p.root, semis, acc);
  const bass = p.bass ? '/' + transposeNote(p.bass, semis, acc) : '';
  return root + p.quality + bass;
}

/**
 * Transpõe o conteúdo de um colchete ChordPro, que pode ter mais de um acorde
 * ou acorde entre parênteses: "G", "(D/F#)", "C  G", "Am7(b5)", "N.C.".
 */
export function transposeChordText(text: string, semis: number, acc: Accidental): string {
  return text.replace(/[^\s|]+/g, (tok) => {
    const m = tok.match(/^(\(?)(.*?)(\)?)$/)!;
    const open = m[1];
    let core = m[2];
    let close = m[3];
    // o ")" final pertence ao acorde, ex: "Am7(b5)"
    if (close && count(core, '(') > count(core, ')')) {
      core += ')';
      close = '';
    }
    return open + transposeChord(core, semis, acc) + close;
  });
}

function count(s: string, ch: string) {
  return s.split(ch).length - 1;
}

/**
 * Função que converte cada acorde escrito na cifra para o que deve ser exibido.
 * No modo automático sem transposição, mantém a grafia original.
 */
export function chordMapper(info: TransposeInfo, pref: 'auto' | Accidental): (c: string) => string {
  if (info.semis % 12 === 0 && pref === 'auto') return (c) => c;
  return (c) => transposeChordText(c, info.semis, info.acc);
}

/**
 * Cifra simplificada (como no "simplificar" dos sites): só a tríade.
 * "C7M(9)" -> "C", "Am7(11)" -> "Am", "D/F#" -> "D", "Bm7(b5)" -> "Bº".
 */
export function simplifyChord(chord: string): string {
  const p = parseChord(chord);
  if (!p) return chord;
  const q = p.quality;
  if (/^(dim|º|°|o)|m7\(?b5|ø/.test(q)) return p.root + 'º';
  if (/^(m(?!aj|M)|min|-)/.test(q)) return p.root + 'm';
  return p.root;
}

/** Aplica simplifyChord em cada acorde do conteúdo de um colchete. */
export function simplifyChordText(text: string): string {
  return text.replace(/\S+/g, (tok) => {
    let pre = '';
    let post = '';
    let core = tok;
    const count = (c: string) => core.split(c).length - 1;
    if (core.startsWith('(') && count('(') > count(')')) [pre, core] = ['(', core.slice(1)];
    if (core.endsWith(')') && count(')') > count('(')) [post, core] = [')', core.slice(0, -1)];
    return parseChord(core) ? pre + simplifyChord(core) + post : tok;
  });
}

/* ---------- Tons ---------- */

const FLAT_MAJOR = new Set([5, 10, 3, 8, 1]); // F Bb Eb Ab Db
const FLAT_MINOR = new Set([2, 7, 0, 5, 10, 3]); // Dm Gm Cm Fm Bbm Ebm

export function isMinorKey(key: string) {
  const p = parseChord(key);
  return !!p && /^(m(?!aj)|min|-)/.test(p.quality);
}

/** Tons que normalmente se escrevem com bemóis. */
export function keyPrefersFlats(key?: string): boolean {
  if (!key) return false;
  const p = parseChord(key);
  if (!p) return false;
  const i = noteIndex(p.root);
  return isMinorKey(key) ? FLAT_MINOR.has(i) : FLAT_MAJOR.has(i);
}

/** Semitons para ir de um tom ao outro (0..11). Retorna 0 se algum for inválido. */
export function semitonesBetween(from?: string, to?: string): number {
  if (!from || !to) return 0;
  const a = parseChord(from);
  const b = parseChord(to);
  if (!a || !b) return 0;
  return (((noteIndex(b.root) - noteIndex(a.root)) % 12) + 12) % 12;
}

export function resolveAccidental(pref: 'auto' | Accidental, targetKey?: string): Accidental {
  if (pref !== 'auto') return pref;
  return keyPrefersFlats(targetKey) ? 'flat' : 'sharp';
}

/** Normaliza o deslocamento para o intervalo -5..+6 (para exibir "+2", "-3"...). */
export function normalizeSemis(n: number): number {
  const m = ((n % 12) + 12) % 12;
  return m > 6 ? m - 12 : m;
}

export interface TransposeInfo {
  semis: number; // total a aplicar nos acordes escritos na cifra
  displayKey?: string; // tom exibido
  acc: Accidental;
}

/**
 * Calcula a transposição de uma música: a cifra está escrita no tom original;
 * o tom da banda define a transposição-base; `extra` é o ajuste salvo no aparelho.
 */
export function computeTranspose(
  song: { originalKey?: string; bandKey?: string },
  extra: number,
  pref: 'auto' | Accidental,
): TransposeInfo {
  const base = song.originalKey && song.bandKey ? semitonesBetween(song.originalKey, song.bandKey) : 0;
  const semis = base + extra;
  const refKey = song.bandKey || song.originalKey;
  const acc = resolveAccidental(pref, refKey ? transposeChord(refKey, extra, 'sharp') : undefined);
  let displayKey = refKey;
  if (refKey && (extra % 12 !== 0 || pref !== 'auto')) displayKey = transposeChord(refKey, extra, acc);
  return { semis, displayKey, acc };
}

export const ALL_KEYS = [
  'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B',
  'Cm', 'C#m', 'Dm', 'D#m', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'A#m', 'Bbm', 'Bm',
];

/* ---------- Detecção (para o conversor de colagem) ---------- */

const STRICT_CHORD_RE =
  /^[A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|º|°|ø|\+|-|[0-9]|\(|\)|#|b|\/(?=[0-9]))*(?:\/[A-G][#b]?)?$/;

/** Verdadeiro se o token parece um acorde (ex: "G", "D/F#", "Am7(b5)", "(E7)", "C7M"). */
export function isChordToken(tok: string): boolean {
  let t = tok.trim();
  if (!t) return false;
  // remove parênteses externos e marcações comuns
  t = t.replace(/^\((.*)\)$/, '$1').replace(/\*+$/, '');
  if (t.startsWith('(') && !t.includes(')')) t = t.slice(1);
  if (t.endsWith(')') && !t.includes('(')) t = t.slice(0, -1);
  return STRICT_CHORD_RE.test(t);
}
