import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// public/icon.svg'den PWA simgeleri: `npm run icons`
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    // Simgenin kendi koyu zemini var; maskable sürümde kenarlara aynı renkte pay bırak.
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#17171c' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#17171c' } },
  },
  images: ['public/icon.svg'],
});
