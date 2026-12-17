import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadLang, useLang } from './i18n/index.ts';
import { flushUrl, loadSceneFromUrl } from './state/sceneUrl.ts';
import { App } from './ui/App.tsx';
import './ui/global.css';

// Yeni sürüm yayınlanınca açık sekmedeki eski sayfa, artık sunucuda olmayan bir parçayı
// (ör. bir paneli) ister ve yükleyemez. Sahne adres çubuğunda olduğu için yenilemek bir şey
// kaybettirmez: yeni sürüme geçilir. Döngüye girmesin diye en çok yarım dakikada bir.
window.addEventListener('vite:preloadError', (event) => {
  const KEY = 'grafik3d.reloadedAt';
  const last = Number(sessionStorage.getItem(KEY) ?? 0);
  if (Date.now() - last < 30_000) return;
  event.preventDefault();
  sessionStorage.setItem(KEY, String(Date.now()));
  flushUrl();
  location.reload();
});

// Paylaşılan bağlantı: sahne ilk çizimden önce yüklensin (varsayılan sahne bir an görünmesin).
loadSceneFromUrl();

// Yalnızca seçili dilin metinleri iner; arayüz onlar gelince çizilir.
void loadLang(useLang.getState().lang).then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
);
