export interface SceneTheme {
  background: number;
  grid: number;
  gridOpacity: number;
  axis: { x: number; y: number; z: number };
  label: string;
}

export const LIGHT_THEME: SceneTheme = {
  background: 0xf7f7f8,
  grid: 0x8a8a96,
  gridOpacity: 0.35,
  axis: { x: 0xd03a3a, y: 0x2f9e44, z: 0x2f6fd0 },
  label: '#3a3a44',
};

export const DARK_THEME: SceneTheme = {
  background: 0x141417,
  grid: 0x7a7a88,
  gridOpacity: 0.3,
  axis: { x: 0xff6b6b, y: 0x69db7c, z: 0x6ea8ff },
  label: '#c8c8d2',
};

/** Projektör: beyaz zemin, siyah yazı, koyu ızgara ve doygun eksen renkleri. */
export const PROJECTOR_THEME: SceneTheme = {
  background: 0xffffff,
  grid: 0x3c3c46,
  gridOpacity: 0.55,
  axis: { x: 0xc01818, y: 0x137a2a, z: 0x1446b8 },
  label: '#000000',
};
