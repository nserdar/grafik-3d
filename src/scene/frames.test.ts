import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cancelFrame, requestFrame, runXrFrames, setXrFrames } from './frames.ts';

describe('kare zamanlayıcısı', () => {
  let queued: Map<number, FrameRequestCallback>;
  let seq = 0;
  beforeEach(() => {
    queued = new Map();
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      queued.set(++seq, cb);
      return seq;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => queued.delete(id));
  });
  afterEach(() => {
    setXrFrames(false);
    vi.unstubAllGlobals();
  });
  const flushWindow = (t: number) => {
    const cbs = [...queued.values()];
    queued.clear();
    cbs.forEach((cb) => cb(t));
  };

  it('normalde tarayıcı karesinde çalışır, iptal edilebilir', () => {
    const calls: number[] = [];
    requestFrame((t) => calls.push(t));
    const id = requestFrame(() => calls.push(-1));
    expect(id).toBeGreaterThan(0);
    cancelFrame(id);
    flushWindow(16);
    expect(calls).toEqual([16]);
  });

  it('XR sürerken bekleyen ve yeni kareler XR döngüsünden bir kez çalışır', () => {
    const calls: string[] = [];
    requestFrame(() => calls.push('önce'));
    setXrFrames(true);
    expect(queued.size).toBe(0);
    requestFrame(() => calls.push('sonra'));
    const cancelled = requestFrame(() => calls.push('iptal'));
    cancelFrame(cancelled);
    runXrFrames(100);
    runXrFrames(111);
    expect(calls).toEqual(['önce', 'sonra']);
  });

  it('döngü kendini yeniden isterse her XR karesinde ilerler; çıkınca tarayıcıya döner', () => {
    let ticks = 0;
    const loop = () => {
      ticks++;
      requestFrame(loop);
    };
    setXrFrames(true);
    requestFrame(loop);
    for (let i = 0; i < 5; i++) runXrFrames(i * 11);
    expect(ticks).toBe(5);
    setXrFrames(false);
    expect(queued.size).toBe(1);
    flushWindow(200);
    expect(ticks).toBe(6);
    runXrFrames(300);
    expect(ticks).toBe(6);
  });
});
