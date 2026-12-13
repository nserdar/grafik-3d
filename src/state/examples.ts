import { DEFAULT_ANIMATION, type AnimationSettings } from '../core/animate.ts';
import { DEFAULT_DH, type DhSettings } from '../core/dh.ts';
import { presetSliders, ROBOT_PRESETS, type RobotPreset } from '../core/robots.ts';
import { DEFAULT_GEODESIC, type GeodesicSettings } from '../core/geodesicSettings.ts';
import { DEFAULT_PROBE } from '../core/probe.ts';
import { DEFAULT_SECTIONS, type SectionSettings } from '../core/sections.ts';
import { DEFAULT_SHADING, type ShadingSettings } from '../core/shading.ts';
import {
  DEFAULT_CURL,
  DEFAULT_FIELD,
  DEFAULT_STREAM,
  type FieldSettings,
} from '../geometry/field.ts';
import { OBJECT_COLORS } from '../scene/objects.ts';
import type { SharedObject, SharedScene } from './share.ts';

/**
 * Örnek galerisi: tek tıkla yüklenen hazır sahneler. Paylaşım biçimindedir (SharedScene),
 * yükleme bağlantıdan açmakla aynı yoldan geçer; geri al ile önceki sahneye dönülebilir.
 */
export type ExampleGroup =
  'surfaces' | 'classics' | 'calculus' | 'em' | 'dynamics' | 'robotics' | 'traps';

export interface Example {
  id: string;
  group: ExampleGroup;
  title: { tr: string; en: string; de: string };
  scene: SharedScene;
}

interface ObjectPatch {
  color?: string;
  sections?: Partial<SectionSettings<number>>;
  t?: [string, string];
  u?: [string, string];
  v?: [string, string];
  slider?: [string, string];
  field?: Partial<FieldSettings>;
  shading?: Partial<ShadingSettings>;
  animation?: Partial<AnimationSettings>;
  geodesic?: Partial<GeodesicSettings>;
  dh?: DhSettings;
}

/** Satır: renkler sırayla Okabe–Ito paletinden. */
function rows(...items: (string | [string, ObjectPatch])[]): SharedObject[] {
  return items.map((item, i) => {
    const [latex, p] = typeof item === 'string' ? [item, {}] : item;
    return {
      latex,
      color: p.color ?? OBJECT_COLORS[i % OBJECT_COLORS.length]!,
      visible: true,
      tRange: p.t ?? ['0', '2\\pi'],
      uRange: p.u ?? ['0', '2\\pi'],
      vRange: p.v ?? ['0', '\\pi'],
      slider: p.slider ?? ['-10', '10'],
      field: { ...DEFAULT_FIELD, ...p.field },
      shading: { ...DEFAULT_SHADING, ...p.shading },
      animation: { ...DEFAULT_ANIMATION, ...p.animation },
      probe: DEFAULT_PROBE,
      sections: { ...DEFAULT_SECTIONS, ...p.sections },
      geodesic: { ...DEFAULT_GEODESIC, ...p.geodesic },
      dh: p.dh ?? DEFAULT_DH,
    };
  });
}

type Axis = readonly [string, string];

function scene(
  objects: SharedObject[],
  bounds: { x?: Axis; y?: Axis; z?: Axis } = {},
  equalScale = false,
): SharedScene {
  const d: Axis = ['-5', '5'];
  return { objects, bounds: { x: bounds.x ?? d, y: bounds.y ?? d, z: bounds.z ?? d }, equalScale };
}

const HEIGHT: Partial<ShadingSettings> = { colorMode: 'height', contours: true };
/** Gauss eğriliğine göre boyama (klasik yüzeylerde): izometri ve sabit K görünsün. */
const CURVATURE: Partial<ShadingSettings> = { colorMode: 'K', grid: true };

