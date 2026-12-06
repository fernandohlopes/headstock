import { useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { Modal, TopBar, useToast } from '../components/ui';
import { ChordSheet } from '../components/ChordSheet';
import { TapTempo } from '../components/TapTempo';
import { useLibrary } from '../store/library';
import { clearBlocker, goBack, navigate, useNavigationBlocker } from '../lib/router';
import { useMediaQuery } from '../lib/useMediaQuery';
import { ALL_KEYS, chordMapper, computeTranspose } from '../lib/chords';
import { convertChordsOverLyrics, looksLikeChordsOverLyrics } from '../lib/convert';
import { isEmptyChordPro } from '../lib/chordpro';
import { formatDuration, nowISO, parseDuration, uid } from '../lib/util';
import { CHORDPRO_TEMPLATE } from '../db/seed';
import { STATUS_LABEL, type Song, type SongStatus } from '../types';

const TUNINGS = ['Padrão', 'Meio tom abaixo', 'Um tom abaixo', 'Drop D'];

type Tab = 'ficha' | 'cifra' | 'previa';

export function SongEditorPage({ id }: { id?: string }) {
  const lib = useLibrary();
  const toast = useToast();
  const existing = id ? lib.songsById.get(id) : undefined;
  const initial = useMemo<Song>(
    () =>
      existing ?? {
        id: uid('song-'),
        title: '',
        status: 'ensaiando',
        chordpro: CHORDPRO_TEMPLATE,
        updatedAt: nowISO(),
      },
    [],
  );
  const [draft, setDraft] = useState<Song>(initial);
  const [durationText, setDurationText] = useState(initial.durationSec ? formatDuration(initial.durationSec) : '');
  const [tab, setTab] = useState<Tab>(existing ? 'cifra' : 'ficha');
  const [history, setHistory] = useState<string[]>([]);
  const lastPush = useRef(0);
  const [paste, setPaste] = useState<{ text: string; start: number; end: number } | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const wide = useMediaQuery('(min-width: 900px)');

  const dirty =
    JSON.stringify(draft) !== JSON.stringify(initial) ||
    durationText !== (initial.durationSec ? formatDuration(initial.durationSec) : '');
  useNavigationBlocker(dirty, 'Descartar as alterações não salvas?');

  const set = <K extends keyof Song>(k: K, v: Song[K]) => setDraft((d) => ({ ...d, [k]: v }));

  /** Altera a cifra guardando o estado anterior para o "Desfazer". */
  function setChordpro(next: string, forceHistory = false) {
    const now = Date.now();
    if (forceHistory || now - lastPush.current > 800) {
      setHistory((h) => [...h.slice(-49), draft.chordpro]);
    }
    lastPush.current = now;
    set('chordpro', next);
  }

  function undo() {
    if (!history.length) return;
    set('chordpro', history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    lastPush.current = 0;
  }

  function insertText(text: string, start: number, end: number, key?: string) {
    const cur = draft.chordpro;
    const replaceAll = isEmptyChordPro(cur);
    const next = replaceAll ? text : cur.slice(0, start) + text + cur.slice(end);
    setChordpro(next, true);
    if (key && !draft.originalKey) set('originalKey', key);
  }

  function onPaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const text = e.clipboardData.getData('text/plain');
    if (!looksLikeChordsOverLyrics(text)) return;
    e.preventDefault();
    const ta = e.currentTarget;
    setPaste({ text, start: ta.selectionStart, end: ta.selectionEnd });
  }

  function snippet(before: string, after = '') {
    const ta = textRef.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e } = ta;
    const cur = draft.chordpro;
    const next = cur.slice(0, s) + before + cur.slice(s, e) + after + cur.slice(e);
    setChordpro(next, true);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(s + before.length, e + before.length);
    });
  }

  async function save() {
    const title = draft.title.trim();
    if (!title) {
      toast('Informe o título da música.', true);
      setTab('ficha');
      return;
    }
    const dur = parseDuration(durationText);
    if (durationText.trim() && dur === undefined) {
      toast('Duração inválida. Use minutos:segundos, ex: 3:45', true);
      setTab('ficha');
      return;
    }
    const song: Song = {
      ...draft,
      title,
      artist: draft.artist?.trim() || undefined,
      singer: draft.singer?.trim() || undefined,
      tuning: draft.tuning?.trim() || undefined,
      notes: draft.notes?.trim() || undefined,
      originalKey: draft.originalKey?.trim() || undefined,
      bandKey: draft.bandKey?.trim() || undefined,
      durationSec: dur,
    };
    await lib.saveSong(song);
    clearBlocker();
    toast('Música salva');
    navigate(`/musica/${song.id}`, { replace: true });
  }

  async function remove() {
    if (!existing) return;
    if (!window.confirm(`Excluir “${existing.title}” do repertório e de todos os setlists?`)) return;
    clearBlocker();
    await lib.deleteSong(existing.id);
    toast('Música excluída');
    navigate('/repertorio', { replace: true });
  }

  const preview = useMemo(() => {
    const info = computeTranspose(draft, 0, lib.prefs.accidentals);
    return { info, map: chordMapper(info, lib.prefs.accidentals) };
  }, [draft, lib.prefs.accidentals]);

  /* ---------- blocos de UI ---------- */

  const ficha = (
    <section className="card">
      <div className="grid-fields">
        <div className="field full half">
          <label htmlFor="f-title">Título *</label>
          <input id="f-title" className="input" value={draft.title} onChange={(e) => set('title', e.target.value)} />
        </div>
        <div className="field full half">
          <label htmlFor="f-artist">Artista</label>
          <input id="f-artist" className="input" value={draft.artist ?? ''} onChange={(e) => set('artist', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="f-ok">Tom original</label>
          <input
            id="f-ok"
            className="input"
            list="keys"
            placeholder="ex: G"
            value={draft.originalKey ?? ''}
            onChange={(e) => set('originalKey', e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="f-bk">Tom da banda</label>
          <input
            id="f-bk"
            className="input"
            list="keys"
            placeholder="ex: A"
            value={draft.bandKey ?? ''}
            onChange={(e) => set('bandKey', e.target.value)}
          />
        </div>
        <datalist id="keys">
          {ALL_KEYS.map((k) => (
            <option key={k} value={k} />
          ))}
        </datalist>
        <div className="field">
          <label htmlFor="f-bpm">BPM</label>
          <div className="row">
            <input
              id="f-bpm"
              className="input"
              type="number"
              inputMode="numeric"
              min={20}
              max={320}
              value={draft.bpm ?? ''}
              onChange={(e) => set('bpm', e.target.value ? Number(e.target.value) : undefined)}
            />
          </div>
        </div>
        <div className="field">
          <span className="label">Descobrir BPM</span>
          <TapTempo onBpm={(b) => set('bpm', b)} />
        </div>
        <div className="field">
          <label htmlFor="f-capo">Capotraste (casa)</label>
          <input
            id="f-capo"
            className="input"
            type="number"
            inputMode="numeric"
            min={0}
            max={12}
            value={draft.capo ?? ''}
            onChange={(e) => set('capo', e.target.value ? Number(e.target.value) : undefined)}
          />
        </div>
        <div className="field">
          <label htmlFor="f-dur">Duração (min:seg)</label>
          <input
            id="f-dur"
            className="input"
            inputMode="numeric"
            placeholder="ex: 3:45"
            value={durationText}
            onChange={(e) => setDurationText(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="f-singer">Quem canta</label>
          <input id="f-singer" className="input" value={draft.singer ?? ''} onChange={(e) => set('singer', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="f-tuning">Afinação</label>
          <input
            id="f-tuning"
            className="input"
            list="tunings"
            placeholder="Padrão"
            value={draft.tuning ?? ''}
            onChange={(e) => set('tuning', e.target.value)}
          />
          <datalist id="tunings">
            {TUNINGS.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
        <div className="field">
          <label htmlFor="f-status">Status</label>
          <select
            id="f-status"
            className="input"
            value={draft.status}
            onChange={(e) => set('status', e.target.value as SongStatus)}
          >
            {(Object.keys(STATUS_LABEL) as SongStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="field full">
          <label htmlFor="f-notes">Observações</label>
          <textarea
            id="f-notes"
            className="input"
            rows={3}
            value={draft.notes ?? ''}
            onChange={(e) => set('notes', e.target.value)}
          />
        </div>
      </div>
      <p className="small faint" style={{ marginBottom: 0 }}>
        Escreva a cifra no <b>tom original</b>. Se o tom da banda for diferente, a música já abre transposta.
      </p>
    </section>
  );

  const editor = (
    <section className="editor-pane">
      <div className="row wrap editor-tools">
        <button className="btn sm" onClick={undo} disabled={!history.length}>
          <Icon name="undo" /> Desfazer
        </button>
        <button
          className="btn sm primary"
          onClick={async () => {
            let text = '';
            try {
              text = await navigator.clipboard.readText();
            } catch {
              /* sem permissão: abre vazio para colar manualmente */
            }
            const ta = textRef.current;
            setPaste({ text, start: ta?.selectionStart ?? 0, end: ta?.selectionEnd ?? 0 });
          }}
        >
          <Icon name="download" /> Colar cifra
        </button>
        <button className="btn sm" onClick={() => snippet('[', ']')}>[ ]</button>
        <button className="btn sm" onClick={() => snippet('{start_of_chorus}\n', '\n{end_of_chorus}\n')}>Refrão</button>
        <button className="btn sm" onClick={() => snippet('{c: ', '}')}>Coment.</button>
        {looksLikeChordsOverLyrics(draft.chordpro) && (
          <button className="btn sm" onClick={() => setPaste({ text: draft.chordpro, start: 0, end: draft.chordpro.length })}>
            Converter texto
          </button>
        )}
      </div>
      <textarea
        ref={textRef}
        className="input chordpro-input"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        value={draft.chordpro}
        onChange={(e) => setChordpro(e.target.value)}
        onPaste={onPaste}
        aria-label="Cifra em ChordPro"
      />
    </section>
  );

  const previewPane = (
    <section className="editor-pane preview-pane" style={{ ['--sheet-font' as string]: `${lib.prefs.fontSize}px` }}>
      <div className="small faint" style={{ marginBottom: 8 }}>
        Prévia{preview.info.displayKey ? ` — tom ${preview.info.displayKey}` : ''}
      </div>
      {isEmptyChordPro(draft.chordpro) ? (
        <p className="faint">Nada para mostrar ainda.</p>
      ) : (
        <ChordSheet source={draft.chordpro} mapChord={preview.map} />
      )}
    </section>
  );

  return (
    <div className="screen editor-screen">
      <TopBar title={existing ? 'Editar música' : 'Nova música'} sub={draft.title || undefined} back={false}>
        <button className="btn ghost" onClick={() => goBack(existing ? `/musica/${existing.id}` : '/repertorio')}>
          Cancelar
        </button>
        <button className="btn primary" onClick={save}>
          <Icon name="check" /> Salvar
        </button>
      </TopBar>

      {wide ? (
        <div className="stack">
          <details className="ficha-details" open={!existing}>
            <summary>Ficha da música</summary>
            {ficha}
          </details>
          <div className="editor-grid">
            {editor}
            {previewPane}
          </div>
        </div>
      ) : (
        <>
          <div className="tabs" role="tablist">
            {(['ficha', 'cifra', 'previa'] as Tab[]).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} className={'tab' + (tab === t ? ' on' : '')} onClick={() => setTab(t)}>
                {t === 'ficha' ? 'Ficha' : t === 'cifra' ? 'Cifra' : 'Prévia'}
              </button>
            ))}
          </div>
          {tab === 'ficha' && ficha}
          {tab === 'cifra' && editor}
          {tab === 'previa' && previewPane}
        </>
      )}

      {existing && (
        <div style={{ marginTop: 24 }}>
          <button className="btn danger" onClick={remove}>
            <Icon name="trash" /> Excluir música
          </button>
        </div>
      )}

      {paste && (
        <ConvertModal
          initial={paste.text}
          onClose={() => setPaste(null)}
          onInsert={(text, key) => {
            insertText(text, paste.start, paste.end, key);
            setPaste(null);
            toast('Cifra inserida');
          }}
        />
      )}
    </div>
  );
}

function ConvertModal({
  initial,
  onInsert,
  onClose,
}: {
  initial: string;
  onInsert: (text: string, key?: string) => void;
  onClose: () => void;
}) {
  const [src, setSrc] = useState(initial);
  const detected = looksLikeChordsOverLyrics(src);
  const result = useMemo(() => convertChordsOverLyrics(src), [src]);
  return (
    <Modal
      title="Colar cifra"
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn" onClick={() => onInsert(src)} disabled={!src.trim()}>
            Inserir sem converter
          </button>
          <button className="btn primary" onClick={() => onInsert(result.chordpro, result.key)} disabled={!src.trim()}>
            <Icon name="check" /> Inserir convertido
          </button>
        </>
      }
    >
      <p className="small muted" style={{ margin: 0 }}>
        Cole abaixo a cifra no formato “acordes em cima da letra” (como no Cifra Club). Confira a prévia antes de
        inserir.{' '}
        {src.trim() && (detected ? <b style={{ color: 'var(--ok)' }}>Formato reconhecido.</b> : <b>Nenhuma linha de acordes encontrada.</b>)}
      </p>
      <div className="convert-grid">
        <textarea
          className="input chordpro-input"
          placeholder="Cole aqui…"
          spellCheck={false}
          autoFocus={!initial}
          value={src}
          onChange={(e) => setSrc(e.target.value)}
        />
        <div className="convert-preview">
          <ChordSheet source={result.chordpro} />
        </div>
      </div>
      {result.key && <p className="small muted">Tom detectado: {result.key} (preenche o tom original se estiver vazio)</p>}
    </Modal>
  );
}
