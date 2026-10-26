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
    return transfer({ mesh, ms }, [
      mesh.positions.buffer,
      mesh.normals.buffer,
      mesh.indices.buffer,
    ]);
  },
};

export type MeshWorkerApi = typeof api;

expose(api);
