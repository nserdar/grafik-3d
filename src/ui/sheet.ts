/** Telefonda alttan açılan liste panelinin konum hesapları (DOM'dan bağımsız, test edilebilir). */

export type SheetSnap = 'peek' | 'half' | 'full';

export const SNAPS: readonly SheetSnap[] = ['peek', 'half', 'full'];

/** Panelin görünen yüksekliği (px): kapalıyken yalnızca başlık, yarıda ekranın ~%45'i. */
export function snapHeight(snap: SheetSnap, viewportHeight: number, peek: number): number {
  switch (snap) {
    case 'peek':
      return peek;
    case 'half':
      return Math.max(peek, Math.round(viewportHeight * 0.45));
    case 'full':
      return Math.max(peek, Math.round(viewportHeight * 0.9));
  }
}

/** Hızlı fırlatma eşiği (px/ms): bunun üstünde parmağın yönündeki bir sonraki konuma geçilir. */
const FLING_VELOCITY = 0.5;

/**
 * Sürükleme bitince panelin oturacağı konum. Hızlı fırlatmada hareket yönündeki komşu
 * konum, yavaş bırakmada görünen yüksekliğe en yakın konum seçilir.
 * `velocity` > 0 yukarı (panel büyüyor) demektir.
 */
export function settleSnap(
  visible: number,
  velocity: number,
  from: SheetSnap,
  viewportHeight: number,
  peek: number,
): SheetSnap {
  const nearest = SNAPS.indexOf(nearestSnap(visible, viewportHeight, peek));
  if (Math.abs(velocity) > FLING_VELOCITY) {
    const i = SNAPS.indexOf(from);
    // Hareket yönündeki komşu; parmak onu zaten geçtiyse en yakın konum.
    if (velocity > 0) return SNAPS[Math.max(Math.min(i + 1, SNAPS.length - 1), nearest)]!;
    return SNAPS[Math.min(Math.max(i - 1, 0), nearest)]!;
  }
  return SNAPS[nearest]!;
}

export function nearestSnap(visible: number, viewportHeight: number, peek: number): SheetSnap {
  let best: SheetSnap = 'peek';
  let bestDist = Infinity;
  for (const s of SNAPS) {
    const d = Math.abs(snapHeight(s, viewportHeight, peek) - visible);
    if (d < bestDist) {
      best = s;
      bestDist = d;
    }
  }
  return best;
}
