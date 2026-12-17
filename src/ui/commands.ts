import type { Messages } from '../i18n/index.ts';
import { LANG_NAMES, LANGS, useLang } from '../i18n/index.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { analyze } from '../state/analyze.ts';
import { useDisplay } from '../state/display.ts';
import { EXAMPLES } from '../state/examples.ts';
import { redo, undo } from '../state/history.ts';
import { useObjects } from '../state/objects.ts';
import { usePanels } from '../state/panels.ts';
import { captureStep, usePresentation } from '../state/presentation.ts';
import { addSharedScene, applySharedScene, flushUrl } from '../state/sceneUrl.ts';
import { useTask } from '../state/task.ts';
import { useWelcome } from '../state/welcome.ts';
import { speakable } from '../core/speech.ts';
import { announce } from './announce.ts';
import type { Searchable } from './commandSearch.ts';
import { startPresentation } from '../state/presentation.ts';

export type CommandGroup = keyof Messages['palette']['groups'];

export interface Command extends Searchable {
  id: string;
  group: CommandGroup;
  /** Gösterilen kısayol (ör. ⌘Z). */
  shortcut?: string;
  run: () => void;
}

const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
/** Platforma göre değiştirici tuş: ⌘ ya da Ctrl+. */
export const MOD = MAC ? '⌘' : 'Ctrl+';

/** Komut paleti açıldığı andaki komutlar (satırlar ve durumlar o ana göre). */
export function buildCommands(view: SceneView, t: Messages, openShortcuts: () => void): Command[] {
  const lang = useLang.getState().lang;
  const { objects, add, setFocus } = useObjects.getState();
  const display = useDisplay.getState();
  const { steps } = usePresentation.getState();
  const panel = (name: Parameters<ReturnType<typeof usePanels.getState>['setOpen']>[0]) => () =>
    usePanels.getState().setOpen(name);

  const commands: Command[] = [
    {
      id: 'add',
      group: 'rows',
      title: t.addObject,
      keywords: 'yeni new row satır',
      run: () => add(),
    },
    ...objects.map((o, i) => ({
      id: `row-${o.id}`,
      group: 'rows' as const,
      title: t.palette.goToRow(i + 1, speakable(analyze(o.latex).text) || t.a11y.empty),
      run: () => setFocus(o.id),
    })),
    { id: 'undo', group: 'edit', title: t.history.undo, shortcut: `${MOD}Z`, run: undo },
    { id: 'redo', group: 'edit', title: t.history.redo, shortcut: `${MOD}⇧Z`, run: redo },
    {
      id: 'home',
      group: 'view',
      title: t.views.home,
      shortcut: '0',
      run: () => view.setView('home'),
    },
    ...(['top', 'front', 'side', 'iso'] as const).map((p, i) => ({
      id: `view-${p}`,
      group: 'view' as const,
      title: t.views[`${p}Title`],
      shortcut: String(i + 1),
      run: () => view.setView(p),
    })),
    {
      id: 'focus-canvas',
      group: 'view',
      title: t.palette.focusCanvas,
      keywords: 'klavye keyboard canvas tuval',
      run: () =>
        document
          .querySelector<HTMLElement>('.viewport')
          ?.focus({ focusVisible: true } as FocusOptions),
    },
    {
      id: 'bounds',
      group: 'tools',
      title: t.bounds.title,
      keywords: 'bounds aralık sınır',
      run: panel('bounds'),
    },
    {
      id: 'record',
      group: 'tools',
      title: t.record.button,
      keywords: 'video mp4 gif kayıt record',
      run: panel('record'),
    },
    {
      id: 'export',
      group: 'tools',
      title: t.export.button,
      keywords: 'png stl obj glb export indir',
      run: panel('export'),
    },
    {
      id: 'task',
      group: 'tools',
      title: t.task.command,
      keywords: 'görev ödev soru öğretmen task assignment homework teacher aufgabe hausaufgabe',
      run: () => useTask.getState().setEditing(true),
    },
    {
      id: 'ar',
      group: 'tools',
      title: t.ar.button,
      keywords: 'ar artırılmış augmented usdz quick look webxr telefon',
      run: () => usePanels.getState().setAr(true),
    },
    {
      id: 'advanced',
      group: 'settings',
      title: t.level.toggle(display.advanced),
      keywords: 'temel ileri basic advanced düzey level calc diferansiyel geometri',
      run: () => display.set({ advanced: !display.advanced }),
    },
    {
      id: 'self-check',
      group: 'tools',
      title: t.selfCheck.button,
      keywords: 'test doğrulama verify gauss bonnet eğrilik curvature minimal öz denetim',
      run: () => usePanels.getState().setSelfCheck(true),
    },
    {
      id: 'present',
      group: 'tools',
      title: t.present.button,
      keywords: 'sunum slides adım embed göm',
      run: panel('present'),
    },
    {
      id: 'add-step',
      group: 'tools',
      title: t.present.add,
      run: () => usePresentation.getState().addStep(captureStep(view)),
    },
    ...(steps.length > 0
      ? [
          {
            id: 'start',
            group: 'tools' as const,
            title: t.present.start,
            run: () => startPresentation(view),
          },
        ]
      : []),
    {
      id: 'share',
      group: 'tools',
      title: t.share.button,
      keywords: 'paylaş share link bağlantı url',
      run: () => {
        flushUrl();
        void navigator.clipboard.writeText(location.href).then(
          () => announce(t.share.copied),
          () => {},
        );
      },
    },
    ...LANGS.filter((l) => l !== lang).map((l) => ({
      id: `lang-${l}`,
      group: 'settings' as const,
      title: t.language.switchTo(LANG_NAMES[l]),
      keywords: 'dil language sprache türkçe english deutsch',
      run: () => useLang.getState().setLang(l),
    })),
    {
      id: 'large-text',
      group: 'settings',
      title: t.palette.toggle(t.a11y.largeText, display.largeText),
      keywords: 'yazı font büyük large',
      run: () => display.setLargeText(!display.largeText),
    },
    {
      id: 'projector',
      group: 'settings',
      title: t.palette.toggle(t.a11y.projector, display.projector),
      keywords: 'tema theme kontrast contrast',
      run: () => display.setProjector(!display.projector),
    },
    ...EXAMPLES.map((ex) => ({
      id: `example-${ex.id}`,
      group: 'examples' as const,
      title: t.palette.example(ex.title[lang]),
      keywords: t.examples.groups[ex.group],
      run: () => applySharedScene(ex.scene),
    })),
    // Hazır yüzeyler mevcut sahneye de eklenebilir (başka bir grafikle karşılaştırmak için).
    ...EXAMPLES.filter((ex) => ex.group === 'classics').map((ex) => ({
      id: `add-example-${ex.id}`,
      group: 'examples' as const,
      title: t.palette.addExample(ex.title[lang]),
      keywords: `${t.examples.groups[ex.group]} ekle add`,
      run: () => addSharedScene(ex.scene),
    })),
    {
      id: 'welcome',
      group: 'help',
      title: t.welcome.command,
      keywords:
        'hoş geldin karşılama başlangıç yardım welcome intro help willkommen hilfe gizlilik privacy',
      run: () => useWelcome.getState().show(),
    },
    {
      id: 'shortcuts',
      group: 'help',
      title: t.palette.shortcuts,
      shortcut: '?',
      run: openShortcuts,
    },
  ];
  return commands;
}
