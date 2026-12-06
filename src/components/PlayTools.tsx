import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Icon } from './Icon';
import { useLibrary } from '../store/library';
import { isMinorKey, normalizeSemis, semitonesBetween } from '../lib/chords';
import { Modal } from './ui';
import type { AccidentalPref, Song } from '../types';

/* =========================================================
   Transposição
   ========================================================= */

export function TransposeControls({ song, displayKey, extra }: { song: Song; displayKey?: string; extra: number }) {
  const { setTranspose } = useLibrary();
  const [picker, setPicker] = useState(false);
  const n = normalizeSemis(extra);
  return (
    <>
    <div className="transpose" role="group" aria-label="Transposição" onClick={(e) => e.stopPropagation()}>
      <button className="btn sm" onClick={() => setTranspose(song.id, normalizeSemis(extra - 1))} aria-label="Meio tom abaixo">
        −½
      </button>
      <button
        className="btn sm transpose-key"
        onClick={() => displayKey && setPicker(true)}
        title="Escolher o tom"
        aria-label={`Tom ${displayKey ?? 'não definido'}. Toque para escolher outro tom`}
      >
        {displayKey ?? '—'}
        {n !== 0 && <small>{n > 0 ? `+${n}` : n}</small>}
      </button>
      <button className="btn sm" onClick={() => setTranspose(song.id, normalizeSemis(extra + 1))} aria-label="Meio tom acima">
        +½
      </button>
    </div>
    {picker && displayKey && (
      <KeyPicker
        current={displayKey}
        changed={n !== 0}
        onPick={(k) => {
          setTranspose(song.id, normalizeSemis(extra + semitonesBetween(displayKey, k)));
          setPicker(false);
        }}
        onReset={() => {
          setTranspose(song.id, 0);
          setPicker(false);
        }}
        onClose={() => setPicker(false)}
      />
    )}
    </>
  );
}

