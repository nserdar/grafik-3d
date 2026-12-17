// Bağlantı önizleme görseli (1200×630): public/og-image.png. Çalıştırma: npm run og-image
// Yüzey z = sin x · cos y, eğik izdüşümle tel kafes; yazılar dil bağımsız tutuldu.
import sharp from 'sharp';

const W = 1200;
const H = 630;
const N = 28;
const R = Math.PI * 1.6;
const cx = 830;
const cy = 330;
const s = 52;

const project = (x, y, z) => {
  // Eşölçülü görünüm: x sağ-aşağı, y sağ-yukarı, z yukarı
  const px = cx + (x - y) * s * 0.866;
  const py = cy + (x + y) * s * 0.5 - z * s * 1.15;
  return [px.toFixed(1), py.toFixed(1)];
};
const f = (x, y) => Math.sin(x) * Math.cos(y);
const grid = (i) => -R + (2 * R * i) / N;

const lines = [];
for (let i = 0; i <= N; i++) {
  const a = [];
  const b = [];
  for (let j = 0; j <= N; j++) {
    a.push(project(grid(i) / 1.3, grid(j) / 1.3, f(grid(i), grid(j))).join(','));
    b.push(project(grid(j) / 1.3, grid(i) / 1.3, f(grid(j), grid(i))).join(','));
  }
  // Derinliğe göre soluklaşan çizgiler: arkadakiler daha sönük
  const o = (0.35 + (0.6 * i) / N).toFixed(2);
  lines.push(`<polyline points="${a.join(' ')}" stroke-opacity="${o}"/>`);
  lines.push(`<polyline points="${b.join(' ')}" stroke-opacity="${o}"/>`);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="bg" cx="65%" cy="50%" r="75%">
      <stop offset="0" stop-color="#23232c"/>
      <stop offset="1" stop-color="#141418"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <g fill="none" stroke="#56b4e9" stroke-width="1.6" stroke-linejoin="round">${lines.join('')}</g>
  <g font-family="Helvetica Neue, Helvetica, Arial, sans-serif" fill="#f2f2f5">
    <text x="72" y="250" font-size="92" font-weight="700">Grafik 3D</text>
    <text x="74" y="318" font-size="34" fill="#c9c9d2">z = sin x · cos y</text>
    <text x="74" y="430" font-size="30" fill="#9a9aa6">Calc III · fizik · robotik</text>
    <text x="74" y="474" font-size="30" fill="#9a9aa6">surfaces · fields · robots</text>
  </g>
</svg>`;

await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile('public/og-image.png');
console.log('public/og-image.png');
