import { expose, transfer } from 'comlink';
import { runJob, type MeshJob } from '../geometry/jobs.ts';
import { sampleWorkspace, type WorkspaceJob, type WorkspaceResult } from '../geometry/workspace.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { runIntegral, type IntegralJob, type IntegralResult } from '../geometry/integralJob.ts';

export interface MeshResult {
  mesh: MeshData;
  /** Worker'daki hesaplama süresi. */
  ms: number;
}

const api = {
  build(job: MeshJob): MeshResult {
    const t0 = performance.now();
    const mesh = runJob(job);
    const ms = performance.now() - t0;
    // Diziler kopyalanmadan ana thread'e devredilir.
    return transfer({ mesh, ms }, buffersOf(mesh) as Transferable[]);
  },

  /** Monte Carlo robot çalışma alanı. */
  workspace(job: WorkspaceJob): WorkspaceResult {
    const r = sampleWorkspace(job);
    return transfer(r, [r.positions.buffer, r.colors.buffer] as Transferable[]);
  },

  /** Çizgi/yüzey/hacim integralleri (Stokes ve diverjans doğrulaması). */
  integrate(job: IntegralJob): IntegralResult {
    return runIntegral(job);
  },
};

/** Ağdaki (ve ek ağlardaki) tüm dizilerin tamponları. */
function buffersOf(mesh: MeshData): ArrayBufferLike[] {
  const buffers: ArrayBufferLike[] = [
    mesh.positions.buffer,
    mesh.normals.buffer,
    mesh.indices.buffer,
  ];
  if (mesh.params) buffers.push(mesh.params.buffer);
  if (mesh.colors) buffers.push(mesh.colors.buffer);
  if (mesh.instances) {
    buffers.push(mesh.instances.matrices.buffer);
    if (mesh.instances.colors) buffers.push(mesh.instances.colors.buffer);
  }
  for (const e of mesh.extras ?? []) buffers.push(...buffersOf(e));
  return buffers;
}

export type MeshWorkerApi = typeof api;

expose(api);
