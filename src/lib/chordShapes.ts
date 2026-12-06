/**
 * Dicionário de acordes para violão/guitarra (afinação padrão).
 * Cordas na ordem: 6ª (Mi grave) -> 1ª (Mi agudo). null = corda abafada, 0 = solta.
 */
import { noteIndex, parseChord } from './chords';

export type Frets = (number | null)[];

export interface Voicing {
  frets: Frets;
  barre?: { fret: number; from: number; to: number }; // índices de corda (0 = 6ª)
}

const OPEN_STRINGS = [4, 9, 2, 7, 11, 4]; // E A D G B E

/* ---------- Qualidades ---------- */

/** Normaliza a "qualidade" do acorde para uma chave do dicionário. */
export function normalizeQuality(q: string): string | null {
  const raw = q.replace(/\s/g, '');
  // casos com parênteses que mudam de sentido
  if (/^\((add)?9\)$|^add9$|^add2$|^9add$/.test(raw)) return 'add9';
  if (/^(m|-|min)\((add)?9\)$|^madd9$/.test(raw)) return 'madd9';
  if (/^7\(9\)$|^7\/9$|^9$/.test(raw)) return '9';
  if (/^m7\(b5\)$|^m7b5$|^ø7?$|^m7-5$|^m7\(5-\)$|^m7\(-5\)$/.test(raw)) return 'm7b5';
  if (/^7\(4\)$|^7sus4?$|^74$|^7\/4$|^7\(sus4\)$/.test(raw)) return '7sus4';
  const s = raw.replace(/[()]/g, '');
  const map: Record<string, string> = {
    '': '', M: '', maj: '',
    m: 'm', min: 'm', mi: 'm', '-': 'm',
    '7': '7', dom7: '7',
    m7: 'm7', min7: 'm7', mi7: 'm7', '-7': 'm7',
    maj7: 'maj7', '7M': 'maj7', M7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', '7+': 'maj7', ma7: 'maj7',
    sus2: 'sus2', '2': 'sus2',
    sus4: 'sus4', sus: 'sus4', '4': 'sus4',
    dim: 'dim', 'º': 'dim', '°': 'dim', o: 'dim',
    dim7: 'dim7', 'º7': 'dim7', '°7': 'dim7', o7: 'dim7',
    aug: 'aug', '+': 'aug', '5+': 'aug', '#5': 'aug', aug5: 'aug',
    '6': '6', m6: 'm6', min6: 'm6',
    '5': '5',
  };
  return s in map ? map[s] : null;
}

/* ---------- Formatos móveis (relativos à casa da fundamental) ---------- */

type Template = (number | null)[];

const E_SHAPES: Record<string, Template> = {
  '': [0, 2, 2, 1, 0, 0],
  m: [0, 2, 2, 0, 0, 0],
  '7': [0, 2, 0, 1, 0, 0],
  m7: [0, 2, 0, 0, 0, 0],
  maj7: [0, null, 1, 1, 0, null],
  sus4: [0, 2, 2, 2, 0, 0],
  '7sus4': [0, 2, 0, 2, 0, 0],
  dim: [0, 1, 2, 0, null, null],
  dim7: [0, null, -1, 0, -1, null],
  m7b5: [0, null, 0, 0, -1, null],
  aug: [0, 3, 2, 1, 1, 0],
  '5': [0, 2, 2, null, null, null],
  m6: [0, null, -1, 0, 0, null],
};

const A_SHAPES: Record<string, Template> = {
  '': [null, 0, 2, 2, 2, 0],
  m: [null, 0, 2, 2, 1, 0],
  '7': [null, 0, 2, 0, 2, 0],
  m7: [null, 0, 2, 0, 1, 0],
  maj7: [null, 0, 2, 1, 2, 0],
  sus4: [null, 0, 2, 2, 3, 0],
  sus2: [null, 0, 2, 2, 0, 0],
  '7sus4': [null, 0, 2, 0, 3, 0],
  add9: [null, 0, 2, 4, 2, 0],
  madd9: [null, 0, 2, 4, 1, 0],
  dim: [null, 0, 1, 2, 1, null],
  dim7: [null, 0, 1, 2, 1, 2],
  m7b5: [null, 0, 1, 0, 1, null],
  aug: [null, 0, 3, 2, 2, 1],
  '6': [null, 0, 2, 2, 2, 2],
  m6: [null, 0, 2, 2, 1, 2],
  '9': [null, 0, -1, 0, 0, 0],
  '5': [null, 0, 2, 2, null, null],
};

/* ---------- Acordes abertos mais comuns ---------- */

