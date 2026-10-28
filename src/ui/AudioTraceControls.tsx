import { useEffect, useRef, useState } from 'react';
import { evaluateText } from '../core/boundsText.ts';
import { formatNumber } from '../core/format.ts';
import type { SliceAxis } from '../geometry/sonify.ts';
import { useT } from '../i18n/index.ts';
import { getActiveView } from '../scene/activeView.ts';
import { playTrace, type TraceHandle } from '../scene/audioTrace.ts';
import { announce } from './announce.ts';

const DURATIONS = [2, 4, 8] as const;

/**
 * Yüzey satırında sesli iz: y = c (ya da x = c) dilimi boyunca perde ∝ z, stereo ∝ konum.
 * Bitince en yüksek/en düşük nokta ve z = 0 geçiş sayısı ekran okuyucuya okunur.
 */
export function AudioTraceControls({ id }: { id: string }) {
  const t = useT();
  const [axis, setAxis] = useState<SliceAxis>('y');
  const [cText, setCText] = useState('0');
  const [duration, setDuration] = useState<(typeof DURATIONS)[number]>(4);
  const [playing, setPlaying] = useState(false);
  const handle = useRef<TraceHandle | null>(null);
  const c = evaluateText(cText);
  const valid = Number.isFinite(c);

  // Satır kaldırılırsa ses de durur
  useEffect(() => () => handle.current?.stop(), []);

  const toggle = async () => {
    if (handle.current) {
      handle.current.stop();
      return;
    }
    const view = getActiveView();
    if (!view || !valid) return;
    const slice = `${axis} = ${formatNumber(c, 4)}`;
    try {
      const h = await playTrace(view, id, { axis, c, duration }, () => {
        const s = h?.summary;
        handle.current = null;
        setPlaying(false);
        if (!s) return;
        const at = (p: { s: number; z: number }) =>
          `z = ${formatNumber(p.z, 3)} (${s.sweepAxis} = ${formatNumber(p.s, 3)})`;
        announce(
          s.max && s.min
            ? t.sound.summary(slice, at(s.max), at(s.min), s.crossings)
            : t.sound.empty(slice),
        );
      });
      if (!h) {
        announce(t.sound.notDrawn);
        return;
      }
      handle.current = h;
      setPlaying(true);
    } catch {
      announce(t.sound.unsupported);
    }
  };

  return (
    <div className="field-row shading-row sound-row" title={t.sound.title}>
      <button
        type="button"
        className={`sound-play${playing ? ' playing' : ''}`}
        disabled={!valid}
        aria-pressed={playing}
        onClick={() => void toggle()}
      >
        {playing ? `■ ${t.sound.stop}` : `♪ ${t.sound.listen}`}
      </button>
      <select
        aria-label={t.sound.slice}
        value={axis}
        onChange={(e) => setAxis(e.target.value as SliceAxis)}
      >
        <option value="y">y =</option>
        <option value="x">x =</option>
      </select>
      <input
        className={`bounds-input sound-c${valid ? '' : ' invalid'}`}
        aria-label={t.sound.sliceValue}
        value={cText}
        inputMode="decimal"
        spellCheck={false}
        onChange={(e) => setCText(e.target.value)}
      />
      <select
        aria-label={t.sound.duration}
        value={duration}
        onChange={(e) => setDuration(Number(e.target.value) as (typeof DURATIONS)[number])}
      >
        {DURATIONS.map((d) => (
          <option key={d} value={d}>
            {t.sound.seconds(d)}
          </option>
        ))}
      </select>
    </div>
  );
}
