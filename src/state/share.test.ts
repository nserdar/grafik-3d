import { DEFAULT_DH } from '../core/dh.ts';
import { compressToEncodedURIComponent } from 'lz-string';
import { describe, expect, it } from 'vitest';
import { DEFAULT_ANIMATION } from '../core/animate.ts';
import { DEFAULT_GEODESIC } from '../core/geodesicSettings.ts';
import { DEFAULT_PROBE } from '../core/probe.ts';
import { DEFAULT_SECTIONS } from '../core/sections.ts';
import { DEFAULT_SHADING } from '../core/shading.ts';
import { DEFAULT_FIELD } from '../geometry/field.ts';
import {
  decodeScene,
  encodeScene,
  hashForScene,
  LIMITS,
  sceneFromHash,
  type SharedObject,
  type SharedScene,
} from './share.ts';

const obj = (latex: string, patch: Partial<SharedObject> = {}): SharedObject => ({
  latex,
  color: '#0072b2',
  visible: true,
  tRange: ['0', '2\\pi'],
  uRange: ['0', '2\\pi'],
  vRange: ['0', '\\pi'],
  slider: ['-10', '10'],
  field: DEFAULT_FIELD,
  shading: DEFAULT_SHADING,
  animation: DEFAULT_ANIMATION,
  probe: DEFAULT_PROBE,
  sections: DEFAULT_SECTIONS,
  geodesic: DEFAULT_GEODESIC,
  dh: DEFAULT_DH,
  ...patch,
});

const scene: SharedScene = {
  objects: [
    obj('z=\\sin x\\cos y'),
    obj('x^2+y^2+z^2=c^2', { color: '#f08c00', visible: false }),
    obj('c=2.5', { slider: ['0', '5'] }),
    obj('\\left(\\cos t,\\sin t,\\frac{t}{5}\\right)', { tRange: ['-\\pi', '4\\pi'] }),
    obj('\\left(\\cos u,\\sin u,v\\right)', { uRange: ['0', '\\pi'], vRange: ['-1', '1'] }),
  ],
  bounds: { x: ['-5', '5'], y: ['-5', '5'], z: ['-100', '100'] },
  equalScale: true,
  camera: { position: [12.3456789, 7.1, 6.5], target: [0, 0, 0] },
};

/** Ham JSON'u bağlantı biçimine çevirir (saldırgan/bozuk girdi denemeleri için). */
const raw = (value: unknown) => compressToEncodedURIComponent(JSON.stringify(value));

describe('encodeScene / decodeScene', () => {
  it('gidiş-dönüş sahneyi korur (kamera 3 ondalığa yuvarlanır)', () => {
    const back = decodeScene(encodeScene(scene))!;
    expect(back.objects).toEqual(scene.objects);
    expect(back.bounds).toEqual(scene.bounds);
    expect(back.equalScale).toBe(true);
    expect(back.camera).toEqual({ position: [12.346, 7.1, 6.5], target: [0, 0, 0] });
  });

  it('kamerasız sahne kamerasız döner', () => {
    const withoutCamera: SharedScene = { ...scene, camera: undefined };
    expect(decodeScene(encodeScene(withoutCamera))!.camera).toBeUndefined();
  });

  it('hash yardımcıları: #s=… biçimi', () => {
    const hash = hashForScene(scene);
    expect(hash.startsWith('#s=')).toBe(true);
    expect(sceneFromHash(hash)!.objects).toHaveLength(5);
    expect(sceneFromHash('')).toBeNull();
    expect(sceneFromHash('#baska=1')).toBeNull();
  });

  it('tipik bir sahnenin bağlantısı kısa kalır', () => {
    expect(hashForScene(scene).length).toBeLessThan(400);
  });
});

