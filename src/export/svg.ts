/**
 * SVG vektör dışa aktarımı: görünen satırların üçgenleri (dışa aktarım parçaları, kutuya
 * kırpılmış) ve eksenler kameradan izdüşürülür, ressam algoritmasıyla (uzaktan yakına,
 * öğe başına ortalama derinlik) sıralanıp dolgulu çokgen ve çizgi olarak yazılır: gizli
 * yüzeyler ve çizgiler öndeki dolgularla örtülür. Işık kameradan (çift yüzlü Lambert).
 * Kesişen üçgenlerde sıralama yaklaşıktır; gölgelendiricide çizilen ızgara/kontur çizgileri,
 * etiketler (eksen harfleri dışında) ve gölge yoktur. Görünüm kutusu içeriğe kırpılır.
 */
import type { ExportPart } from './formats.ts';

type V3 = [number, number, number];

export interface SvgLine {
  a: V3;
  b: V3;
  /** CSS rengi */
  color: string;
  /** Piksel */
  width: number;
}

export interface SvgLabel {
  at: V3;
  text: string;
  color: string;
}

export interface SvgScene {
  parts: readonly ExportPart[];
  lines: readonly SvgLine[];
  labels: readonly SvgLabel[];
  /** Dünya → ekran (piksel, y aşağı) ve derinlik (kameradan uzaklık); kameranın arkası null. */
  project: (p: V3) => [number, number, number] | null;
  /** Kamera konumu (ışık yönü için). */
  eye: V3;
  /** Arka plan (CSS rengi) ya da saydam. */
  background: string | null;
}

/** Doğrusal RGB → sRGB onaltılık. */
export function linearToHex([r, g, b]: readonly number[]): string {
  const c = (v: number) => {
    const x = Math.min(1, Math.max(0, v!));
    const s = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
    return Math.round(s * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${c(r!)}${c(g!)}${c(b!)}`;
}

const AMBIENT = 0.35;
/** Çizgiler bu uzunlukta parçalara bölünür (dünya birimi oranı): üçgenlerle doğru sıralansın. */
const LINE_PIECES = 24;
/** Bu alandan (px²) küçük üçgenler atlanır. */
const MIN_AREA = 0.02;
const MARGIN = 12;

const f = (v: number) => (Math.round(v * 10) / 10).toString();

export function renderSvg(scene: SvgScene): { svg: string; triangles: number } {
  const items: { depth: number; el: string }[] = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const grow = (x: number, y: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  let triangles = 0;

  for (const part of scene.parts) {
    const { positions, colors } = part.tris;
    const opacity = part.opacity < 1 ? ` fill-opacity="${f(part.opacity)}" stroke-opacity="0"` : '';
    for (let t = 0; t < positions.length; t += 9) {
      const p = [0, 1, 2].map(
        (k) => [positions[t + 3 * k]!, positions[t + 3 * k + 1]!, positions[t + 3 * k + 2]!] as V3,
      );
      const s = p.map(scene.project);
      if (s.some((q) => q === null)) continue;
      const [a, b, c] = s as [
        [number, number, number],
        [number, number, number],
        [number, number, number],
      ];
      const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
      if (area < MIN_AREA) continue;
      // Normal ve ışık (kameradan, çift yüzlü)
      const e1 = [p[1]![0] - p[0]![0], p[1]![1] - p[0]![1], p[1]![2] - p[0]![2]];
      const e2 = [p[2]![0] - p[0]![0], p[2]![1] - p[0]![1], p[2]![2] - p[0]![2]];
      const n = [
        e1[1]! * e2[2]! - e1[2]! * e2[1]!,
        e1[2]! * e2[0]! - e1[0]! * e2[2]!,
        e1[0]! * e2[1]! - e1[1]! * e2[0]!,
      ];
      const centroid = [0, 1, 2].map((i) => (p[0]![i]! + p[1]![i]! + p[2]![i]!) / 3);
      const view = scene.eye.map((e, i) => e - centroid[i]!);
      const nl = Math.hypot(...n) * Math.hypot(...view) || 1;
      const lambert = Math.abs(n[0]! * view[0]! + n[1]! * view[1]! + n[2]! * view[2]!) / nl;
      const light = AMBIENT + (1 - AMBIENT) * lambert;
      const base = colors
        ? [0, 1, 2].map((i) => (colors[t + i]! + colors[t + 3 + i]! + colors[t + 6 + i]!) / 3)
        : part.color;
      const hex = linearToHex(base.map((v) => v * light));
      const pts = `${f(a[0])},${f(a[1])} ${f(b[0])},${f(b[1])} ${f(c[0])},${f(c[1])}`;
      // Aynı renkte ince kontur: komşu üçgenler arasındaki kenar yumuşatma boşluklarını kapatır
      items.push({
        depth: (a[2] + b[2] + c[2]) / 3,
        el: `<polygon points="${pts}" fill="${hex}" stroke="${hex}"${opacity}/>`,
      });
      for (const q of [a, b, c]) grow(q[0], q[1]);
      triangles++;
    }
  }

  for (const line of scene.lines) {
    for (let k = 0; k < LINE_PIECES; k++) {
      const at = (s: number): V3 => [
        line.a[0] + s * (line.b[0] - line.a[0]),
        line.a[1] + s * (line.b[1] - line.a[1]),
        line.a[2] + s * (line.b[2] - line.a[2]),
      ];
      const p = scene.project(at(k / LINE_PIECES));
      const q = scene.project(at((k + 1) / LINE_PIECES));
      if (!p || !q) continue;
      items.push({
        // Çizgi, üzerinde durduğu yüzeyin önünde kalsın
        depth: (p[2] + q[2]) / 2 - 1e-6,
        el: `<line x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(q[0])}" y2="${f(q[1])}" stroke="${line.color}" stroke-width="${line.width}" stroke-linecap="round"/>`,
      });
      grow(p[0], p[1]);
      grow(q[0], q[1]);
    }
  }

  const texts: string[] = [];
  for (const label of scene.labels) {
    const p = scene.project(label.at);
    if (!p) continue;
    grow(p[0], p[1]);
    const esc = label.text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    texts.push(
      `<text x="${f(p[0])}" y="${f(p[1])}" fill="${label.color}" font-family="system-ui, sans-serif" font-size="16" font-style="italic" text-anchor="middle" dominant-baseline="middle">${esc}</text>`,
    );
  }

  items.sort((a, b) => b.depth - a.depth);
  if (!Number.isFinite(minX)) {
    minX = minY = 0;
    maxX = maxY = 1;
  }
  const x0 = minX - MARGIN;
  const y0 = minY - MARGIN;
  const w = maxX - minX + 2 * MARGIN;
  const h = maxY - minY + 2 * MARGIN;
  const bg = scene.background
    ? `<rect x="${f(x0)}" y="${f(y0)}" width="${f(w)}" height="${f(h)}" fill="${scene.background}"/>`
    : '';
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(x0)} ${f(y0)} ${f(w)} ${f(h)}" width="${Math.ceil(w)}" height="${Math.ceil(h)}">`,
    bg,
    `<g stroke-width="0.5" stroke-linejoin="round">`,
    ...items.map((i) => i.el),
    `</g>`,
    ...texts,
    `</svg>`,
  ]
    .filter(Boolean)
    .join('\n');
  return { svg, triangles };
}
