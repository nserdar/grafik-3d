# Grafik 3D — Yapılacaklar

Kaynak: [`reports/Grafik 3D geliştirme araştırması.md`](reports/Grafik%203D%20geli%C5%9Ftirme%20ara%C5%9Ft%C4%B1rmas%C4%B1.md) (27 Eki 2026). Köşeli parantezdeki numaralar rapordaki madde numaralarıdır; gerekçe ve kaynaklar orada.

**Emek:** S ≤ 2 gün · M 3–7 gün · L ≥ 2 hafta (araştırma notlarındaki kişi-gün tahminleri; ölçülmüş değil).

**Sıralama mantığı:** önce her alanın üzerine kurulacağı ortak çekirdek (v0.2), sonra öğrenme kanıtı en güçlü olan vektör analizi (v0.3), sonra sunum/paylaşım (v0.4), diferansiyel geometri (v0.5) ve robotik (v0.6).

## Bekleyen (v0.1'den)

- [ ] GitHub'da açık depo oluştur, gönder, Pages kaynağını "GitHub Actions" yap (bkz. PLAN.md → Yayına alma)
- [ ] Gerçek telefonda dene: panel sürükleme, iOS güvenli alanlar, panoya kopyalama, ana ekrana ekleme

## Başlamadan önce doğrulanacaklar

- [x] Mikro-benchmark: `npm run bench` (`src/core/eval.bench.ts`). 27 Eki 2026, Apple M5 Pro, Node 20, 10⁶ değerlendirme:
      elle yazılmış JS 7,2 ms · bizim codegen 7,2 ms · parametreli 16,6 ms (`bind` ile 15,8 ms) · math.js `evaluate` ~510 ms.
      Codegen elle yazılmış JS kadar hızlı, math.js'ten ~70 kat hızlı; WASM/GLSL'e geçiş CPU değerlendirmesi için gerekçesiz.
      Not: paylaşılan tek ölçüm döngüsü motorun satır içine almasını bozup sonucu sıraya bağlı yapıyordu; her durum artık kendi döngüsünde.
- [ ] desmos.com/3d'de elle kontrol: vektör alanı, renk fonksiyonu, dışa aktarma (rapordaki "Desmos'ta yok" iddiaları arama özetine dayanıyor)
- [ ] DG/robotik formüllerini uygularken kaynağa karşı birim testi yaz: Christoffel sembolleri ve jeodezik (do Carmo), çift yansıma (Wang vd. 2008), se(3) exp/log ve Jacobian (Modern Robotics referans kodu)

## v0.2 — Çekirdek nesneler ve motor (~5–7 hafta)

