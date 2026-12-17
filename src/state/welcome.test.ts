import { describe, expect, it } from 'vitest';
import { EXAMPLES } from './examples.ts';
import { encodeScene } from './share.ts';
import { shouldWelcome, WELCOME_EXAMPLES } from './welcome.ts';

describe('karşılama kartı', () => {
  const scene = `#s=${encodeScene({
    objects: [],
    bounds: { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] },
    equalScale: false,
  })}`;

  it('yalnızca ilk ziyarette ve boş açılışta', () => {
    expect(shouldWelcome('', false, false)).toBe(true);
    expect(shouldWelcome('', false, true)).toBe(false);
    expect(shouldWelcome('', true, false)).toBe(false);
    expect(shouldWelcome(scene, false, false)).toBe(false);
    // Bozuk bağlantı boş açılış sayılır
    expect(shouldWelcome('#s=bozuk', false, false)).toBe(true);
  });

  it('karşılamadaki örnekler var', () => {
    for (const id of WELCOME_EXAMPLES) expect(EXAMPLES.some((e) => e.id === id)).toBe(true);
  });
});
