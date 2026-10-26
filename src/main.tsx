import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadSceneFromUrl } from './state/sceneUrl.ts';
import { App } from './ui/App.tsx';
import './ui/global.css';

// Paylaşılan bağlantı: sahne ilk çizimden önce yüklensin (varsayılan sahne bir an görünmesin).
loadSceneFromUrl();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
