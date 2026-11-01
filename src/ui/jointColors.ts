/** Eklem serisi rengi: sabit sırayla 8 doğrulanmış kategori; sonrası çevrilmez, soluk gri. */
export const JOINT_SLOTS = 8;

export function jointColor(i: number): string {
  return i < JOINT_SLOTS ? `var(--joint-${i + 1})` : 'var(--muted)';
}