describe('decodeScene: bozuk ve kötü niyetli girdiler', () => {
  it.each([
    ['boş', ''],
    ['sıkıştırılmamış metin', 'merhaba dünya'],
    ['JSON değil', compressToEncodedURIComponent('{bozuk')],
    ['yanlış sürüm', raw({ v: 99, o: [] })],
    ['nesne listesi yok', raw({ v: 1 })],
    ['dizi kök', raw([1, 2, 3])],
  ])('%s → null', (_, input) => {
    expect(decodeScene(input)).toBeNull();
  });

  it('hatalı alanlar varsayılana döner', () => {
    const s = decodeScene(
      raw({
        v: 1,
        o: [
          { l: 'z=x', c: 'red;background:url(x)', t: ['0'], s: [1, 2] },
          { l: 42, c: '#ABCDEF', h: 'evet' },
          'nesne değil',
        ],
        b: { x: ['-1', '1'], y: 'bozuk', z: ['0', 7] },
        e: true,
        k: [1, 2, 3, 4, 5, 'altı'],
      }),
    )!;
    expect(s.objects).toEqual([obj('z=x'), obj('', { color: '#abcdef' })]);
    expect(s.bounds).toEqual({ x: ['-1', '1'], y: ['-5', '5'], z: ['-5', '5'] });
    expect(s.equalScale).toBe(false);
    expect(s.camera).toBeUndefined();
  });

  it('uzunluk ve sayı sınırları', () => {
    const s = decodeScene(
      raw({
        v: 1,
        o: [
          { l: 'x'.repeat(LIMITS.latex + 1), c: '#000000' },
          ...Array.from({ length: LIMITS.objects + 50 }, () => ({ l: 'z=1', c: '#000000' })),
        ],
        b: { x: ['1'.repeat(LIMITS.range + 1), '5'] },
      }),
    )!;
    expect(s.objects).toHaveLength(LIMITS.objects);
    expect(s.objects[0]!.latex).toBe('');
    expect(s.bounds.x).toEqual(['-5', '5']);
  });

  it('sonlu olmayan kamera değerleri reddedilir', () => {
    // JSON'da Infinity yok; 1e999 ayrıştırılınca Infinity olur.
    const json = '{"v":1,"o":[],"k":[1e999,0,0,0,0,0]}';
    expect(decodeScene(compressToEncodedURIComponent(json))!.camera).toBeUndefined();
  });
});

describe('vektör alanı ayarları', () => {
  it('gidiş-dönüş', () => {
    const field = {
      ...DEFAULT_FIELD,
      scale: 'log',
      density: 12,
      slice: 'z',
      sliceAt: 'a',
    } as const;
    const s = { ...scene, objects: [obj('F=\\left(-y,x,0\\right)', { field })] };
    expect(decodeScene(encodeScene(s))!.objects[0]!.field).toEqual(field);
  });

  it('varsayılanlar yazılmaz; bozuk değerler varsayılana döner', () => {
    const encode = (f: unknown) =>
      compressToEncodedURIComponent(JSON.stringify({ v: 1, o: [{ l: 'F', c: '#000000', f }] }));
    expect(
      decodeScene(encode({ scale: 'cubic', density: 99, slice: 'w', colorByMagnitude: 1 }))!
        .objects[0]!.field,
    ).toEqual(DEFAULT_FIELD);
    expect(decodeScene(encode({ density: 4, colorByMagnitude: false }))!.objects[0]!.field).toEqual(
      { ...DEFAULT_FIELD, density: 4, colorByMagnitude: false },
    );
  });
});

describe('yüzey boyama ayarları', () => {
  it('gidiş-dönüş; bozuk değerler varsayılana döner', () => {
    const shading = {
      colorMode: 'height',
      contours: true,
      grid: false,
      opacity: 0.4,
      lines: 'both',
    } as const;
    const s = { ...scene, objects: [obj('z=x', { shading })] };
    expect(decodeScene(encodeScene(s))!.objects[0]!.shading).toEqual(shading);
    const raw = compressToEncodedURIComponent(
      JSON.stringify({ v: 1, o: [{ l: 'z', c: '#000000', g: { colorMode: 'x', grid: 3 } }] }),
    );
    expect(decodeScene(raw)!.objects[0]!.shading).toEqual(DEFAULT_SHADING);
  });
});

