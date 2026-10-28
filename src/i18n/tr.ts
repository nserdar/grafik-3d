import type { EntryKind } from '../core/classify.ts';
import type { IssueCategory, IssueCode } from '../core/issues.ts';

/** Türkçe arayüz metinleri; tüm diller bu yapıya uyar (bkz. Messages). */
export const tr = {
  appName: 'Grafik 3D',
  addObject: 'Nesne ekle',
  deleteObject: 'Sil',
  showObject: 'Göster',
  hideObject: 'Gizle',
  changeColor: 'Rengi değiştir',
  equation: 'Denklem',
  range: (name: string) => `${name} aralığı`,
  addSlider: (name: string) => `${name} için kaydırıcı ekle`,
  sliderMin: 'Kaydırıcı alt sınırı',
  sliderMax: 'Kaydırıcı üst sınırı',
  sliderValue: (name: string) => `${name} değeri`,
  computeFailed: 'Çizilemedi',
  notDrawnYet: 'Henüz çizilmiyor',
  polarLabels: {
    cylindrical: 'Silindirik yüzey · r = f(θ, z)',
    polar: 'Kutupsal yüzey · z = f(r, θ)',
    spherical: 'Küresel yüzey · ρ = f(θ, φ)',
  },
  flowLabel: 'Akış yörüngesi · x′ = F(x)',
  invalidRange: 'Geçersiz aralık',
  invalidSlice: 'Dilim konumu bir sayı değil',
  length: 'uzunluk',

  toggleList: 'Listeyi aç/kapat',

  probe: {
    toggle: 'Teğet düzlem ve türevler',
    title: (row: number) => `Prob · satır ${row}`,
    plane: 'Teğet düzlem',
    hint: 'Noktayı sürükleyin ya da yüzeye/eğriye tıklayın; mavi ucu çevirerek yönü değiştirin.',
    curveToggle: 'Frenet çerçevesi ve eğrilik',
    frame: 'Çerçeve',
    frenet: 'Frenet (T, N, B)',
    bishop: 'Bishop (T, M₁, M₂)',
    along: 'Eğri boyunca',
    thetaHint: '(N ile M₁ arası)',
    cusp: '|r′| = 0: T tanımsız (sivri nokta olabilir).',
    straight: 'κ ≈ 0: eğri burada düz; N, B, τ ve salınım çemberi tanımsız.',
  },

  flux: {
    toggle: 'Diverjans probu',
    title: (row: number) => `Diverjans · satır ${row}`,
    shape: 'Prob şekli',
    cube: 'Küp',
    sphere: 'Küre',
    size: 'Boyut',
    view: 'Yüzey rengi',
    views: { total: 'F·n', x: 'P nₓ', y: 'Q n_y', z: 'R n_z' },
    center: 'Merkez',
    atCenter: '(merkezde)',
    exact: 'merkezde',
    inward: 'içeri',
    outward: 'dışarı',
    hint: 'Sarı merkezi sürükleyin; boyutu küçültünce Φ/V → div F.',
  },

  curl: {
    toggle: 'Curl probu (çark)',
    title: (row: number) => `Curl · satır ${row}`,
    axis: 'Çark ekseni',
    axes: { x: 'x ekseni', y: 'y ekseni', z: 'z ekseni', curl: 'curl F yönü', custom: 'Serbest' },
    radius: 'Halka yarıçapı',
    spin: 'Döndür',
    along: 'halka yönünde',
    against: 'ters',
    hint: 'Sarı merkezi ve pembe eksen ucunu sürükleyin; halka küçülünce Γ/πr² → (curl F)·n.',
  },

  integral: {
    agree: (thm: string) => `✓ ${thm} teoremi: iki taraf eşit`,
    mismatch: (d: string) => `✗ İki taraf farklı (fark ${d})`,
    notClosed: (s: string) =>
      `${s} kapalı bir yüzey değil: diverjans teoremi kapalı yüzey ister (karşı örnek).`,
    singular: (f: string) =>
      `${f} yüzeyin içinde çok büyüyor ya da tanımsız: teorem alanın bölgenin her yerinde türevli olmasını ister (tekil nokta karşı örneği).`,
    undefinedValue: 'Integrand bir yerde tanımsız; aralıkları ya da alanı denetleyin.',
    ampere: (i: string) => `Ampère yasası: I_iç = ∮B·dl / 4π = ${i}`,
    openLoop: (c: string) => `${c} kapalı değil: Ampère yasası kapalı halka ister.`,
    stokesHint: (f: string, s: string) =>
      `Stokes teoremi ${f}'nin ${s} üzerinde her yerde türevli olmasını ister: alan yüzeyin bir noktasında tanımsız ya da tekil olabilir (örneğin bir eksen boyunca).`,
    gaussLaw: (q: string) => `Gauss yasası: Q_iç = Φ / 4π = ${q}`,
    chargesNote:
      'Nokta yükleri tekil noktalardır: yük dışında ∇·E = 0, bu yüzden hacim integrali yükleri görmez; akı yalnızca içerideki yüklere bağlıdır (k = 1 birimleri).',
  },

  particle: {
    drift: 'Enerji dengesi hatası',
    driftHint:
      '|ΔK − W| / K_maks: kinetik enerji değişimi ile alanın işi arasındaki fark. Boris saf manyetik alanda enerjiyi korur; aynı adımla RK4 kayar.',
    stopped: 'Yörünge erken durdu: alan bir noktada tanımsız (yüke ya da tele çarptı).',
  },

  examples: {
    button: 'Örnekler',
    hint: 'Seçilen örnek listenin yerini alır; geri al ile dönebilirsiniz.',
    groups: {
      surfaces: 'Yüzeyler ve eğriler',
      calculus: 'Vektör analizi',
      em: 'Elektromanyetizma',
      dynamics: 'Dinamik sistemler',
      traps: 'Tuzak alanlar',
    },
  },

  history: {
    undo: 'Geri al',
    redo: 'Yinele',
  },

  animation: {
    play: (name: string) => `${name} değerini oynat`,
    pause: (name: string) => `${name} oynatmayı duraklat`,
    mode: 'Oynatma kipi',
    speed: 'Hız',
    modes: { loop: 'Döngü', once: 'Bir kez', bounce: 'İleri-geri' },
  },

  sections: {
    slice: 'Kesit düzlemi',
    noSlice: 'Kesit yok',
    slicePlane: (axis: string) => `${axis} = c kesiti`,
    plane: 'Düzlemi göster',
    intersect: 'Kesişim eğrisi',
    noIntersect: 'Kesişim yok',
    intersectRow: (row: number) => `Satır ${row} ile kesişim`,
    projection: 'İzdüşüm:',
  },

  shading: {
    color: 'Renk',
    solid: 'Düz renk',
    height: 'Yüksekliğe göre',
    contours: 'Kontur',
    grid: 'Izgara',
    opacity: 'Opaklık',
  },

  field: {
    length: 'Ok boyu',
    linear: 'Orantılı',
    normalize: 'Eşit',
    log: 'Logaritmik',
    density: 'Eksen başına ok',
    colorByMagnitude: 'Büyüklüğe göre renk',
    slice: 'Dilim',
    sliceNone: 'Tüm kutu',
    slicePlane: (axis: string) => `${axis} =`,
    sliceAt: (axis: string) => `Dilim konumu (${axis})`,
    magnitude: 'Büyüklük ölçeği',
    arrows: 'Oklar',
    curlArrows: 'curl F okları',
    map: 'Dilim renk haritası',
    maps: {
      none: 'Renk haritası yok',
      div: 'div F haritası',
      curl: '|curl F| haritası',
      magnitude: '|F| haritası',
    },
    mapPlane: 'Harita düzlemi',
    streamlines: 'Akım çizgileri',
    seeding: 'Tohumlama',
    seedings: {
      plane: 'Düzlemde ızgara',
      rake: 'Tırmık',
      click: 'Tıklayarak',
      charges: 'Yüklerden (akıya orantılı)',
    },
    chargesHint: 'En büyük yükten bu sayıda, diğerlerinden |q| ile orantılı çizgi çıkar.',
    equipotential: 'Eşpotansiyel yüzeyler',
    equipotentialCount: 'Her işaret için düzey sayısı',
    seedPlane: 'Tohum düzlemi',
    seedCount: 'Tohum sayısı',
    rakeHint: 'Mavi uçları sahnede sürükleyin.',
    clickHint: (n: number) => `Düzleme tıklayarak tohum ekleyin (${n} tohum).`,
    clearSeeds: 'Temizle',
  },

  language: {
    /** Düğmede gösterilen, geçilecek dilin kısaltması. */
    other: 'EN',
    switch: 'Switch to English',
  },

  share: {
    button: 'Bağlantıyı kopyala',
    copied: 'Bağlantı kopyalandı',
    manual: 'Bağlantıyı kopyalayın:',
    close: 'Kapat',
  },

  palette: {
    title: 'Komut paleti',
    placeholder: 'Komut, satır ya da örnek ara…',
    empty: 'Eşleşen komut yok.',
    groups: {
      rows: 'Satırlar',
      edit: 'Düzen',
      view: 'Görünüm',
      tools: 'Araçlar',
      settings: 'Ayarlar',
      examples: 'Örnekler',
      help: 'Yardım',
    },
    goToRow: (i: number, text: string) => `Satır ${i}: ${text}`,
    focusCanvas: 'Sahneye odaklan (klavyeyle gezinme)',
    toggle: (label: string, on: boolean) => `${label}: ${on ? 'kapat' : 'aç'}`,
    example: (title: string) => `Örnek: ${title}`,
    shortcuts: 'Klavye kısayolları',
  },

  shortcuts: {
    title: 'Klavye kısayolları',
    general: 'Genel',
    palette: 'Komut paleti',
    undo: 'Geri al',
    redo: 'Yinele',
    help: 'Bu liste',
    scene: 'Sahne (odaktayken)',
    rotate: 'Döndür / eğ',
    zoom: 'Yakınlaş / uzaklaş',
    pan: 'Kaydır',
    views: 'Ana görünüm / hazır görünümler',
    fine: 'İnce adım',
    describe: 'Sahne özetini oku',
    presentation: 'Sunum',
    steps: 'Önceki / sonraki adım',
    ends: 'İlk / son adım',
    exit: 'Sunumdan çık',
    close: 'Kapat',
  },

  sound: {
    listen: 'Dinle',
    stop: 'Durdur',
    title: 'Sesli iz: dilim boyunca perde z yüksekliğini, stereo konumu verir; z = 0 geçişinde tık',
    slice: 'Ses dilimi',
    sliceValue: 'Dilim değeri',
    duration: 'Süre',
    seconds: (s: number) => `${s} sn`,
    notDrawn: 'Yüzey henüz çizilmedi.',
    unsupported: 'Bu tarayıcı ses çalamıyor.',
    empty: (slice: string) => `Sesli iz (${slice}): dilim yüzeyle kesişmiyor.`,
    summary: (slice: string, max: string, min: string, crossings: number) =>
      `Sesli iz bitti (${slice}): en yüksek ${max}, en düşük ${min}; z = 0 geçişi: ${crossings}.`,
  },

  a11y: {
    canvasRole: '3B sahne',
    canvasLabel: 'Grafik sahnesi',
    keys: '← → döndür · ↑ ↓ eğ · + − yakınlaş · W A S D kaydır · 0 ana görünüm · 1–4 hazır görünümler · Shift ince adım · ? özet',
    view: (azimuth: number, elevation: number, distance: string) =>
      `Görünüm: yatay ${azimuth}°, yükseklik ${elevation}°, uzaklık ${distance}`,
    summaryTitle: 'Sahne özeti',
    count: (n: number) => `${n} satır`,
    row: (i: number, text: string, status: string) =>
      `Satır ${i}: ${text}${status ? ` (${status})` : ''}`,
    hidden: 'gizli',
    empty: 'boş',
    changed: (i: number, text: string) => `Satır ${i} güncellendi: ${text}`,
    added: (i: number) => `Satır ${i} eklendi`,
    removed: 'Satır silindi',
    error: (i: number, message: string) => `Satır ${i}: ${message}`,
    display: 'Görünüm ayarları',
    largeText: 'Büyük yazı',
    projector: 'Projektör teması (açık, yüksek karşıtlık)',
    depthCues: 'Derinlik ipuçları',
    shadow: 'Temas gölgesi',
    dropLines: 'Noktalardan düşüş çizgileri',
    fog: 'Sis (uzak parçalar solar)',
    oit: 'Gelişmiş saydamlık (iç içe yarı saydam yüzeyler)',
  },

  present: {
    button: 'Sunum',
    title: 'Sunum',
    hint: 'Her adım satırları, görüntü aralığını ve kamerayı saklar. Adımlar arasında kamera kayar; aynı ızgaradaki yüzeyler biçim değiştirerek geçer.',
    step: (n: number) => `Adım ${n}`,
    add: 'Şu anki sahneyi adım olarak ekle',
    replace: 'Bu adımı şu anki sahneyle güncelle',
    remove: 'Adımı sil',
    up: 'Yukarı taşı',
    down: 'Aşağı taşı',
    empty: 'Henüz adım yok.',
    start: 'Sunumu başlat',
    exit: 'Sunumdan çık',
    prev: 'Önceki adım',
    next: 'Sonraki adım',
    counter: (k: number, n: number) => `${k} / ${n}`,
    keys: '← → adımlar · Esc çıkış',
    embed: 'Gömme kodu',
    embedHint: 'Sayfanıza yapıştırın: sahne (ve varsa adımlar) panelsiz gösterilir.',
    copy: 'Kopyala',
    copied: 'Kopyalandı',
    openFull: "Grafik 3D'de aç",
  },

  export: {
    button: 'Dışa aktar',
    title: 'Dışa aktar',
    image: 'Görüntü (PNG)',
    scale: 'Büyütme',
    transparent: 'Saydam arka plan',
    downloadPng: 'PNG indir',
    model: '3B model',
    format: 'Biçim',
    sizeMm: 'Boyut (mm)',
    thicknessMm: 'Kalınlık (mm)',
    thicknessHint: 'Açık yüzeyler bu kalınlıkta katılaşır (3B baskı); 0 kapatır.',
    modelHint: 'Görünen satırlar, kutuda kırpılarak ve ekrandaki ölçekle aktarılır.',
    downloadModel: 'Modeli indir',
    working: 'Hazırlanıyor…',
    empty: 'Aktarılacak görünür yüzey yok.',
    summary: (parts: number, triangles: string) => `${parts} parça · ${triangles} üçgen`,
    rowName: (n: number) => `satır ${n}`,
    failed: (msg: string) => `Dışa aktarma başarısız: ${msg}`,
  },

  record: {
    button: 'Video ya da GIF kaydet',
    title: 'Video ve GIF kaydı',
    mode: 'Kip',
    render: 'Kare kare',
    renderHint:
      'Akıcı ve tam çözünürlüklü: oynatılan kaydırıcılar ve kamera hareketi (tur ya da sunum adımları) kare kare çizilir.',
    live: 'Canlı',
    liveHint: '3 saniyelik geri sayımdan sonra ekranda olan kaydedilir; sahneyi döndürebilirsiniz.',
    format: 'Biçim',
    aspect: 'Oran',
    quality: 'Kalite',
    duration: 'Süre (sn)',
    camera: 'Kamera',
    cameras: { still: 'Sabit', orbit: 'Tur', steps: 'Adımlar' },
    needSteps: 'Adımlar: kamera, sunum adımlarının kameralarından geçer (en az iki adım ekleyin).',
    watermark: 'Filigran',
    playing: (n: number) => `${n} kaydırıcı oynatılıyor`,
    nothingPlaying: 'Oynatılan kaydırıcı yok',
    start: 'Kaydı başlat',
    stop: 'Durdur',
    cancel: 'İptal',
    recording: 'Kaydediliyor',
    finishing: 'Dosya hazırlanıyor…',
    share: 'Paylaş',
    download: 'İndir',
    again: 'Yeni kayıt',
    close: 'Kapat',
    fallback: 'Bu tarayıcıda WebCodecs yok: MediaRecorder ile gerçek zamanlı kaydedildi.',
    unsupported: 'Bu tarayıcı video kaydedemiyor.',
    failed: (msg: string) => `Kayıt başarısız: ${msg}`,
    size: (w: number, h: number, size: string) => `${w}×${h} · ${size}`,
  },

  bounds: {
    title: 'Görüntü aralığı',
    min: (axis: string) => `${axis} alt sınırı`,
    max: (axis: string) => `${axis} üst sınırı`,
    equalScale: 'Eşit ölçek (1:1)',
    reset: 'Varsayılana dön',
  },

  views: {
    toolbar: 'Görünümler',
    home: 'Ana görünüm',
    top: 'Üst',
    topTitle: 'Üstten (xy düzlemi)',
    front: 'Ön',
    frontTitle: 'Önden (yz düzlemi)',
    side: 'Yan',
    sideTitle: 'Yandan (xz düzlemi)',
    iso: 'İzo',
    isoTitle: 'İzometrik',
  },

  kinds: {
    empty: '',
    error: '',
    explicit: 'Yüzey',
    implicit: 'Örtük yüzey',
    surface: 'Parametrik yüzey',
    curve: 'Parametrik eğri',
    field: 'Vektör alanı',
    point: 'Nokta',
    vector: 'Vektör',
    segment: 'Doğru parçası',
    parameter: 'Parametre',
    function: 'Fonksiyon',
    integral: 'İntegral',
    particle: 'Yüklü parçacık',
  } satisfies Record<EntryKind, string>,

  /** Hata etiketleri (mesajın başında). */
  issueCategories: {
    syntax: 'Yazım',
    name: 'Ad',
    arity: 'Sayı',
    type: 'Tür',
    cycle: 'Döngü',
    value: 'Değer',
    unsupported: 'Desteklenmiyor',
    compute: 'Hesaplama',
  } satisfies Record<IssueCategory | 'compute', string>,
  /** Hatalıyken sahnede soluk kalan son geçerli grafik için. */
  staleHint: 'son geçerli çizim soluk gösteriliyor',

  issues: {
    syntax: () => 'İfade tamamlanmamış ya da hatalı',
    unsupported: (d) => (d ? `Bu yapı kullanılamaz: ${d}` : 'Bu yapı kullanılamaz'),
    'unknown-function': (d) => `Bilinmeyen fonksiyon: ${d}`,
    arity: (d) => `${d} için argüman sayısı yanlış`,
    'multiple-equals': () => 'Birden fazla "=" var',
    'tuple-size': (d) => `Üç bileşen gerekli (${d} var)`,
    'mixed-variables': (d) => `Değişkenler karışık: ${d?.replaceAll(',', ', ')}`,
    'unexpected-variable': (d) => `${d} burada kullanılamaz`,
    'reserved-name': (d) => `"${d}" ayrılmış bir ad; başka bir ad seçin`,
    'needs-equation': () => 'x, y ve z birlikte kullanılıyorsa "=" gerekli',
    'not-an-object': () => 'Çizilecek bir şey yok: x, y, z, t ya da u, v kullanın',
    'named-expression': (d) => `${d} = … yerine z = … yazın`,
    'invalid-equation': () => 'Eşitliğin bir tarafında üçlü ya da vektör olamaz',
    'undefined-symbol': (d) => `Tanımsız: ${d?.replaceAll(',', ', ')}`,
    cycle: (d) => `${d} dolaylı olarak kendine bağlı`,
    'duplicate-name': (d) => `${d} birden çok kez tanımlı`,
    'invalid-value': (d) => `${d} bir sayı değil`,
    'invalid-condition': () =>
      'Koşul yerinde x > 0 gibi bir karşılaştırma olmalı (karşılaştırma değer olarak kullanılamaz)',
    'misplaced-restriction': () =>
      '{koşul} kısıtı satırın sonunda olmalı; ortada {koşul: değer, …} yazın',
    'not-a-field': (d) => `${d ?? 'Argüman'} bir vektör alanı değil: F = (P, Q, R) gibi tanımlayın`,
    'vector-in-scalar': () =>
      'grad ve curl vektör verir; F = grad(f) gibi ayrı bir satırda tanımlayın',
    'integral-argument': (d) =>
      `"${d}" bir ad değil: lineint(F, C) gibi adlı alan ve eğri/yüzey yazın`,
    'integral-target': (d) => {
      // detail = "tür:ad" (ör. "lineint:C"); iki nokta yoksa tamamı ad
      const text = d ?? '';
      const colon = text.indexOf(':');
      const op = colon < 0 ? '' : text.slice(0, colon);
      const name = colon < 0 ? text : text.slice(colon + 1);
      if (op === 'broken') return `${name} satırında bir sorun var; önce onu düzeltin`;
      if (op === 'field') return `${name} bir vektör alanı değil: F = (P, Q, R) gibi tanımlayın`;
      return op === 'lineint'
        ? `${name} bir eğri değil: C(t) = (…) gibi tanımlayın`
        : `${name} bir parametrik yüzey değil: S(u, v) = (…) gibi tanımlayın`;
    },
    'invalid-point': (d) => `"${d}" bir nokta değil: (x, y, z) ya da bir nokta adı yazın`,
  } satisfies Record<IssueCode, (detail?: string) => string>,
};

export type Messages = typeof tr;
