# Grafik 3D

Tarayıcıda çalışan 3D matematik, fizik ve robotik görselleştirme aracı. Bir denklem yazın;
yüzey, eğri ya da vektör alanı anında çizilsin, döndürülsün ve tek bağlantıyla paylaşılsın.
Kurulum, hesap ya da sunucu gerekmez; telefona uygulama olarak da eklenebilir (PWA) ve
çevrimdışı çalışır.

_3D math, physics and robotics visualization in the browser. Type an equation; surfaces,
curves and vector fields draw instantly and are shared with a single link. Interface in
Turkish, English and German._

![Grafik 3D](public/og-image.png)

## Neler yapılabilir

- **Yüzeyler ve eğriler:** açık, örtük ve parametrik yüzeyler; uzay eğrileri; kesitler,
  izdüşümler, kontur, eğriliğe göre boyama, teğet düzlem.
- **Diferansiyel geometri:** Frenet ve paralel taşıma çerçeveleri, eğrilik ve burulma,
  Gauss haritası, jeodezikler.
- **Vektör analizi ve fizik:** vektör alanları, akım çizgileri, grad/div/curl, akı ve
  Stokes/diverjans teoremleri, nokta yükler, Biot–Savart, Faraday/Lenz, Helmholtz ayrışımı.
- **Robotik:** DH tabloları, ileri/ters kinematik, Jacobian ve manipüle edilebilirlik
  elipsoidi, çalışma alanı, eklem ve Kartezyen yörüngeler, URDF içe aktarma, alıştırmalar.
- **Paylaşma ve sunma:** sahnenin tamamı bağlantıda; ödev bağlantısı (görev metniyle),
  sunum adımları, web sayfasına gömme, video/GIF kaydı, PNG/SVG/STL/OBJ/glTF dışa aktarma,
  AR ve VR gözlükte görüntüleme.
- **Erişilebilirlik:** ekran okuyucu özetleri, sesli iz, klavyeyle kullanım, büyük yazı ve
  yüksek karşıtlıklı projektör teması.

## Gizlilik

Uygulama yalnızca statik dosyalardan oluşur (GitHub Pages); hesap, veri toplayan bir sunucu,
analiz aracı ya da çerez yoktur. Sahne yalnızca adres çubuğundaki bağlantının
içinde durur (`#s=…`); `#` sonrası tarayıcıdan sunucuya hiç gönderilmez. Tarayıcıda
(localStorage) yalnızca tercihler saklanır: dil, görünüm, dışa aktarma ve kayıt ayarları,
karşılama kartının görüldüğü.

## Geliştirme

Node 20+ gerekir.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # birim testleri (Vitest)
npm run lint
npm run build      # dist/
npx vite preview   # yayın derlemesi: http://localhost:4173/grafik-3d/
```

Simgeler `public/icon.svg`'den `npm run icons` ile, bağlantı önizleme görseli
`npm run og-image` ile üretilir.

Kod düzeni: `src/core` (ayrıştırma, derleme, sayısal yöntemler), `src/geometry` (ağ üretimi),
`src/state` (Zustand depoları ve sahne eşitleme), `src/scene` (three.js), `src/ui` (React),
`src/i18n` (TR/EN/DE). Plan ve kararlar [`PLAN.md`](PLAN.md), yol haritası [`TODO.md`](TODO.md).

## Yayın

`main` dalına her gönderimde `.github/workflows/deploy.yml` test eder, derler ve GitHub
Pages'e yayınlar (depo ayarlarında **Pages → Source = GitHub Actions**). Ayrıntılar
[`PLAN.md`](PLAN.md#yayına-alma-github-pages) içinde.

## Lisans

[MIT](LICENSE) © 2026 Serdar Akın. Kod serbestçe kullanılabilir, değiştirilebilir ve
dağıtılabilir; türev çalışmalar kendi lisanslarını seçebilir, yeter ki bu telif satırı ve
lisans metni korunsun. Kullanılan kütüphaneler kendi lisanslarıyla gelir (çoğu MIT;
math.js ve Comlink Apache-2.0, mediabunny MPL-2.0).

_MIT licensed; see [LICENSE](LICENSE)._
