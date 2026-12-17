import { cancelFrame, requestFrame } from '../scene/frames.ts';
import { MathfieldElement } from 'mathlive';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { displayScale } from '../core/bounds.ts';
import { useLang } from '../i18n/index.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { setActiveView } from '../scene/activeView.ts';
import { useObjects } from '../state/objects.ts';
import { startUrlSync, takePendingCamera } from '../state/sceneUrl.ts';
import { useSettings } from '../state/settings.ts';
import { applyDisplayToDocument, labelScaleOf, useDisplay } from '../state/display.ts';
import { isEmbed } from '../state/embed.ts';
import { goToStep, usePresentation } from '../state/presentation.ts';
import { useHighlight } from '../state/highlight.ts';
import { usePanels } from '../state/panels.ts';
import { isManualClock, onManualClockChange, startClock } from '../state/clock.ts';
import { onHistoryKey, startHistory } from '../state/history.ts';
import { ProbeSync } from '../state/ProbeSync.ts';
import { ParticleSync } from '../state/ParticleSync.ts';
import { CurlSync } from '../state/CurlSync.ts';
import { FluxSync } from '../state/FluxSync.ts';
import { IntegralSync } from '../state/IntegralSync.ts';
import { PointDragSync } from '../state/PointDragSync.ts';
import { DropLineSync } from '../state/DropLineSync.ts';
import { DhStepSync } from '../state/DhStepSync.ts';
import { ExerciseSync } from '../state/ExerciseSync.ts';
import { LabelSync } from '../state/LabelSync.ts';
import { IkSync } from '../state/IkSync.ts';
import { RobotDragSync } from '../state/RobotDragSync.ts';
import { RobotEllipsoidSync } from '../state/RobotEllipsoidSync.ts';
import { RobotGravitySync } from '../state/RobotGravitySync.ts';
import { CurveNetSync } from '../state/CurveNetSync.ts';
import { LenzSync } from '../state/LenzSync.ts';
import { RobotJacobianSync } from '../state/RobotJacobianSync.ts';
import { startTrajectoryPlayer } from '../state/robotTrajectory.ts';
import { RobotTraceSync } from '../state/RobotTraceSync.ts';
import { RobotWorkspaceSync } from '../state/RobotWorkspaceSync.ts';
import { GeodesicSync } from '../state/GeodesicSync.ts';
import { GaussSync } from '../state/GaussSync.ts';
import { StreamSync } from '../state/StreamSync.ts';
import { gpuMarching, initGpuMarching } from '../scene/gpuMarching.ts';
import { SceneSync } from '../state/SceneSync.ts';
import { getMeshClient } from '../worker/client.ts';
import { lazyNamed } from './lazyNamed.ts';
import { ObjectPanel } from './ObjectPanel.tsx';
import { ProbeHud } from './ProbeHud.tsx';
import { TaskCard } from './TaskCard.tsx';
import { WelcomeCard } from './WelcomeCard.tsx';
import { Announcer, SceneSummary } from './SceneSummary.tsx';
import { EmbedBar } from './EmbedBar.tsx';
import { PresentationBar } from './PresentationBar.tsx';
import { ViewToolbar } from './ViewToolbar.tsx';
import { Viewport } from './Viewport.tsx';

// Açılınca yüklenir: diyaloglar ve komut paleti ilk pakette değil
const ArDialog = lazyNamed(() => import('./ArDialog.tsx'), 'ArDialog');
const CommandPalette = lazyNamed(() => import('./CommandPalette.tsx'), 'CommandPalette');
const SelfCheckDialog = lazyNamed(() => import('./SelfCheckDialog.tsx'), 'SelfCheckDialog');
const ShortcutsDialog = lazyNamed(() => import('./ShortcutsDialog.tsx'), 'ShortcutsDialog');

/** Tıklama sayılan en uzun süre (ms) ve en büyük kayma (px); daha uzunu döndürmedir. */
const CLICK_MS = 350;
const CLICK_PX = 5;
/** Dokunmatikte satır vurgusunun süresi. */
const TAP_HIGHLIGHT_MS = 1500;

