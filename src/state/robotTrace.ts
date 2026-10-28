import { create } from 'zustand';

/** "İzi temizle" sayaçları (robot kimliği → kaç kez temizlendi); iz katmanı bunu izler. */
export const useRobotTrace = create<{
  clears: Record<string, number>;
  clear: (id: string) => void;
}>((set) => ({
  clears: {},
  clear: (id) => set((s) => ({ clears: { ...s.clears, [id]: (s.clears[id] ?? 0) + 1 } })),
}));
