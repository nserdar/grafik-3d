import { describe, expect, it } from 'vitest';
import {
  clampSettings,
  DEFAULT_RECORD,
  frameCount,
  frameSize,
  labelHeight,
  outputSpec,
  turnAt,
  videoFileName,
} from './plan.ts';

describe('video kare planı', () => {
  it('boyutlar: kısa kenar kalite, çift sayı', () => {
    expect(frameSize('16:9', 1080)).toEqual({ width: 1920, height: 1080 });
    expect(frameSize('16:9', 720)).toEqual({ width: 1280, height: 720 });
    expect(frameSize('1:1', 1080)).toEqual({ width: 1080, height: 1080 });
    expect(frameSize('9:16', 1080)).toEqual({ width: 1080, height: 1920 });
  });

  it("kare sayısı ve tur: son kare 2π'ye varmaz (döngü dikişsiz)", () => {
    const n = frameCount({ duration: 6, fps: 30 });
    expect(n).toBe(180);
    expect(turnAt(0, n, true)).toBe(0);
    expect(turnAt(n - 1, n, true)).toBeLessThan(2 * Math.PI);
    expect(turnAt(n, n, true)).toBeCloseTo(2 * Math.PI, 12);
    expect(turnAt(50, n, false)).toBe(0);
    expect(frameCount({ duration: 0.001, fps: 30 })).toBe(1);
  });

  it('etiket yüksekliği: kısa kenar 720 olan ekran gibi', () => {
    expect(labelHeight(1280, 720)).toBe(720);
    expect(labelHeight(1920, 1080)).toBe(720);
    expect(labelHeight(1080, 1920)).toBe(1280);
  });

  it('süre sınırları', () => {
    expect(clampSettings({ ...DEFAULT_RECORD, duration: 500 }).duration).toBe(60);
    expect(clampSettings({ ...DEFAULT_RECORD, duration: 0 }).duration).toBe(1);
    expect(clampSettings({ ...DEFAULT_RECORD, duration: NaN }).duration).toBe(6);
  });

  it('dosya adı', () => {
    expect(videoFileName(new Date(2026, 9, 28, 14, 30, 5), 'mp4')).toBe(
      'grafik-3d-20261028-143005.mp4',
    );
  });

  it('GIF: uzun kenar 480, 15 fps; MP4 kaliteye göre', () => {
    const gif = { ...DEFAULT_RECORD, format: 'gif' as const };
    expect(outputSpec({ ...gif, aspect: '16:9' })).toEqual({ width: 480, height: 270, fps: 15 });
    expect(outputSpec({ ...gif, aspect: '9:16' })).toEqual({ width: 270, height: 480, fps: 15 });
    expect(outputSpec({ ...gif, aspect: '1:1' })).toEqual({ width: 480, height: 480, fps: 15 });
    expect(outputSpec(DEFAULT_RECORD)).toEqual({ width: 1920, height: 1080, fps: 30 });
    expect(clampSettings({ ...DEFAULT_RECORD, format: 'webp' as never }).format).toBe('mp4');
  });

  it('kamera ayarı: eski orbit onay kutusu taşınır, bilinmeyen değer tura döner', () => {
    const old = (orbit: boolean) =>
      clampSettings({ ...DEFAULT_RECORD, camera: undefined, orbit } as never);
    expect(old(false).camera).toBe('still');
    expect(old(true).camera).toBe('orbit');
    expect('orbit' in old(true)).toBe(false);
    expect(clampSettings({ ...DEFAULT_RECORD, camera: 'steps' }).camera).toBe('steps');
  });
});
