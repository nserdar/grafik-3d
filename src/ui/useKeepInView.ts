import { useLayoutEffect, type RefObject } from 'react';

/** Ekran kenarından en az bu kadar içeride kalır (CSS piksel). */
const MARGIN = 8;

/**
 * Açılır menü ekranın yanlarından taşmasın: açılınca (ve pencere boyutu değişince) yatayda
 * kaydırılır, ekrandan genişse daraltılır; `height` ise alttan taşan kısım kaydırılabilir olur. Telefonda başlık düğmeleri sıkışık olduğu için
 * düğmeye hizalı menü kolayca sağdan taşar.
 */
export function useKeepInView(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  { height = true }: { height?: boolean } = {},
) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!open || !el) return;
    const fit = () => {
      el.style.translate = '';
      el.style.maxWidth = `${window.innerWidth - 2 * MARGIN}px`;
      if (height) {
        el.style.maxHeight = '';
        const top = el.getBoundingClientRect().top;
        el.style.maxHeight = `${Math.max(160, window.innerHeight - top - MARGIN)}px`;
        el.style.overflowY = 'auto';
      }
      const r = el.getBoundingClientRect();
      const shift =
        r.right > window.innerWidth - MARGIN
          ? window.innerWidth - MARGIN - r.right
          : r.left < MARGIN
            ? MARGIN - r.left
            : 0;
      if (shift !== 0) el.style.translate = `${Math.round(Math.max(MARGIN - r.left, shift))}px 0`;
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [ref, open, height]);
}
