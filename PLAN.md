# Grafik 3D — Plan

Tarayıcıda çalışan 3D matematik ve fizik görselleştirme aracı. Sıfırdan, yalnızca 3D. Mobil uyumlu bir PWA olacak.

## Amaçlar

1. **Yaz, gör, döndür.** Bir denklem yazınca yüzey, eğri ya da vektör alanı anında çizilsin. Parmakla veya fareyle akıcı biçimde döndürülsün.
2. **Kavramı göster, sadece çizme.** Gradyan, diverjans, curl, Frenet çerçevesi, akı gibi kavramlar hem görsel hem sayısal olarak gösterilsin. GeoGebra 3D'den asıl farkımız bu olacak.
3. **Tek bağlantıyla paylaş.** Sahnenin tamamı URL'de saklansın; öğrenci, hoca, sınıf bağlantıyla paylaşabilsin. Kısa video kaydı da alınabilsin.
4. **Doğru olsun.** Sayısal sonuçlar bilinen örneklere karşı testlerle doğrulansın.

**Hedef kullanıcı:** üniversite öğrencileri (Kalkülüs III, Fizik II, Vektör Analizi) ve bu dersleri veren hocalar. Uygulama önce masaüstünde iyi çalışmalı, telefonda da kullanılabilir olmalı.

### Kapsam dışı (v0.1)

- 2D grafik
- Hesap, giriş ya da sunucu (her şey istemcide çalışır)
- Tam bir bilgisayar cebir sistemi (sembolik işlemler yalnızca türev düzeyinde)
- Robotik modülü (en sona kaldı)

### Başarı ölçütleri (v0.1)

- 64³ ızgarada örtük küre, orta seviye bir telefonda 300 ms'nin altında çizilir.
- Döndürme sırasında masaüstünde 60 fps, telefonda 30 fps'in üstünde kalınır.
- Kaydırıcı sürüklenirken arayüz takılmaz.
- Paylaşılan bağlantı sahneyi birebir aynı şekilde açar.
- `core` ve `geometry` katmanlarının birim testleri geçer.

## Tasarım ilkeleri

- **Her şey bir nesne.** Tek bir giriş listesi olur ve türü uygulama kendisi algılar: açık, örtük, parametrik yüzey/eğri, vektör alanı, parametre, nokta, vektör.
- **Analiz araçları nesnelere eklenir.** Frenet, teğet düzlem, grad/div/curl gibi araçlar ayrı modlar değil, ilgili nesnenin inceleyicisidir.
- **Hesap çekirdeği arayüzden bağımsızdır.** `core/`, `geometry/` ve `analysis/` saf TypeScript olarak yazılır ve test edilir.
- **Ana thread asla kilitlenmez.** Ağ (mesh) üretimi worker'da yapılır; sürükleme sırasında düşük, bırakınca yüksek çözünürlük kullanılır.

## Teknoloji

Vite, TypeScript, React (yalnızca arayüz), three.js (sahne), math.js (ayrıştırma ve türev), MathLive (giriş alanı ve sanal klavye), Web Worker ile Comlink, Zustand, lz-string (URL), vite-plugin-pwa ve Vitest.

## Sözdizimi kuralları (v0.1)

| Yazılan                                                | Tür                    |
| ------------------------------------------------------ | ---------------------- |
| `z = f(x,y)` (aynı şekilde `y = f(x,z)`, `x = f(y,z)`) | açık yüzey             |
| x, y, z içeren diğer her `A = B`                       | örtük yüzey: A − B = 0 |
| `(…, …, …)` içinde u ve v varsa                        | parametrik yüzey       |
| `(…, …, …)` içinde t varsa                             | parametrik eğri        |
| `F = (P, Q, R)` içinde x, y, z varsa                   | vektör alanı           |
| `ad = sayı`                                            | parametre (kaydırıcı)  |
| `p = (1,2,3)` / `w = <1,2,3>`                          | nokta / vektör         |

