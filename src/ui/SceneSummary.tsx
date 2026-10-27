import { useEffect, useMemo, useRef } from 'react';
import { speakable } from '../core/speech.ts';
import { useT } from '../i18n/index.ts';
import { analyze, entryOf, resolveObjects } from '../state/analyze.ts';
import { useObjects } from '../state/objects.ts';
import { announce, useAnnouncer } from './announce.ts';
import { statusOf } from './ObjectRow.tsx';

export const SUMMARY_ID = 'scene-summary';
/** Değişiklikler durulunca duyurulur (yazarken her tuşta değil). */
const ANNOUNCE_DELAY_MS = 1200;
/** Bir duyuruda en çok bu kadar satır değişikliği. */
const MAX_CHANGES = 3;

interface RowSummary {
  id: string;
  text: string;
  status: string;
  error: boolean;
}

/**
 * Ekran okuyucu için sahnenin metin özeti (görünmez; tuvalin açıklaması) ve değişiklik
 * duyuruları: satır eklendi/silindi, satırın türü ya da hatası değişti. Kaydırıcı oynarken ve
 * sürüklenirken duyuru yapılmaz.
 */
export function SceneSummary() {
  const t = useT();
  const objects = useObjects((s) => s.objects);
  const drawState = useObjects((s) => s.drawState);
  const quiet = useObjects((s) => s.interacting || Object.keys(s.playing).length > 0);

  const rows: RowSummary[] = useMemo(() => {
    const resolution = resolveObjects(objects);
    return objects.map((obj) => {
      const { text, entry: raw } = analyze(obj.latex);
      const entry = raw.kind === 'error' ? raw : entryOf(obj, resolution);
      const issue = entry.kind === 'error' ? entry.issue : resolution.issues[obj.id];
      const status = statusOf(
        t,
        obj,
        entry,
        issue,
        resolution.values,
        resolution.points,
        Boolean(drawState[obj.id]?.failed),
      );
      const parts = [status.text, obj.visible ? '' : t.a11y.hidden].filter(Boolean);
      return {
        id: obj.id,
        text: text ? speakable(text) : t.a11y.empty,
        status: parts.join(', '),
        error: status.error,
      };
    });
  }, [objects, drawState, t]);

  // Değişiklik duyuruları: son duyurulan duruma göre fark
  const baseline = useRef<Map<string, RowSummary> | null>(null);
  useEffect(() => {
    if (quiet) return;
    const timer = setTimeout(() => {
      const prev = baseline.current;
      baseline.current = new Map(rows.map((r) => [r.id, r]));
      if (!prev) return; // açılış: duyurma, özet zaten okunabilir
      const messages: string[] = [];
      rows.forEach((r, i) => {
        const old = prev.get(r.id);
        if (!old) messages.push(t.a11y.added(i + 1));
        else if (old.status !== r.status && r.status) {
          messages.push(r.error ? t.a11y.error(i + 1, r.status) : t.a11y.changed(i + 1, r.status));
        }
      });
      if ([...prev.keys()].some((id) => !rows.some((r) => r.id === id))) {
        messages.push(t.a11y.removed);
      }
      if (messages.length > 0) announce(messages.slice(0, MAX_CHANGES).join('. '));
    }, ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [rows, quiet, t]);

  return (
    <div id={SUMMARY_ID} className="sr-only">
      <p>
        {t.a11y.summaryTitle}: {t.a11y.count(rows.length)}.{' '}
      </p>
      <ul>
        {rows.map((r, i) => (
          <li key={r.id}>{t.a11y.row(i + 1, r.text, r.status)}. </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Tek canlı bölge: announce() ile gelen metin okunur. Aynı metin art arda gelirse okuyucu
 * yeniden okusun diye sonuna görünmez ayraç eklenir.
 */
export function Announcer() {
  const { message, seq } = useAnnouncer();
  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true">
      {seq % 2 === 0 ? message : `${message}\u00a0`}
    </div>
  );
}
