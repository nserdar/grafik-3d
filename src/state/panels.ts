import { create } from 'zustand';

/** Görünüm çubuğundaki açılır paneller: aynı anda biri açık (komut paleti de açabilir). */
export type PanelName = 'bounds' | 'record' | 'export' | 'present';

export const usePanels = create<{
  open: PanelName | null;
  setOpen: (panel: PanelName | null) => void;
  toggle: (panel: PanelName) => void;
}>((set) => ({
  open: null,
  setOpen: (open) => set({ open }),
  toggle: (panel) => set((s) => ({ open: s.open === panel ? null : panel })),
}));
