import { describe, expect, it } from 'vitest';
import { nearestSnap, settleSnap, snapHeight } from './sheet.ts';

const H = 800; // ekran yüksekliği
const P = 56; // kapalıyken görünen başlık

describe('snapHeight', () => {
  it('kapalı, yarı, tam', () => {
    expect(snapHeight('peek', H, P)).toBe(56);
    expect(snapHeight('half', H, P)).toBe(360);
    expect(snapHeight('full', H, P)).toBe(720);
  });

  it('çok kısa ekranda başlıktan küçük olmaz', () => {
    expect(snapHeight('half', 100, P)).toBe(56);
  });
});

describe('nearestSnap', () => {
  it.each([
    [60, 'peek'],
    [180, 'peek'],
    [220, 'half'],
    [500, 'half'],
    [600, 'full'],
  ] as const)('%d px → %s', (visible, snap) => {
    expect(nearestSnap(visible, H, P)).toBe(snap);
  });
});

describe('settleSnap', () => {
  it('yavaş bırakma: en yakın konum', () => {
    expect(settleSnap(330, 0.1, 'peek', H, P)).toBe('half');
    expect(settleSnap(100, -0.1, 'half', H, P)).toBe('peek');
  });

  it('hızlı yukarı fırlatma: bir sonraki konum (kısa sürüklemede bile)', () => {
    expect(settleSnap(80, 1.2, 'peek', H, P)).toBe('half');
    expect(settleSnap(380, 1.2, 'half', H, P)).toBe('full');
  });

  it('hızlı aşağı fırlatma: bir önceki konum', () => {
    expect(settleSnap(700, -1.2, 'full', H, P)).toBe('half');
    expect(settleSnap(340, -1.2, 'half', H, P)).toBe('peek');
  });

  it('parmak komşuyu çoktan geçtiyse fırlatma geri götürmez', () => {
    // peek'ten başlayıp neredeyse tama kadar hızlı sürükleme → full, half değil
    expect(settleSnap(700, 1.2, 'peek', H, P)).toBe('full');
    // full'dan başlayıp neredeyse kapalıya kadar hızlı sürükleme → peek
    expect(settleSnap(70, -1.2, 'full', H, P)).toBe('peek');
  });

  it('uçlarda kalır', () => {
    expect(settleSnap(720, 2, 'full', H, P)).toBe('full');
    expect(settleSnap(56, -2, 'peek', H, P)).toBe('peek');
  });
});
