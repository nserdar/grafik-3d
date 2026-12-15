import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/index.ts';
import { flushUrl } from '../state/sceneUrl.ts';
import { useKeepInView } from './useKeepInView.ts';

type Status = 'idle' | 'copied' | 'manual';

/**
 * Sahnenin bağlantısını panoya kopyalar. Pano izni yoksa bağlantıyı seçili bir
 * alanda gösterir; kullanıcı kendisi kopyalar.
 */
export function ShareButton() {
  const t = useT();
  const [status, setStatus] = useState<Status>('idle');
  const [url, setUrl] = useState('');
  const fieldRef = useRef<HTMLInputElement>(null);
  const manualRef = useRef<HTMLDivElement>(null);
  useKeepInView(manualRef, status === 'manual');

  useEffect(() => {
    if (status !== 'copied') return;
    const timer = setTimeout(() => setStatus('idle'), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    if (status === 'manual') fieldRef.current?.select();
  }, [status]);

  const share = async () => {
    flushUrl();
    const href = location.href;
    setUrl(href);
    try {
      await navigator.clipboard.writeText(href);
      setStatus('copied');
    } catch {
      setStatus('manual');
    }
  };

  return (
    <div className="share">
      <button
        type="button"
        className="add-button share-button"
        onClick={share}
        aria-label={t.share.button}
        title={t.share.button}
      >
        <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
          <path
            d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </button>
      {status === 'copied' && (
        <div className="share-toast" role="status">
          {t.share.copied}
        </div>
      )}
      {status === 'manual' && (
        <div
          ref={manualRef}
          className="share-toast share-manual"
          role="dialog"
          aria-label={t.share.manual}
        >
          <span>{t.share.manual}</span>
          <input ref={fieldRef} readOnly value={url} onFocus={(e) => e.target.select()} />
          <button type="button" onClick={() => setStatus('idle')}>
            {t.share.close}
          </button>
        </div>
      )}
    </div>
  );
}
