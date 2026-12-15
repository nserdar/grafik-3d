/**
 * Kare zamanlayıcısı: `requestAnimationFrame` yerine kullanılır. VR oturumu sürerken
 * gözlük tarayıcıları sayfanın requestAnimationFrame'ini durdurur (sayfa gözlüğün kendi kare
 * döngüsünde çizilir); o sırada bekleyen ve yeni istenen kareler XR döngüsünden çalıştırılır.
 * Böylece kaydırıcı oynatma, parçacıklar, robot yörüngesi gibi zamanla ilerleyen her şey
 * gözlükte de akar. Kimlikler bu modülündür (0 hiçbir zaman verilmez).
 */

type FrameCallback = (time: number) => void;

interface Pending {
  callback: FrameCallback;
  /** Tarayıcı kare kimliği; XR'deyken 0. */
  native: number;
}

const pending = new Map<number, Pending>();
let nextId = 1;
let xr = false;

function schedule(id: number, entry: Pending) {
  entry.native = requestAnimationFrame((time) => {
    pending.delete(id);
    entry.callback(time);
  });
}

export function requestFrame(callback: FrameCallback): number {
  const id = nextId++;
  const entry: Pending = { callback, native: 0 };
  pending.set(id, entry);
  if (!xr) schedule(id, entry);
  return id;
}

export function cancelFrame(id: number) {
  const entry = pending.get(id);
  if (!entry) return;
  if (entry.native) cancelAnimationFrame(entry.native);
  pending.delete(id);
}

/** XR'ye girerken/çıkarken: bekleyen kareler XR döngüsüne ya da tarayıcıya taşınır. */
export function setXrFrames(on: boolean) {
  if (xr === on) return;
  xr = on;
  for (const [id, entry] of pending) {
    if (on) {
      if (entry.native) cancelAnimationFrame(entry.native);
      entry.native = 0;
    } else {
      schedule(id, entry);
    }
  }
}

/** XR döngüsünün her karesinde çağrılır: o ana dek istenen kareleri bir kez çalıştırır. */
export function runXrFrames(time: number) {
  if (!xr || pending.size === 0) return;
  const due = [...pending.values()];
  pending.clear();
  for (const entry of due) entry.callback(time);
}
