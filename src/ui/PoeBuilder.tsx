import { useState } from 'react';
import { chain, type DhRow, type DhValues, type JointType } from '../core/dh.ts';
import type { Mat4 } from '../core/frames.ts';
import { poeRowsToDh, poeToDh } from '../core/poeToDh.ts';
import { homeRows, spaceScrews, type Twist } from '../core/screw.ts';
import { parseUrdf, urdfTips, urdfToPoe, type UrdfError, type UrdfModel } from '../core/urdf.ts';
import { useT } from '../i18n/index.ts';

const n6 = (v: number) => {
  const r = Math.round(v * 1e6) / 1e6;
  return String(Object.is(r, -0) ? 0 : r);
};

const asText = (screws: readonly Twist[], M: Mat4) => ({
  screws: screws.map((S) => S.map(n6).join(' ')).join('\n'),
  m: [0, 1, 2].map((i) => [0, 1, 2, 3].map((j) => n6(M[4 * i + j]!)).join(' ')).join('\n'),
});

/** Şimdiki robotun vida eksenleri ve M'si (ev duruşu tanımlıysa orada, değilse şimdiki duruşta). */
function describe(
  rows: readonly DhValues[],
  joints: readonly JointType[],
  variables: readonly (number | null)[],
): { screws: string; m: string } {
  const at = homeRows(rows, joints, variables) ?? rows;
  return asText(
    spaceScrews(at, joints).map((c) => c.S),
    chain(at).at(-1)!,
  );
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
  /** limits: URDF'den gelen eklem limitleri (PoE θ cinsinden; yoksa null) */
  onApply: (rows: DhRow[], home: number[], limits: ([number, number] | null)[] | null) => void;
}) {
  const s = useT().robot.poe;
  const [text, setText] = useState<{ screws: string; m: string } | null>(null);
  const [urdf, setUrdf] = useState<{
    model: UrdfModel;
    tips: { link: string; joints: number }[];
    tip: string;
    limits: ([number, number] | null)[];
    text: { screws: string; m: string };
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const urdfError = (e: UrdfError, detail = '') =>
    (s.urdfErrors[e] as (d: string) => string)(detail);

  const fill = () => {
    if (rows) setText(describe(rows, joints, variables));
    setUrdf(null);
  };

  const loadChain = (model: UrdfModel, tips: { link: string; joints: number }[], tip: string) => {
    const c = urdfToPoe(model, tip);
    if ('error' in c) return setError(urdfError(c.error, c.detail));
    const t = asText(c.screws, c.M);
    setError(null);
    setDone(s.urdfLoaded(model.name, c.joints.map((j) => j.name).join(', ')));
    setText(t);
    setUrdf({ model, tips, tip, limits: c.joints.map((j) => j.limit), text: t });
  };

  const loadFile = async (file: File) => {
    const model = parseUrdf(await file.text());
    if ('error' in model) return setError(urdfError(model.error, model.detail));
    const tips = urdfTips(model);
    if (!tips) return setError(urdfError('tree'));
    if (tips.length === 0) return setError(urdfError('noJoints'));
    loadChain(model, tips, tips[0]!.link);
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
    // URDF limitleri yalnızca metin değişmediyse geçerli
    const same = urdf && urdf.text.screws === text.screws && urdf.text.m === text.m;
    onApply(dh, home, same ? urdf.limits : null);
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
          <div className="dh-step-buttons">
            <label className="text-button poe-file" title={s.urdfHint}>
              {s.urdf}
              <input
                type="file"
                accept=".urdf,.xml,text/xml"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void loadFile(f);
                  e.target.value = '';
                }}
              />
            </label>
            {urdf && urdf.tips.length > 1 && (
              <select
                aria-label={s.urdfTip}
                title={s.urdfTip}
                value={urdf.tip}
                onChange={(e) => loadChain(urdf.model, urdf.tips, e.target.value)}
              >
                {urdf.tips.map((t) => (
                  <option key={t.link} value={t.link}>
                    {s.urdfTipOption(t.link, String(t.joints))}
                  </option>
                ))}
              </select>
            )}
          </div>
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
