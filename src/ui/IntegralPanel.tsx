import { convertLatexToMarkup } from 'mathlive';
import type { Entry } from '../core/classify.ts';
import { formatNumber } from '../core/format.ts';
import type { Estimate } from '../core/integrals.ts';
import type { IntegralResult } from '../geometry/integralJob.ts';
import { useT } from '../i18n/index.ts';

type IntegralEntry = Extract<Entry, { kind: 'integral' }>;

/** Bağıl uyuşma eşiği: iki taraf bu kadar yakınsa teorem doğrulandı sayılır. */
const AGREEMENT = 1e-6;

/** Integralin değeri; hata tahmini anlamlıysa ± ile. */
function show(e: Estimate | undefined): string {
  if (!e || !Number.isFinite(e.value)) return '—';
  const value = formatNumber(e.value, 6);
  // Sıfıra yakın değerlerde de anlamlı olsun: ölçek en az 1.
  const rel = e.error / Math.max(Math.abs(e.value), 1);
  return rel > 1e-6 ? `${value} ± ${formatNumber(e.error, 2)}` : value;
}

/** İki taraf eşit mi (hata tahminleri ve bağıl eşik içinde)? */
function agrees(a: Estimate, b: Estimate): boolean {
  if (!Number.isFinite(a.value) || !Number.isFinite(b.value)) return false;
  const scale = Math.max(Math.abs(a.value), Math.abs(b.value), 1);
  return Math.abs(a.value - b.value) <= Math.max(AGREEMENT * scale, 10 * (a.error + b.error));
}

const tex = (latex: string) => ({ __html: convertLatexToMarkup(latex) });

/** Integral satırının sonucu; Stokes ve Gauss'ta iki taraf ve karşılaştırma. */
export function IntegralPanel({
  entry,
  result,
  pending,
  charges = false,
  wires = false,
}: {
  entry: IntegralEntry;
  result: IntegralResult | undefined;
  pending: boolean;
  /** Alan nokta yüklerinden (charges): Gauss yasası Φ = 4π Q_iç gösterilir. */
  charges?: boolean;
  /** Alan akım tellerinden (biotsavart): kapalı halkada Ampère yasası ∮B·dl = 4π I_iç. */
  wires?: boolean;
}) {
  const t = useT();
  const { field: F, target: S } = entry;
  const rows: [string, Estimate | undefined][] =
    entry.op === 'lineint'
      ? [
          [
            `${result?.closed ? '\\oint' : '\\int'}_{${S}} \\vec{${F}}\\cdot d\\vec r`,
            result?.value,
          ],
        ]
      : entry.op === 'flux'
        ? [[`\\iint_{${S}} \\vec{${F}}\\cdot d\\vec S`, result?.value]]
        : entry.op === 'stokes'
          ? [
              [`\\oint_{\\partial ${S}} \\vec{${F}}\\cdot d\\vec r`, result?.lhs],
              [`\\iint_{${S}} (\\nabla\\times\\vec{${F}})\\cdot d\\vec S`, result?.rhs],
            ]
          : [
              [`\\oiint_{${S}} \\vec{${F}}\\cdot d\\vec S`, result?.lhs],
              [`\\iiint_{V} \\nabla\\cdot\\vec{${F}}\\,dV`, result?.rhs],
            ];

  // Nokta yükleri tekil olduğundan hacim tarafı karşılaştırılmaz; Gauss yasası gösterilir.
  const gaussLaw = charges && entry.op === 'gauss';
  const both = result?.lhs && result.rhs && !gaussLaw;
  const ok = both ? agrees(result.lhs!, result.rhs!) : null;
  const notes: string[] = [];
  if (entry.op === 'gauss' && result) {
    if (result.closed === false) notes.push(t.integral.notClosed(S));
    if (result.singular && !gaussLaw) notes.push(t.integral.singular(F));
  }
  const flux = entry.op === 'gauss' ? result?.lhs : entry.op === 'flux' ? result?.value : undefined;
  const current =
    wires &&
    entry.op === 'lineint' &&
    result?.closed &&
    result.value &&
    Number.isFinite(result.value.value)
      ? result.value.value / (4 * Math.PI)
      : null;
  const enclosed =
    charges &&
    flux &&
    Number.isFinite(flux.value) &&
    (entry.op === 'flux' ? false : result?.closed !== false)
      ? flux.value / (4 * Math.PI)
      : null;
  if (result && rows.some(([, e]) => e && !Number.isFinite(e.value)))
    notes.push(t.integral.undefinedValue);

  return (
    <div className={`integral-panel${pending ? ' integral-pending' : ''}`} aria-busy={pending}>
      {rows.map(([label, value]) => (
        <div className="integral-row" key={label}>
          <span className="integral-label" dangerouslySetInnerHTML={tex(label)} />
          <span className="integral-value">= {pending && !result ? '…' : show(value)}</span>
        </div>
      ))}
      {enclosed !== null && (
        <div className="integral-verdict integral-ok">
          {t.integral.gaussLaw(formatNumber(enclosed, 4))}
        </div>
      )}
      {gaussLaw && <div className="integral-note">{t.integral.chargesNote}</div>}
      {current !== null && (
        <div className="integral-verdict integral-ok">
          {t.integral.ampere(formatNumber(current, 4))}
        </div>
      )}
      {wires && entry.op === 'lineint' && result && !result.closed && (
        <div className="integral-note">{t.integral.openLoop(S)}</div>
      )}
      {ok !== null && (
        <div className={`integral-verdict ${ok ? 'integral-ok' : 'integral-mismatch'}`}>
          {ok
            ? t.integral.agree(entry.op === 'stokes' ? 'Stokes' : 'Gauss')
            : t.integral.mismatch(
                formatNumber(Math.abs(result!.lhs!.value - result!.rhs!.value), 4),
              )}
        </div>
      )}
      {ok === false && entry.op === 'stokes' && (
        <div className="integral-note">{t.integral.stokesHint(F, S)}</div>
      )}
      {notes.map((n) => (
        <div className="integral-note" key={n}>
          {n}
        </div>
      ))}
    </div>
  );
}
