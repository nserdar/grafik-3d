import { DEFAULT_ANIMATION, type AnimationSettings } from '../core/animate.ts';
import { DEFAULT_PROBE } from '../core/probe.ts';
import { DEFAULT_SHADING, type ShadingSettings } from '../core/shading.ts';
import { DEFAULT_FIELD, DEFAULT_STREAM, type FieldSettings } from '../geometry/field.ts';
import { OBJECT_COLORS } from '../scene/objects.ts';
import type { SharedObject, SharedScene } from './share.ts';

/**
 * Örnek galerisi: tek tıkla yüklenen hazır sahneler. Paylaşım biçimindedir (SharedScene),
 * yükleme bağlantıdan açmakla aynı yoldan geçer; geri al ile önceki sahneye dönülebilir.
 */
export interface Example {
  id: string;
  title: { tr: string; en: string };
  scene: SharedScene;
}

interface ObjectPatch {
  color?: string;
  t?: [string, string];
  u?: [string, string];
  v?: [string, string];
  slider?: [string, string];
  field?: Partial<FieldSettings>;
  shading?: Partial<ShadingSettings>;
  animation?: Partial<AnimationSettings>;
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

export const EXAMPLES: readonly Example[] = [
  {
    id: 'saddle',
    title: { tr: 'Eyer yüzeyi', en: 'Saddle' },
    scene: scene(rows(['z=\\frac{x^2-y^2}{2}', { shading: HEIGHT }]), {
      x: ['-3', '3'],
      y: ['-3', '3'],
    }),
  },
  {
    id: 'ripple',
    title: { tr: 'Dalgalanma', en: 'Ripple' },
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
    title: { tr: 'Hareketli dalga (▶ ile oynat)', en: 'Moving wave (press ▶)' },
    scene: scene(
      rows(
        ['z=\\sin\\left(x-a\\right)\\cos\\left(\\frac{y}{2}\\right)', { shading: HEIGHT }],
        ['a=0', { slider: ['0', '2\\pi'], animation: { mode: 'loop', speed: 0.5 } }],
      ),
    ),
  },
  {
    id: 'torus',
    title: { tr: 'Simit (torus)', en: 'Torus' },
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
    title: { tr: 'Möbius şeridi', en: 'Möbius strip' },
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
    title: { tr: 'Küre ve düzlem', en: 'Sphere and plane' },
    scene: scene(rows('x^2+y^2+z^2=9', 'z=\\frac{x}{2}+1'), {}, true),
  },
  {
    id: 'hyperboloid',
    title: { tr: 'Tek kanatlı hiperboloit', en: 'Hyperboloid of one sheet' },
    scene: scene(rows(['x^2+y^2-z^2=1', { shading: { colorMode: 'height' } }]), {
      x: ['-3', '3'],
      y: ['-3', '3'],
      z: ['-3', '3'],
    }),
  },
  {
    id: 'helix',
    title: { tr: 'Helis', en: 'Helix' },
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
    title: { tr: 'Yonca düğümü', en: 'Trefoil knot' },
    scene: scene(
      rows(
        '\\left(\\sin t+2\\sin\\left(2t\\right),\\cos t-2\\cos\\left(2t\\right),-\\sin\\left(3t\\right)\\right)',
      ),
      { x: ['-4', '4'], y: ['-4', '4'], z: ['-4', '4'] },
      true,
    ),
  },
  {
    id: 'vectors',
    title: { tr: 'Noktalar ve vektörler', en: 'Points and vectors' },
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
    id: 'gradient',
    title: { tr: 'Gradyan alanı', en: 'Gradient field' },
    scene: scene(
      rows(
        ['f\\left(x,y\\right)=3e^{-\\frac{x^2+y^2}{6}}', { shading: { colorMode: 'height' } }],
        ['\\nabla f', { field: { slice: 'z', sliceAt: '0', density: 12 } }],
      ),
    ),
  },
  {
    id: 'charges',
    title: { tr: 'Nokta yükleri (şablon)', en: 'Point charges (template)' },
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
    title: { tr: 'Düz tel ve Ampère halkası', en: 'Straight wire and Ampère loop' },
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
    title: { tr: 'Akım halkası', en: 'Current loop' },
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
    title: { tr: 'Solenoid', en: 'Solenoid' },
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
    title: { tr: 'Helmholtz bobini', en: 'Helmholtz coil' },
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
    id: 'cyclotron',
    title: { tr: 'Siklotron hareketi (▶ T)', en: 'Cyclotron motion (▶ T)' },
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
    title: { tr: 'Manyetik alanda helis', en: 'Helix in a magnetic field' },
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
    title: { tr: 'E × B kayması', en: 'E × B drift' },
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
    title: { tr: 'Stokes: aynı sınır, iki yüzey', en: 'Stokes: one boundary, two surfaces' },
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
    title: { tr: 'Gauss: tekil nokta karşı örneği', en: 'Gauss: singular point counterexample' },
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
    title: { tr: 'Elektrik dipol alanı', en: 'Electric dipole field' },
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
];
