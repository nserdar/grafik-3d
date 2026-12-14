import { isCurvatureMode } from '../core/shading.ts';
import type { PlotObject } from './objects.ts';

/**
 * Temel (Calc III) ↔ İleri katmanlama: Temel düzeyde diferansiyel geometri araçları (eğrilik
 * boyaması, prob şekli, Gauss haritası, RMF çerçevesi, eğri ekleri, jeodezik) satırda gizlenir;
 * kalabalık azalır. Açık olan bir araç düzeyden bağımsız her zaman görünür (paylaşılan sahnede
 * ya da düzey değişince hiçbir şey sessizce kaybolmaz).
 */
export type AdvancedTool =
  'curvature' | 'shape' | 'gauss' | 'frame' | 'extras' | 'geodesic' | 'lines' | 'cas';

/** Satırda hangi ileri araçların anlamı var (girdi türüne göre). */
export interface ToolContext {
  /** Yüzey (eğri değil) ve boyanabilir */
  surface: boolean;
  /** Yüzey probu açık */
  surfaceProbe: boolean;
  /** Eğri probu açık */
  curveProbe: boolean;
  /** Jeodezik atılabilir */
  geodesic: boolean;
  /** Sembolik işlemler (CAS) uygulanabilir: açık ya da örtük yüzey */
  cas?: boolean;
}

export function isToolActive(obj: PlotObject, tool: AdvancedTool): boolean {
  switch (tool) {
    case 'curvature':
      return isCurvatureMode(obj.shading.colorMode) || obj.shading.colorMode === 'distance';
    case 'shape':
      return obj.probe.shape;
    case 'gauss':
      return obj.probe.gauss;
    case 'frame':
      return obj.probe.frame !== 'frenet';
    case 'extras':
      return obj.probe.extras.length > 0;
    case 'geodesic':
      return obj.geodesic.enabled;
    case 'lines':
      return obj.shading.lines !== 'none';
    case 'cas':
      // Kalıcı durumu yok (sonuç yeni satır olur)
      return false;
  }
}

function applicable(tool: AdvancedTool, ctx: ToolContext): boolean {
  switch (tool) {
    case 'curvature':
      return ctx.surface;
    case 'shape':
    case 'gauss':
      return ctx.surfaceProbe;
    case 'frame':
    case 'extras':
      return ctx.curveProbe;
    case 'geodesic':
    case 'lines':
      return ctx.geodesic;
    case 'cas':
      return ctx.cas === true;
  }
}

const TOOLS: readonly AdvancedTool[] = [
  'curvature',
  'shape',
  'gauss',
  'frame',
  'extras',
  'geodesic',
  'lines',
  'cas',
];

/** Görünür ileri araçlar ve Temel düzeyde gizlenen (uygulanabilir) araç sayısı. */
export function advancedTools(
  obj: PlotObject,
  ctx: ToolContext,
  advanced: boolean,
): { show: Record<AdvancedTool, boolean>; hidden: number } {
  const show = {} as Record<AdvancedTool, boolean>;
  let hidden = 0;
  for (const tool of TOOLS) {
    const can = applicable(tool, ctx);
    show[tool] = can && (advanced || isToolActive(obj, tool));
    if (can && !show[tool]) hidden++;
  }
  return { show, hidden };
}
