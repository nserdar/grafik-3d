import type { Axis } from './classify.ts';

/**
 * Yüzey/eğri ekleri: düzlem kesiti, başka bir yüzeyle kesişim, koordinat düzlemlerine
 * izdüşüm. Kesişim başka bir satıra işaret eder: depoda satır kimliği (`Ref = string`),
 * paylaşım bağlantısında satır sırası (`Ref = number`; kimlikler yüklemede yenilenir).
 */
export interface SectionSettings<Ref = string> {
  slice: 'none' | Axis;
  sliceAt: string;
  /** Kesit düzlemini de (yarı saydam) göster. */
  plane: boolean;
  intersect: Ref | null;
  /** İzdüşüm düzlemlerinin normalleri: 'z' → xy düzlemi. */
  projection: Axis[];
}

export const DEFAULT_SECTIONS: SectionSettings<never> = {
  slice: 'none',
  sliceAt: '0',
  plane: true,
  intersect: null,
  projection: [],
};
