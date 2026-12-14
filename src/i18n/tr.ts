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
  frenetLabel: 'Eğrilik ve burulmadan eğri · κ(s), τ(s)',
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
    hint: 'Noktayı sürükleyin ya da yüzeye/eğriye tıklayın; mavi ucu çevirerek yönü değiştirin (z = f(x, y) yüzeyinde). Parametrik yüzeyde oklar teğet vektörler rᵤ ve rᵥ.',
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

  faraday: {
    along: (s: string) =>
      `ε > 0: Φ azalıyor. İndüklenen akım ∂${s} boyunca pozitif yönde (rᵤ × rᵥ normaline göre sağ el) döner ve azalmaya karşı koyar (Lenz).`,
    against: (s: string) =>
      `ε < 0: Φ artıyor. İndüklenen akım ∂${s} boyunca ters yönde döner ve artışa karşı koyar (Lenz).`,
    none: 'ε ≈ 0: akı şu an değişmiyor, indüklenen akım yok.',
    plotLabel: (q: string, t: string, lo: string, hi: string) =>
      `${q}(${t}) grafiği, ${lo} ile ${hi} arası; dokunup sürüklemek ${t}'yi taşır`,
    undefinedSamples:
      'Bazı T değerlerinde akı tanımsız (alan yüzeyde tekil olabilir); grafik orada kopar.',
    hint: (t: string) =>
      `${t} zaman gibi oynatılabilir: mıknatıs ya da halka ${t}'ye bağlı yazılır. Grafik kaydırıcının tüm aralığında hesaplanır (μ₀/4π = 1).`,
  },

  frenet: {
    readout: (l: string, gap: string) => `L = ${l} · kapanma açığı |r(L) − r(0)| = ${gap}`,
    stopped: (l: string) => `κ ya da τ s = ${l} noktasında tanımsız: eğri orada bitti.`,
    drift: 'çatı ortonormallik sapması',
    hint: 'Eğrilerin temel teoremi: κ(s) > 0 ve τ(s) eğriyi katı hareket dışında belirler. Frenet–Serret denklemleri s aralığında RK4 ile çözülür; eğri orijinden x yönünde başlar, ilk normal y. Sabit κ, τ: helis; τ = 0: düzlem eğrisi; κ = s: klotoid.',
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
    flow: {
      label: 'Akış dokusu (yüzey LIC)',
      field: 'Alan',
      none: 'alan seçilmedi',
      legend: '|F teğet|',
      hint: 'Seçilen vektör alanının yüzeye teğet izdüşümü çizgi integral evrişimiyle (LIC) dokulanır: çizgiler yüzey üzerindeki akış yönünü, renk teğet bileşenin büyüklüğünü gösterir. Alan, adı olan bir vektör alanı satırı olmalı (ör. F = (−y, x, 0)); tel (Biot–Savart) alanları desteklenmez. Doku (u, v) parametre ızgarasında izlenir; kapalı yüzeylerde dikişte süreksizlik olabilir; yüzeye dik alan olan yerlerde doku gürültü kalır.',
    },
    distance: {
      label: 'Jeodezik uzaklık (ısı yöntemi)',
      from: 'kaynak',
      hint: 'Yüzey boyunca kaynaktan en kısa yol uzunluğu, ağ üzerinde ısı yöntemiyle (Crane vd. 2013): kısa ısı akışı, birim gradyan alanı, Poisson. Örtük yüzeylerde de çalışır. Kaynak en yakın düğüme oturur (turuncu nokta); koyu bantlar eş-uzaklık çizgileri. Hata ağ aralığıyla azalır; sınırda ve sivri köşelerde birkaç yüzde sapabilir; ayrı parçalar gri.',
      readout: (p: string, step: string) => `kaynak (${p}) · bant aralığı ${step}`,
    },
    net: {
      label: 'Eğri ağı',
      none: 'Eğri ağı yok',
      principal: 'Eğrilik çizgileri',
      asymptotic: 'Asimptotik eğriler',
      both: 'Eğrilik + asimptotik',
      asymptoticKey: 'asimptotik (K < 0)',
      hint: 'Eğrilik çizgileri her noktada asal yöne (κ₁ ya da κ₂) teğettir; asimptotik eğriler normal eğriliğin sıfır olduğu yönlere (II(w, w) = 0) teğettir ve yalnızca K < 0 bölgesinde vardır. Çizgiler göbek noktalarında (κ₁ = κ₂) ve parabolik çizgide (K = 0) durur.',
    },
    opacity: 'Opaklık',
    checkHint:
      'Sayısal öz-denetim: ∫∫K dA çizilen parça üzerinde (düğümlerde kesin K, yamuk kuralı). Kapalı yüzeyde Gauss–Bonnet ∫∫K dA = 2πχ; χ = V − E + F ağın topolojisinden, bağımsız. Minimal yüzeyde H ≡ 0.',
    minimal: 'minimal',
    boundaryHint:
      'Sınırlı Gauss–Bonnet, parametre (açıkta tanım) dikdörtgeninin tamamında: ∫∫K dA + ∮k_g ds + Σθ = 2π. Kenarlar ve köşe dönüş açıları dual türevlerden; çizilen parça kutuyla kesilse de dikdörtgenin tamamı alınır.',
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
    helmholtz: {
      none: 'Helmholtz: alanın kendisi',
      grad: 'Helmholtz: eğrisiz parça −∇φ',
      solenoidal: 'Helmholtz: ıraksamasız parça',
      hint: "Helmholtz ayrışımı F = −∇φ + S: φ, kutudaki ∇·F kaynağının Newton potansiyeli (32³ hücre, FFT); S = F + ∇φ ıraksamasız. Kutuda ayrışım tek değildir; bu, serbest uzay seçimidir: kaynağı kutuda kalan alanda tam gradyan kısmını verir. Doğruluk hücre boyuna bağlı (ince ayrıntıda ~%10). Div/curl haritası seçilen parçaya uygulanır: −∇φ'de curl, S'de div ~0 olmalı. Problar ve integraller F'yi kullanır.",
    },
    curlArrows: 'curl F okları',
    map: 'Dilim renk haritası',
    maps: {
      none: 'Renk haritası yok',
      div: 'div F haritası',
      curl: '|curl F| haritası',
      magnitude: '|F| haritası',
      lic: 'Akış dokusu (LIC)',
    },
    licLog: 'log |F|',
    licLogHint:
      "Renk |F|'nin logaritmasına göre: yük ve tel gibi tekillikli alanlarda zayıf bölgeler de ayırt edilir (göstergedeki uçlar yine |F| değeridir).",
    licNote: 'renk |F|, çizgiler akış yönü',
    licHint:
      'Çizgi integral evrişimi (LIC): alanın dilim düzlemine izdüşümü boyunca beyaz gürültü ortalanır; doku akım çizgilerinin yönünde uzar. Renk |F| (göstergedeki aralık), parlaklık doku. Düzleme dik alan olan yerlerde doku gürültü kalır; yön işareti (ileri/geri) dokudan okunmaz.',
    particles: {
      label: 'Parçacıklar (GPU)',
      count: 'Parçacık sayısı',
      countLabel: (n: number) => `${n / 1024}K parçacık`,
      speed: 'Hız çarpanı',
      hint: "Binlerce parçacık alan boyunca akar (ifade GLSL'e çevrilir, GPU'da RK2 adımı). İzin rengi |F| (viridis), uzunluğu hız. Hız görsel ölçekli: |F|'nin %95'lik değerinde parçacık saniyede kutu boyunun ~%15'ini gider. Dilim düzlemi seçiliyse parçacıklar o düzlemde kalır (alanın düzlem içi bileşeni). Parçacıklar ömrü dolunca, kutudan çıkınca ya da tanımsıza düşünce yeniden doğar; GPU tek duyarlıklı hesaplar.",
      wires: 'tel alanında yok',
      unsupported: "ifade GPU'ya çevrilemiyor",
    },
    mapPlane: 'Harita düzlemi',
    mapContours: 'Kontur',
    mapContoursTitle:
      'Haritada eş değer çizgileri: yuvarlak adımın katlarında (ıraksak ölçekte sıfır dahil)',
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
    label: 'Dil',
    /** Komut paletinde: dil adı kendi dilinde yazılır (Deutsch, English). */
    switchTo: (name: string) => `Dil: ${name}`,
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
    mode: 'Jeodezik kipi',
    modes: { shoot: 'Atış', connect: 'İki nokta', transport: 'Paralel taşıma' },
    connectHint:
      "İki nokta arası jeodezik: A'dan çıkış açısı ve yay uzunluğu, uç nokta B'ye denk gelene kadar Newton ile düzeltilir (atış yöntemi). Jeodezik tek olmayabilir (kürede iki yay, torda birçok); birkaç başlangıç tahmininden en kısası gösterilir, bu en kısa yol olmayabilir.",
    connectReadout: (l: string, chord: string, it: number) =>
      `L = ${l} ≥ |AB| = ${chord} (kiriş) · Newton ${it} adım`,
    connectFailed:
      'Jeodezik bulunamadı: noktalar arasında tanım bölgesi ya da kutu kesiliyor olabilir.',
    transportHint:
      "Paralel taşıma: (u₀, v₀) merkezli ρ yarıçaplı (u, v) çemberi boyunca θ yönündeki teğet vektör, yüzeyden 'dönmeden' taşınır. Bir tur sonunda vektör Δφ kadar dönmüş olur (holonomi); Gauss–Bonnet'e göre Δφ, çemberin sardığı bölgede ∬K dA'ya eşittir (360°'nin katları dışında). Düzlem ve silindirde 0, kürede pozitif, eyerde negatif.",
    radius: 'ρ: (u, v) çemberinin yarıçapı (boş: aralığın 0,15 katı)',
    transportReadout: (dphi: string, k: string, drift: string) =>
      `holonomi Δφ = ${dphi}° · ∬K dA = ${k}° (Gauss–Bonnet) · |V| sapması ${drift}`,
    transportFailed:
      'Çember tanım bölgesinden çıkıyor ya da tekil noktadan geçiyor: ρ küçültülmeli.',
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
    plot: 'κ(t), τ(t)',
    titles: {
      evolute: 'Evolüt: eğrilik merkezlerinin yolu r + N/κ',
      tantrix:
        "Tantriks: birim teğet T(t)'nin birim küredeki izi (köşede; küreye dokunmak probu taşır)",
      comb: 'Eğrilik tarağı: diş boyu κ ile orantılı, eğrilik merkezinin tersine',
      sphere: 'Salınım küresi: eğriye 3. mertebeden değen küre (düzlemsel eğride yok)',
      darboux: 'Darboux vektörü ω = τT + κB: Frenet çerçevesinin açısal hızı (yay başına)',
      plot: 'Eğrilik κ(t) ve burulma τ(t) grafiği; grafiğe dokunup sürükleyerek probu taşıyın',
    },
    tantrixTitle: 'Tantriks T(t)',
    plotLabel: (name: string, lo: string, hi: string) =>
      `${name} grafiği, ${lo} ile ${hi} arası; imleç probun t değerinde`,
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

  cas: {
    label: 'Sembolik işlemler',
    hint: "CortexJS Compute Engine ile sembolik integral, türev, çözme, çarpanlara ayırma, açma ve sadeleştirme. Motor ilk kullanımda ayrı bir worker'da yüklenir (birkaç MB, bir kez). Sonuç yeni satır olarak eklenebilir; parçalı ve mantık ifadeleri çevrilmez.",
    ops: {
      integrate: '∫ … d(değişken)',
      derivative: '∂/∂(değişken)',
      solve: 'Çöz (değişken için)',
      factor: 'Çarpanlara ayır',
      expand: 'Aç',
      simplify: 'Sadeleştir',
    },
    variable: 'Değişken',
    run: 'Hesapla',
    running: 'Hesaplanıyor…',
    add: 'Satır olarak ekle',
    unsupported: 'Bu ifade sembolik motora çevrilemiyor (parçalı ya da mantık işleci).',
    unsolved: 'Sembolik sonuç bulunamadı.',
    failed: 'Hesaplanamadı.',
    timeout: '10 saniyede bitmedi; işlem kesildi.',
  },

  level: {
    advanced: 'İleri araçlar (diferansiyel geometri)',
    hint: 'Temel düzey (Calc III) kalabalığı azaltır: eğrilik boyaması, prob şekli, Gauss haritası, RMF çerçevesi, eğri ekleri ve jeodezik yalnızca açıkken görünür. Görünüm ayarlarından (Aa) değiştirilebilir.',
    more: (n: number) => `+ İleri araçlar (${n})`,
    toggle: (on: boolean): string =>
      on ? 'Temel düzeye geç (ileri araçları gizle)' : 'İleri araçları göster',
  },

  ik: {
    title: 'Ters kinematik (düzlemsel, analitik)',
    show: 'Hedef ve çözümleri göster',
    target: 'Hedef',
    phi: 'Uç yönelimi φ (°)',
    up: 'Dirsek yukarı',
    down: 'Dirsek aşağı',
    apply: 'Uygula',
    far: 'Hedef ulaşılamaz: kolun erişiminden uzak (|w| > a₁ + a₂)',
    near: 'Hedef ulaşılamaz: tabana çok yakın (|w| < |a₁ − a₂|)',
    hint: 'Kosinüs teoremi: cos q₂ = (x² + y² − a₁² − a₂²) / (2a₁a₂); iki çözüm (q₂ işaretine göre dirsek yukarı/aşağı) sahnede soluk mavi ve turuncu hayalet. 3R: bilek noktası w = p − a₃(cos φ, sin φ), q₃ = φ − q₁ − q₂.',
    noSlider: 'Eklem kaydırıcıları yok (önce ekleyin)',
  },

  exercise: {
    create: 'Alıştırma kur',
    createHint:
      'Şimdiki tablo cevap olur; bağlantıyı paylaşın. Cevap bağlantının içinde sıkıştırılmış durur: ödev gizliliği sağlamaz, öğrenme içindir.',
    tableTitle: 'Çerçeveleri ata: DH tablosunu bul',
    tipTitle: 'Tahmin et: uç nerede?',
    tableIntro:
      'Soluk mor hedef robotu kendi tablonla örtüştür. Çerçeveleri istediğin gibi atayabilirsin; denetim altı farklı duruşta T₀ₙ eşitliğine bakar.',
    tipIntro: 'Tablo ve eklem değerlerinden uç konumunu hesapla, sonra denetle. Robot gizli.',
    check: 'Denetle',
    showAnswer: 'Cevabı göster',
    hideAnswer: 'Cevabı gizle',
    answer: 'Cevap tablosu',
    reveal: 'Robotu göster',
    hide: 'Robotu gizle',
    newQuestion: 'Yeni soru',
    guess: 'Tahmin',
    match: 'Doğru: T₀ₙ altı duruşta da hedefle aynı',
    position: 'Uç noktası doğru ama yönelim farklı: son satırın α ya da θ değerine bakın',
    wrong: (diff: string) => `T₀ₙ hedefle aynı değil (en büyük fark ${diff})`,
    invalid: 'Tablo hesaplanamıyor: bir hücre bozuk ya da tanımsız ad içeriyor',
    tipOk: (error: string) => `Doğru (fark ${error})`,
    tipMiss: (error: string, tolerance: string) => `Fark ${error}; kabul ${tolerance} altı`,
    tipAnswer: (tip: string) => `Gerçek uç: (${tip})`,
    remove: 'Alıştırmayı kaldır',
    removeHint: 'Tablo cevaba döner',
  },

  rotation: {
    title: 'Dönme gösterimleri',
    zyxHint: 'ZYX Euler (yaw ψ, pitch θ, roll φ): R = Rz(ψ)·Ry(θ)·Rx(φ)',
    zyzHint: 'ZYZ Euler: R = Rz(φ)·Ry(θ)·Rz(ψ), θ ∈ [0°, 180°]',
    axis: 'Eksen-açı',
    axisHint: 'Birim eksen k çevresinde θ (Rodrigues); θ ∈ [0°, 180°]',
    quat: 'Kuaterniyon',
    quatHint: 'Birim kuaterniyon q = (w, x, y, z), w ≥ 0 (q ile −q aynı dönme)',
    lockZYX: 'gimbal kilidi: θ = ±90°, yalnızca ψ ∓ φ belirli (φ = 0 alındı)',
    lockZYZ: 'gimbal kilidi: θ = 0° ya da 180°, yalnızca φ ± ψ belirli (ψ = 0 alındı)',
    nearLock: 'gimbal kilidine yakın: dış açılar küçük dönmeye çok duyarlı',
    lockHint:
      'Birinci ve üçüncü dönme aynı eksene düştü: bir serbestlik derecesi kayboldu. Bu duruşta Euler açıları tek değil; kuaterniyon ve eksen-açı etkilenmez.',
  },

  robot: {
    joints: 'Eklemler',
    revolute: 'Döner eklem (θ değişken)',
    prismatic: 'Prizmatik eklem (d değişken)',
    jointSlider: (name: string) => `${name} eklem değeri`,
    notSymbol: 'değişken hücre bir ad değil (ör. q_1 yazın)',
    undefined: (name: string) => `${name} tanımsız`,
    derived: 'türetilmiş parametre (kaydırıcı yok)',
    outOfLimits: (min: string, max: string) => `limit dışı [${min}, ${max}]`,
    addSliders: (n: number) => `+ Eklem kaydırıcıları (${n})`,
    addSlidersHint:
      'Tanımsız eklem adları için kaydırıcı satırı ekler: döner ±π, prizmatik [0, 1] limitleriyle (satırın kaydırıcı aralığı limit olur).',
    trace: 'Uç izi',
    traceHint: 'Eklemler değiştikçe (kaydırıcı ya da oynatma) uç efektörün yolu çizilir.',
    clearTrace: 'İzi temizle',
    jacobian: 'Jacobian okları',
    jacobianHint:
      'Geometrik Jacobian sütunları uçta ok: J_v, eklem birim hızla hareket ederken ucun doğrusal hızı; J_ω açısal hız katkısı. Renkler aşağıdaki sütun başlıklarıyla aynı.',
    jacobianOff: 'kapalı',
    trajectory: 'Yörünge (A → B)',
    trajectoryHint:
      'Noktadan noktaya eklem yörüngesi: tüm eklemler aynı anda başlar ve biter. Kübikte uçlarda ivme sıçrar, kuintikte hız ve ivme uçlarda 0, trapezde (LSPB) sabit ivme–sabit hız–sabit yavaşlama. Yol eklem uzayında doğrudur; uçtaki yolu görmek için uç izini açın.',
    trajectoryStale: 'Yörünge bu eklemlerle uyuşmuyor.',
    trajectoryReset: 'Yeniden kur',
    profile: 'Profil',
    trajectorySpace: 'Yol uzayı',
    trajectorySpaceHint:
      'Eklem uzayı: her eklem A→B arasında doğrusal (uç eğri çizer). Kartezyen: uç A→B doğrusunda gider; eklemler her örnekte ters kinematikle (DLS, önceki çözümden) bulunur, aynı zaman profili yol parametresine uygulanır. Tekilliğe yakın eklem hızları büyür.',
    trajectorySpaces: { joint: 'Eklem uzayı', cartesian: 'Kartezyen (uç doğrusal)' },
    cartesianReadout: (len: string, dev: string, end: string) =>
      `Uç yolu ${len} uzunluğunda doğru; çizgiden en büyük sapma ${dev}, B'de eklem farkı ${end}.`,
    cartesianEndWarn:
      'Uç B noktasına farklı bir eklem konfigürasyonuyla (ör. dirsek ters) vardı ya da limitler engelledi.',
    profiles: { cubic: 'Kübik', quintic: 'Kuintik', lspb: 'Trapez (LSPB)' },
    duration: 'Süre (s)',
    blend: 'Harmanlama oranı t_b/T',
    capture: 'Şimdiki',
    captureHint: 'Şimdiki duruşu bu uca yazar',
    trajectoryLimits: 'A ya da B eklem limitlerinin dışında',
    trajectoryTime: 'Zaman imleci',
    trajectoryTable: 'İmleçteki q, q̇, q̈ değerleri',
    trajectoryPeaks: (v: string, a: string) => `En büyük |q̇| = ${v}, |q̈| = ${a} (en uzun eklem)`,
    plotLabel: (name: string, lo: string, hi: string) => `${name} grafiği, ${lo} ile ${hi} arası`,
    workspace: 'Çalışma alanı',
    workspaceThousand: 'bin nokta',
    workspaceHint:
      'Monte Carlo: eklemler limitleri içinde düzgün örneklenir, her duruşun uç noktası çizilir (renk: manipülabilite w). Tablo ya da limit değişince yeniden hesaplanır, eklem kaydırıcısıyla değişmez.',
    workspaceScale: 'Manipülabilite renk ölçeği',
    workspaceStats: (count: number, reach: string, mean: string, near: string) =>
      `${count} nokta · en uzak erişim ${reach} · ortalama w ${mean} · tekilliğe yakın %${near}`,
    workspacePending: 'Hesaplanıyor…',
    fitBounds: 'Kutuyu buluta uydur',
    fitBoundsHint:
      'Görüntü aralığını çalışma alanını ve tabanı içine alacak biçimde ayarlar (geri alınabilir).',
    workspaceFailed: 'Çalışma alanı hesaplanamadı',
    workspaceWarning:
      'Yoğunluk kalite değildir: sık bölgeler eklem uzayındaki düzgün örneklemenin izdüşümüdür; manipülabiliteyi renk gösterir. Sınır da örneklemeyle sınırlıdır, kesin sınır değildir.',
    ellipsoid: 'Elipsoit',
    velocity: 'hız',
    force: 'kuvvet',
    ellipsoidHint:
      'Uçta konum Jacobian J_v ile. Hız elipsoidi birim eklem hızlarının verdiği uç hızları (yarı eksenler σᵢuᵢ), kuvvet elipsoidi birim eklem torklarıyla dengelenen uç kuvvetleri (yarı eksenler uᵢ/σᵢ): eksenler aynı, uzunluklar ters. Kuvvet gösterimde kutunun 0,3 katıyla sınırlanır. Düzlemsel kolda yapısal olmayan yön sayılmaz.',
    velocityFormula: 'Hız elipsoidi: ẋᵀ(JJᵀ)⁻¹ẋ ≤ 1',
    forceFormula: 'Kuvvet elipsoidi: fᵀ(JJᵀ)f ≤ 1',
    manipulability: (w: string, rank: number) => `w = √det(JJᵀ) = ${w} (rank ${rank})`,
    singular: 'Tekil: kırmızı ok yönünde uç hareket edemez',
    nearSingular: 'Tekilliğe yakın: kırmızı ok yönünde hareket çok büyük eklem hızı ister',
    drag: 'Uçtan sürükle (DLS)',
    dragHint:
      'Uçtaki sarı tutamacı sürükleyin: uyarlamalı sönümlü en küçük kareler ters kinematiği eklem kaydırıcılarını yazar (limitlere uyar). Hedef ulaşılamazsa kırmızı çizgi uçtan hedefe uzanır.',
    dragDisabled:
      'Her eklem değişkeni kaydırıcılı ayrı bir parametre olmalı (önce eklem kaydırıcılarını ekleyin).',
    dragOk: (error: string) => `hedefte (hata ${error})`,
    dragMiss: (error: string) => `ulaşılamaz: en yakın duruş ${error} uzakta`,
    screw: {
      kind: 'Jacobian biçimi',
      geometric: 'Geometrik (uç hızı)',
      space: 'Uzay J_s (vida eksenleri)',
      body: 'Gövde J_b (uç çerçevesinde)',
      hint: 'Geometrik: sütun, uç noktanın doğrusal ve açısal hızı. Uzay J_s: o anki konumdaki vida eksenleri S = (ω, −ω × q); doğrusal kısım uzay orijininden geçen noktanın hızıdır (v_uç = v_s + ω × p_uç). Gövde J_b = Ad_{T⁻¹} J_s: aynı bükülmeler uç çerçevesinde.',
      poeTitle: 'Üstel çarpım: T(q) = e^([S₁]q₁) ⋯ e^([Sₙ]qₙ) M (ev konumu q = 0)',
      poeHint:
        "Ev konumunda (tüm eklem değişkenleri 0) uzay vida eksenleri ve uç çerçevesi M. Döner eklemde vida hatvesi 0'dır; eksen bir noktadan geçen doğrudur. Prizmatikte ω = 0, hatve ∞.",
      revolute: (axis: string, point: string, pitch: string) =>
        `döner: eksen ${axis}, nokta ${point}, hatve ${pitch}`,
      prismatic: (axis: string) => `prizmatik: yön ${axis}, hatve ∞`,
      homeTip: (p: string) => `uç ${p}`,
      matches: (e: string) => `✓ PoE = DH (fark ${e})`,
      mismatch: (e: string) => `⚠ PoE ≠ DH (fark ${e}): eklem değişkeni hücrede ölçekli olabilir`,
      noHome:
        'PoE için eklem değişkeni hücrede tek bir ad olmalı (q₁ gibi); ifade (q₁ + π/2) ev konumunu belirsiz bırakır.',
    },
    poe: {
      title: "PoE'den kur (vida eksenleri → DH)",
      hint: "Uzay vida eksenleri Sᵢ = (ω, v) ve ev çerçevesi M yazılır; eşdeğer standart DH tablosu (gerekirse taban ve uç sabit satırlarıyla) bu robotun tablosunun yerine geçer. Döner: |ω| = 1, v = −ω × q (hatve 0); prizmatik: ω = 0, v yön. Eklem hücreleri yalın q_i; PoE'nin ev duruşu (θ = 0) kaydırıcıların başlangıç değeridir: q_i = θ_i + ofset.",
      screws: 'Sᵢ = ωx ωy ωz vx vy vz (satır başına bir eklem)',
      m: 'M (3 × 4: R | p)',
      apply: 'DH tablosunu kur',
      fill: 'Şimdiki robottan doldur',
      fillHint: 'Bu robotun vida eksenleri ve M (ev duruşunda; tanımsızsa şimdiki duruşta)',
      parseScrews: 'Her satırda 6 sayı olmalı (ω, v).',
      parseM: 'M için 12 sayı (3 × 4) ya da 16 sayı (4 × 4) gerekli.',
      notRigid: "M'nin dönme kısmı ortonormal değil (det R = 1 olmalı).",
      pitch: (i: string) => `S${i}: ω · v ≠ 0 (helisel vida desteklenmiyor).`,
      zero: (i: string) => `S${i} sıfır vektör.`,
      urdf: 'URDF yükle…',
      urdfHint:
        "URDF dosyasından seri zincir: eklem origin/axis/limit okunur, ev duruşunda vida eksenlerine ve M'ye çevrilir (görsel ağlar, kütle ve mimic yok sayılır). Dallanan modelde uç bağı seçilir; limitler kaydırıcılara geçer.",
      urdfTip: 'Uç bağı',
      urdfTipOption: (link: string, n: string) => `${link} (${n} eklem)`,
      urdfLoaded: (name: string, joints: string) =>
        `URDF "${name}" okundu: ${joints}. "DH tablosunu kur" ile uygulanır.`,
      urdfErrors: {
        xml: (d: string) => `URDF okunamadı (XML ya da eksik alan${d ? `: ${d}` : ''}).`,
        noJoints: () => "URDF'de hareketli eklem yok.",
        tree: (d: string) => `Bağlar tek köklü bir ağaç oluşturmuyor${d ? ` (${d})` : ''}.`,
        type: (d: string) => `Desteklenmeyen eklem türü: ${d} (floating/planar).`,
        axis: (d: string) => `Eklem ekseni sıfır: ${d}.`,
      },
      done: (n: string, f: string) =>
        `${n} satırlık DH tablosu kuruldu (${f} sabit satır); kaydırıcılar ev duruşunda.`,
    },
    gravity: {
      toggle: 'Yerçekimi torku',
      hint: 'Statik tutma torku G(q) = ∂V/∂q: kolu bu duruşta tutmak için eklemlerin uygulaması gereken tork (g = 9,81 m/s², −z yönünde). Model: her DH bağı, önceki çerçeve orijininden kendisininkine uzanan düzgün çubuk, ρ = 1 kg/m (kütle ρ√(a² + d²); prizmatik satırda değişken d sayılmaz); sahnede kütle merkezlerinde ağırlık okları.',
      payload: 'yük (kg)',
      payloadHint: 'Uçta noktasal yük (kg); turuncu okla gösterilir.',
      formula: 'τ = G(q) = Σ mᵢ g J_v,cᵢᵀ ẑ (tutma torku)',
      summary: (m: string, v: string) =>
        `toplam kütle ${m} kg · potansiyel enerji V = ${v} J (taban z = 0)`,
    },
    jacobianMatrix: 'Jacobian matrisi',
    jointColumn: (i: number) => `Eklem ${i}`,
    preset: 'Hazır robot',
    matrix: 'Gösterilen dönüşüm',
    endFrame: (n: number) => `T₀${n} (uç)`,
    link: (i: number) => `A${i} = T${i - 1},${i} (bağ ${i})`,
    partial: (i: number) => `T₀${i}`,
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
    cell: (i: number, j: number) => `Matris (${i}, ${j})`,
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
    probeMove: 'Probu taşı (eğride t, parametrik yüzeyde u, v)',
    probeTurn: 'Prob yönünü çevir (z = f(x, y))',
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
    keys: '← → döndür · ↑ ↓ eğ · + − yakınlaş · W A S D kaydır · 0 ana görünüm · 1–4 hazır görünümler · J L I K probu taşı · [ ] prob yönü · Shift ince adım · ? özet',
    noProbe:
      'Açık prob yok: satırda “Teğet düzlem” ya da “Frenet çerçevesi ve eğrilik” kutusunu açın.',
    probe: 'Prob',
    slope: 'eğim',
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
    labels: 'Ad etiketleri (noktalar, çerçeveler, robotlar)',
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
    downloadSvg: 'SVG indir (vektör)',
    svgHint:
      'Ekrandaki görünüm vektör olarak: üçgenler kameradan izdüşürülüp uzaktan yakına sıralanır (gizli yüzeyler öndekilerce örtülür), eksenler harfleriyle. Yüzeydeki ızgara/kontur çizgileri, etiketler ve gölge yoktur; kesişen yüzeylerde sıralama yaklaşıktır. Yoğun ağlarda dosya büyüyebilir.',
    svgSummary: (n: string) => `${n} üçgen`,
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
      'Akıcı ve tam çözünürlüklü: oynatılan kaydırıcılar, adım adım DH ve eklem yörüngesi ile kamera hareketi (tur ya da sunum adımları) kare kare çizilir. Kayıttan önce oynatmayı başlatın; kayıt bitince her şey başladığı yere döner.',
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
  issueSpot: 'Hatanın ifadedeki yeri',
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
