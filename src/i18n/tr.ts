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
    curvature: 'Eğrilik',
    firstForm: 'I',
    secondForm: 'II',
    umbilic: 'Umbilik nokta: her yön asal (κ₁ = κ₂), asal yönler tanımsız.',
    pointType: {
      elliptic: 'Eliptik nokta (K > 0): Dupin indikatrisi elips.',
      hyperbolic: 'Hiperbolik nokta (K < 0): Dupin iki eşlenik hiperbol; kesik yönler asimptotik.',
      parabolic: 'Parabolik nokta (K = 0): Dupin paralel iki doğru.',
      planar: 'Düzlemsel nokta (κ₁ = κ₂ = 0).',
    },
    euler: 'Euler: κ(θ) = κ₁ cos²θ + κ₂ sin²θ',
    eulerValue: (deg: string, k: string) => `θ = ${deg}° → κ(θ) = ${k}`,
    eulerHint: 'Kadranda bir yöne dokunun ya da ← → ile çevirin (θ, κ₁ yönünden ölçülür).',
    shape: 'Eğrilik ayrıntısı (asal yönler, Dupin, Euler)',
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
    hint: 'Seçilen örnek listenin yerini alır; geri al ile dönebilirsiniz. Klasik yüzeylerde + mevcut sahneye ekler.',
    add: (title: string) => `Mevcut sahneye ekle: ${title}`,
    groups: {
      surfaces: 'Yüzeyler ve eğriler',
      classics: 'Klasik yüzeyler',
      calculus: 'Vektör analizi',
      em: 'Elektromanyetizma',
      dynamics: 'Dinamik sistemler',
      robotics: 'Robotik: çerçeveler',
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
    curvature: {
      K: 'Gauss eğriliği K',
      H: 'Ortalama eğrilik H',
      k1: 'Asal eğrilik κ₁',
      k2: 'Asal eğrilik κ₂',
    },
    curvatureGroup: 'Eğriliğe göre',
    curvatureHint:
      'Mavi negatif, beyaz sıfır, kırmızı pozitif. H ve κ işareti normal yönüne bağlı (açık yüzeyde yukarı; küre dışa normalle H = −1/r); K bağlı değil.',
    opacity: 'Opaklık',
    checkHint:
      'Sayısal öz-denetim: ∫∫K dA çizilen parça üzerinde (düğümlerde kesin K, yamuk kuralı). Kapalı yüzeyde Gauss–Bonnet ∫∫K dA = 2πχ; χ = V − E + F ağın topolojisinden, bağımsız. Minimal yüzeyde H ≡ 0.',
    minimal: 'minimal',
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

  geodesic: {
    toggle: 'Jeodezik',
    title:
      'Jeodezik atışı: yüzeyde en düz yol (u, v düzleminde RK45). Açık yüzeyde prob açıksa probun noktasından ve yön okundan atılır; prob sürüklenerek nişan alınır.',
    fromProbe: 'probdan (noktayı ve yön okunu sürükleyin)',
    auto: 'otomatik',
    angle: 'Başlangıç açısı (derece; parametrik yüzeyde r_u yönünden teğet düzlemde)',
    length: 'Yay uzunluğu (boş: kutunun 1,5 katı)',
    circles: 'Jeodezik çemberler',
    circlesTitle:
      "Başlangıçtan eşit metrik açıyla 24 jeodezik ve üç yarıçapta jeodezik çemberler (en büyüğü s/2 ya da kutu boyunun 0,15'i)",
    readout: (s: string, drift: string, c0: string, c1: string) =>
      `s = ${s} · hız sapması ${drift} · Clairaut L_z ${c0} → ${c1} (dönel yüzeyde sabit)`,
    stops: {
      domain: 'tanım bölgesinden ya da kutudan çıktı',
      singular: 'tekil noktada durdu',
    },
  },

  curveExtras: {
    label: 'Ekler',
    evolute: 'Evolüt',
    tantrix: 'Tantriks',
    comb: 'Eğrilik tarağı',
    sphere: 'Salınım küresi',
    darboux: 'Darboux',
    titles: {
      evolute: 'Evolüt: eğrilik merkezlerinin yolu r + N/κ',
      tantrix:
        "Tantriks: birim teğet T(t)'nin birim küredeki izi (köşede; küreye dokunmak probu taşır)",
      comb: 'Eğrilik tarağı: diş boyu κ ile orantılı, eğrilik merkezinin tersine',
      sphere: 'Salınım küresi: eğriye 3. mertebeden değen küre (düzlemsel eğride yok)',
      darboux: 'Darboux vektörü ω = τT + κB: Frenet çerçevesinin açısal hızı (yay başına)',
    },
    tantrixTitle: 'Tantriks T(t)',
    sphereRow: (c: string, r: string) => `${c}  R = ${r}`,
    sphereNone: 'tanımsız (τ = 0: düzlemsel nokta)',
    darbouxRow: (w: string, n: string) => `${w}  |ω| = √(κ² + τ²) = ${n}`,
  },

  gauss: {
    toggle: 'Bağlı Gauss haritası (köşede birim küre)',
    title: 'Gauss haritası n(p)',
    label: 'Gauss',
    ratio: (r: string, k: string) => `görüntü alanı / yama alanı = ${r}  (K = ${k})`,
    hint: "Küre, yüzeyin birim normallerinin görüntüsü (renk yüzeydeki yükseklik). Sarı: probun çevresindeki yama; alan oranı K'ya yaklaşır, eyerde görüntü ters döner (negatif). Küreye dokunun: prob o normale sahip noktaya gider.",
  },

  level: {
    advanced: 'İleri araçlar (diferansiyel geometri)',
    hint: 'Temel düzey (Calc III) kalabalığı azaltır: eğrilik boyaması, prob şekli, Gauss haritası, RMF çerçevesi, eğri ekleri ve jeodezik yalnızca açıkken görünür. Görünüm ayarlarından (Aa) değiştirilebilir.',
    more: (n: number) => `+ İleri araçlar (${n})`,
    toggle: (on: boolean): string =>
      on ? 'Temel düzeye geç (ileri araçları gizle)' : 'İleri araçları göster',
  },

  dh: {
    thetaHint: 'θ: x eksenleri arasındaki açı, z ekseni çevresinde (döner eklemin değişkeni)',
    dHint: 'd: z ekseni boyunca öteleme (prizmatik eklemin değişkeni)',
    aHint: "a: x ekseni boyunca bağ uzunluğu (MDH'de Craig'in a_{i−1}'i)",
    alphaHint: "α: z eksenleri arasındaki burulma, x çevresinde (MDH'de Craig'in α_{i−1}'i)",
    joint: 'Eklem',
    convention: 'Konv.',
    conventionHint:
      'DH (standart): A = Rz(θ) Tz(d) Tx(a) Rx(α). MDH (modifiye, Craig): A = Rx(α_{i−1}) Tx(a_{i−1}) Rz(θ) Tz(d). Satır başına seçilebilir.',
    revolute: 'Döner',
    prismatic: 'Prizmatik',
    fixed: 'Sabit',
    remove: 'Sil',
    cell: (name: string, row: number) => `${name} (satır ${row})`,
    jointOf: (row: number) => `Satır ${row} eklem türü`,
    conventionOf: (row: number) => `Satır ${row} konvansiyonu`,
    removeRow: (row: number) => `Satır ${row}'i sil`,
    addRow: '+ Eklem',
    toStd: "Standart DH'ye çevir",
    toMdh: "Modifiye DH'ye (Craig) çevir",
    convertHint:
      'Tablo ilkel dönüşümlere açılır ve sıra bozulmadan hedef kalıba yerleştirilir; T₀ₙ aynen korunur (gerekirse başa ya da sona sabit satır eklenir).',
    check: (target: string, rows: number, diff: string, ok: boolean) =>
      `${ok ? '✓' : '⚠'} Eşdeğer ${target} tablosu (${rows} satır) aynı T₀ₙ: en büyük fark ${diff}`,
    checkUnavailable: 'T₀ₙ eşitlik denetimi: tablo hesaplanamıyor',
    checkHint:
      'Tablo öbür konvansiyona çevrilip iki T₀ₙ aynı eklem değerleriyle karşılaştırılır (eleman başına en büyük fark).',
    joints: (n: number) => `${n} eklem`,
    endFrame: 'Uç çerçevesi T₀ₙ',
    stepStart: 'Adım adım',
    stepStop: 'Adım adımı kapat',
    stepHint:
      'Çerçeve tabandan uca ilkel dönüşümlerle ilerler (DH: θ → d → a → α, MDH: α → a → θ → d); hedef çerçeveler soluk, eklem eksenleri (z) ince çizgi. Satırın üstüne gelmek çerçevesini, çerçevenin üstüne gelmek satırını vurgular.',
    stepGroup: 'Adım adım oynatıcı',
    first: 'Başa',
    prev: 'Önceki adım',
    play: 'Oynat',
    pause: 'Duraklat',
    next: 'Sonraki adım',
    last: 'Sona',
    progress: 'İlerleme',
    stepLabel: (n: number, total: number, row: number, op: string, cell: string, value: string) =>
      `Adım ${n}/${total} · satır ${row}: ${op}(${cell} = ${value})`,
  },

  frame: {
    matrix: '4×4 homojen dönüşüm',
    rigid: (angle: string) => `✓ katı dönüşüm (RᵀR = I, det R = 1) · dönme ${angle}°`,
    notRigid: (error: string, det: string) =>
      `⚠ katı değil: max|RᵀR − I| = ${error}, det R = ${det} (eksenler bozuk)`,
    checkHint:
      "Çerçeve: R'nin sütunları x, y, z eksenleri (kırmızı, yeşil, mavi), son sütun başlangıç noktası. Matris elemanlarını doğrusal karıştırmak R'yi dik olmaktan çıkarır; slerp(A, B, s) dönmeyi kuaterniyonla aradeğerler.",
  },

  selfCheck: {
    button: 'Sayısal öz-denetimler',
    title: 'Sayısal öz-denetimler',
    intro:
      'Bilinen yanıtı olan yüzeyler uygulamanın kendi çizim hattından geçirilir (ayrıştırma, dual türevler, ağ). Kapalı yüzeylerde Gauss–Bonnet: ∫∫K dA = 2πχ, χ ağın topolojisinden bağımsız sayılır.',
    case: 'Durum',
    expected: 'Beklenen',
    computed: 'Hesaplanan',
    result: 'Sonuç',
    pass: 'geçti',
    fail: 'kaldı',
    running: 'Çalışıyor…',
    summary: (passed: number, total: number) => `${passed}/${total} denetim geçti`,
    rerun: 'Yeniden çalıştır',
    add: 'Sahneye ekle',
    cases: {
      sphere: 'Küre r = 2 (parametrik)',
      torus: 'Tor R = 3, r = 1 (parametrik)',
      implicitSphere: 'Küre r = 3 (örtük)',
      implicitTorus: 'Tor R = 2, r = 1 (örtük)',
      catenoid: 'Katenoid (minimal)',
      helicoid: 'Helikoid (minimal)',
      pseudosphere: 'Psödoküre (K ≡ −1)',
    },
  },

  ar: {
    button: "AR'da görüntüle",
    title: "AR'da görüntüle",
    intro: 'Sahne gerçek boyutta bir model olarak odanıza yerleşir (statik anlık görüntü).',
    size: 'Boyut',
    table: 'Masa (30 cm)',
    room: 'Oda (1 m)',
    axes: 'Eksenler',
    preparing: 'Model hazırlanıyor…',
    empty: 'Görüntülenecek görünür yüzey yok.',
    quickLook: "AR'da aç (iPhone / iPad)",
    start: "AR'yı başlat",
    noAr: 'Bu cihazda AR yok. Telefon ya da tabletle QR kodunu tarayın; sahne açılınca "AR\'da görüntüle"ye dokunun.',
    qrTooLong: 'Sahne QR koduna sığmayacak kadar büyük; bağlantıyı paylaşın.',
    download: 'Modeli indir',
    hint: 'Telefonu bir yüzeye (masa, zemin) çevirin; halka görününce dokunun.',
    placed: 'Taşımak için başka bir yere dokunun.',
    exit: 'Çık',
    failed: (msg: string) => `AR başlatılamadı: ${msg}`,
    iosColors: 'iPhone/iPad görünümünde yükseklik renkleri ortalama renge iner.',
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
    addExample: (title: string) => `Sahneye ekle: ${title}`,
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
    frame: 'Çerçeve',
    robot: 'Robot (DH tablosu)',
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
    'frame-not-matrix': () =>
      'Çerçeve satırı bir matris vermeli: rotz(θ), trans(x, y, z), [[…]] ya da çerçeve adları',
    'frame-argument': (d) =>
      `${d} için argüman türü yanlış (açı/konum sayı, slerp'in ilk ikisi çerçeve olmalı)`,
    'frame-matrix-size': (d) => `Matris 3×3, 3×4 ya da 4×4 olmalı${d ? ` (${d} var)` : ''}`,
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
