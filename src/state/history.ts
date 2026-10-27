import { create } from 'zustand';
import { useObjects, type PlotObject } from './objects.ts';
import { useSettings, type BoundsText } from './settings.ts';

/**
 * Geri al / yinele: nesne listesi ve görüntü aralığının anlık görüntüleri.
 *
 * Art arda gelen küçük değişiklikler (yazma, kaydırıcı sürükleme, oynatma) tek adımda
 * toplanır: aralarında GROUP_MS'den az süre olan değişiklikler aynı adımdır. Satır ekleme,
 * silme ve sıralama ise her zaman ayrı bir adımdır.
 */

interface Snapshot {
  objects: PlotObject[];
  boundsText: BoundsText;
  equalScale: boolean;
}

/** Bu süreden kısa aralıklı değişiklikler tek adım sayılır. */
export const GROUP_MS = 700;
export const HISTORY_LIMIT = 100;

/** Düğmeler için: geri alınacak / yinelenecek bir şey var mı? */
export const useHistory = create<{ canUndo: boolean; canRedo: boolean }>(() => ({
  canUndo: false,
  canRedo: false,
}));

let past: Snapshot[] = [];
let future: Snapshot[] = [];
let current: Snapshot | null = null;
let lastChange = -Infinity;
let restoring = false;
let now: () => number = () => performance.now();
/** Aynı görevdeki güncellemeler (örnek yükleme: liste + aralık) tek kayıt olur. */
let pending = false;

function snapshot(): Snapshot {
  const { objects } = useObjects.getState();
  const { boundsText, equalScale } = useSettings.getState();
  return { objects, boundsText, equalScale };
}

const ids = (s: Snapshot) => s.objects.map((o) => o.id).join();

function publish() {
  const canUndo = past.length > 0;
  const canRedo = future.length > 0;
  const h = useHistory.getState();
  if (h.canUndo !== canUndo || h.canRedo !== canRedo) useHistory.setState({ canUndo, canRedo });
}

/** Değişikliği görevin sonunda kaydeder; aynı anda gelen güncellemeler birleşir. */
function schedule() {
  if (restoring || pending) return;
  pending = true;
  queueMicrotask(flush);
}

/** Bekleyen kaydı hemen yapar (geri al/yinele öncesinde de çağrılır). */
function flush() {
  if (!pending) return;
  pending = false;
  record();
}

const same = (a: Snapshot, b: Snapshot) =>
  a.objects === b.objects && a.boundsText === b.boundsText && a.equalScale === b.equalScale;

function record() {
  if (!current) return;
  const next = snapshot();
  if (same(next, current)) return;
  const t = now();
  const structural = ids(next) !== ids(current);
  if (structural || t - lastChange > GROUP_MS) {
    past.push(current);
    if (past.length > HISTORY_LIMIT) past.shift();
  }
  future = [];
  current = next;
  // Satır ekleme/silme kendi adımıdır: ardından gelen yazma yeni bir adım başlatır.
  lastChange = structural ? -Infinity : t;
  publish();
}

function restore(s: Snapshot) {
  restoring = true;
  try {
    // Oynatma durur: geri alınan değer saatin bir sonraki karesinde ezilmesin.
    useObjects.setState({ objects: s.objects, playing: {}, focusId: null });
    useSettings.getState().load(s.boundsText, s.equalScale);
  } finally {
    restoring = false;
  }
  current = s;
  lastChange = -Infinity;
  publish();
}

export function undo() {
  flush();
  const s = past.pop();
  if (!s || !current) return;
  future.push(current);
  restore(s);
}

export function redo() {
  flush();
  const s = future.pop();
  if (!s || !current) return;
  past.push(current);
  restore(s);
}

/**
 * Değişiklikleri izlemeye başlar (açılışta, ilk sahne yüklendikten sonra). `clock` testler
 * için zamanı dışarıdan verir. Dönen fonksiyon izlemeyi bırakır ve geçmişi siler.
 */
export function startHistory(clock: () => number = () => performance.now()): () => void {
  now = clock;
  past = [];
  future = [];
  current = snapshot();
  lastChange = -Infinity;
  pending = false;
  publish();
  const unsubscribers = [
    useObjects.subscribe((s, prev) => {
      if (s.objects !== prev.objects) schedule();
    }),
    useSettings.subscribe((s, prev) => {
      if (s.boundsText !== prev.boundsText || s.equalScale !== prev.equalScale) schedule();
    }),
  ];
  return () => {
    unsubscribers.forEach((u) => u());
    pending = false;
    past = [];
    future = [];
    current = null;
    publish();
  };
}

/** Odak düzenlenebilir bir alandaysa kısayol onun kendi geri alma işlemine kalır. */
function editable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return (
    tag === 'math-field' ||
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    target.isContentEditable
  );
}

/** ⌘/Ctrl+Z geri al; ⌘/Ctrl+Shift+Z ya da Ctrl+Y yinele. */
export function onHistoryKey(e: KeyboardEvent) {
  if (!(e.metaKey || e.ctrlKey) || e.altKey || editable(e.target)) return;
  const key = e.key.toLowerCase();
  if (key === 'z' && !e.shiftKey) undo();
  else if ((key === 'z' && e.shiftKey) || (key === 'y' && !e.shiftKey)) redo();
  else return;
  e.preventDefault();
}
