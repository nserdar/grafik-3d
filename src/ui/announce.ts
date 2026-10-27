import { create } from 'zustand';

/**
 * Ekran okuyucu duyuruları: tek bir aria-live bölgesi (bkz. Announcer). Aynı metin art arda
 * duyurulsun diye her duyuru bir sayaçla ayrılır.
 */
export const useAnnouncer = create<{ message: string; seq: number }>(() => ({
  message: '',
  seq: 0,
}));

export function announce(message: string) {
  useAnnouncer.setState((s) => ({ message, seq: s.seq + 1 }));
}