describe('oynatma ayarları', () => {
  it('gidiş-dönüş; tanınmayan kip ve hız varsayılana döner', () => {
    const animation = { mode: 'bounce', speed: 0.25 } as const;
    const s = { ...scene, objects: [obj('a=1', { animation })] };
    expect(decodeScene(encodeScene(s))!.objects[0]!.animation).toEqual(animation);
    const raw = compressToEncodedURIComponent(
      JSON.stringify({ v: 1, o: [{ l: 'a=1', c: '#000000', a: { mode: 'spin', speed: 1e9 } }] }),
    );
    expect(decodeScene(raw)!.objects[0]!.animation).toEqual(DEFAULT_ANIMATION);
  });
});

describe('prob ayarları', () => {
  it('kapalıyken yazılmaz; açıkken konum ve açı gidiş-dönüş', () => {
    const closed = { ...scene, objects: [obj('z=x')] };
    expect(decodeScene(encodeScene(closed))!.objects[0]!.probe).toEqual(DEFAULT_PROBE);
    const probe = {
      enabled: true,
      at: [1.23456789, -2, 0.5] as [number, number, number],
      angle: 1,
      t: 2.5,
      frame: 'bishop' as const,
      along: true,
      shape: true,
      gauss: true,
      extras: ['evolute', 'darboux', 'plot'] as ('evolute' | 'darboux' | 'plot')[],
    };
    const open = { ...scene, objects: [obj('z=x', { probe })] };
    expect(decodeScene(encodeScene(open))!.objects[0]!.probe).toEqual({
      enabled: true,
      at: [1.2346, -2, 0.5],
      angle: 1,
      t: 2.5,
      frame: 'bishop',
      along: true,
      shape: true,
      gauss: true,
      extras: ['evolute', 'darboux', 'plot'],
    });
  });
});

describe('akım çizgisi ayarları', () => {
  it('gidiş-dönüş; bozuk değerler varsayılana döner', () => {
    const stream = {
      ...DEFAULT_FIELD.stream,
      enabled: true,
      seeding: 'click' as const,
      axis: 'y' as const,
      at: 'a',
      points: [[1, 2]] as [number, number][],
    };
    const field = { ...DEFAULT_FIELD, arrows: false, stream };
    const s = { ...scene, objects: [obj('F=(y,x,0)', { field })] };
    expect(decodeScene(encodeScene(s))!.objects[0]!.field).toEqual(field);
    const raw = compressToEncodedURIComponent(
      JSON.stringify({
        v: 1,
        o: [
          {
            l: 'F',
            c: '#000000',
            f: { stream: { enabled: true, seeding: 'x', count: 999, points: [[1], 'a'] } },
          },
        ],
      }),
    );
    expect(decodeScene(raw)!.objects[0]!.field.stream).toEqual({
      ...DEFAULT_FIELD.stream,
      enabled: true,
    });
  });
});

describe('diverjans probu ayarları', () => {
  it('gidiş-dönüş; bozuk değerler varsayılana döner', () => {
    const flux = {
      enabled: true,
      shape: 'sphere' as const,
      center: [1, 2, 3] as [number, number, number],
      size: 0.5,
      view: 'y' as const,
    };
    const s = { ...scene, objects: [obj('F=(x,y,z)', { field: { ...DEFAULT_FIELD, flux } })] };
    expect(decodeScene(encodeScene(s))!.objects[0]!.field.flux).toEqual(flux);
    const raw = compressToEncodedURIComponent(
      JSON.stringify({
        v: 1,
        o: [
          {
            l: 'F',
            c: '#000000',
            f: { flux: { enabled: true, size: -1, view: 'w', center: [1] } },
          },
        ],
      }),
    );
    expect(decodeScene(raw)!.objects[0]!.field.flux).toEqual({
      ...DEFAULT_FIELD.flux,
      enabled: true,
    });
  });
});

describe('curl probu ayarları', () => {
  it('gidiş-dönüş (serbest eksen); bozuk değerler varsayılana döner', () => {
    const curl = {
      enabled: true,
      center: [1, 0, 0] as [number, number, number],
      axis: [0, 0.6, 0.8] as [number, number, number],
      radius: 0.4,
      spin: false,
    };
    const s = { ...scene, objects: [obj('F=(y,x,0)', { field: { ...DEFAULT_FIELD, curl } })] };
    expect(decodeScene(encodeScene(s))!.objects[0]!.field.curl).toEqual(curl);
    const raw = compressToEncodedURIComponent(
      JSON.stringify({
        v: 1,
        o: [{ l: 'F', c: '#000000', f: { curl: { enabled: true, axis: [0, 0, 0], radius: 'x' } } }],
      }),
    );
    expect(decodeScene(raw)!.objects[0]!.field.curl).toEqual({
      ...DEFAULT_FIELD.curl,
      enabled: true,
    });
  });
});