- **Değişken adları tek harftir** (Yunan harfleri ve alt indisler dahil). Bu yüzden `xy` ifadesi `x*y` olarak okunur.
- **Nokta, vektör, doğru parçası:** `p = (1,2,3)`, `<1,0,2>` (orijinden), `vector(p, q)`, `segment(p, q)`; uçlar adlı nokta ya da `(x,y,z)` olabilir. Nokta adları parametrelerle aynı ad uzayındadır.
- **Fonksiyonlar:** `f(x,y) = …` tanımlanınca z = f(x,y) olarak çizilir; `g(t) = …` yalnızca tanımdır. `r(t) = (…)` adlı eğri, `S(u,v) = (…)` adlı yüzeydir. `a(x+1)`: a tanımlı fonksiyonsa çağrı, değilse a·(x+1).
- **Parçalı ifade ve kısıt:** `{x>0: x^2, -x}` (varsayılan yoksa NaN); satır sonunda `{0<x<2}` kısıtı bütün nesneye uygulanır, birden çok kısıt "ve" anlamındadır. Karşılaştırmalar yalnızca koşul yerlerinde geçerlidir.
- **Vektör alanı:** `F = (P, Q, R)` — P, Q, R yalnızca x, y, z ve parametrelere bağlı üçlü; ok olarak çizilir (ayarlar satırda).
- **Vektör analizi:** `grad f` / `∇f` alan, `curl F` / `∇×F` alan, `div F` / `∇·F` skaler (`div(grad f)` Laplasyen). `f` adlı fonksiyon (kendi argümanlarıyla türevlenir) ya da ifade, `F` adlı alan ya da başka bir işleç sonucu olabilir.
- **`x = 2` bir düzlemdir**, parametre değildir. Sol tarafı x, y ya da z olan eşitlikler hiçbir zaman parametre sayılmaz.
- **Ayrılmış adlar:** `x y z u v t e π i`. Bu yüzden vektörlere `u`, `v` adı verilemez; `a`, `b`, `w` gibi adlar kullanılır.
- **Eşitliksiz ifade:** yalnızca x ve y içeriyorsa `z = …` kısaltması sayılır (`x^2 + y^2`).
- **Eğrilerde t aralığı** varsayılan olarak [0, 2π]; satırın altındaki alanlardan değiştirilir.
- **Parametrik yüzeylerde u, v aralıkları** varsayılan olarak [0, 2π] × [0, π] (standart küre); satırın altından değiştirilir. Tor için v üst sınırı 2π yapılmalı.
- **Ondalık ayırıcı noktadır** (`1.5`); virgül bileşenleri ayırır.
- **`log` 10 tabanıdır**, `ln` doğal logaritmadır; `log(x, b)` b tabanında. `sin x`, `2 sin x`, `|x|`, `x²`, `π` de yazılabilir.

## Adımlar (v0.1)

Her adım kendi başına çalışır ve kontrol edilebilir durumda bitirilir.

