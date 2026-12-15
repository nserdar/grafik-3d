import { entryOf, resolveObjects, sliderOf } from './analyze.ts';
import { useObjects } from './objects.ts';

/** Son "hepsini durdur"da duran kaydırıcılar: tekrar basınca bunlar sürer. */
let paused: string[] = [];

function sliderIds(): string[] {
  const { objects } = useObjects.getState();
  const resolution = resolveObjects(objects);
  return objects
    .filter((o) => sliderOf(o, entryOf(o, resolution), resolution.values))
    .map((o) => o.id);
}

/**
 * Tek düğmeyle oynat/durdur (VR kumandası): oynayan varsa hepsi durur ve hatırlanır; yoksa
 * hatırlananlar (hâlâ kaydırıcıysa), o da yoksa ilk kaydırıcı oynar.
 */
export function togglePlayback(): 'paused' | 'playing' | 'none' {
  const store = useObjects.getState();
  const playing = Object.keys(store.playing);
  if (playing.length > 0) {
    paused = playing;
    for (const id of playing) store.setPlaying(id, false);
    return 'paused';
  }
  const sliders = sliderIds();
  const resume = paused.filter((id) => sliders.includes(id));
  const ids = resume.length > 0 ? resume : sliders.slice(0, 1);
  paused = [];
  for (const id of ids) store.setPlaying(id, true);
  return ids.length > 0 ? 'playing' : 'none';
}
