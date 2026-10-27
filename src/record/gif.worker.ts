import { GifBuilder } from './gifBuilder.ts';

/** GIF kodlama worker'ı: palet çıkarma ve LZW sıkıştırma ana iş parçacığını tutmasın. */
export type GifRequest =
  | { type: 'start'; width: number; height: number }
  | { type: 'frame'; rgba: Uint8ClampedArray; t: number }
  | { type: 'finish'; lastDelay: number };

export type GifResponse = { type: 'ack' } | { type: 'done'; bytes: Uint8Array };

let gif: GifBuilder | null = null;

self.onmessage = (e: MessageEvent<GifRequest>) => {
  const m = e.data;
  if (m.type === 'start') {
    gif = new GifBuilder(m.width, m.height);
  } else if (m.type === 'frame') {
    gif?.add(m.rgba, m.t);
    self.postMessage({ type: 'ack' } satisfies GifResponse);
  } else if (gif) {
    const bytes = gif.finish(m.lastDelay);
    gif = null;
    (self as unknown as Worker).postMessage({ type: 'done', bytes } satisfies GifResponse, [
      bytes.buffer,
    ]);
  }
};
