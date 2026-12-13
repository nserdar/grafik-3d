import { convertLatexToMarkup } from 'mathlive';
import { useState } from 'react';
import type { Entry } from '../core/classify.ts';
import { formatNumber } from '../core/format.ts';
import type { IntegralResult } from '../geometry/integralJob.ts';
import { useT } from '../i18n/index.ts';
import { useObjects } from '../state/objects.ts';
import { lenzSign, sampleAt } from './faradaySweep.ts';
import { jointColor } from './jointColors.ts';
import { LinePlot } from './LinePlot.tsx';

type IntegralEntry = Extract<Entry, { kind: 'integral' }>;

const tex = (latex: string) => ({ __html: convertLatexToMarkup(latex) });

/**
 * faraday(B, S, T): kaydırıcı T'nin aralığında Φ_B(T) ve ε = −dΦ/dT grafikleri, şimdiki T'de
 * değerler ve Lenz yönü. Grafiğe dokunup sürüklemek T kaydırıcısını taşır.
 */
export function FaradayPanel({
  entry,
  result,
  pending,
  paramId,
  value,
}: {
  entry: IntegralEntry;
  result: IntegralResult | undefined;
  pending: boolean;
  paramId: string | undefined;
  value: number | undefined;
}) {
  const t = useT();
  const f = t.faraday;
  const [hover, setHover] = useState<number | null>(null);
  const s = result?.sweep;
  const T = entry.param!;
  const at = hover ?? value;
  const flux = s && at !== undefined ? sampleAt(s, 'flux', at) : NaN;
  const emf = s && at !== undefined ? sampleAt(s, 'emf', at) : NaN;
  // ε örneklerden sonlu farkla ve doğrusal aradeğerle: üç anlamlı basamak yeterli.
  const show = (v: number, digits = 4) =>
    pending && !s ? '…' : Number.isFinite(v) ? formatNumber(v, digits) : '—';
  const sign = s && Number.isFinite(emf) ? lenzSign(s, emf) : null;

  const scrub = (v: number) => {
    const { objects, setLatex } = useObjects.getState();
    const obj = objects.find((o) => o.id === paramId);
    if (!obj) return;
    const name = obj.latex.slice(0, obj.latex.indexOf('='));
    setLatex({ [obj.id]: `${name}=${formatNumber(v, 4)}` });
  };

  return (
    <div className={`integral-panel${pending ? ' integral-pending' : ''}`} aria-busy={pending}>
      <div className="integral-row">
        <span
          className="integral-label"
          dangerouslySetInnerHTML={tex(
            `\\Phi_{${entry.field}}(${T}) = \\iint_{${entry.target}} \\vec{${entry.field}}\\cdot d\\vec S`,
          )}
        />
        <span className="integral-value">= {show(flux)}</span>
      </div>
      <div className="integral-row">
        <span
          className="integral-label"
          dangerouslySetInnerHTML={tex(`\\varepsilon = -\\frac{d\\Phi}{d${T}}`)}
        />
        <span className="integral-value">= {show(emf, 3)}</span>
      </div>
      {sign !== null && (
        <div className="integral-verdict integral-ok" role="status">
          {sign === 0 ? f.none : sign > 0 ? f.along(entry.target) : f.against(entry.target)}
        </div>
      )}
      {s && value !== undefined && (
        <div className="faraday-plots">
          {(['flux', 'emf'] as const).map((key, i) => (
            <LinePlot
              key={key}
              title={key === 'flux' ? `Φ(${T})` : `ε(${T})`}
              times={s.at}
              series={[{ key, color: jointColor(i), values: s[key] }]}
              cursor={value}
              hover={hover}
              robust
              label={(lo, hi) => f.plotLabel(key === 'flux' ? 'Φ' : 'ε', T, lo, hi)}
              onHover={setHover}
              onScrub={scrub}
            />
          ))}
        </div>
      )}
      {s && s.flux.some((v) => !Number.isFinite(v)) && (
        <div className="integral-note">{f.undefinedSamples}</div>
      )}
      <div className="integral-note">{f.hint(T)}</div>
    </div>
  );
}