/** Listede satırı görünür alana getirir (telefonda kapalı panelde de kaydırılır). */
function scrollToRow(id: string) {
  document
    .querySelector(`[data-object-id="${CSS.escape(id)}"]`)
    ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

export function App() {
  const [view, setView] = useState<SceneView | null>(null);

  const presenting = usePresentation((s) => s.presenting);
  const hasSteps = usePresentation((s) => s.steps.length > 0);
  const [embedded] = useState(() => isEmbed());
  const lang = useLang((s) => s.lang);
  // Telefonda panel sahnenin altını kaplar; sahne görünen kısma ortalanır.
  const onInsetChange = useCallback((px: number) => view?.setBottomInset(px), [view]);

  // Ekran okuyucular ve MathLive doğru dili kullansın.
  useEffect(() => {
    document.documentElement.lang = lang;
    // MathLive'ın kendi metinleri (sanal klavye ipuçları vb.)
    MathfieldElement.locale = lang;
  }, [lang]);

  // Liste → sahne. React'in yeniden çizimine bağlı değil: store'a doğrudan abone olur.
  // Geri al / yinele: açılıştaki sahne (bağlantıdan yüklenmiş olabilir) ilk adımdır.
  useEffect(() => {
    const stop = startHistory();
    window.addEventListener('keydown', onHistoryKey);
    return () => {
      window.removeEventListener('keydown', onHistoryKey);
      stop();
    };
  }, []);

  useEffect(() => {
    setActiveView(view);
  }, [view]);

  // Liste ↔ sahne bağlı vurgu: fare sahnede bir nesnenin üstündeyse satırı vurgulanır
  // (karede bir kez ışın izlenir); listede ya da sahnede vurgulanan nesne sahnede parlar.
  useEffect(() => {
    if (!view) return;
    const el = view.renderer.domElement;
    let frame = 0;
    let last: PointerEvent | null = null;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.buttons !== 0) return;
      last = e;
      frame ||= requestFrame(() => {
        frame = 0;
        if (last) useHighlight.getState().setScene(view.pickObject(last.clientX, last.clientY));
      });
    };
    const onLeave = () => useHighlight.getState().setScene(null);
    // Kısa tıklama (döndürme sürüklemesi değil): nesnenin satırına kaydır; dokunmatikte üstüne
    // gelme olmadığından satır bir süre vurgulanır.
    let down: { x: number; y: number; t: number } | null = null;
    let release = 0;
    const onDown = (e: PointerEvent) => {
      down = e.button === 0 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
    };
    const onUp = (e: PointerEvent) => {
      const d = down;
      down = null;
      if (!d || performance.now() - d.t > CLICK_MS) return;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > CLICK_PX) return;
      const id = view.pickObject(e.clientX, e.clientY);
      if (!id) return;
      scrollToRow(id);
      if (e.pointerType !== 'mouse') {
        useHighlight.getState().setScene(id);
        clearTimeout(release);
        release = window.setTimeout(() => useHighlight.getState().setScene(null), TAP_HIGHLIGHT_MS);
      }
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    const unsubscribe = useHighlight.subscribe((s) => view.setHighlight(s.row ?? s.scene));
    return () => {
      cancelFrame(frame);
      clearTimeout(release);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
      unsubscribe();
    };
  }, [view]);

  useEffect(() => {
    if (!view) return;
    const store = useObjects;
    void initGpuMarching();
    const sync = new SceneSync(view, getMeshClient(), store.getState().setDrawState, gpuMarching);
    // Sürükleme ya da oynatma sırasında kaba çözünürlük (video kaydında oynatma tam çözünürlükte).
    const resync = () => {
      const { objects, interacting, playing } = store.getState();
      sync.sync(objects, interacting || (Object.keys(playing).length > 0 && !isManualClock()));
    };

    // Görüntü kutusu → sahne; ardından tüm nesneler yeni kutuda yeniden üretilir.
    const applyBounds = () => {
      const { bounds, equalScale } = useSettings.getState();
      view.setBounds(bounds, displayScale(bounds, equalScale));
    };
    // Bağlantıdan gelen kamera, kutu kurulduktan sonra (setBounds kamerayı yeniden sığdırır).
    const applyPendingCamera = () => {
      const camera = takePendingCamera();
      if (camera) view.setCamera(camera.position, camera.target);
    };
    applyBounds();
    applyPendingCamera();
    resync();
    // Gömülü sahne adres çubuğuna yazmaz (düzenlenmez; döndürme kalıcı olmasın).
    const urlSync = embedded ? null : startUrlSync(view, applyPendingCamera);
    const stopClock = startClock();
    const offManualClock = onManualClockChange(resync);
    const probes = new ProbeSync(view);
    const streams = new StreamSync(view);
    const fluxes = new FluxSync(view);
    const curls = new CurlSync(view);
    const particles = new ParticleSync(view);
    const pointDrags = new PointDragSync(view);
    const gauss = new GaussSync(view);
    const geodesics = new GeodesicSync(view);
    const dhSteps = new DhStepSync(view);
    const robotTraces = new RobotTraceSync(view);
    const iks = new IkSync(view);
    const jacobians = new RobotJacobianSync(view);
    const lenz = new LenzSync(view);
    const curveNets = new CurveNetSync(view);
    const ellipsoids = new RobotEllipsoidSync(view);
    const gravities = new RobotGravitySync(view);
    const exercises = new ExerciseSync(view);
    const labels = new LabelSync(view);
    const stopTrajectories = startTrajectoryPlayer();
    const workspaces = new RobotWorkspaceSync(view, getMeshClient());
    const robotDrags = new RobotDragSync(view);
    const dropLines = new DropLineSync(view);
    dropLines.setEnabled(useDisplay.getState().dropLines);
    const unsubscribeDisplay = useDisplay.subscribe((s, prev) => {
      if (s.dropLines !== prev.dropLines) dropLines.setEnabled(s.dropLines);
    });
    const integrals = new IntegralSync(getMeshClient(), () => view.getBounds());

    const unsubscribeObjects = store.subscribe((s, prev) => {
      if (
        s.objects !== prev.objects ||
        s.interacting !== prev.interacting ||
        s.playing !== prev.playing
      ) {
        resync();
      }
    });
    const unsubscribeSettings = useSettings.subscribe((s, prev) => {
      if (s.bounds !== prev.bounds || s.equalScale !== prev.equalScale) {
        applyBounds();
        resync();
      }
    });
    return () => {
      unsubscribeObjects();
      unsubscribeSettings();
      urlSync?.stop();
      stopClock();
      offManualClock();
      probes.dispose();
      streams.dispose();
      fluxes.dispose();
      curls.dispose();
      particles.dispose();
      pointDrags.dispose();
      unsubscribeDisplay();
      dropLines.dispose();
      geodesics.dispose();
      dhSteps.dispose();
      robotTraces.dispose();
      iks.dispose();
      jacobians.dispose();
      lenz.dispose();
      curveNets.dispose();
      ellipsoids.dispose();
      gravities.dispose();
      exercises.dispose();
      labels.dispose();
      stopTrajectories();
      workspaces.dispose();
      robotDrags.dispose();
      gauss.dispose();
      integrals.dispose();
      sync.dispose();
    };
  }, [view, embedded]);

  // Görünüm tercihleri: belge (CSS) ve sahne (tema, etiket boyu)
  const largeText = useDisplay((s) => s.largeText);
  const projector = useDisplay((s) => s.projector);
  useEffect(() => {
    applyDisplayToDocument({ largeText, projector });
    view?.setDisplay(projector, labelScaleOf({ largeText, projector }));
  }, [largeText, projector, view]);
  const shadow = useDisplay((s) => s.shadow);
  const fog = useDisplay((s) => s.fog);
  const oit = useDisplay((s) => s.oit);
  useEffect(() => {
    view?.setDepthCues({ shadow, fog, oit });
  }, [shadow, fog, oit, view]);

  // Komut paleti (⌘K / Ctrl+K) ve kısayol listesi (?). Yakalama evresinde: matematik alanı
  // içindeyken de ⌘K paleti açar.
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const closePalette = useCallback(() => setPaletteOpen(false), []);
  const closeShortcuts = useCallback(() => setShortcutsOpen(false), []);
  const openShortcuts = useCallback(() => setShortcutsOpen(true), []);
  useEffect(() => {
    if (embedded) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopPropagation();
        setShortcutsOpen(false);
        setPaletteOpen((o) => !o);
        return;
      }
      const target = e.target as Element | null;
      if (
        e.key === '?' &&
        !target?.closest?.('input, textarea, select, math-field, [contenteditable], .viewport')
      ) {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [embedded]);

  // "AR'da görüntüle" penceresi; ?ar=1 bağlantısı (masaüstündeki QR kodu) açılışta açar,
  // ağlar hesaplanınca. Parametre adresten silinir (yenileyince yeniden açılmasın).
  const arOpen = usePanels((s) => s.ar);
  const closeAr = useCallback(() => usePanels.getState().setAr(false), []);
  const selfCheckOpen = usePanels((s) => s.selfCheck);
  const closeSelfCheck = useCallback(() => usePanels.getState().setSelfCheck(false), []);
  useEffect(() => {
    if (!view || new URLSearchParams(location.search).get('ar') !== '1') return;
    history.replaceState(null, '', `${location.pathname}${location.hash}`);
    void getMeshClient()
      .idle()
      .then(() => usePanels.getState().setAr(true));
  }, [view]);

  // Sunum ve gömme kipinde panel ve araç çubuğu yok: sahne tüm alanı kaplar.
  const chromeless = presenting || embedded;
  useEffect(() => {
    if (chromeless) view?.setBottomInset(0);
  }, [chromeless, view]);

  // Gömülü sahnede adımlar varsa ilk adımdan başlanır.
  useEffect(() => {
    if (view && embedded && usePresentation.getState().steps.length > 0) goToStep(view, 0, false);
  }, [view, embedded]);

  return (
    <main className={`app${chromeless ? ' chromeless' : ''}`}>
      {!chromeless && <ObjectPanel onInsetChange={onInsetChange} />}
      <div className="stage">
        <Viewport onReady={setView} />
        {view && !chromeless && <ViewToolbar view={view} />}
        {view && embedded && <EmbedBar view={view} />}
        {view && <ProbeHud />}
        {!presenting && <TaskCard readOnly={embedded} />}
        {!chromeless && <WelcomeCard />}
        <Suspense fallback={null}>
          {view && paletteOpen && (
            <CommandPalette view={view} onClose={closePalette} openShortcuts={openShortcuts} />
          )}
          {shortcutsOpen && <ShortcutsDialog onClose={closeShortcuts} />}
          {view && arOpen && <ArDialog view={view} onClose={closeAr} />}
          {selfCheckOpen && <SelfCheckDialog onClose={closeSelfCheck} />}
        </Suspense>
        <SceneSummary />
        <Announcer />
        {view && (presenting || (embedded && hasSteps)) && (
          <PresentationBar view={view} embedded={embedded} />
        )}
      </div>
    </main>
  );
}
