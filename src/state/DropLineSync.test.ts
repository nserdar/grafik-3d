import { describe, expect, it } from 'vitest';
import { dropBase } from './DropLineSync.ts';

describe('düşüş çizgisi tabanı', () => {
  it('z = 0 kutudaysa xy düzlemine, değilse tabana iner; zaten oradaysa çizgi yok', () => {
    expect(dropBase(3, [-5, 5])).toBe(0);
    expect(dropBase(-2, [-5, 5])).toBe(0);
    expect(dropBase(4, [1, 9])).toBe(1);
    expect(dropBase(0, [-5, 5])).toBeNull();
    expect(dropBase(1, [1, 9])).toBeNull();
  });
});
