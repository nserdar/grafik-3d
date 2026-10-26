// MathLive yazı tiplerini public/'e kopyalar; Vite paketlediğinde MathLive bunları
// kendi modül yolunun yanında bulamaz. `dev` ve `build` öncesinde çalışır.
import { cpSync, mkdirSync } from 'node:fs';

mkdirSync('public', { recursive: true });
cpSync('node_modules/mathlive/fonts', 'public/mathlive-fonts', { recursive: true });