const BASE_EXAMPLES: readonly Example[] = [
  {
    id: 'saddle',
    group: 'surfaces',
    title: { tr: 'Eyer yüzeyi', en: 'Saddle', de: 'Sattel' },
    scene: scene(rows(['z=\\frac{x^2-y^2}{2}', { shading: HEIGHT }]), {
      x: ['-3', '3'],
      y: ['-3', '3'],
    }),
  },
  {
    id: 'ripple',
    group: 'surfaces',
    title: { tr: 'Dalgalanma', en: 'Ripple', de: 'Welle' },
    scene: scene(
      rows([
        'z=2\\cos\\left(\\sqrt{x^2+y^2}\\right)e^{-\\frac{x^2+y^2}{30}}',
        { shading: { colorMode: 'height' } },
      ]),
      { x: ['-8', '8'], y: ['-8', '8'], z: ['-3', '3'] },
    ),
  },
  {
    id: 'wave',
    group: 'surfaces',
    title: {
      tr: 'Hareketli dalga (▶ ile oynat)',
      en: 'Moving wave (press ▶)',
      de: 'Laufende Welle (▶ drücken)',
    },
    scene: scene(
      rows(
        ['z=\\sin\\left(x-a\\right)\\cos\\left(\\frac{y}{2}\\right)', { shading: HEIGHT }],
        ['a=0', { slider: ['0', '2\\pi'], animation: { mode: 'loop', speed: 0.5 } }],
      ),
    ),
  },
  {
    id: 'torus',
    group: 'surfaces',
    title: { tr: 'Simit (torus)', en: 'Torus', de: 'Torus' },
    scene: scene(
      rows([
        '\\left(\\left(3+\\cos v\\right)\\cos u,\\left(3+\\cos v\\right)\\sin u,\\sin v\\right)',
        { v: ['0', '2\\pi'] },
      ]),
      {},
      true,
    ),
  },
  {
    id: 'mobius',
    group: 'surfaces',
    title: { tr: 'Möbius şeridi', en: 'Möbius strip', de: 'Möbiusband' },
    scene: scene(
      rows([
        '\\left(\\left(3+v\\cos\\frac{u}{2}\\right)\\cos u,\\left(3+v\\cos\\frac{u}{2}\\right)\\sin u,v\\sin\\frac{u}{2}\\right)',
        { v: ['-1', '1'] },
      ]),
      {},
      true,
    ),
  },
  {
    id: 'sphere-plane',
    group: 'surfaces',
    title: { tr: 'Küre ve düzlem', en: 'Sphere and plane', de: 'Kugel und Ebene' },
    scene: scene(
      rows(
        [
          'x^2+y^2+z^2=9',
          { sections: { intersect: 1, projection: ['z'] }, shading: { opacity: 0.7 } },
        ],
        'z=\\frac{x}{2}+1',
      ),
      {},
      true,
    ),
  },
  {
    id: 'hyperboloid',
    group: 'surfaces',
    title: {
      tr: 'Tek kanatlı hiperboloit',
      en: 'Hyperboloid of one sheet',
      de: 'Einschaliges Hyperboloid',
    },
    scene: scene(rows(['x^2+y^2-z^2=1', { shading: { colorMode: 'height' } }]), {
      x: ['-3', '3'],
      y: ['-3', '3'],
      z: ['-3', '3'],
    }),
  },
  {
    id: 'helix',
    group: 'surfaces',
    title: { tr: 'Helis', en: 'Helix', de: 'Schraubenlinie' },
    scene: scene(
      rows([
        '\\left(2\\cos t,2\\sin t,\\frac{t}{4}\\right)',
        { t: ['-4\\pi', '4\\pi'], shading: { colorMode: 'height' } },
      ]),
      {},
      true,
    ),
  },
  {
    id: 'trefoil',
    group: 'surfaces',
    title: { tr: 'Yonca düğümü', en: 'Trefoil knot', de: 'Kleeblattknoten' },
    scene: scene(
      rows(
        '\\left(\\sin t+2\\sin\\left(2t\\right),\\cos t-2\\cos\\left(2t\\right),-\\sin\\left(3t\\right)\\right)',
      ),
      { x: ['-4', '4'], y: ['-4', '4'], z: ['-4', '4'] },
      true,
    ),
  },
  {
    id: 'frenet',
    group: 'surfaces',
    title: {
      tr: "κ ve τ'dan eğri: helis, çember, klotoid",
      en: 'Curve from κ and τ: helix, circle, clothoid',
      de: 'Kurve aus κ und τ: Helix, Kreis, Klothoide',
    },
    scene: scene(
      rows(
        ['k=1', { slider: ['0', '2'] }],
        ['w=0.3', { slider: ['-1.5', '1.5'] }],
        ['frenet\\left(k,w\\right)', { t: ['0', '4\\pi'] }],
        ['frenet\\left(s,0\\right)', { t: ['-4', '4'] }],
      ),
      { x: ['-4', '4'], y: ['-4', '4'], z: ['-4', '4'] },
      true,
    ),
  },
  {
    id: 'vectors',
    group: 'surfaces',
    title: { tr: 'Noktalar ve vektörler', en: 'Points and vectors', de: 'Punkte und Vektoren' },
    scene: scene(
      rows(
        'p=\\left(1,2,3\\right)',
        'q=\\left(-2,1,1\\right)',
        'vector\\left(p,q\\right)',
        '\\left\\langle3,0,4\\right\\rangle',
        'segment\\left(p,\\left(0,0,0\\right)\\right)',
      ),
      {},
      true,
    ),
  },
  {
    id: 'cylindrical',
    group: 'surfaces',
    title: {
      tr: 'Silindirik giriş: r = f(θ, z)',
      en: 'Cylindrical input: r = f(θ, z)',
      de: 'Zylinderkoordinaten: r = f(θ, z)',
    },
    scene: scene(
      rows(['r=2+\\frac{1}{2}\\sin\\left(3\\theta\\right)\\cos z', { shading: HEIGHT }]),
      {},
      true,
    ),
  },
  {
    id: 'polar-surface',
    group: 'surfaces',
    title: {
      tr: 'Maymun eyeri: z = r³ cos 3θ',
      en: 'Monkey saddle: z = r³ cos 3θ',
      de: 'Affensattel: z = r³ cos 3θ',
    },
    scene: scene(
      rows(['z=r^3\\cos\\left(3\\theta\\right)\\left\\{r\\le1.5\\right\\}', { shading: HEIGHT }]),
      {
        x: ['-2', '2'],
        y: ['-2', '2'],
        z: ['-4', '4'],
      },
    ),
  },
  {
    id: 'spherical',
    group: 'surfaces',
    title: {
      tr: 'Küresel giriş: ρ = f(θ, φ)',
      en: 'Spherical input: ρ = f(θ, φ)',
      de: 'Kugelkoordinaten: ρ = f(θ, φ)',
    },
    scene: scene(
      rows([
        '\\rho=2+\\frac{1}{2}\\sin\\left(4\\theta\\right)\\sin^2\\varphi',
        { shading: HEIGHT },
      ]),
      {},
      true,
    ),
  },
  // Klasik yüzeyler: minimal yüzeyler (H = 0), sabit negatif eğrilik, kendini kesenler.
  {
    id: 'catenoid',
    group: 'classics',
    title: {
      tr: 'Katenoid (minimal, K < 0)',
      en: 'Catenoid (minimal, K < 0)',
      de: 'Katenoid (minimal, K < 0)',
    },
    scene: scene(
      rows([
        '\\left(\\cosh v\\cos u,\\cosh v\\sin u,v\\right)',
        { v: ['-1.5', '1.5'], shading: CURVATURE },
      ]),
      { x: ['-3', '3'], y: ['-3', '3'], z: ['-3', '3'] },
      true,
    ),
  },
  {
    id: 'helicoid',
    group: 'classics',
    title: {
      tr: 'Helikoid (minimal, cetvelli)',
      en: 'Helicoid (minimal, ruled)',
      de: 'Helikoid (minimal, Regelfläche)',
    },
    scene: scene(
      rows([
        '\\left(\\sinh v\\sin u,-\\sinh v\\cos u,u\\right)',
        { u: ['-\\pi', '\\pi'], v: ['-1.5', '1.5'], shading: CURVATURE },
      ]),
      { x: ['-3.5', '3.5'], y: ['-3.5', '3.5'], z: ['-3.5', '3.5'] },
      true,
    ),
  },
  {
    id: 'bending',
    group: 'classics',
    title: {
      tr: 'Katenoid ↔ helikoid bükme (▶; K renkleri noktada sabit: izometri)',
      en: 'Catenoid ↔ helicoid bending (▶; K colours stay put: isometry)',
      de: 'Biegung Katenoid ↔ Helikoid (▶; K-Farben bleiben: Isometrie)',
    },
    scene: scene(
      rows(
        [
          '\\alpha=0',
          { slider: ['0', '\\frac{\\pi}{2}'], animation: { mode: 'bounce', speed: 0.5 } },
        ],
        [
          '\\left(\\cos\\alpha\\sinh v\\sin u+\\sin\\alpha\\cosh v\\cos u,-\\cos\\alpha\\sinh v\\cos u+\\sin\\alpha\\cosh v\\sin u,u\\cos\\alpha+v\\sin\\alpha\\right)',
          { u: ['-\\pi', '\\pi'], v: ['-1.5', '1.5'], shading: CURVATURE },
        ],
      ),
      { x: ['-3.5', '3.5'], y: ['-3.5', '3.5'], z: ['-3.5', '3.5'] },
      true,
    ),
  },
  {
    id: 'enneper',
    group: 'classics',
    title: {
      tr: 'Enneper yüzeyi (minimal, kendini keser)',
      en: 'Enneper surface (minimal, self-intersecting)',
      de: 'Enneper-Fläche (minimal, selbstdurchdringend)',
    },
    scene: scene(
      rows([
        '\\left(v\\cos u-\\frac{v^3\\cos\\left(3u\\right)}{3},-v\\sin u-\\frac{v^3\\sin\\left(3u\\right)}{3},v^2\\cos\\left(2u\\right)\\right)',
        { v: ['0', '1.6'], shading: CURVATURE },
      ]),
      { x: ['-3', '3'], y: ['-3', '3'], z: ['-3', '3'] },
      true,
    ),
  },
  {
    id: 'scherk',
    group: 'classics',
    title: {
      tr: 'Scherk yüzeyi (minimal, dama tahtası)',
      en: "Scherk's surface (minimal, checkerboard)",
      de: 'Scherksche Fläche (minimal, Schachbrett)',
    },
    scene: scene(
      rows(['z=\\ln\\left(\\frac{\\cos y}{\\cos x}\\right)', { shading: CURVATURE }]),
      { x: ['-4.6', '4.6'], y: ['-4.6', '4.6'], z: ['-4', '4'] },
      true,
    ),
  },
  {
    id: 'pseudosphere',
    group: 'classics',
    title: {
      tr: 'Psödoküre (her yerde K = −1)',
      en: 'Pseudosphere (K = −1 everywhere)',
      de: 'Pseudosphäre (überall K = −1)',
    },
    scene: scene(
      rows([
        '\\left(\\frac{\\cos u}{\\cosh v},\\frac{\\sin u}{\\cosh v},v-\\tanh v\\right)',
        { v: ['-4', '4'], shading: CURVATURE },
      ]),
      { x: ['-1.5', '1.5'], y: ['-1.5', '1.5'], z: ['-3.5', '3.5'] },
      true,
    ),
  },
  {
    id: 'kuen',
    group: 'classics',
    title: {
      tr: 'Kuen yüzeyi (K = −1, kendini keser)',
      en: "Kuen's surface (K = −1, self-intersecting)",
      de: 'Kuensche Fläche (K = −1, selbstdurchdringend)',
    },
    scene: scene(
      rows([
        '\\left(\\frac{2\\left(\\cos u+u\\sin u\\right)\\sin v}{1+u^2\\sin^2v},\\frac{2\\left(\\sin u-u\\cos u\\right)\\sin v}{1+u^2\\sin^2v},\\ln\\left(\\tan\\frac{v}{2}\\right)+\\frac{2\\cos v}{1+u^2\\sin^2v}\\right)',
        { u: ['-4.5', '4.5'], v: ['0.05', '3.09'], shading: CURVATURE },
      ]),
      { x: ['-2.5', '2.5'], y: ['-2.5', '2.5'], z: ['-1.5', '3.5'] },
      true,
    ),
  },
  {
    id: 'dini',
    group: 'classics',
    title: {
      tr: 'Dini yüzeyi (burgulu psödoküre, sabit K = −1/(1 + 0,2²) ≈ −0,96)',
      en: "Dini's surface (twisted pseudosphere, constant K = −1/(1 + 0.2²) ≈ −0.96)",
      de: 'Dinische Fläche (verdrillte Pseudosphäre, konstantes K = −1/(1 + 0,2²) ≈ −0,96)',
    },
    scene: scene(
      rows([
        '\\left(\\cos u\\sin v,\\sin u\\sin v,\\cos v+\\ln\\left(\\tan\\frac{v}{2}\\right)+0.2u\\right)',
        { u: ['0', '4\\pi'], v: ['0.1', '2'], shading: CURVATURE },
      ]),
      { x: ['-1.5', '1.5'], y: ['-1.5', '1.5'], z: ['-3.5', '3.5'] },
      true,
    ),
  },
  {
    id: 'klein',
    group: 'classics',
    title: {
      tr: 'Klein şişesi (8 biçimli, yönlendirilemez)',
      en: 'Klein bottle (figure-8, non-orientable)',
      de: 'Kleinsche Flasche (Achterform, nicht orientierbar)',
    },
    scene: scene(
      rows([
        '\\left(\\left(2+\\cos\\frac{u}{2}\\sin v-\\sin\\frac{u}{2}\\sin\\left(2v\\right)\\right)\\cos u,\\left(2+\\cos\\frac{u}{2}\\sin v-\\sin\\frac{u}{2}\\sin\\left(2v\\right)\\right)\\sin u,\\sin\\frac{u}{2}\\sin v+\\cos\\frac{u}{2}\\sin\\left(2v\\right)\\right)',
        { v: ['0', '2\\pi'], shading: HEIGHT },
      ]),
      { x: ['-3.5', '3.5'], y: ['-3.5', '3.5'], z: ['-3.5', '3.5'] },
      true,
    ),
  },
  {
    id: 'roman',
    group: 'classics',
    title: {
      tr: 'Steiner Roma yüzeyi (örtük)',
      en: 'Steiner Roman surface (implicit)',
      de: 'Römische Fläche von Steiner (implizit)',
    },
    scene: scene(
      rows(['x^2y^2+y^2z^2+z^2x^2-xyz=0', { shading: HEIGHT }]),
      { x: ['-0.6', '0.6'], y: ['-0.6', '0.6'], z: ['-0.6', '0.6'] },
      true,
    ),
  },
  // Robotik: koordinat çerçeveleri (4 × 4 homojen dönüşümler)
  {
    id: 'frames',
    group: 'robotics',
    title: {
      tr: 'Çerçeve bileşkesi T₂ = T₁·rotz(θ)·trans(1,5; 0; 0) (▶)',
      en: 'Frame composition T₂ = T₁·rotz(θ)·trans(1.5, 0, 0) (▶)',
      de: 'Verkettung von Koordinatensystemen T₂ = T₁·rotz(θ)·trans(1.5, 0, 0) (▶)',
    },
    scene: scene(
      rows(
        ['\\theta=0', { slider: ['0', '2\\pi'], animation: { mode: 'loop', speed: 0.5 } }],
        'T_1=\\operatorname{trans}\\left(1,0,0.5\\right)\\operatorname{rotz}\\left(\\theta\\right)',
        'T_2=T_1\\operatorname{trans}\\left(1.5,0,0\\right)\\operatorname{rotx}\\left(2\\theta\\right)',
        'T_3=T_2\\begin{pmatrix}0&0&1&0\\\\0&1&0&0\\\\-1&0&0&1\\\\0&0&0&1\\end{pmatrix}',
      ),
      { x: ['-3', '3'], y: ['-3', '3'], z: ['-1.5', '3'] },
      true,
    ),
  },
  {
    id: 'dh-3r',
    group: 'robotics',
    title: {
      tr: 'DH tablosu: dirsekli 3R kol (DH ↔ MDH dönüştürücü, T₀ₙ denetimi) (▶)',
      en: 'DH table: articulated 3R arm (DH ↔ MDH converter, T₀ₙ check) (▶)',
      de: 'DH-Tabelle: Knickarm 3R (Umwandlung DH ↔ MDH, T₀ₙ-Prüfung) (▶)',
    },
    scene: scene(
      rows(
        ['q_1=0.6', { slider: ['-\\pi', '\\pi'] }],
        ['q_2=0.5', { slider: ['-\\pi', '\\pi'], animation: { mode: 'bounce', speed: 0.5 } }],
        ['q_3=-1', { slider: ['-\\pi', '\\pi'] }],
        [
          'R=\\operatorname{dh}',
          {
            dh: {
              rows: [
                {
                  theta: 'q_1',
                  d: '0.5',
                  a: '0',
                  alpha: '\\frac{\\pi}{2}',
                  joint: 'R',
                  convention: 'std',
                },
                { theta: 'q_2', d: '0', a: '1', alpha: '0', joint: 'R', convention: 'std' },
                { theta: 'q_3', d: '0', a: '0.8', alpha: '0', joint: 'R', convention: 'std' },
              ],
              trace: true,
            },
          },
        ],
      ),
      { x: ['-2', '2'], y: ['-2', '2'], z: ['-0.5', '2.5'] },
      true,
    ),
  },
  {
    id: 'gimbal',
    group: 'robotics',
    title: {
      tr: 'Gimbal kilidi: ZYX halkaları — θ → ±90° iken dış ve orta halka çakışır (▶)',
      en: 'Gimbal lock: ZYX rings — at θ → ±90° the outer and middle rings coincide (▶)',
      de: 'Gimbal Lock: ZYX-Ringe — bei θ → ±90° fallen äußerer und mittlerer Ring zusammen (▶)',
    },
    scene: scene(
      rows(
        ['\\psi=0.6', { slider: ['-\\pi', '\\pi'] }],
        [
          '\\theta=0.3',
          {
            slider: ['-\\frac{\\pi}{2}', '\\frac{\\pi}{2}'],
            animation: { mode: 'bounce', speed: 0.25 },
          },
        ],
        ['\\phi=0.4', { slider: ['-\\pi', '\\pi'] }],
        'R=\\operatorname{rotz}\\left(\\psi\\right)\\operatorname{roty}\\left(\\theta\\right)\\operatorname{rotx}\\left(\\phi\\right)',
        '\\left(-1.8\\sin t\\sin\\psi,1.8\\sin t\\cos\\psi,1.8\\cos t\\right)',
        '\\left(1.6\\left(-\\cos t\\sin\\psi+\\sin t\\cos\\psi\\cos\\theta\\right),1.6\\left(\\cos t\\cos\\psi+\\sin t\\sin\\psi\\cos\\theta\\right),-1.6\\sin t\\sin\\theta\\right)',
        '\\left(1.4\\left(\\cos t\\cos\\psi\\cos\\theta+\\sin t\\left(\\cos\\psi\\sin\\theta\\cos\\phi+\\sin\\psi\\sin\\phi\\right)\\right),1.4\\left(\\cos t\\sin\\psi\\cos\\theta+\\sin t\\left(\\sin\\psi\\sin\\theta\\cos\\phi-\\cos\\psi\\sin\\phi\\right)\\right),1.4\\left(-\\cos t\\sin\\theta+\\sin t\\cos\\theta\\cos\\phi\\right)\\right)',
      ),
      { x: ['-2.2', '2.2'], y: ['-2.2', '2.2'], z: ['-2.2', '2.2'] },
      true,
    ),
  },
  {
    id: 'manipulability',
    group: 'robotics',
    title: {
      tr: 'Manipülabilite: 2R kolda hız elipsoidi, q₂ → 0 iken tekillik (▶)',
      en: 'Manipulability: velocity ellipsoid of a 2R arm, singular as q₂ → 0 (▶)',
      de: 'Manipulierbarkeit: Geschwindigkeitsellipsoid eines 2R-Arms, singulär für q₂ → 0 (▶)',
    },
    scene: scene(
      rows(
        ['q_1=0.5', { slider: ['-\\pi', '\\pi'] }],
        ['q_2=1.5', { slider: ['0', '\\pi'], animation: { mode: 'bounce', speed: 0.25 } }],
        [
          'R=\\operatorname{dh}',
          {
            dh: {
              rows: [
                { theta: 'q_1', d: '0', a: '1', alpha: '0', joint: 'R', convention: 'std' },
                { theta: 'q_2', d: '0', a: '0.8', alpha: '0', joint: 'R', convention: 'std' },
              ],
              trace: false,
              ellipsoid: 'velocity',
            },
          },
        ],
      ),
      { x: ['-2.2', '2.2'], y: ['-2.2', '2.2'], z: ['-1', '1'] },
      true,
    ),
  },
  {
    id: 'trajectory',
    group: 'robotics',
    title: {
      tr: 'Eklem yörüngesi: kuintik A → B, q, q̇, q̈ grafikleri ve uç izi',
      en: 'Joint trajectory: quintic A → B, q, q̇, q̈ charts and tip trace',
      de: 'Gelenktrajektorie: quintisch A → B, Diagramme q, q̇, q̈ und Spur der Spitze',
    },
    scene: scene(
      rows(
        ['q_1=-0.8', { slider: ['-\\pi', '\\pi'] }],
        ['q_2=0.4', { slider: ['-\\pi', '\\pi'] }],
        ['q_3=-0.6', { slider: ['-\\pi', '\\pi'] }],
        [
          'R=\\operatorname{dh}',
          {
            dh: {
              rows: [
                {
                  theta: 'q_1',
                  d: '0.5',
                  a: '0',
                  alpha: '\\frac{\\pi}{2}',
                  joint: 'R',
                  convention: 'std',
                },
                { theta: 'q_2', d: '0', a: '1', alpha: '0', joint: 'R', convention: 'std' },
                { theta: 'q_3', d: '0', a: '0.8', alpha: '0', joint: 'R', convention: 'std' },
              ],
              trace: true,
              trajectory: {
                profile: 'quintic',
                duration: 3,
                blend: 1 / 3,
                a: [-0.8, 0.4, -0.6],
                b: [1.2, 1.1, -1.6],
              },
            },
          },
        ],
      ),
      { x: ['-2', '2'], y: ['-2', '2'], z: ['-0.5', '2.5'] },
      true,
    ),
  },
  {
    id: 'exercise-table',
    group: 'robotics',
    title: {
      tr: 'Alıştırma: 3R kolun DH tablosunu bul (hedef robot hayalet)',
      en: 'Exercise: find the DH table of a 3R arm (target as a ghost)',
      de: 'Übung: DH-Tabelle eines 3R-Arms finden (Ziel als Geist)',
    },
    scene: scene(
      rows(
        ['q_1=0.6', { slider: ['-\\pi', '\\pi'] }],
        ['q_2=0.5', { slider: ['-\\pi', '\\pi'] }],
        ['q_3=-0.9', { slider: ['-\\pi', '\\pi'] }],
        [
          'R=\\operatorname{dh}',
          {
            dh: {
              rows: ['q_1', 'q_2', 'q_3'].map((theta) => ({
                theta,
                d: '0',
                a: '0',
                alpha: '0',
                joint: 'R' as const,
                convention: 'std' as const,
              })),
              trace: false,
              exercise: {
                kind: 'table',
                answer: [
                  {
                    theta: 'q_1',
                    d: '0.5',
                    a: '0',
                    alpha: '\\frac{\\pi}{2}',
                    joint: 'R',
                    convention: 'std',
                  },
                  { theta: 'q_2', d: '0', a: '1', alpha: '0', joint: 'R', convention: 'std' },
                  { theta: 'q_3', d: '0', a: '0.8', alpha: '0', joint: 'R', convention: 'std' },
                ],
              },
            },
          },
        ],
      ),
      { x: ['-2', '2'], y: ['-2', '2'], z: ['-0.5', '2.5'] },
      true,
    ),
  },
  {
    id: 'exercise-tip',
    group: 'robotics',
    title: {
      tr: 'Alıştırma: 2R kolun ucu nerede? (tahmin et, sonra göster)',
      en: 'Exercise: where is the tip of a 2R arm? (predict, then reveal)',
      de: 'Übung: wo ist die Spitze eines 2R-Arms? (vorhersagen, dann aufdecken)',
    },
    scene: scene(
      rows(
        ['q_1=0.5', { slider: ['-\\pi', '\\pi'] }],
        ['q_2=1', { slider: ['-\\pi', '\\pi'] }],
        [
          'R=\\operatorname{dh}',
          {
            dh: {
              rows: DEFAULT_DH.rows,
              trace: false,
              exercise: { kind: 'tip', answer: DEFAULT_DH.rows },
            },
          },
        ],
      ),
      { x: ['-2.5', '2.5'], y: ['-2.5', '2.5'], z: ['-1', '1'] },
      true,
    ),
  },
  {
    id: 'slerp',
    group: 'robotics',
    title: {
      tr: 'slerp ile doğrusal karışım: L = (1 − s)A + sB katı değil (▶)',
      en: 'slerp vs linear blend: L = (1 − s)A + sB is not rigid (▶)',
      de: 'slerp vs. lineare Mischung: L = (1 − s)A + sB ist nicht starr (▶)',
    },
    scene: scene(
      rows(
        ['s=0', { slider: ['0', '1'], animation: { mode: 'bounce', speed: 0.25 } }],
        'A=\\operatorname{trans}\\left(-2,-1,0\\right)',
        'B=\\operatorname{trans}\\left(2,1,1\\right)\\operatorname{rotz}\\left(2.5\\right)\\operatorname{rotx}\\left(1\\right)',
        'S=\\operatorname{slerp}\\left(A,B,s\\right)',
        'L=\\left(1-s\\right)A+sB',
      ),
      { x: ['-3.5', '3.5'], y: ['-3.5', '3.5'], z: ['-2', '3'] },
      true,
    ),
  },
  {
    id: 'gradient',
    group: 'calculus',
    title: { tr: 'Gradyan alanı', en: 'Gradient field', de: 'Gradientenfeld' },
    scene: scene(
      rows(
        ['f\\left(x,y\\right)=3e^{-\\frac{x^2+y^2}{6}}', { shading: { colorMode: 'height' } }],
        ['\\nabla f', { field: { slice: 'z', sliceAt: '0', density: 12 } }],
      ),
    ),
  },
  {
    id: 'helmholtz-split',
    group: 'calculus',
    title: {
      tr: 'Helmholtz ayrışımı: kaynak + girdap',
      en: 'Helmholtz decomposition: source + vortex',
      de: 'Helmholtz-Zerlegung: Quelle + Wirbel',
    },
    scene: scene(
      rows([
        'F=\\left(\\left(-2x-y\\right)e^{-x^2-y^2-z^2},\\left(x-2y\\right)e^{-x^2-y^2-z^2},-2ze^{-x^2-y^2-z^2}\\right)',
        {
          field: {
            slice: 'z',
            sliceAt: '0',
            density: 14,
            scale: 'normalize',
            helmholtz: 'solenoidal',
            map: { quantity: 'div', axis: 'z', at: '0' },
          },
        },
      ]),
      { x: ['-2.5', '2.5'], y: ['-2.5', '2.5'], z: ['-2.5', '2.5'] },
    ),
  },
  {
    id: 'charges',
    group: 'em',
    title: {
      tr: 'Nokta yükleri (şablon)',
      en: 'Point charges (template)',
      de: 'Punktladungen (Vorlage)',
    },
    scene: scene(
      rows(
        ['A=\\left(-1.5,0,0\\right)', { color: '#d55e00' }],
        ['B=\\left(1.5,0,0\\right)', { color: '#0072b2' }],
        ['q_1=2', { slider: ['-5', '5'] }],
        ['q_2=-1', { slider: ['-5', '5'] }],
        [
          'E=charges\\left(A,q_1,B,q_2\\right)',
          {
            field: {
              arrows: false,
              // Hız yüklerin yanında çok büyüdüğünden renk ölçeği bilgi vermez: düz renk.
              colorByMagnitude: false,
              stream: { ...DEFAULT_STREAM, enabled: true, seeding: 'charges', count: 16 },
              equipotential: { enabled: true, count: 3 },
            },
          },
        ],
        ['g=-1.5', { slider: ['-4', '4'] }],
        ['R=1', { slider: ['0.2', '3'] }],
        [
          'G\\left(u,v\\right)=\\left(g+R\\sin u\\cos v,R\\sin u\\sin v,R\\cos u\\right)',
          {
            u: ['0', '\\pi'],
            v: ['0', '2\\pi'],
            shading: { opacity: 0.3, grid: true },
            color: '#009e73',
          },
        ],
        'gauss\\left(E,G\\right)',
      ),
      { x: ['-4', '4'], y: ['-4', '4'], z: ['-4', '4'] },
      true,
    ),
  },
  {
    id: 'wire',
    group: 'em',
    title: {
      tr: 'Düz tel ve Ampère halkası',
      en: 'Straight wire and Ampère loop',
      de: 'Gerader Draht und Ampèresche Schleife',
    },
    scene: scene(
      rows(
        ['C\\left(t\\right)=\\left(0,0,t\\right)', { t: ['-30', '30'], color: '#e69f00' }],
        ['I=2', { slider: ['-5', '5'] }],
        [
          'B=biotsavart\\left(C,I\\right)',
          {
            field: {
              scale: 'log',
              density: 7,
              stream: {
                ...DEFAULT_STREAM,
                enabled: true,
                seeding: 'rake',
                count: 5,
                rake: [
                  [0.6, 0],
                  [3.6, 0],
                ],
              },
            },
          },
        ],
        ['L\\left(t\\right)=\\left(2\\cos t,2\\sin t,1\\right)', { color: '#cc79a7' }],
        'lineint\\left(B,L\\right)',
      ),
      { x: ['-4', '4'], y: ['-4', '4'], z: ['-4', '4'] },
      true,
    ),
  },
  {
    id: 'loop',
    group: 'em',
    title: { tr: 'Akım halkası', en: 'Current loop', de: 'Leiterschleife' },
    scene: scene(
      rows(
        ['C\\left(t\\right)=\\left(\\cos t,\\sin t,0\\right)', { color: '#e69f00' }],
        [
          'B=biotsavart\\left(C,1\\right)',
          {
            color: '#0072b2',
            field: {
              arrows: false,
              colorByMagnitude: false,
              stream: {
                ...DEFAULT_STREAM,
                enabled: true,
                seeding: 'rake',
                axis: 'y',
                count: 10,
                rake: [
                  [-2.4, 0],
                  [2.4, 0],
                ],
              },
            },
          },
        ],
      ),
      { x: ['-3', '3'], y: ['-3', '3'], z: ['-3', '3'] },
      true,
    ),
  },
  {
    id: 'solenoid',
    group: 'em',
    title: { tr: 'Solenoid', en: 'Solenoid', de: 'Spule' },
    scene: scene(
      rows(
        [
          'C\\left(t\\right)=\\left(\\cos t,\\sin t,\\frac{t}{4\\pi}-2\\right)',
          { t: ['0', '16\\pi'], color: '#e69f00' },
        ],
        [
          'B=biotsavart\\left(C,1\\right)',
          {
            color: '#0072b2',
            field: {
              arrows: false,
              colorByMagnitude: false,
              stream: {
                ...DEFAULT_STREAM,
                enabled: true,
                seeding: 'rake',
                axis: 'y',
                count: 9,
                rake: [
                  [-0.8, 0],
                  [0.8, 0],
                ],
              },
              map: { quantity: 'magnitude', axis: 'y', at: '0' },
            },
          },
        ],
      ),
      { x: ['-4', '4'], y: ['-4', '4'], z: ['-4', '4'] },
      true,
    ),
  },
  {
    id: 'helmholtz',
    group: 'em',
    title: { tr: 'Helmholtz bobini', en: 'Helmholtz coil', de: 'Helmholtz-Spule' },
    scene: scene(
      rows(
        ['C_1\\left(t\\right)=\\left(\\cos t,\\sin t,-0.5\\right)', { color: '#e69f00' }],
        ['C_2\\left(t\\right)=\\left(\\cos t,\\sin t,0.5\\right)', { color: '#e69f00' }],
        [
          'B=biotsavart\\left(C_1,1,C_2,1\\right)',
          {
            color: '#0072b2',
            field: {
              arrows: false,
              colorByMagnitude: false,
              stream: {
                ...DEFAULT_STREAM,
                enabled: true,
                seeding: 'rake',
                axis: 'y',
                count: 9,
                rake: [
                  [-0.8, 0],
                  [0.8, 0],
                ],
              },
              map: { quantity: 'magnitude', axis: 'y', at: '0' },
            },
          },
        ],
      ),
      { x: ['-2', '2'], y: ['-2', '2'], z: ['-2', '2'] },
      true,
    ),
  },
  {
    id: 'faraday-magnet',
    group: 'em',
    title: {
      tr: 'Faraday–Lenz: halkadan geçen mıknatıs (▶ T)',
      en: 'Faraday–Lenz: magnet through a loop (▶ T)',
      de: 'Faraday–Lenz: Magnet durch eine Schleife (▶ T)',
    },
    scene: scene(
      rows(
        ['T=-2.5', { slider: ['-3', '3'], animation: { mode: 'bounce', speed: 0.25 } }],
        ['P=\\left(0,0,T\\right)', { color: '#d55e00' }],
        [
          'B=dipole\\left(P,\\left(0,0,1\\right)\\right)',
          {
            color: '#0072b2',
            field: {
              arrows: false,
              colorByMagnitude: false,
              stream: {
                ...DEFAULT_STREAM,
                enabled: true,
                seeding: 'rake',
                axis: 'y',
                count: 9,
                rake: [
                  [-1.2, 0],
                  [1.2, 0],
                ],
              },
            },
          },
        ],
        [
          'S\\left(u,v\\right)=\\left(u\\cos v,u\\sin v,0\\right)',
          { color: '#e69f00', u: ['0', '1'], v: ['0', '2\\pi'] },
        ],
        'faraday\\left(B,S,T\\right)',
      ),
      { x: ['-2', '2'], y: ['-2', '2'], z: ['-3', '3'] },
      true,
    ),
  },
  {
    id: 'faraday-generator',
    group: 'em',
    title: {
      tr: 'Jeneratör: düzgün alanda dönen halka (▶ T)',
      en: 'Generator: loop turning in a uniform field (▶ T)',
      de: 'Generator: Schleife dreht sich im homogenen Feld (▶ T)',
    },
    scene: scene(
      rows(
        ['T=0', { slider: ['0', '2\\pi'], animation: { mode: 'loop', speed: 0.25 } }],
        ['B=\\left(0,0,1\\right)', { color: '#0072b2', field: { density: 5 } }],
        [
          'S\\left(u,v\\right)=\\left(u\\cos v,u\\sin v\\cos T,u\\sin v\\sin T\\right)',
          { color: '#e69f00', u: ['0', '1'], v: ['0', '2\\pi'] },
        ],
        'faraday\\left(B,S,T\\right)',
      ),
      { x: ['-2', '2'], y: ['-2', '2'], z: ['-2', '2'] },
      true,
    ),
  },
  {
    id: 'cyclotron',
    group: 'em',
    title: {
      tr: 'Siklotron hareketi (▶ T)',
      en: 'Cyclotron motion (▶ T)',
      de: 'Zyklotronbewegung (▶ T)',
    },
    scene: scene(
      rows(
        [
          'B=\\left(0,0,1\\right)',
          {
            color: '#56b4e9',
            field: {
              density: 6,
              scale: 'normalize',
              colorByMagnitude: false,
              slice: 'z',
              sliceAt: '-4',
            },
          },
        ],
        ['k=1', { slider: ['-3', '3'] }],
        ['T=6.28', { slider: ['0.1', '6.28'], animation: { mode: 'loop', speed: 0.5 } }],
        [
          'particle\\left(0,B,\\left(0,0,0\\right),\\left(2,0,0\\right),k\\right)',
          { t: ['0', 'T'], color: '#d55e00' },
        ],
      ),
      { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] },
      true,
    ),
  },
  {
    id: 'helix-particle',
    group: 'em',
    title: {
      tr: 'Manyetik alanda helis',
      en: 'Helix in a magnetic field',
      de: 'Schraubenbahn im Magnetfeld',
    },
    scene: scene(
      rows(
        [
          'B=\\left(0,0,1\\right)',
          {
            color: '#56b4e9',
            field: {
              density: 6,
              scale: 'normalize',
              colorByMagnitude: false,
              slice: 'z',
              sliceAt: '-4',
            },
          },
        ],
        [
          'particle\\left(0,B,\\left(0,0,-4\\right),\\left(1.5,0,0.4\\right),1\\right)',
          { t: ['0', '6\\pi'], color: '#d55e00' },
        ],
      ),
      { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] },
      true,
    ),
  },
  {
    id: 'exb',
    group: 'em',
    title: { tr: 'E × B kayması', en: 'E × B drift', de: 'E × B-Drift' },
    scene: scene(
      rows(
        [
          'E=\\left(0,1,0\\right)',
          {
            color: '#009e73',
            field: {
              density: 6,
              scale: 'normalize',
              colorByMagnitude: false,
              slice: 'z',
              sliceAt: '-3',
            },
          },
        ],
        [
          'B=\\left(0,0,1\\right)',
          {
            color: '#56b4e9',
            field: {
              density: 6,
              scale: 'normalize',
              colorByMagnitude: false,
              slice: 'z',
              sliceAt: '-4',
            },
          },
        ],
        [
          'particle\\left(E,B,\\left(-5,0,0\\right),\\left(0,0,0\\right),1\\right)',
          { t: ['0', '3\\pi'], color: '#d55e00' },
        ],
      ),
      { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] },
      true,
    ),
  },
  {
    id: 'stokes',
    group: 'calculus',
    title: {
      tr: 'Stokes: aynı sınır, iki yüzey',
      en: 'Stokes: one boundary, two surfaces',
      de: 'Stokes: ein Rand, zwei Flächen',
    },
    scene: scene(
      rows(
        'F=\\left(-y,x,z\\right)',
        [
          'D\\left(u,v\\right)=\\left(u\\cos v,u\\sin v,0\\right)',
          { u: ['0', '1'], v: ['0', '2\\pi'] },
        ],
        [
          'H\\left(u,v\\right)=\\left(\\sin u\\cos v,\\sin u\\sin v,\\cos u\\right)',
          { u: ['0', '\\frac{\\pi}{2}'], v: ['0', '2\\pi'] },
        ],
        'stokes\\left(F,D\\right)',
        'stokes\\left(F,H\\right)',
      ),
      { x: ['-2', '2'], y: ['-2', '2'], z: ['-1', '2'] },
      true,
    ),
  },
  {
    id: 'gauss-singular',
    group: 'traps',
    title: {
      tr: 'Gauss: tekil nokta karşı örneği',
      en: 'Gauss: singular point counterexample',
      de: 'Gauß: Gegenbeispiel mit singulärem Punkt',
    },
    scene: scene(
      rows(
        [
          'E=\\left(\\frac{x}{\\left(x^2+y^2+z^2\\right)^{1.5}},\\frac{y}{\\left(x^2+y^2+z^2\\right)^{1.5}},\\frac{z}{\\left(x^2+y^2+z^2\\right)^{1.5}}\\right)',
          { field: { scale: 'normalize', density: 6 } },
        ],
        [
          'B\\left(u,v\\right)=\\left(\\sin u\\cos v,\\sin u\\sin v,\\cos u\\right)',
          { u: ['0', '\\pi'], v: ['0', '2\\pi'] },
        ],
        'gauss\\left(E,B\\right)',
      ),
      { x: ['-2', '2'], y: ['-2', '2'], z: ['-2', '2'] },
      true,
    ),
  },
  {
    id: 'dipole',
    group: 'em',
    title: {
      tr: 'Elektrik dipol alanı',
      en: 'Electric dipole field',
      de: 'Feld eines elektrischen Dipols',
    },
    scene: scene(
      rows(
        'A=\\left(0,0,1\\right)',
        'B=\\left(0,0,-1\\right)',
        'P\\left(x,y,z\\right)=\\left(x^2+y^2+\\left(z-1\\right)^2\\right)^{-1.5}',
        'M\\left(x,y,z\\right)=\\left(x^2+y^2+\\left(z+1\\right)^2\\right)^{-1.5}',
        [
          'E=\\left(x\\left(P\\left(x,y,z\\right)-M\\left(x,y,z\\right)\\right),y\\left(P\\left(x,y,z\\right)-M\\left(x,y,z\\right)\\right),\\left(z-1\\right)P\\left(x,y,z\\right)-\\left(z+1\\right)M\\left(x,y,z\\right)\\right)',
          {
            // |F| yüklerin yanında çok büyür: eşit boylu oklar ve düz renk yönü okunur kılar.
            field: {
              scale: 'normalize',
              slice: 'y',
              sliceAt: '0',
              density: 14,
              colorByMagnitude: false,
            },
          },
        ],
      ),
      { x: ['-3', '3'], y: ['-3', '3'], z: ['-3', '3'] },
    ),
  },
  {
    id: 'rigid',
    group: 'calculus',
    title: {
      tr: 'Rijit dönme (çark her yerde döner)',
      en: 'Rigid rotation (wheel spins everywhere)',
      de: 'Starre Rotation (das Rad dreht sich überall)',
    },
    scene: scene(
      rows(
        ['\\omega=1', { slider: ['-3', '3'] }],
        [
          'F=\\left(-\\omega y,\\omega x,0\\right)',
          {
            field: {
              density: 10,
              slice: 'z',
              sliceAt: '0',
              curl: { ...DEFAULT_CURL, enabled: true, center: [2, 1, 0], radius: 0.6 },
            },
          },
        ],
      ),
      { x: ['-3', '3'], y: ['-3', '3'], z: ['-3', '3'] },
      true,
    ),
  },
  {
    id: 'rankine',
    group: 'calculus',
    title: { tr: 'Rankine girdabı', en: 'Rankine vortex', de: 'Rankine-Wirbel' },
    scene: scene(
      rows(
        ['R=1', { slider: ['0.3', '2'] }],
        [
          'F=\\left(\\left\\{x^2+y^2<R^2:-y,-\\frac{R^2y}{x^2+y^2}\\right\\},\\left\\{x^2+y^2<R^2:x,\\frac{R^2x}{x^2+y^2}\\right\\},0\\right)',
          {
            field: {
              density: 12,
              slice: 'z',
              sliceAt: '0',
              map: { quantity: 'curl', axis: 'z', at: '-0.01' },
              curl: { ...DEFAULT_CURL, enabled: true, center: [2, 0, 0], radius: 0.4 },
            },
          },
        ],
        ['L\\left(t\\right)=\\left(2\\cos t,2\\sin t,0\\right)', { color: '#cc79a7' }],
        'lineint\\left(F,L\\right)',
      ),
      { x: ['-3', '3'], y: ['-3', '3'], z: ['-3', '3'] },
      true,
    ),
  },
  {
    id: 'potential',
    group: 'calculus',
    title: {
      tr: 'Potansiyel enerji yüzeyi ve kuvvet',
      en: 'Potential energy surface and force',
      de: 'Potentialfläche und Kraft',
    },
    scene: scene(
      rows(
        [
          'U\\left(x,y\\right)=x^4-2x^2+y^2',
          { shading: { colorMode: 'height', contours: true, opacity: 0.85 } },
        ],
        [
          'F=\\left(-4x^3+4x,-2y,0\\right)',
          {
            color: '#d55e00',
            field: {
              density: 12,
              slice: 'z',
              sliceAt: '-1.5',
              scale: 'log',
              colorByMagnitude: false,
            },
          },
        ],
      ),
      { x: ['-2', '2'], y: ['-2', '2'], z: ['-1.5', '3'] },
    ),
  },
  {
    id: 'source-sink',
    group: 'em',
    title: {
      tr: 'Kaynak ve kuyu (diverjans probu)',
      en: 'Source and sink (divergence probe)',
      de: 'Quelle und Senke (Divergenzsonde)',
    },
    scene: scene(
      rows([
        'F=charges\\left(\\left(-1.5,0,0\\right),1,\\left(1.5,0,0\\right),-1\\right)',
        {
          field: {
            arrows: false,
            colorByMagnitude: false,
            stream: { ...DEFAULT_STREAM, enabled: true, seeding: 'charges', count: 14 },
            flux: {
              enabled: true,
              shape: 'sphere',
              center: [-1.5, 0, 0],
              size: 0.6,
              view: 'total',
            },
          },
        },
      ]),
      { x: ['-4', '4'], y: ['-4', '4'], z: ['-4', '4'] },
      true,
    ),
  },
  {
    id: 'em-wave',
    group: 'em',
    title: {
      tr: 'EM düzlem dalga (▶ τ)',
      en: 'EM plane wave (▶ τ)',
      de: 'Ebene elektromagnetische Welle (▶ τ)',
    },
    scene: scene(
      rows(
        ['\\tau=0', { slider: ['0', '6.28'], animation: { mode: 'loop', speed: 0.5 } }],
        [
          'E=\\left(\\cos\\left(z-\\tau\\right),0,0\\right)',
          {
            color: '#d55e00',
            field: { density: 16, slice: 'y', sliceAt: '0', colorByMagnitude: false },
          },
        ],
        [
          'B=\\left(0,\\cos\\left(z-\\tau\\right),0\\right)',
          {
            color: '#0072b2',
            field: { density: 16, slice: 'x', sliceAt: '0', colorByMagnitude: false },
          },
        ],
      ),
      { x: ['-2', '2'], y: ['-2', '2'], z: ['-6.28', '6.28'] },
    ),
  },
  {
    id: 'lorenz',
    group: 'dynamics',
    title: { tr: 'Lorenz çekeri', en: 'Lorenz attractor', de: 'Lorenz-Attraktor' },
    scene: scene(
      rows(
        ['\\sigma=10', { slider: ['0', '20'] }],
        ['\\rho=28', { slider: ['0', '50'] }],
        ['\\beta=2.667', { slider: ['0', '5'] }],
        [
          'L=\\left(\\sigma\\left(y-x\\right),x\\left(\\rho-z\\right)-y,xy-\\beta z\\right)',
          { field: { arrows: false } },
        ],
        [
          'flow\\left(L,\\left(1,1,1\\right)\\right)',
          { t: ['0', '40'], color: '#d55e00', shading: { colorMode: 'height' } },
        ],
      ),
      { x: ['-25', '25'], y: ['-30', '30'], z: ['0', '55'] },
    ),
  },
  {
    id: 'vanderpol',
    group: 'dynamics',
    title: {
      tr: 'Van der Pol salınıcısı (limit çevrimi)',
      en: 'Van der Pol oscillator (limit cycle)',
      de: 'Van-der-Pol-Oszillator (Grenzzyklus)',
    },
    scene: scene(
      rows(
        ['\\mu=1', { slider: ['0', '4'] }],
        [
          'V=\\left(y,\\mu\\left(1-x^2\\right)y-x,0\\right)',
          {
            field: {
              density: 14,
              slice: 'z',
              sliceAt: '0',
              scale: 'normalize',
              colorByMagnitude: false,
            },
          },
        ],
        ['flow\\left(V,\\left(0.1,0,0\\right)\\right)', { t: ['0', '40'], color: '#d55e00' }],
        ['flow\\left(V,\\left(3.5,3.5,0\\right)\\right)', { t: ['0', '40'], color: '#009e73' }],
      ),
      { x: ['-4.5', '4.5'], y: ['-4.5', '4.5'], z: ['-1', '1'] },
    ),
  },
  {
    id: 'trap-vortex',
    group: 'traps',
    title: {
      tr: 'Tuzak: çizgi girdabı (curl = 0 ama ∮ ≠ 0)',
      en: 'Trap: line vortex (curl = 0 but ∮ ≠ 0)',
      de: 'Falle: Linienwirbel (rot = 0, aber ∮ ≠ 0)',
    },
    scene: scene(
      rows(
        [
          'F=\\left(-\\frac{y}{x^2+y^2},\\frac{x}{x^2+y^2},0\\right)',
          {
            field: {
              density: 12,
              slice: 'z',
              sliceAt: '0',
              scale: 'log',
              map: { quantity: 'curl', axis: 'z', at: '-0.01' },
            },
          },
        ],
        [
          'D\\left(u,v\\right)=\\left(u\\cos v,u\\sin v,0\\right)',
          { u: ['0', '2'], v: ['0', '2\\pi'], shading: { opacity: 0.35 } },
        ],
        'stokes\\left(F,D\\right)',
      ),
      { x: ['-3', '3'], y: ['-3', '3'], z: ['-3', '3'] },
      true,
    ),
  },
  {
    id: 'trap-shear',
    group: 'traps',
    title: {
      tr: 'Tuzak: kayma akışı (düz çizgiler ama curl ≠ 0)',
      en: 'Trap: shear flow (straight lines but curl ≠ 0)',
      de: 'Falle: Scherströmung (gerade Linien, aber rot ≠ 0)',
    },
    scene: scene(
      rows([
        'F=\\left(y,0,0\\right)',
        {
          field: {
            density: 10,
            slice: 'z',
            sliceAt: '0',
            stream: {
              ...DEFAULT_STREAM,
              enabled: true,
              seeding: 'rake',
              count: 7,
              rake: [
                [-2.5, -2.5],
                [-2.5, 2.5],
              ],
            },
            curl: { ...DEFAULT_CURL, enabled: true, center: [0, 1, 0], radius: 0.6 },
          },
        },
      ]),
      { x: ['-3', '3'], y: ['-3', '3'], z: ['-3', '3'] },
      true,
    ),
  },
  {
    id: 'trap-saddle',
    group: 'traps',
    title: {
      tr: 'Tuzak: eyer akışı (dışa akıyor gibi ama div = 0)',
      en: 'Trap: saddle flow (looks like outflow but div = 0)',
      de: 'Falle: Sattelströmung (wirkt wie Ausfluss, aber div = 0)',
    },
    scene: scene(
      rows([
        'F=\\left(x,-y,0\\right)',
        {
          field: {
            density: 10,
            slice: 'z',
            sliceAt: '0',
            flux: { enabled: true, shape: 'cube', center: [1.5, 0, 0], size: 0.6, view: 'total' },
          },
        },
      ]),
      { x: ['-3', '3'], y: ['-3', '3'], z: ['-3', '3'] },
      true,
    ),
  },
];

/** Hazır robot sahnesi: eklem kaydırıcıları (başlangıç duruşu, limitler) ve uç izi açık robot. */
function presetExample(p: RobotPreset): Example {
  const r = String(p.reach);
  return {
    id: `robot-${p.id}`,
    group: 'robotics',
    title: {
      tr: `Hazır robot: ${p.title.tr}`,
      en: `Preset robot: ${p.title.en}`,
      de: `Vorgefertigter Roboter: ${p.title.de}`,
    },
    scene: scene(
      rows(...presetSliders(p).map((s): [string, ObjectPatch] => [s.latex, { slider: s.slider }]), [
        'R=\\operatorname{dh}',
        { dh: { rows: p.rows, trace: false } },
      ]),
      { x: [`-${r}`, r], y: [`-${r}`, r], z: [String(p.floor), String(p.floor + 2 * p.reach)] },
      true,
    ),
  };
}

export const EXAMPLES: readonly Example[] = [...BASE_EXAMPLES, ...ROBOT_PRESETS.map(presetExample)];
