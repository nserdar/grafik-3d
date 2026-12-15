import { describe, expect, it } from 'vitest';
import { analyze } from '../state/analyze.ts';
import { interpret } from './naturalLanguage.ts';

const valid = (latex: string) => {
  const k = analyze(latex).entry.kind;
  return k !== 'error' && k !== 'empty';
};
const nl = (text: string, taken?: string[]) => interpret(text, valid, new Set(taken));
const kinds = (rows: string[]) => rows.map((r) => analyze(r).entry.kind);

describe('doğal dil → satır', () => {
  it.each([
    ['yarıçapı 2 olan küre', 'x^2+y^2+z^2=4'],
    ['sphere with radius 3', 'x^2+y^2+z^2=9'],
    ['Kugel mit Radius 1,5', 'x^2+y^2+z^2=2.25'],
    ['çapı 6 olan küre', 'x^2+y^2+z^2=9'],
    [
      'merkezi (1, -2, 0) yarıçapı iki olan küre',
      '\\left(x-1\\right)^{2}+\\left(y+2\\right)^{2}+z^2=4',
    ],
    ['x ekseni boyunca yarıçapı 2 silindir', 'y^2+z^2=4'],
    ['cylinder radius 1', 'x^2+y^2=1'],
    ['koni', 'x^2+y^2=z^2'],
    ['cone with slope 2', 'x^2+y^2=4z^2'],
    ['tor R=3 r=1', '\\left(\\sqrt{x^2+y^2}-3\\right)^2+z^2=1'],
    ['Torus', '\\left(\\sqrt{x^2+y^2}-2\\right)^2+z^2=0.25'],
    ['paraboloit', 'z=x^2+y^2'],
    ['eyer yüzeyi', 'z=x^2-y^2'],
    ['hyperboloid of one sheet', 'x^2+y^2-z^2=1'],
    ['iki yapraklı hiperboloit', 'z^2-x^2-y^2=1'],
    ['xy düzlemi', 'z=0'],
    ['düzlem z = 3', 'z=3'],
    ['normali (1, 2, -1) olan ve (0, 0, 1) noktasından geçen düzlem', 'x+2y-\\left(z-1\\right)=0'],
    ['jiroid', '\\sin x\\cos y+\\sin y\\cos z+\\sin z\\cos x=0'],
    ['yarıçapı 3 helis', '\\left(3\\cos t,3\\sin t,\\frac{t}{2\\pi}\\right)'],
    ['circle radius 2', '\\left(2\\cos t,2\\sin t,0\\right)'],
    ['dönen alan', 'F=\\left(-y,x,0\\right)'],
    ['Quelle', 'F=\\left(x,y,z\\right)'],
  ])('%s', (text, row) => {
    const s = nl(text)!;
    expect(s.rows.at(-1)).toBe(row);
    expect(kinds(s.rows)).not.toContain('error');
  });

  it('elipsoit yarı eksenleri', () => {
    const s = nl('yarı eksenleri (3, 2, 1) olan elipsoit')!;
    expect(s.values.semiAxes).toBe('3, 2, 1');
    expect(analyze(s.rows[0]!).entry.kind).toBe('implicit');
  });

  it('kaydırıcılı: ölçüler parametre olur, ad çakışmaz', () => {
    const s = nl('kaydırıcılı küre yarıçap 2', ['r'])!;
    expect(s.rows).toEqual(['r_1=2', 'x^2+y^2+z^2=r_1^{2}']);
    expect(kinds(s.rows)).toEqual(['parameter', 'implicit']);
    const t = nl('torus with sliders R=3 r=1')!;
    expect(t.rows.slice(0, 2)).toEqual(['R=3', 'r=1']);
    expect(kinds(t.rows)).toEqual(['parameter', 'parameter', 'implicit']);
  });

  it('alan adı boşta olandan', () => {
    expect(nl('girdap', ['F'])!.rows[0]).toBe('G=\\left(-y,x,0\\right)');
  });

  it.each([
    ['z eşittir x kare artı y kare', 'z=x^2+y^2'],
    ['z equals sine of x times cosine of y', 'z=\\sin x\\cdot \\cos y'],
    ['x kare artı y kare artı z kare eşittir dört', 'x^2+y^2+z^2=4'],
    ['z ist gleich Wurzel aus x hoch 2 plus y hoch 2', 'z=\\sqrt{x^2+y^2}'],
    ['x^2 - y^2', 'z=x^2-y^2'],
  ])('sözle formül: %s', (text, row) => {
    expect(nl(text)?.rows).toEqual([row]);
  });

  it('anlaşılmayan metin null', () => {
    expect(nl('merhaba dünya')).toBeNull();
    expect(nl('')).toBeNull();
    expect(nl('düzlem')).toBeNull();
  });
});
