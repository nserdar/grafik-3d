import { create } from 'zustand';

/** Görev metninin en çok uzunluğu (bağlantıda). */
export const TASK_LIMIT = 2000;

/**
 * Ödev bağlantısı: sahneyle birlikte paylaşılan görev metni (arka uç yok). Öğretmen metni
 * yazar, bağlantıyı paylaşır; öğrenci sahneyi değiştirip kendi bağlantısını geri gönderir,
 * görev metni o bağlantıda da durur.
 */
interface TaskState {
  text: string;
  /** Düzenleme kutusu açık mı (yeni görev ya da düzeltme). */
  editing: boolean;
  /** Kart küçültülmüş mü (yalnızca başlık). */
  collapsed: boolean;
  setText: (text: string) => void;
  setEditing: (editing: boolean) => void;
  setCollapsed: (collapsed: boolean) => void;
}

export const useTask = create<TaskState>((set) => ({
  text: '',
  editing: false,
  collapsed: false,
  setText: (text) => set({ text: text.slice(0, TASK_LIMIT) }),
  setEditing: (editing) => set({ editing, ...(editing ? { collapsed: false } : {}) }),
  setCollapsed: (collapsed) => set({ collapsed }),
}));

/** Görev metni parçaları: düz yazı ve `$…$` arasındaki LaTeX. */
export type TaskPart = { kind: 'text'; value: string } | { kind: 'math'; value: string };

export function taskParts(text: string): TaskPart[] {
  const parts: TaskPart[] = [];
  const re = /\$([^$\n]+)\$/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) parts.push({ kind: 'text', value: text.slice(last, m.index) });
    parts.push({ kind: 'math', value: m[1]!.trim() });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ kind: 'text', value: text.slice(last) });
  return parts;
}
