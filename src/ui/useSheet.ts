import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { settleSnap, snapHeight, type SheetSnap } from './sheet.ts';

/** Bu kadar pikselden az hareket sürükleme değil dokunmadır. */
const TAP_SLOP = 6;

interface Options {
  enabled: boolean;
  /** Kapalıyken görünen yükseklik (tutamak + başlık). */
  peek: number;
  /** Panel + klavye tarafından kapatılan alt yükseklik değişince (sahne ortalaması için). */
  onInsetChange: (px: number) => void;
}

/**
 * Telefonda alttan açılan panel: üç konum (kapalı/yarı/tam), parmakla sürükleme ve
 * fırlatma, tutamağa dokununca kapalı↔yarı. MathLive sanal klavyesi açıldığında panel
 * klavyenin üstüne çıkar ve en az yarıya açılır.
 */
export function useSheet({ enabled, peek, onInsetChange }: Options) {
  const [snap, setSnap] = useState<SheetSnap>('half');
  const [dragVisible, setDragVisible] = useState<number | null>(null);
  const [viewportHeight, setViewportHeight] = useState(() => window.innerHeight);
  const [keyboard, setKeyboard] = useState(0);
  const drag = useRef<{
    startY: number;
    startVisible: number;
    lastY: number;
    lastT: number;
    velocity: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const onResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // MathLive sanal klavyesi: yüksekliğini izle; açılınca panel en az yarıya çıksın.
  useEffect(() => {
    const kb = window.mathVirtualKeyboard;
    if (!kb) return;
    const update = () => {
      const height = kb.visible ? kb.boundingRect.height : 0;
      setKeyboard(height);
      if (height > 0) setSnap((s) => (s === 'peek' ? 'half' : s));
    };
    kb.addEventListener('geometrychange', update);
    kb.addEventListener('virtual-keyboard-toggle', update);
    return () => {
      kb.removeEventListener('geometrychange', update);
      kb.removeEventListener('virtual-keyboard-toggle', update);
    };
  }, []);

  // Klavye ekranın bir kısmını kaplıyorsa panelin konumları kalan alana göre hesaplanır.
  const available = Math.max(peek, viewportHeight - keyboard);
  const full = snapHeight('full', available, peek);
  const visible = dragVisible ?? snapHeight(snap, available, peek);

  useEffect(() => {
    onInsetChange(enabled ? visible + keyboard : 0);
  }, [enabled, visible, keyboard, onInsetChange]);

  const toggle = useCallback(() => setSnap((s) => (s === 'peek' ? 'half' : 'peek')), []);

  const onPointerDown = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (!enabled || (e.target as Element).closest('button, input, math-field')) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = {
        startY: e.clientY,
        startVisible: visible,
        lastY: e.clientY,
        lastT: e.timeStamp,
        velocity: 0,
        moved: false,
      };
    },
    [enabled, visible],
  );

  const onPointerMove = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      const d = drag.current;
      if (!d) return;
      const dy = d.startY - e.clientY; // yukarı +
      if (Math.abs(dy) > TAP_SLOP) d.moved = true;
      if (!d.moved) return;
      const dt = Math.max(1, e.timeStamp - d.lastT);
      d.velocity = (d.lastY - e.clientY) / dt;
      d.lastY = e.clientY;
      d.lastT = e.timeStamp;
      setDragVisible(Math.min(full, Math.max(peek, d.startVisible + dy)));
    },
    [full, peek],
  );

  const onPointerUp = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      if (!d.moved) {
        // Tutamağa dokunma: kapalı ↔ yarı
        toggle();
      } else {
        const current = Math.min(full, Math.max(peek, d.startVisible + d.startY - e.clientY));
        setSnap(settleSnap(current, d.velocity, snap, available, peek));
      }
      setDragVisible(null);
    },
    [available, full, peek, snap, toggle],
  );

  /** Panelde bir alana odaklanılınca kapalıysa yarıya aç. */
  const onFocusIn = useCallback(() => {
    if (enabled) setSnap((s) => (s === 'peek' ? 'half' : s));
  }, [enabled]);

  return {
    snap,
    dragging: dragVisible !== null,
    /** Panelin toplam yüksekliği (tam açık) ve şu an görünen kısmı. */
    height: full,
    visible,
    keyboard,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
    },
    onFocusIn,
    toggle,
  };
}
