import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadLang, useLang } from './i18n/index.ts';
import { loadSceneFromUrl } from './state/sceneUrl.ts';
import { App } from './ui/App.tsx';
import './ui/global.css';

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
