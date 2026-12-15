import { describe, expect, it } from 'vitest';
import { decodeScene, encodeScene, LIMITS, type SharedScene } from './share.ts';
import { taskParts, TASK_LIMIT, useTask } from './task.ts';

const base: SharedScene = {
  objects: [],
  bounds: { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] },
  equalScale: false,
};

describe('ödev bağlantısı', () => {
  it('görev metni bağlantıda gidip gelir; boşsa yazılmaz', () => {
    const task = 'Teğet düzlemi çizin: $z=x^2-y^2$, (0, 0)\nİkinci satır';
    expect(decodeScene(encodeScene({ ...base, task }))?.task).toBe(task);
    expect(decodeScene(encodeScene({ ...base, task: '   ' }))?.task).toBeUndefined();
    expect(encodeScene({ ...base, task: '' })).toBe(encodeScene(base));
  });

  it('uzun metin sınırda kesilir', () => {
    const long = 'a'.repeat(LIMITS.task + 50);
    expect(decodeScene(encodeScene({ ...base, task: long }))?.task).toHaveLength(LIMITS.task);
    useTask.getState().setText(long);
    expect(useTask.getState().text).toHaveLength(TASK_LIMIT);
  });

  it('$…$ arası matematik, gerisi düz yazı; tek $ ve satır aşan $ düz kalır', () => {
    expect(taskParts('f = $x^2$ ve $\\sin y$.')).toEqual([
      { kind: 'text', value: 'f = ' },
      { kind: 'math', value: 'x^2' },
      { kind: 'text', value: ' ve ' },
      { kind: 'math', value: '\\sin y' },
      { kind: 'text', value: '.' },
    ]);
    expect(taskParts('fiyat 5$')).toEqual([{ kind: 'text', value: 'fiyat 5$' }]);
    expect(taskParts('$a\nb$')).toEqual([{ kind: 'text', value: '$a\nb$' }]);
  });

  it('düz yazı HTML olarak yorumlanmak üzere işaretlenmez', () => {
    expect(taskParts('<img src=x onerror=alert(1)>')).toEqual([
      { kind: 'text', value: '<img src=x onerror=alert(1)>' },
    ]);
  });
});