describe('renk haritası ve curl okları', () => {
  it('gidiş-dönüş; tanınmayan büyüklük varsayılana döner', () => {
    const field = {
      ...DEFAULT_FIELD,
      map: { quantity: 'div' as const, axis: 'x' as const, at: 'a', contours: true },
      curlArrows: true,
    };
    const s = { ...scene, objects: [obj('F=(y,x,0)', { field })] };
    expect(decodeScene(encodeScene(s))!.objects[0]!.field).toEqual(field);
    const raw = compressToEncodedURIComponent(
      JSON.stringify({
        v: 1,
        o: [{ l: 'F', c: '#000000', f: { map: { quantity: 'rot' }, curlArrows: 1 } }],
      }),
    );
    const f = decodeScene(raw)!.objects[0]!.field;
    expect(f.map).toEqual(DEFAULT_FIELD.map);
    expect(f.curlArrows).toBe(false);
  });
});

describe('sunum adımları', () => {
  const step1 = { ...scene, objects: [obj('z=x^2')], camera: undefined };
  const step2 = { ...scene, objects: [obj('z=-x^2'), obj('a=1')] };

  it('gidiş-dönüş: adımlar sırayla, kendi satırları ve kamerasıyla', () => {
    const back = decodeScene(encodeScene({ ...scene, steps: [step1, step2] }))!;
    expect(back.steps).toHaveLength(2);
    expect(back.steps![0]!.objects.map((o) => o.latex)).toEqual(['z=x^2']);
    expect(back.steps![0]!.camera).toBeUndefined();
    expect(back.steps![1]!.objects.map((o) => o.latex)).toEqual(['z=-x^2', 'a=1']);
    expect(back.steps![1]!.camera?.position[0]).toBeCloseTo(12.346, 3);
    // Adımlar iç içe adım taşımaz
    expect('steps' in back.steps![0]!).toBe(false);
  });

  it('adımsız sahnede alan yok; bozuk adımlar atlanır, sayı sınırlanır', () => {
    expect(decodeScene(encodeScene(scene))!.steps).toBeUndefined();
    const compact = (latex: string) => ({ o: [{ l: latex, c: '#0072b2' }] });
    const many = Array.from({ length: LIMITS.steps + 5 }, (_, i) => compact(`a=${i}`));
    const back = decodeScene(raw({ v: 1, o: [], st: [5, null, { o: 'x' }, ...many] }))!;
    expect(back.steps).toHaveLength(LIMITS.steps);
    expect(back.steps![0]!.objects[0]!.latex).toBe('a=0');
  });
});

describe('jeodezik ayarları', () => {
  it('iki nokta kipi gidiş-dönüş; tanınmayan kip atışa döner', () => {
    const geodesic = {
      ...DEFAULT_GEODESIC,
      enabled: true,
      mode: 'connect',
      u: '0.5',
      u2: '\\pi/2',
      v2: '1',
    } as const;
    const s = { ...scene, objects: [obj('z=xy', { geodesic })] };
    expect(decodeScene(encodeScene(s))!.objects[0]!.geodesic).toEqual(geodesic);
    const raw = compressToEncodedURIComponent(
      JSON.stringify({ v: 1, o: [{ l: 'z', c: '#000000', j: { enabled: true, mode: 'x' } }] }),
    );
    expect(decodeScene(raw)!.objects[0]!.geodesic.mode).toBe('shoot');
    const transport = {
      ...DEFAULT_GEODESIC,
      enabled: true,
      mode: 'transport',
      radius: '0.8',
    } as const;
    const t = { ...scene, objects: [obj('z=xy', { geodesic: transport })] };
    expect(decodeScene(encodeScene(t))!.objects[0]!.geodesic).toEqual(transport);
  });
});
