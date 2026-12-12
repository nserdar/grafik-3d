import { describe, expect, it } from 'vitest';
import { locateIssue, markLatex, type IssueSpot } from './issueLocation.ts';

const spanText = (latex: string, spot: IssueSpot | null) =>
  spot?.kind === 'spans' ? spot.spans.map(([a, b]) => latex.slice(a, b)) : spot;

describe('hata konumu: adlar', () => {
  it('tanımsız tek harf: ax^2 + b içinde a ve b, x değil', () => {
    const l = 'z=ax^2+b\\sin x';
    expect(spanText(l, locateIssue(l, { code: 'undefined-symbol', detail: 'a,b' }))).toEqual([
      'a',
      'b',
    ]);
  });

  it('komut içindeki harfler eşleşmez (\\sin, \\frac)', () => {
    const l = 'z=\\sin\\left(x\\right)+\\frac{n}{2}';
    expect(spanText(l, locateIssue(l, { code: 'undefined-symbol', detail: 'n' }))).toEqual(['n']);
    expect(locateIssue(l, { code: 'undefined-symbol', detail: 'i' })).toBeNull();
  });

  it('çok harfli ad: \\operatorname{dh} ve düz harfler', () => {
    const a = 'T=\\operatorname{dh}\\left(0,1\\right)';
    expect(spanText(a, locateIssue(a, { code: 'unknown-function', detail: 'dh' }))).toEqual([
      '\\operatorname{dh}',
    ]);
    const b = 'T=dh(0,1)';
    expect(spanText(b, locateIssue(b, { code: 'unknown-function', detail: 'dh' }))).toEqual(['dh']);
    // daha uzun bir harf dizisinin parçası olan "dh" işaretlenmez
    const c = 'z=adhx';
    expect(locateIssue(c, { code: 'unknown-function', detail: 'dh' })).toBeNull();
  });

  it('Yunan harfi ve alt simge', () => {
    const l = 'z=\\alpha x+T_1+T_{12}+T';
    expect(spanText(l, locateIssue(l, { code: 'undefined-symbol', detail: 'alpha,T_12' }))).toEqual(
      ['\\alpha', 'T_{12}'],
    );
    expect(spanText(l, locateIssue(l, { code: 'undefined-symbol', detail: 'T_1' }))).toEqual([
      'T_1',
    ]);
    expect(spanText(l, locateIssue(l, { code: 'undefined-symbol', detail: 'T' }))).toEqual(['T']);
  });
});

describe('hata konumu: yazım', () => {
  it('sonda işleç: eksik terim boşluğu sonda', () => {
    const l = 'z=x^2+';
    expect(locateIssue(l, { code: 'syntax' })).toEqual({ kind: 'gap', at: l.length });
    expect(locateIssue('z=x\\cdot', { code: 'syntax' })).toEqual({ kind: 'gap', at: 8 });
  });

  it('eşi olmayan parantez', () => {
    const l = 'z=(x+1))';
    expect(spanText(l, locateIssue(l, { code: 'syntax' }))).toEqual([')']);
    const m = 'z=\\left(x+(1\\right)';
    expect(spanText(m, locateIssue(m, { code: 'syntax' }))).toEqual(['\\left(']);
  });

  it('boş kutucuk ve art arda işleç; önek eksi sorun değil', () => {
    const l = 'z=\\frac{x}{}';
    expect(locateIssue(l, { code: 'syntax' })).toEqual({ kind: 'gap', at: 11 });
    expect(markLatex(l, { kind: 'gap', at: 11 })).toBe('z=\\frac{x}{\\class{issue-gap}{\\square}}');
    const m = 'z=x*/y';
    expect(spanText(m, locateIssue(m, { code: 'syntax' }))).toEqual(['/']);
    expect(locateIssue('z=x^-1+a=-2', { code: 'syntax' })).toBeNull();
  });

  it('fazla eşittir: ikinciden sonrakiler', () => {
    const l = 'z=x=y';
    expect(spanText(l, locateIssue(l, { code: 'multiple-equals' }))).toEqual(['=']);
  });
});

describe('markLatex', () => {
  it('yer \\class ile sarılır, \\left/\\right önizlemede kalkar', () => {
    const l = 'z=a\\left(x\\right)';
    expect(markLatex(l, { kind: 'spans', spans: [[2, 3]] })).toBe('z=\\class{issue-mark}{a}(x)');
    expect(markLatex('z=x+', { kind: 'gap', at: 4 })).toBe('z=x+\\class{issue-gap}{\\square}');
  });
});
