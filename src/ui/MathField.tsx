import { MathfieldElement } from 'mathlive';
import { useEffect, useRef } from 'react';

// Yazı tipleri dev/build öncesinde public/'e kopyalanır (scripts/copy-mathlive-fonts.mjs).
// MathLive göreli yolu kendi betiğine göre çözmeye çalışıp hata veriyor; tam adres verilir.
MathfieldElement.fontsDirectory = new URL(
  `${import.meta.env.BASE_URL}mathlive-fonts`,
  location.href,
).href;
MathfieldElement.soundsDirectory = null;

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      'math-field': DetailedHTMLProps<HTMLAttributes<MathfieldElement>, MathfieldElement>;
    }
  }
}

interface Props {
  value: string;
  onChange: (latex: string) => void;
  label: string;
  className?: string;
  /** Enter'a basılınca (ör. alta yeni satır ekle). */
  onEnter?: () => void;
  /** Alan boşken Backspace'e basılınca (ör. satırı sil). */
  onDeleteEmpty?: () => void;
  /** true olduğunda alana odaklanır, ardından onFocused çağrılır. */
  focus?: boolean;
  onFocused?: () => void;
}

/** MathLive alanı; değer LaTeX'tir. Dışarıdan gelen değer yalnızca farklıysa yazılır (imleç kaymasın). */
export function MathField({
  value,
  onChange,
  label,
  className,
  onEnter,
  onDeleteEmpty,
  focus,
  onFocused,
}: Props) {
  const ref = useRef<MathfieldElement>(null);

  useEffect(() => {
    const mf = ref.current!;
    if (mf.value !== value) mf.value = value;
  }, [value]);

  // Olay dinleyicileri en güncel geri çağrıları kullansın diye ref'te tutulur.
  const handlers = useRef({ onChange, onEnter, onDeleteEmpty });
  useEffect(() => {
    handlers.current = { onChange, onEnter, onDeleteEmpty };
  });

  useEffect(() => {
    const mf = ref.current!;
    mf.menuItems = [];
    mf.smartFence = true;
    const onInput = () => handlers.current.onChange(mf.value);
    const onKey = (e: KeyboardEvent) => {
      const h = handlers.current;
      if (e.key === 'Enter' && h.onEnter) {
        e.preventDefault();
        e.stopPropagation();
        h.onEnter();
      } else if (e.key === 'Backspace' && mf.value === '' && h.onDeleteEmpty) {
        e.preventDefault();
        h.onDeleteEmpty();
      }
    };
    mf.addEventListener('input', onInput);
    mf.addEventListener('keydown', onKey, { capture: true });
    return () => {
      mf.removeEventListener('input', onInput);
      mf.removeEventListener('keydown', onKey, { capture: true });
    };
  }, []);

  useEffect(() => {
    if (!focus) return;
    // Enter tuşu hâlâ önceki alanda işlenirken odak verilirse MathLive onu geri alır;
    // bir sonraki görev turuna ertele.
    const timer = setTimeout(() => {
      ref.current!.focus();
      onFocused?.();
    }, 0);
    return () => clearTimeout(timer);
  }, [focus, onFocused]);

  return <math-field ref={ref} aria-label={label} className={className} />;
}
