import { create } from 'zustand';

/**
 * Liste ↔ sahne bağlı vurgu: listede üstüne gelinen (ya da odaktaki) satır sahnede, sahnede
 * üstüne gelinen nesne listede vurgulanır. Listedeki öncelikli.
 */
export const useHighlight = create<{
  row: string | null;
  scene: string | null;
  setRow: (id: string | null) => void;
  setScene: (id: string | null) => void;
}>((set) => ({
  row: null,
  scene: null,
  setRow: (row) => set({ row }),
  setScene: (scene) => set((s) => (s.scene === scene ? s : { scene })),
}));
