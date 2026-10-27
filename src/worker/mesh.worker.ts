import { expose, transfer } from 'comlink';
import { runJob, type MeshJob } from '../geometry/jobs.ts';
import type { MeshData } from '../geometry/mesh.ts';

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
    const buffers: ArrayBufferLike[] = [
      mesh.positions.buffer,
      mesh.normals.buffer,
      mesh.indices.buffer,
    ];
    if (mesh.params) buffers.push(mesh.params.buffer);
    if (mesh.colors) buffers.push(mesh.colors.buffer);
    if (mesh.extra) {
      const e = mesh.extra;
      buffers.push(e.positions.buffer, e.normals.buffer, e.indices.buffer);
      if (e.colors) buffers.push(e.colors.buffer);
    }
    if (mesh.instances) {
      buffers.push(mesh.instances.matrices.buffer);
      if (mesh.instances.colors) buffers.push(mesh.instances.colors.buffer);
    }
    return transfer({ mesh, ms }, buffers as Transferable[]);
  },
};

export type MeshWorkerApi = typeof api;

expose(api);
