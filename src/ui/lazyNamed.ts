import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

/**
 * Adlandırılmış dışa aktarılan bileşeni ilk çizimde yükler (React.lazy yalnızca `default` bekler).
 * İsteğe bağlı açılan paneller böylece ilk açılış paketine girmez.
 */
export function lazyNamed<K extends string, P extends object>(
  load: () => Promise<Record<K, ComponentType<P>>>,
  name: K,
): LazyExoticComponent<ComponentType<P>> {
  return lazy(async () => ({ default: (await load())[name] }));
}
