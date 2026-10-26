import type { Material, Object3D } from 'three';

/** Nesne ağacındaki geometri, malzeme ve dokuları GPU'dan serbest bırakır. */
export function disposeObject(root: Object3D) {
  root.traverse((obj) => {
    const o = obj as Object3D & {
      geometry?: { dispose(): void };
      material?: Material | Material[];
    };
    o.geometry?.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      for (const value of Object.values(m)) {
        if (value && typeof value === 'object' && 'isTexture' in value) value.dispose();
      }
      m.dispose();
    }
  });
}
