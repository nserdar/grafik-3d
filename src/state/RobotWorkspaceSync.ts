import { BufferAttribute, BufferGeometry, Group, Points, PointsMaterial } from 'three';
import { create } from 'zustand';
import type { DhValues } from '../core/dh.ts';
import type {
  WorkspaceJob,
  WorkspaceResult,
  WorkspaceStats,
  WorkspaceVar,
} from '../geometry/workspace.ts';
import type { SceneView } from '../scene/SceneView.ts';
import type { MeshClient } from '../worker/client.ts';
import { evaluateConstant, resolveObjects, type ObjectsResolution } from './analyze.ts';
import { robotValues } from './dhStep.ts';
import { useObjects, type PlotObject } from './objects.ts';
import { JOINT_LIMITS, robotJoints } from './robotJoints.ts';
import { useSettings } from './settings.ts';

/** Satırda gösterilen sonuç (robot kimliği → özet; hesaplanırken `pending`). */
export const useWorkspaces = create<
  Record<string, { stats: WorkspaceStats | null; pending: boolean; failed?: boolean }>
>(() => ({}));

const POINT_SIZE = 0.006;
const OPACITY = 0.75;

/**
 * Robot satırının çalışma alanı işi. Eklem adı başına bir değişken (aynı ad iki satırda birlikte
 * örneklenir); limit kaydırıcı aralığından, yoksa varsayılan. Ad olmayan eklem hücresi sabit
 * kalır. Değişken hücreler 0'lanır: eklem değerleri değişince iş (ve anahtar) değişmesin.
 */
export function workspaceJob(
  obj: PlotObject,
  objects: readonly PlotObject[],
  resolution: ObjectsResolution,
): WorkspaceJob | null {
  const count = obj.dh.workspace;
  const values = robotValues(obj.id, resolution);
  if (!count || !values) return null;
  const vars = new Map<string, { rows: number[]; kind: 'R' | 'P'; limits: [number, number] }>();
  for (const j of robotJoints(obj, objects, resolution)) {
    if (!j.name) continue;
    const known = vars.get(j.name);
    if (known) {
      known.rows.push(j.row);
      continue;
    }
    const fallback = JOINT_LIMITS[j.joint].map((l) => evaluateConstant(l)) as [number, number];
    vars.set(j.name, { rows: [j.row], kind: j.joint, limits: j.limits ?? fallback });
  }
  const rows: DhValues[] = values.map((r) => ({ ...r }));
  for (const v of vars.values()) {
    for (const row of v.rows) {
      if (v.kind === 'R') rows[row]!.theta = 0;
      else rows[row]!.d = 0;
    }
  }
  return {
    rows,
    joints: obj.dh.rows.map((r) => r.joint),
    vars: [...vars.values()] satisfies WorkspaceVar[],
    count,
  };
}

/**
 * Çalışma alanı nokta bulutu: tablo, limit ya da örnek sayısı değişince worker'da yeniden
 * örneklenir (eklem kaydırıcısı oynarken değil); noktalar katman olarak çizilir.
 */
export class RobotWorkspaceSync {
  private readonly clouds = new Map<string, { key: string; result: WorkspaceResult | null }>();
  private readonly groups = new Map<string, Group>();
  private readonly unsubscribers: (() => void)[];
  private frame = 0;

  constructor(
    private readonly view: SceneView,
    private readonly client: MeshClient,
  ) {
    const schedule = () => {
      cancelAnimationFrame(this.frame);
      this.frame = requestAnimationFrame(() => this.update());
    };
    this.unsubscribers = [
      useObjects.subscribe((s, prev) => {
        if (s.objects !== prev.objects) schedule();
      }),
      useSettings.subscribe((s, prev) => {
        if (s.bounds !== prev.bounds || s.equalScale !== prev.equalScale) {
          for (const id of this.clouds.keys()) this.draw(id);
        }
      }),
    ];
    schedule();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.unsubscribers.forEach((u) => u());
    for (const id of [...this.clouds.keys()]) this.drop(id);
  }

  private drop(id: string) {
    this.client.cancelWorkspace(id);
    this.clouds.delete(id);
    const g = this.groups.get(id);
    if (g) this.view.removeOverlay(g);
    this.groups.delete(id);
    useWorkspaces.setState((s) => {
      const next = { ...s };
      delete next[id];
      return next;
    }, true);
  }

  private update() {
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const seen = new Set<string>();
    for (const obj of objects) {
      const job = obj.visible ? workspaceJob(obj, objects, resolution) : null;
      if (!job) continue;
      seen.add(obj.id);
      const key = JSON.stringify(job);
      if (this.clouds.get(obj.id)?.key === key) continue;
      const previous = this.clouds.get(obj.id)?.result ?? null;
      this.clouds.set(obj.id, { key, result: previous });
      useWorkspaces.setState({ [obj.id]: { stats: previous?.stats ?? null, pending: true } });
      this.client.requestWorkspace(
        obj.id,
        job,
        (result) => {
          const c = this.clouds.get(obj.id);
          if (!c || c.key !== key) return;
          c.result = result;
          useWorkspaces.setState({ [obj.id]: { stats: result.stats, pending: false } });
          this.draw(obj.id);
        },
        () => {
          useWorkspaces.setState({ [obj.id]: { stats: null, pending: false, failed: true } });
        },
      );
    }
    for (const id of [...this.clouds.keys()]) if (!seen.has(id)) this.drop(id);
  }

  private draw(id: string) {
    const old = this.groups.get(id);
    if (old) this.view.removeOverlay(old);
    this.groups.delete(id);
    const result = this.clouds.get(id)?.result;
    if (!result) return;
    const k = this.view.getScale();
    const b = this.view.worldBounds();
    const span = Math.max(b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]);
    const g = new BufferGeometry();
    g.setAttribute(
      'position',
      new BufferAttribute(
        result.positions.map((v, i) => v * k[i % 3]!),
        3,
      ),
    );
    g.setAttribute('color', new BufferAttribute(result.colors.slice(), 3));
    const points = new Points(
      g,
      new PointsMaterial({
        size: span * POINT_SIZE,
        vertexColors: true,
        transparent: true,
        opacity: OPACITY,
        depthWrite: false,
      }),
    );
    const group = new Group();
    group.name = `robot-workspace-${id}`;
    group.add(points);
    this.groups.set(id, group);
    this.view.addOverlay(group);
  }
}
