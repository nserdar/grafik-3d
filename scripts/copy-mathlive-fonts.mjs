// MathLive yazı tiplerini public/'e kopyalar; Vite paketlediğinde MathLive bunları
// kendi modül yolunun yanında bulamaz. `dev` ve `build` öncesinde çalışır.
// Statik işaretleme (convertLatexToMarkup) stilleri de kopyalanır; @font-face adresleri aynı
// public/ kopyasına çevrilir ki Vite yazı tiplerini ikinci kez paketlemesin (taban yolu Vite ekler).
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

mkdirSync('public', { recursive: true });
cpSync('node_modules/mathlive/fonts', 'public/mathlive-fonts', { recursive: true });

const css = readFileSync('node_modules/mathlive/mathlive-static.css', 'utf8');
writeFileSync('src/ui/mathlive-static.css', css.replaceAll('url(fonts/', 'url(/mathlive-fonts/'));
