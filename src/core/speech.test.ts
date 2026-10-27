import { describe, expect, it } from 'vitest';
import { speakable } from './speech.ts';

describe('sesli okuma metni', () => {
  it('üsler, Yunan harfleri, işlemler', () => {
    expect(speakable('z=x^2+y^(3)')).toBe('z = x²+y³');
    expect(speakable('r=1+cos(theta)*sqrt(2)')).toBe('r = 1+cos(θ) · √(2)');
    expect(speakable('x^2.5')).toBe('x^2.5');
    expect(speakable('x^25')).toBe('x^25');
    expect(speakable('a<=pi')).toBe('a ≤ π');
  });

  it('kelimelerin içindeki harf dizilerine dokunmaz', () => {
    expect(speakable('pix=2')).toBe('pix = 2');
  });
});