| #   | Adım                                                                         | Bitti sayılması için                               |
| --- | ---------------------------------------------------------------------------- | -------------------------------------------------- |
| 0   | İskelet: Vite + React + TS, Vitest, ESLint/Prettier, git                     | `npm run dev` ve `npm test` çalışıyor              |
| 1   | Sahne: three.js, OrbitControls, eksenler ve etiketleri, ızgara düzlemi, ışık | Boş sahne dönüyor, pencere boyutuna uyuyor         |
| 2   | `core`: ayrıştırma, tür algılama, JS fonksiyonuna derleme                    | Sözdizimi tablosundaki örneklerin testleri geçiyor |
| 3   | Açık yüzey üreticisi (henüz ana thread'de)                                   | `z = sin(x)cos(y)` ekranda çiziliyor               |
| 4   | Hesaplamayı worker'a taşıma (Comlink, aktarılabilir diziler)                 | Yazarken arayüz takılmıyor                         |
| 5   | Örtük yüzey: marching cubes ve ∇f'den normaller                              | Küre ve tor doğru çiziliyor; hacim testi tutuyor   |
| 6   | Parametrik eğri (tüp ya da kalın çizgi)                                      | Sarmal eğri çiziliyor                              |
| 7   | Nesne listesi: MathLive girişi, renk, gizle/göster, hata mesajı              | Liste üzerinden nesne eklenip siliniyor            |
| 8   | Parametreler: kaydırıcı ve kademeli çözünürlük                               | `x²+y²+z² = c` için c kaydırılırken akıcı          |
| 9   | Hazır görünümler (üst, ön, yan, izometrik) ve ana görünüme dönüş             | Butonlar çalışıyor, geçiş animasyonlu              |
| 10  | Görüntü aralığı (x, y, z sınırları) ayarı                                    | Sınırlar değişince sahne güncelleniyor             |
| 11  | URL ile paylaşım                                                             | Bağlantı açılınca aynı sahne geliyor               |
| 12  | TR/EN/DE                                                                     | Tüm arayüz metinleri sözlükten geliyor             |
| 13  | Mobil düzen (aşağıdan açılan liste paneli)                                   | Telefon genişliğinde kullanılabiliyor              |
| 14  | PWA ve yayına alma                                                           | Ana ekrana eklenebiliyor; yayın adresi belli       |

## Durum

v0.1'in 14 adımı tamamlandı (26 Eki 2026). Her adım kendi commit'inde; testler, lint ve derleme geçiyor.
Yayına alma GitHub'da depo oluşturulmasını bekliyor (aşağıda).

**Gerçek cihazda denenmesi gerekenler:** telefonda panel sürükleme hissi ve iOS güvenli alanları,
panoya kopyalama (test ortamında pano izni yoktu), ana ekrana ekleme.

## Yayına alma (GitHub Pages)

1. GitHub'da **herkese açık** bir depo oluştur (ör. `grafik-3d`). Ücretsiz planda Pages yalnızca açık depolarda çalışır.
2. Depo ayarlarında: **Settings → Pages → Source = GitHub Actions**.
3. Bu klasörü depoya gönder (`main` dalı). `.github/workflows/deploy.yml` test eder, derler ve yayınlar.
4. Adres: `https://<kullanıcı>.github.io/<depo>/`. Yayın yolu depo adından otomatik alınır (`BASE_PATH`).

Yerelde üretim derlemesini denemek: `npm run build && npx vite preview` → `http://localhost:4173/grafik-3d/`.
Simgeler `public/icon.svg`'den üretilir: `npm run icons`.

## Sonraki sürümler

Ayrıntılı ve önceliklendirilmiş yol haritası [`TODO.md`](TODO.md)'de (v0.2–v0.6 ve İleride, 54 madde). Gerekçeler ve kaynaklar:
[`reports/Grafik 3D geliştirme araştırması.md`](reports/Grafik%203D%20geli%C5%9Ftirme%20ara%C5%9Ft%C4%B1rmas%C4%B1.md); ham araştırma notları `research_notes/` altında.

## Riskler

| Risk                                                                      | Önlem                                                                                                    |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| MathLive'ın ürettiği LaTeX'in math.js'e çevrilmesi                        | Çözüldü (7. adım): MathLive'ın gerçek çıktısına karşı 46 test; kesir, kök, log tabanı, sin² düzeltmeleri |
| Tekillikler (1/r², log 0) yüzünden bozulan ağ ya da okların aşırı uzaması | NaN/∞ olan hücreler atlanır; ok uzunluğu sınırlanır ya da logaritmik ölçek kullanılır                    |
| Telefonda performans                                                      | Kademeli çözünürlük, worker, derlenmiş JS fonksiyonu                                                     |
| Örtük yüzeylerde ince detayların kaçması                                  | Kullanıcının ayarlayabileceği çözünürlük; yakınlaşınca yeniden hesaplama                                 |
| iOS Safari farkları (MediaRecorder formatı, PWA depolama)                 | v0.2'den önce gerçek cihazda test                                                                        |

## Kararlar

- Yayın yeri: **GitHub Pages**. Yayın yolu iş akışında depo adından gelir; yerelde varsayılan `/grafik-3d/`.
- Eğri gösterimi: **tüp**

## Açık kararlar

- Uygulamanın adı

## Notlar

- Paydası tek olan sabit kesirli üsler gerçel kök verir: `x^(1/3)`, `x^(2/3)` negatif x'te tanımlı. Ondalık üsler (`x^0.5`) ve çift paydalılar negatif tabanda NaN kalır.

- Sistemdeki npm 10.8, bu bağımlılık ağacında `edgesOut` hatası veriyor. Paket kurarken `npx npm@11 install …` kullan ya da npm'i güncelle.