const KEY_ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Grade com os 12 tons, como no seletor de tom dos sites de cifra. */
function KeyPicker({
  current,
  changed,
  onPick,
  onReset,
  onClose,
}: {
  current: string;
  changed: boolean;
  onPick: (key: string) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const minor = isMinorKey(current);
  const keys = KEY_ROOTS.map((r) => r + (minor ? 'm' : ''));
  return (
    <Modal
      title="Escolher tom"
      onClose={onClose}
      footer={
        changed ? (
          <button className="btn" onClick={onReset}>
            Voltar ao tom da banda
          </button>
        ) : undefined
      }
    >
      <div className="key-grid" onClick={(e) => e.stopPropagation()}>
        {keys.map((k) => (
          <button
            key={k}
            className={'btn key-btn' + (semitonesBetween(current, k) === 0 ? ' on' : '')}
            onClick={() => onPick(k)}
          >
            {k}
          </button>
        ))}
      </div>
    </Modal>
  );
}

const ACC_LABEL: Record<AccidentalPref, string> = { auto: '♯/♭ auto', sharp: '♯', flat: '♭' };
const ACC_NEXT: Record<AccidentalPref, AccidentalPref> = { auto: 'sharp', sharp: 'flat', flat: 'auto' };

export function AccidentalToggle() {
  const { prefs, setPrefs } = useLibrary();
  return (
    <button
      className="btn sm"
      title="Exibir com sustenidos ou bemóis"
      onClick={() => setPrefs({ accidentals: ACC_NEXT[prefs.accidentals] })}
    >
      {ACC_LABEL[prefs.accidentals]}
    </button>
  );
}

/* =========================================================
   Tamanho da fonte
   ========================================================= */

export function FontControls({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const clamp = (v: number) => Math.max(12, Math.min(64, v));
  return (
    <div className="row" role="group" aria-label="Tamanho da fonte" style={{ gap: 4 }}>
      <button className="btn sm" onClick={() => onChange(clamp(value - 2))} aria-label="Diminuir fonte">
        A−
      </button>
      <button className="btn sm" onClick={() => onChange(clamp(value + 2))} aria-label="Aumentar fonte">
        A+
      </button>
    </div>
  );
}

/* =========================================================
   Rolagem automática
   ========================================================= */

export const DEFAULT_SCROLL_SPEED = 6;
/** velocidade 1..20 -> pixels por segundo */
export const speedToPxPerSec = (s: number) => s * 5;

/**
 * Rola o elemento (ou a página, se `target` for nulo) continuamente.
 * Retorna controles de play/pausa. Para sozinho ao chegar no fim.
 */
export function useAutoScroll(target: RefObject<HTMLElement | null> | null, speed: number) {
  const [playing, setPlaying] = useState(false);
  const [armed, setArmed] = useState(false); // já foi iniciada alguma vez (toque na tela retoma)
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const el = () => target?.current ?? (document.scrollingElement as HTMLElement);
    const tick = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      acc += (speedToPxPerSec(speedRef.current) * dt) / 1000;
      const whole = Math.floor(acc);
      if (whole >= 1) {
        acc -= whole;
        const e = el();
        const before = e.scrollTop;
        e.scrollTop = before + whole;
        if (e.scrollTop === before && before + e.clientHeight >= e.scrollHeight - 2) {
          setPlaying(false); // chegou ao fim
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, target]);

  const toggle = useCallback(() => {
    setArmed(true);
    setPlaying((p) => !p);
  }, []);
  const stop = useCallback(() => {
    setPlaying(false);
    setArmed(false);
  }, []);
  /** Toque na tela: só pausa/retoma se a rolagem já foi usada. */
  const tapToggle = useCallback(() => {
    if (armed) setPlaying((p) => !p);
  }, [armed]);

  return { playing, toggle, stop, tapToggle };
}

export function ScrollControls({
  playing,
  onToggle,
  speed,
  onSpeed,
}: {
  playing: boolean;
  onToggle: () => void;
  speed: number;
  onSpeed: (s: number) => void;
}) {
  const clamp = (v: number) => Math.max(1, Math.min(20, v));
  return (
    <div className="scroll-ctl" role="group" aria-label="Rolagem automática">
      <button className={'btn sm icon' + (playing ? ' active' : '')} onClick={onToggle} aria-label={playing ? 'Pausar rolagem' : 'Iniciar rolagem'}>
        <Icon name={playing ? 'pause' : 'play'} />
      </button>
      <button className="btn sm icon" onClick={() => onSpeed(clamp(speed - 1))} aria-label="Mais devagar">
        <Icon name="minus" />
      </button>
      <span className="scroll-speed" title="Velocidade da rolagem">
        {speed}
      </span>
      <button className="btn sm icon" onClick={() => onSpeed(clamp(speed + 1))} aria-label="Mais rápido">
        <Icon name="plus" />
      </button>
    </div>
  );
}

/* =========================================================
   Metrônomo visual (sem som)
   ========================================================= */

export function VisualMetronome({ bpm, beatsPerBar = 4 }: { bpm?: number; beatsPerBar?: number }) {
  const [beat, setBeat] = useState(-1);
  useEffect(() => {
    if (!bpm || bpm < 20) return;
    const interval = 60000 / bpm;
    const start = performance.now();
    let lastBeat = -1;
    let raf = 0;
    const tick = (now: number) => {
      const b = Math.floor((now - start) / interval);
      if (b !== lastBeat) {
        lastBeat = b;
        setBeat(b);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [bpm]);

  if (!bpm) return <span className="metro faint small">sem BPM</span>;
  const pos = beat < 0 ? -1 : beat % beatsPerBar;
  return (
    <span className="metro" aria-label={`Metrônomo ${bpm} BPM`}>
      {Array.from({ length: beatsPerBar }, (_, i) => (
        <span
          key={i === pos ? `on-${beat}` : i}
          className={'metro-dot' + (i === 0 ? ' down' : '') + (i === pos ? ' on' : '')}
        />
      ))}
      <span className="metro-bpm">{bpm}</span>
    </span>
  );
}

/* =========================================================
   Wake Lock (tela sempre acesa)
   ========================================================= */

export function useWakeLock(active: boolean) {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!active || !supported) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        lock = await navigator.wakeLock.request('screen');
        if (cancelled) lock.release().catch(() => {});
        setError(null);
      } catch (e) {
        setError((e as Error).message);
      }
    };
    request();
    const onVis = () => document.visibilityState === 'visible' && request();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      lock?.release().catch(() => {});
    };
  }, [active, supported]);

  return { supported, error };
}

/* =========================================================
   Gesto de deslizar
   ========================================================= */

export function useSwipe(onLeft: () => void, onRight: () => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  return {
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      start.current = { x: t.clientX, y: t.clientY, t: Date.now() };
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const s = start.current;
      start.current = null;
      if (!s) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Date.now() - s.t > 700) return;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return;
      if (dx < 0) onLeft();
      else onRight();
    },
  };
}