const OPEN: Record<string, Frets> = {
  'C|': [null, 3, 2, 0, 1, 0],
  'C|7': [null, 3, 2, 3, 1, 0],
  'C|maj7': [null, 3, 2, 0, 0, 0],
  'C|add9': [null, 3, 2, 0, 3, 0],
  'C|sus4': [null, 3, 3, 0, 1, 1],
  'C|6': [null, 3, 2, 2, 1, 0],
  'C|9': [null, 3, 2, 3, 3, 3],
  'D|': [null, null, 0, 2, 3, 2],
  'D|m': [null, null, 0, 2, 3, 1],
  'D|7': [null, null, 0, 2, 1, 2],
  'D|m7': [null, null, 0, 2, 1, 1],
  'D|maj7': [null, null, 0, 2, 2, 2],
  'D|sus4': [null, null, 0, 2, 3, 3],
  'D|sus2': [null, null, 0, 2, 3, 0],
  'D|add9': [null, 5, 4, 2, 3, 0],
  'D|6': [null, null, 0, 2, 0, 2],
  'D|7sus4': [null, null, 0, 2, 1, 3],
  'D|5': [null, null, 0, 2, 3, null],
  'E|add9': [0, 2, 4, 1, 0, 0],
  'E|6': [0, 2, 2, 1, 2, 0],
  'E|9': [0, 2, 0, 1, 0, 2],
  'E|maj7': [0, 2, 1, 1, 0, 0],
  'E|sus2': [0, 2, 4, 4, 0, 0],
  'E|madd9': [0, 2, 4, 0, 0, 0],
  'F|maj7': [null, null, 3, 2, 1, 0],
  'G|': [3, 2, 0, 0, 0, 3],
  'G|7': [3, 2, 0, 0, 0, 1],
  'G|maj7': [3, 2, 0, 0, 0, 2],
  'G|6': [3, 2, 0, 0, 0, 0],
  'G|add9': [3, 0, 0, 2, 0, 3],
  'G|sus4': [3, 3, 0, 0, 1, 3],
  'G|sus2': [3, 0, 0, 0, 3, 3],
  'G|5': [3, 5, 5, null, null, null],
  'A|add9': [null, 0, 2, 4, 2, 0],
  'B|7': [null, 2, 1, 2, 0, 2],
};

/** Acordes com baixo (inversões) mais comuns, com digitação conhecida. */
const SLASH: Record<string, Frets> = {
  'D|/F#': [2, null, 0, 2, 3, 2],
  'G|/B': [null, 2, 0, 0, 3, 3],
  'C|/E': [0, 3, 2, 0, 1, 0],
  'C|/G': [3, 3, 2, 0, 1, 0],
  'C|/B': [null, 2, 2, 0, 1, 0],
  'C|/D': [null, null, 0, 0, 1, 0],
  'A|/C#': [null, 4, 2, 2, 2, 0],
  'A|/E': [0, 0, 2, 2, 2, 0],
  'A|/G': [3, 0, 2, 2, 2, 0],
  'G|/F#': [2, null, 0, 0, 0, 3],
  'G|/D': [null, null, 0, 0, 0, 3],
  'Am|/G': [3, 0, 2, 2, 1, 0],
  'Am|/C': [null, 3, 2, 2, 1, 0],
  'Am|/F#': [2, 0, 2, 2, 1, 0],
  'D|/A': [null, 0, 0, 2, 3, 2],
  'D|/C': [null, 3, 0, 2, 3, 2],
  'D|/B': [null, 2, 0, 2, 3, 2],
  'F|/C': [null, 3, 3, 2, 1, 1],
  'F|/A': [null, 0, 3, 2, 1, 1],
  'E|/G#': [4, null, 2, 1, 0, 0],
  'E|/B': [null, 2, 2, 1, 0, 0],
  'Em|/D': [null, null, 0, 0, 0, 0],
  'Em|/B': [null, 2, 2, 0, 0, 0],
  'Em|/G': [3, 2, 2, 0, 0, 0],
  'Dm|/C': [null, 3, 0, 2, 3, 1],
  'Dm|/F': [1, null, 0, 2, 3, 1],
  'Bm|/A': [null, 0, 4, 4, 3, 2],
};

function openKey(rootIdx: number, q: string) {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  return `${names[rootIdx]}|${q}`;
}

function fromTemplate(t: Template, rootFret: number, rootString: number): Voicing | null {
  let r = rootFret;
  const hasNeg = t.some((v) => v !== null && v < 0);
  if (r === 0 && hasNeg) r = 12;
  const frets = t.map((v) => (v === null ? null : v + r));
  if (frets.some((f) => f !== null && (f < 0 || f > 17))) return null;
  let barre: Voicing['barre'];
  if (r > 0) {
    // pestana: da corda da fundamental até a última corda tocada na mesma casa
    let last = -1;
    for (let i = rootString; i < 6; i++) if (frets[i] === r) last = i;
    const zeros = t.slice(rootString).filter((v) => v === 0).length;
    if (last > rootString && zeros >= 2) barre = { fret: r, from: rootString, to: last };
  }
  return { frets, barre };
}

