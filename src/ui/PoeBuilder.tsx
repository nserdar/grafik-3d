import { useState } from 'react';
import { chain, type DhRow, type DhValues, type JointType } from '../core/dh.ts';
import { formatNumber } from '../core/format.ts';
import type { Mat4 } from '../core/frames.ts';
import { poeRowsToDh, poeToDh } from '../core/poeToDh.ts';
import { homeRows, spaceScrews, type Twist } from '../core/screw.ts';
import { useT } from '../i18n/index.ts';

const n4 = (v: number) => formatNumber(Math.abs(v) < 5e-7 ? 0 : v, 4);

/** Şimdiki robotun vida eksenleri ve M'si (ev duruşu tanımlıysa orada, değilse şimdiki duruşta). */
function describe(
  rows: readonly DhValues[],
  joints: readonly JointType[],
  variables: readonly (number | null)[],
): { screws: string; m: string } {
  const at = homeRows(rows, joints, variables) ?? rows;
  const M = chain(at).at(-1)!;
  return {
    screws: spaceScrews(at, joints)
      .map((c) => c.S.map(n4).join(' '))
      .join('\n'),
    m: [0, 1, 2].map((i) => [0, 1, 2, 3].map((j) => n4(M[4 * i + j]!)).join(' ')).join('\n'),
  };
}

const numbers = (line: string) =>
  line
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map(Number);

/**
 * PoE kurucu: uzay vida eksenleri Sᵢ = (ω, v) satır satır ve ev çerçevesi M (3×4) yazılır; eşdeğer
 * standart DH tablosu (gerekirse taban/uç sabit satırları) robotun tablosunun yerine geçer. Eklem
 * hücreleri yalın q_i; PoE'nin ev duruşu kaydırıcıların başlangıç değeri (ofset) olur.
 */
export function PoeBuilder({
  rows,
  joints,
  variables,
  onApply,
}: {
  rows: readonly DhValues[] | null;
  joints: readonly JointType[];
  variables: readonly (number | null)[];
  onApply: (rows: DhRow[], home: number[]) => void;
}) {
  const s = useT().robot.poe;
  const [text, setText] = useState<{ screws: string; m: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const fill = () => {
    if (rows) setText(describe(rows, joints, variables));
  };

  const apply = () => {
    if (!text) return;
    setDone(null);
    const lines = text.screws.split('\n').filter((l) => l.trim());
    const screws = lines.map(numbers);
    const m = numbers(text.m.replace(/\n/g, ' '));
    if (
      lines.length === 0 ||
      screws.some((x) => x.length !== 6 || x.some((v) => !Number.isFinite(v)))
    )
      return setError(s.parseScrews);
    if ((m.length !== 12 && m.length !== 16) || m.some((v) => !Number.isFinite(v)))
      return setError(s.parseM);
    const M: Mat4 = [...m.slice(0, 12), 0, 0, 0, 1];
    const res = poeToDh(screws as Twist[], M);
    if ('error' in res) {
      return setError(
        res.error === 'notRigid' ? s.notRigid : s[res.error](String((res.joint ?? 0) + 1)),
      );
    }
    setError(null);
    const { rows: dh, home } = poeRowsToDh(res.rows);
    onApply(dh, home);
    setDone(s.done(String(dh.length), String(dh.filter((r) => r.joint === 'F').length)));
  };

  return (
    <details
      className="rotation-panel"
      onToggle={(e) => {
        if ((e.target as HTMLDetailsElement).open && !text) fill();
      }}
    >
      <summary title={s.hint}>{s.title}</summary>
      {text && (
        <div className="poe-builder">
          <label>
            <span>{s.screws}</span>
            <textarea
              className="poe-text"
              rows={Math.max(3, text.screws.split('\n').length)}
              spellCheck={false}
              value={text.screws}
              onChange={(e) => setText({ ...text, screws: e.target.value })}
            />
          </label>
          <label>
            <span>{s.m}</span>
            <textarea
              className="poe-text"
              rows={3}
              spellCheck={false}
              value={text.m}
              onChange={(e) => setText({ ...text, m: e.target.value })}
            />
          </label>
          <div className="dh-step-buttons">
            <button type="button" className="text-button" onClick={apply}>
              {s.apply}
            </button>
            <button type="button" className="text-button" title={s.fillHint} onClick={fill}>
              {s.fill}
            </button>
          </div>
          {error && (
            <p className="geodesic-readout frame-warn" role="alert">
              {error}
            </p>
          )}
          {done && <p className="geodesic-readout">{done}</p>}
        </div>
      )}
    </details>
  );
}
