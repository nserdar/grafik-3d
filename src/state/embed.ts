import { hashForScene, type SharedScene } from './share.ts';

/** Gömme kipi (`?embed=1`): panelsiz, yalnızca sahne; adımlar varsa sunum çubuğu. */
export function isEmbed(search = location.search): boolean {
  return new URLSearchParams(search).get('embed') === '1';
}

/** Sahneyi panelsiz gösteren iframe kodu. */
export function embedCode(scene: SharedScene, base: string): string {
  const src = `${base}?embed=1${hashForScene(scene)}`;
  return `<iframe src="${src.replace(/"/g, '&quot;')}" width="800" height="500" style="border:0;border-radius:8px" allow="fullscreen" allowfullscreen loading="lazy" title="Grafik 3D"></iframe>`;
}