function voicingsFor(rootIdx: number, q: string): Voicing[] {
  const out: Voicing[] = [];
  const open = OPEN[openKey(rootIdx, q)];
  if (open) out.push({ frets: open, barre: detectBarre(open) });
  const cands: { v: Voicing; r: number }[] = [];
  const rE = (rootIdx - 4 + 12) % 12;
  const rA = (rootIdx - 9 + 12) % 12;
  if (E_SHAPES[q]) {
    const v = fromTemplate(E_SHAPES[q], rE, 0);
    if (v) cands.push({ v, r: minFret(v.frets) });
  }
  if (A_SHAPES[q]) {
    const v = fromTemplate(A_SHAPES[q], rA, 1);
    if (v) cands.push({ v, r: minFret(v.frets) });
  }
  cands.sort((a, b) => a.r - b.r);
  for (const c of cands) if (!out.some((o) => same(o.frets, c.v.frets))) out.push(c.v);
  return out;
}

function minFret(f: Frets) {
  return Math.min(...f.filter((x): x is number => x !== null && x > 0), 99);
}
function same(a: Frets, b: Frets) {
  return a.every((v, i) => v === b[i]);
}
function detectBarre(f: Frets): Voicing['barre'] {
  const fretted = f.filter((x): x is number => x !== null && x > 0);
  if (!fretted.length) return undefined;
  const min = Math.min(...fretted);
  const idx = f.map((x, i) => (x === min ? i : -1)).filter((i) => i >= 0);
  if (idx.length >= 3 && f.slice(idx[0], idx[idx.length - 1] + 1).every((x) => x !== null && x >= min))
    return { fret: min, from: idx[0], to: idx[idx.length - 1] };
  return undefined;
}

function lowestPlayed(f: Frets) {
  return f.findIndex((x) => x !== null);
}
function noteAt(stringIdx: number, fret: number) {
  return (OPEN_STRINGS[stringIdx] + fret) % 12;
}

function withBass(v: Voicing, bassIdx: number): Voicing | null {
  const low = lowestPlayed(v.frets);
  if (low >= 0 && noteAt(low, v.frets[low]!) === bassIdx) return v;
  // tenta o baixo na 6ª corda e depois na 5ª (abafando a 6ª)
  for (const s of [0, 1]) {
    const base = (bassIdx - OPEN_STRINGS[s] + 12) % 12;
    for (const f of [base, base + 12]) {
      if (f > 15) continue;
      const frets = v.frets.slice();
      frets[s] = f;
      if (s === 1) frets[0] = null;
      // abafa as cordas que ficaram fora do alcance da mão (máx. 4 casas)
      let ok = false;
      for (let guard = 0; guard < 3; guard++) {
        const fr = frets.map((x, i) => ({ x, i })).filter((o): o is { x: number; i: number } => o.x !== null && o.x > 0);
        const xs = fr.map((o) => o.x);
        if (!xs.length || Math.max(...xs) - Math.min(...xs) <= 3) {
          ok = true;
          break;
        }
        const others = fr.filter((o) => o.i !== s);
        if (!others.length) break;
        const far = others.reduce((a, o) => (Math.abs(o.x - f) > Math.abs(a.x - f) || (Math.abs(o.x - f) === Math.abs(a.x - f) && o.i > a.i) ? o : a));
        frets[far.i] = null;
      }
      if (!ok || frets.filter((x) => x !== null).length < 3) continue;
      return { frets, barre: detectBarre(frets) };
    }
  }
  return null;
}

export interface ChordLookup {
  name: string;
  voicings: Voicing[];
}

/** Procura digitações para um acorde. Lista vazia = não encontrado. */
export function lookupChord(chordText: string): ChordLookup {
  const name = chordText.trim().replace(/^\((.*)\)$/, '$1');
  const p = parseChord(name);
  if (!p) return { name, voicings: [] };
  const q = normalizeQuality(p.quality);
  if (q === null) return { name, voicings: [] };
  const rootIdx = noteIndex(p.root);
  let voicings = voicingsFor(rootIdx, q);
  if (p.bass) {
    const bassIdx = noteIndex(p.bass);
    const out: Voicing[] = [];
    const known = SLASH[`${openKey(rootIdx, q).split('|')[0]}${q}|/${openKey(bassIdx, '').split('|')[0]}`];
    if (known) out.push({ frets: known, barre: detectBarre(known) });
    for (const v of voicings) {
      const b = withBass(v, bassIdx);
      if (b && !out.some((o) => same(o.frets, b.frets))) out.push(b);
    }
    voicings = out;
  }
  return { name, voicings };
}

/** Notas tocadas (índices 0..11) — usado nos testes. */
export function voicingNotes(v: Voicing): number[] {
  return v.frets.map((f, i) => (f === null ? -1 : noteAt(i, f))).filter((n) => n >= 0);
}