- [x] [1] Parametrik yüzeyler x(u,v), y(u,v), z(u,v); düzenlenebilir u, v aralıkları (varsayılan [0, 2π] × [0, π]); kapanan yönlerde (tor) dikişsiz normaller, kutuplarda (küre) düzgün normal
- [x] [2] Nokta `p=(1,2,a)`, vektör `<3,0,4>` / `vector(p,q)`, doğru parçası `segment(p,q)`; satırda koordinat, bileşen ve uzunluk okuması. Not: nokta etiketleri (ad yazısı) henüz yok
- [x] [3] Kullanıcı tanımlı fonksiyonlar `f(x,y)=…` (tanımı yüzey olarak da çizilir), `r(t)=(…)` adlı eğri, `S(u,v)=(…)` adlı yüzey; çağrılar liste düzeyinde açılır; `a(x+1)` sembol tablosuyla çağrı/çarpım; argüman sayısı ve döngü hataları
- [x] [4] Parçalı ifadeler `{x>0: x^2, -x}` (iç içe, and/or/not, zincirli 0<x<2) ve satır sonu kısıtları `expr {koşul}`; açık yüzeyde `{z<3}`, örtük/eğri/yüzey/fonksiyonda kendi değişkenleri. Not: MathLive `{` için kapanışı kendisi eklemiyor
- [x] [5] Tek paydalı rasyonel üslerde gerçel kök (`x^(1/3)`, `\sqrt[3]{x}`); küçük tam sayı üsler çarpıma çevrildi
- [x] [6] Dual-number (ileri yönlü AD) codegen, 1. ve 2. derece (`src/core/dual.ts`); sembolik türev ve sonlu farkla doğrulandı. Maliyet (10⁶): değer 7 ms, +gradyan 25 ms, +Hessian 30 ms. Örtük yüzey normalleri artık AD'den (kesin)
- [x] [7] `grad f`, `div F`, `curl F` (ve `∇f`, `∇·F`, `∇×F` LaTeX girdisi, iç içe `div(grad f)`); bileşenler sembolik türevle (math.js) liste düzeyinde açılır; satırda sadeleştirilmiş sonuç (MathLive işaretlemesi). Not: `jacobian`/`hessian` yerleşikleri ertelendi (matris nesnesi gerektiriyor); vektör alanları [8]'e kadar çizilmiyor
- [x] [8] Vektör alanı nesnesi `F = (P, Q, R)` (ve `grad f`, `curl F`): tek InstancedMesh ile oklar (örnek matrisleri worker'da, dünya koordinatında); orantılı/eşit/logaritmik ok boyu, eksen başına 4–20 ok, viridis büyüklük rengi ve satırda |F| ölçeği, x/y/z = c dilim düzlemi (c parametre olabilir); ayarlar paylaşım bağlantısında. Not: ok üstüne gelince değer okuma yok
- [x] [9] Hata taksonomisi: 22 sorun kodu 7 sınıfta (yazım, ad, sayı, tür, döngü, değer, desteklenmiyor) + hesaplama; satırda sınıf etiketi. Hatalıyken (yazım, tanımsız ad, geçersiz aralık/dilim, worker hatası) son geçerli çizim silinmez, %25 saydamlıkla kalır ve satırda belirtilir; satır boşalır ya da çizilmeyen türe dönerse kalkar. Not: hata konumunu ifadede işaretleme yok
- [x] [10] Okabe–Ito varsayılan paleti; satırda "Yüksekliğe göre" viridis rengi (renk ölçeği ve kontur adımı yüzeyin kendi aralığına göre), kontur ve ızgara çizgileri (açık yüzeyde x/y, örtükte x/y/z, parametrikte u/v; π aralıklarında π/8) — hepsi MeshStandardMaterial'a eklenen fragment shader'da, fwidth ile keskin; eğride yalnızca renk; ayarlar paylaşımda. Izgara varsayılan açık. Not: renk ölçeği için ayrı bir lejant/değer etiketi yok
- [x] [11] Kaydırıcı oynatma: satırda oynat/duraklat, kip (döngü / bir kez / ileri-geri) ve hız (×0,25–×4; ×1'de aralık 6 sn'de taranır); tek merkezi saat (`state/clock.ts`): tüm oynatılanlar aynı karede, tek store güncellemesiyle ilerler; `tick(saniye)` rAF'tan bağımsız (video kaydında sabit adımla çağrılacak). Oynatırken kaba çözünürlük, durunca tam. Elle sürükleme oynatmayı durdurur. Kip/hız paylaşımda, oynatma durumu paylaşılmaz
- [x] [12] Örnek galerisi: 12 sahne (eyer, dalgalanma, hareketli dalga, torus, Möbius, küre+düzlem, hiperboloit, helis, yonca düğümü, nokta/vektörler, gradyan alanı, elektrik dipolü) başlıktaki menüden; her örnek testte hatasız çözülüp çiziliyor. Geri al/yinele: liste + görüntü aralığı anlık görüntüleri, 700 ms içindeki değişiklikler tek adım, satır ekleme/silme ayrı adım, aynı görevdeki güncellemeler (örnek yükleme) tek adım; başlıkta düğmeler, ⌘/Ctrl+Z ve ⌘/Ctrl+Shift+Z (matematik alanındayken MathLive'ın kendi geri alması). Not: Lorenz çekeri ODE çözücü gerektirdiği için galeride yok (v0.4 ODE maddesiyle eklenecek); örnekler kamera konumu taşımıyor

## v0.3 — Calc III ve vektör analizi / EM (~6–8 hafta)

- [x] [13] Yüzey probu: satırda "Teğet düzlem ve türevler"; z = f(x, y), f(x, y) tanımı ve örtük yüzeylerde nokta yüzeyde sürüklenir ya da yüzeye tıklayarak taşınır; teğet düzlem, normal, gradyan (açıkta ∇f, örtükte ∇F), mavi ucu çevrilerek yönlü türev Dᵤf ve u yönündeki teğet doğru; HUD'da değerler ve teğet düzlem denklemi (MathLive); türevler otomatik türevden, örtükte Newton izdüşümü; tutamaklar ekran uzayında seçilir (fare 14 px, dokunmatik 24 px); prob paylaşım bağlantısında. Not: parametrik yüzeyde prob ve z = f dışındaki eksenlerde (x = f(y, z)) henüz yok; HUD telefonda sahnenin üstünü örtebiliyor
- [x] [14] Eğri çözümleme: satırda "Frenet çerçevesi ve eğrilik"; nokta eğri boyunca sürüklenir/tıklanır (ekranda en yakın parametre); HUD'da t, r, v, |v|, a, a_T/a_N, T/N/B, κ, R, τ, yay uzunluğu s; sahnede T/N/B okları, ivme ve salınım çemberi; r′, r″ otomatik türevden, r‴ r″'nün farkıyla, s 64×5 Gauss–Legendre; |r′| = 0 ve κ ≈ 0 için açıklamalı uyarı. Not: bağlı κ(t)/τ(t) grafiği henüz yok (2D grafik paneli gerektiriyor)
- [x] [15] Frenet ↔ Bishop: eğri probunda çerçeve seçimi (T, N, B / T, M₁, M₂); Bishop paralel taşımayla (çift yansıma, `core/rmf.ts`, tüplerle ortak); k₁, k₂ ve N'nin M₁'den açısı θ; "Eğri boyunca" 24 küçük çerçeve (Frenet'in büküm noktasında takla attığı, Bishop'un sürekli kaldığı görülür); |r′| = 0 ve κ ≈ 0 uyarıları. Testler: helişte |θ| = τ·s, çemberde Bishop = Frenet, (t, t³)'te Frenet takla / Bishop sürekli
- [x] [16] Akım çizgileri: vektör alanı satırında "Akım çizgileri" (oklar ayrıca açılıp kapanır); worker'da RK4, birim yönde dünya koordinatında sabit adım, iki yön; kutudan çıkma, |F| ≈ 0, tanımsız değer ve kapalı yörüngede durur; hıza göre viridis renk, her çizgide yön oku. Tohumlama: x/y/z = c düzleminde n×n ızgara, sürüklenebilir uçlu tırmık, düzleme tıklayarak (Temizle ile); ayarlar paylaşımda. Not: RK45 (uyarlamalı adım) yok; akıya orantılı tohumlama [21]'de
- [x] [17] Diverjans probu: vektör alanı satırında küp/küre, boyut kaydırıcısı, sürüklenebilir merkez (ekrana paralel düzlemde); yüzey F·n'e göre kırmızı–beyaz–mavi; HUD'da Φ, V, Φ/V ve merkezde kesin div F (otomatik türev); bileşen ayrıştırma: Φᵢ/V ↔ ∂Fᵢ/∂xᵢ tablosu ve yüzeyi tek bileşenin Fᵢnᵢ'siyle boyama; akı 10 noktalı Gauss–Legendre (küpte yüz başına 10×10, kürede 10×24). Not: "küçült" animasyonu ve Φ/V–boyut grafiği yok
- [x] [18] Curl probu: vektör alanı satırında "Curl probu (çark)"; dört kanatlı çark ω = ½(curl F)·n hızıyla döner (en çok 2π rad/sn; hareket azaltma tercihinde durur); eksen x/y/z, curl F yönü ya da pembe ucu sürükleyerek serbest; halka F·t'ye göre renkli; HUD'da curl F (otomatik türev Jacobian'ı), n, (curl F)·n, ω, Γ ve Γ/πr² (halka küçülünce → (curl F)·n; yamuk kuralı, periyodik). Not: ayrı curl F ok katmanı [19]'da
- [x] [19] Dilim renk haritaları: vektör alanı satırında div F (mavi–beyaz–kırmızı, sıfıra simetrik), |curl F| ve |F| (viridis) haritası x/y/z = c düzleminde (96×96, ışıksız), satırda değer aralığı göstergesi; ayrı curl F ok katmanı (pembe, aynı ızgara/dilim ayarlarıyla). Türevler worker'da otomatik türev Jacobian'ından; yalnızca gerektiğinde işe eklenir. Not: haritada kontur çizgileri yok
- [x] [20] İntegral motoru ve doğrulama paneli: satırda `lineint(F, C)`, `flux(F, S)`, `stokes(F, S)`, `gauss(F, S)` (adlı alan — sabit alan da olur — ve adlı eğri/yüzey; aralıklar o satırlardan); worker'da uyarlamalı Gauss–Kronrod (G7–K15), iç içe 2B/3B, hata tahmini; Stokes'ta (u, v) dikdörtgeninin sınır görüntüsü (dikiş/kutup kendiliğinden düşer), Gauss'ta işaretli koni parametrelemesi (kapalı her yüzeyde); satırda iki taraf, ✓/✗ ve uyarılar (kapalı değil, içeride tekil nokta, tanımsız integrand). Galeride "Stokes: aynı sınır, iki yüzey" ve "Gauss: tekil nokta karşı örneği". Not: integral sonuçları parametre olarak kullanılamaz; örtük yüzey ve hacim (bölge) sözdizimi yok
- [x] [21] Nokta yükleri: `E = charges(A, q_1, B, -1)` (adlı ya da üçlü nokta + yük ifadesi; k = 1) Coulomb alanı kurar; koordinatları sayı olan noktalar sahnede sürüklenir (genel özellik, ekrana paralel düzlemde, kutuya göre yuvarlanmış); akım çizgisi "Yüklerden (akıya orantılı)" tohumlaması (en büyük |q|'dan n, diğerlerinden |q| ile orantılı; çizgiler yüklere varınca durur); eşpotansiyel yüzeyler (V = q/r düzeyleri, işarete göre renkli, yarı saydam, worker'da marching cubes); Gauss küresinde Q_iç = Φ/4π ve tekil nokta açıklaması; yüzeylere genel opaklık ayarı; galeride "Nokta yükleri (şablon)". Not: yük işaretini sahnede gösteren etiket/renk otomatik değil (nokta rengi satırdan)
- [x] [22] Biot–Savart: `B = biotsavart(C, I, C_2, I_2, …)` adlı eğrilerden (kendi t aralıkları) manyetik alan, μ₀/4π = 1; eğri 400 parçalık kırık çizgi, her parçanın katkısı kapalı formda (sonlu düz tel); oklar, akım çizgileri, |B| haritası, diverjans/curl probları ve integraller sayısal alanla çalışır (türevler merkezi farkla; div/curl/bileşen sembolik işleçleri desteklenmez). Ampère: kapalı eğride `lineint(B, L)` paneli I_iç = ∮B·dl/4π gösterir. Hazır ayarlar galeride: düz tel + Ampère halkası, akım halkası, solenoid, Helmholtz. Haritalarda renk ölçeği %2–%98 yüzdeliğe kırpılır (tekil noktalar ölçeği ezmesin). Not: tel yakınında akım çizgisi integrasyonu yavaşlayabilir; uyarlamalı RK45 yok
- [x] [23] Yüklü parçacık: `particle(E, B, P, V, k)` (alanlar adlı — sembolik, charges, biotsavart ya da sabit; 0 = yok; k = q/m; süre satırın t aralığı) worker'da Boris itici (4000 adım) ile yörünge tüpü ve uç noktası; satırda K₀, K₁, iş W ve enerji dengesi hatası |ΔK − W|/K_maks (Boris ile aynı adımla RK4 yan yana; saf manyetikte Boris ~10⁻¹⁵). Alan olarak kullanılan sabit noktalar (B = (0, 0, 1)) liste düzeyinde sabit alana çevrilir (ok çizilir). Galeride siklotron (T kaydırıcısıyla oynatılır), helis, E × B kayması. Not: göreli hareket ve parçacık animasyonu (yol boyunca kayan işaret) yok
- [x] [24] Ek şablonlar (galeri artık gruplu: yüzeyler, vektör analizi, elektromanyetizma, dinamik sistemler, tuzak alanlar — 32 örnek): EM düzlem dalga (▶ τ), Rankine girdabı (|curl| haritası, dışarıda ω ≈ 0 ama halkada Γ = 2πR²), kaynak/kuyu (diverjans probuyla Φ = 4π), rijit dönme (çark her yerde ω), potansiyel enerji yüzeyi (çift kuyu + F = −∇U), Lorenz çekeri ve Van der Pol limit çevrimi (yeni `flow(F, P)`: x′ = F(x) yörüngesi, RK4); tuzak alanlar: çizgi girdabı (curl = 0 ama ∮ ≠ 0 → Stokes ✗ + açıklama), kayma akışı (düz çizgiler ama çark döner), eyer akışı (dışa akıyor gibi ama Φ = 0), tekil nokta Gauss karşı örneği. Her şablonun fiziği testte doğrulanıyor. Stokes sınırında büzülen kenar (disk merkezi) artık NaN üretmiyor
- [x] [25] Kesit, kesişim, izdüşüm: yüzey satırında x/y/z = c kesit çizgisi (+ yarı saydam düzlem), başka bir yüzeyle (örtük biçimi olan: açık, örtük, f(x, y)) kesişim eğrisi — ağ üzerinde marching triangles (geometry/contour.ts), konumdan zincirleme; koordinat düzlemlerine izdüşüm (yüzey ve eğri, tabana yassı gölge). Kesişim hedefi depoda satır kimliği, bağlantıda satır sırası. Tarayıcıda doğrulandı (küre ∩ düzlem, z = c kesiti). Not: iki parametrik yüzeyin kesişimi desteklenmiyor
- [x] [26] Silindirik/küresel giriş: r = f(θ, z), z = f(r, θ), ρ = f(θ, φ) (\varphi da olur) parametrik yüzeye çevrilir (u = θ). θ aralığı u satırından; z ve r kutudan, φ v satırından. θ/φ/r yalnızca bu satırlarda değişken: r = 2, ρ = 1, θ = π/4 parametre olarak kalır. Kısıtlar θ ve ikinci değişkenle ({r ≤ 1.5}). Üç örnek. Not: sabit yarıçap (r = 2 silindiri) için x²+y² = 4 yazılmalı; z = r² (θ'sız) açık yüzey + r parametresi sayılır; bu yüzeyler kesişim hedefi olamaz

## v0.4 — Sunum, paylaşım, erişilebilirlik (~4–6 hafta)

- [x] [27] Video kaydı (görünüm çubuğundaki kamera düğmesi): **kare kare** kip — saat elle sürülür (state/clock.ts setManualClock), oynatılan kaydırıcılar karede 1/fps ilerler, worker işlerinin bitmesi beklenir (LatestScheduler.idle), ağlar oynatırken de tam çözünürlükte; isteğe bağlı kamera turu (z ekseni, döngüde dikişsiz); kayıttan sonra kaydırıcılar başladığı değere döner. **Canlı** kip: 3-2-1 geri sayım, ekrandaki (döndürme dahil) gerçek zamanlı, REC göstergesi, Durdur/İptal. Kare, ekrandan bağımsız 4× MSAA render hedefine çizilir (SceneView.renderCapture: yakınlaştırma oranı korunur, eksen etiketleri video boyutuna göre), 2D tuvale aktarılıp filigran eklenir; Mediabunny 1.61.4 (dinamik import, ayrı parça) ile H.264 MP4 (yoksa VP9/AV1), WebCodecs yoksa MediaRecorder (MP4 ya da WebM, gerçek zamanlı). 16:9 / 1:1 / 9:16, 720p/1080p, 1–60 sn, 30 fps; önizleme, İndir, Web Share ile Paylaş (destekleniyorsa). Tarayıcıda doğrulandı (Chromium: kare kare 1080p 2 sn ≈ 2 sn'de; canlı 1080×1920 ≈ 22 fps, yetişemeyen kare atlanır; MediaRecorder yedeği). Not: gerçek iPhone'da (Safari WebCodecs, paylaşım sayfası) denenmedi; ses yok; fps sabit 30; yedek yolda kare kare kip yavaş sahnede gerçek zamandan uzayabilir
- [x] [28] GIF dışa aktarımı: kayıt panelinde Biçim = GIF (kare kare ve canlı kipte). Uzun kenar 480 px, 15 fps, sonsuz döngü; kareler gif.worker.ts'te gifenc 1.0.3 ile paletlenir (kare başına 256 renk, yerel palet: renk ölçekli yüzeyler bantlaşmasın), kare süresi zaman damgalarından (canlıda düzensiz aralıklar doğru), en az 2 cs. Worker'a en fazla 4 kare birikir (geri basınç). Önizleme <img>. Canlı kayıt artık seçilen kare hızını aşmıyor (120 Hz ekranda da). Tarayıcıda doğrulandı: 2 sn → 30 kare × 7 cs, 480×270, ~290 KB, 0,2 sn'de. Not: titreşim azaltma (dithering) yok; uzun/büyük GIF'lerde dosya hızla büyür (60 sn ≈ 9 MB)
- [x] [29] Dışa aktarım (görünüm çubuğundaki indirme düğmesi): **PNG** — ekrandaki görünüm aynen, görünen alanın 2× ya da 4× pikseli (uzun kenar ≤ 8192 ve GPU sınırı), 4× MSAA, eksen etiketleri orantılı; isteğe bağlı saydam arka plan (yarı saydam yüzeylerde alfa çarpımı geri alınır). **3B model** — görünen satırlar dünya (ekran ölçekli) koordinatında, kutuya işlemcide kırpılarak (Sutherland–Hodgman; ekranda kırpma gölgelendiricide); örnekli oklar açılır. STL (ikili, z yukarı, mm: en uzun kenar ayarlanır, varsayılan 100 mm; açık yüzeyler alan ağırlıklı normal boyunca ±h/2 kalınlaştırılıp yan duvarlarla su geçirmez kabuk olur, varsayılan 1,5 mm; kapalı yüzeyler olduğu gibi), OBJ (y yukarı, köşe birleştirme, köşe rengi sRGB), GLB (GLTFExporter; yükseklik boyaması köşe rengine pişirilir, kırışık açılı normaller, saydamlık). Tarayıcıda doğrulandı: eyer STL 65 532 üçgen, açık kenar 0, hacim pozitif; GLB COLOR_0 + NORMAL; PNG 2× saydam. Not: kontur/ızgara çizgileri ve eksenler modele girmez; kalınlaştırmada kendi kendini kesme denetlenmez (çok kıvrık yüzeyde ince kalınlık önerilir); yüksek çözünürlüklü PNG'de filigran yok
- [x] [30] **Sunum** (görünüm çubuğundaki ekran düğmesi): adım = sahnenin anlık görüntüsü (satırlar, aralık, kamera); ekle (seçili adımın arkasına), güncelle, sırala, sil; adımlar paylaşım bağlantısında (`st`, en çok 50). **Sunum modu**: panelsiz tam ekran, ◀ k / N ▶, klavye (→ Boşluk PageDown, ← PageUp, Home/End, Esc); tam ekrandan çıkınca sunum biter. Adım geçişinde kamera kayar (yörünge yönü, üstel uzaklık, 900 ms) ve aynı ızgaradaki yüzeyler **morph** ile eski biçimden yenisine geçer (satır kimliği sırayla korunur; düğüm sayısı farklıysa doğrudan); aralık değişmediyse kutu yeniden kurulmaz. Hareket azaltma tercihinde geçişler kapalı. **Kamera anahtar kareleri**: video kaydında Kamera = Sabit / Tur / Adımlar (adımların kameralarından yavaş-başla-yavaş-bitir yol, video oranına uyarlanmış). **Gömme**: `?embed=1` panelsiz sahne + ana görünüm + "Grafik 3D'de aç"; adımlar varsa 1. adımdan sunum çubuğu; adres çubuğuna yazmaz; Sunum panelinde hazır iframe kodu. Tarayıcıda doğrulandı (morph ara değerleri, kamera geçişi, iframe içinde gömme, anahtar kareli GIF). Not: videoda adımların satırları değişmez (yalnızca kamera); morph yalnızca tek ağlı satırlarda (alan okları, ek ağlı satırlar doğrudan değişir); sunum adımlarında küçük resim yok
- [ ] [31] Klavyeyle tuval gezinme, aria-live metin özetleri, projektör/büyük yazı modu — M
- [ ] [32] 3D sesli iz (dilim boyunca perde ∝ z, stereo ∝ konum) — M (rakiplerde yok)
- [ ] [33] Komut paleti (Cmd/Ctrl-K), kısayol listesi, liste ↔ sahne bağlı vurgulama — S
- [ ] [34] Derinlik ipuçları (temas gölgesi, düşüş çizgileri, sis); çok yüzeyli saydamlık için WBOIT — S–M
- [ ] [35] "AR'da görüntüle" (GLB/USDZ + model-viewer, statik anlık görüntü) — M

## v0.5 — Diferansiyel geometri (~5–7 hafta)

- [ ] [36] Yüzeyi K, H, κ₁, κ₂'ye göre renklendir (açık, parametrik ve Goldman formülleriyle örtük) — M ([6] üzerine)
- [ ] [37] Nokta okuma paneli (E, F, G, L, M, N, K, H, κ₁, κ₂), asal yön glifleri, umbilikler, Dupin indikatrisi, Euler normal kesit kadranı — M
- [ ] [38] Bağlı Gauss haritası küresi — M
- [ ] [39] Eğri ekstraları: evolüt, tantriks, eğrilik tarağı, salınım küresi, Darboux vektörü — M
- [ ] [40] Jeodezik atışı (u,v'de RK4/RK45, hız sapması göstergesi), jeodezik çemberler, Clairaut okuması — M–L
- [ ] [41] Hazır yüzeyler: katenoid, helikoid, Enneper, Scherk, psödoküre…; katenoid ↔ helikoid bükme slider'ı — S–M
- [ ] [42] Yerleşik sayısal öz-denetimler (minimal yüzeyde H≈0, kürede ∫∫K dA = 4π, torusta 0) — S
- [ ] [43] Temel (Calc III) ↔ İleri katmanlama — S

## v0.6 — Robotik kinematik (Tier 1 ~3–5 hafta, Tier 2 ~3–4 hafta)

- [ ] [44] Çerçeve üçlüsü + 4×4 girişi; slerp ile çerçeve animasyonu — S
- [ ] [45] DH tablo editörü, satır başına standart/modifiye (Craig) geçişi, dönüştürücü ve T0n eşitlik denetimi — M
- [ ] [46] Adım adım DH animasyonu (θ → d → a → α, hayalet çerçeveler; tablo ↔ 3D vurgulama) — M
- [ ] [47] İleri kinematik: eklem slider'ları (limitler, döner/prizmatik), canlı T0n, uç efektör izi — S–M
- [ ] [48] Dönme gösterimleri paneli (matris, ZYX/ZYZ Euler, eksen-açı, kuaterniyon; iki yönlü) + gimbal kilidi demosu — M
- [ ] [49] Hazır robotlar (2R/3R, SCARA, Stanford, Puma 560 std+MDH, UR5, Panda, iiwa); düzlemsel analitik IK ve hayalet çözümler — M
- [ ] [50] Jacobian sütunları ok olarak; uyarlamalı sönümlü en küçük kareler (DLS) ile sürüklemeli IK — M
- [ ] [51] Manipülabilite ve kuvvet elipsoitleri (ml-matrix SVD; hangi formül kullanıldığı etikette), koşul sayısı, tekillik oku — M
- [ ] [52] Monte Carlo çalışma alanı nokta bulutu (manipülabiliteye göre renk) — M
- [ ] [53] Kübik / kuintik / trapez yörüngeler; q, q̇, q̈ grafikleri — M
- [ ] [54] URL'de DH tablosu + konvansiyon + q + kamera; "tahmin et, sonra göster" alıştırmaları — S–M (URL paylaşımı mevcut)

## İleride

- [ ] Örtük yüzeyler için aralık aritmetiğiyle octree / seyrek ince ızgara (etkin 256³) — M–L
- [ ] Açık yüzeyleri GLSL'e derle, slider'lar uniform (sürüklemede sıfır CPU) — M; önce benchmark
- [ ] Açık/parametrik yüzeylerde quadtree uyarlamalı ağ, süreksizlik kırma — M
- [ ] Yüzey/dilim LIC, GPU parçacık adveksiyonu — M (her biri)
- [ ] Helmholtz ayrışımı — M–L
- [ ] Faraday/Lenz: hareketli mıknatıs, Φ_B(t) ve EMF grafiği — M
- [ ] İleri DG: eğrilik çizgileri, asimptotik eğriler, iki nokta arası jeodezik, paralel taşıma/holonomi, κ(s)/τ(s)'den eğri kurma — M–L
- [ ] Ağ üzerinde jeodezik (heat method) — L
- [ ] Robotik Tier 3: vida ekseni, PoE kurucu, uzay/gövde Jacobian ve adjoint, URDF içe aktarma (urdf-loader), Kartezyen yörünge, yerçekimi torku — L
- [ ] CortexJS Compute Engine (sürüm sabit, worker'da tembel yükleme, kendi AST arayüzü arkasında); isteğe bağlı Pyodide "Gelişmiş CAS" — M + bakım
- [ ] SVG vektör dışa aktarımı (gizli çizgi kaldırma) — M
- [ ] WebGPU compute marching cubes — M–L
- [ ] Doğal dil → düzenlenebilir ifade (isteğe bağlı, önizlemeli, cevap değil ipucu veren) — M+
- [ ] Sınıf odaları (gerçek zamanlı işbirliği), tam WebXR, LMS entegrasyonu — L (arka uç gerekir)
