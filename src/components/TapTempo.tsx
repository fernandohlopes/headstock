import { useRef, useState } from 'react';

/** Calcula o BPM a partir dos intervalos entre toques (em ms). */
export function bpmFromTaps(times: number[]): number | undefined {
  if (times.length < 2) return undefined;
  const intervals: number[] = [];
  for (let i = 1; i < times.length; i++) intervals.push(times[i] - times[i - 1]);
  const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  if (avg <= 0) return undefined;
  return Math.round(60000 / avg);
}

/** Botão "Tap": toque no ritmo da música para descobrir o BPM. */
export function TapTempo({ onBpm }: { onBpm: (bpm: number) => void }) {
  const taps = useRef<number[]>([]);
  const [bpm, setBpm] = useState<number>();

  function tap() {
    const now = performance.now();
    const last = taps.current[taps.current.length - 1];
    if (last && now - last > 2000) taps.current = []; // pausa longa recomeça a contagem
    taps.current = [...taps.current, now].slice(-8);
    const b = bpmFromTaps(taps.current);
    setBpm(b);
    if (b && b >= 30 && b <= 300) onBpm(b);
  }

  return (
    <button
      type="button"
      className="btn tap-btn"
      onPointerDown={(e) => {
        e.preventDefault();
        tap();
      }}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && tap()}
      title="Toque no ritmo da música"
    >
      Tap {bpm ? <b>{bpm}</b> : <span className="faint">tempo</span>}
    </button>
  );
}
