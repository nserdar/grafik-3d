import { wrap, type Remote } from 'comlink';
import type { MeshJob } from '../geometry/jobs.ts';
import type { MeshResult, MeshWorkerApi } from './mesh.worker.ts';
import { LatestScheduler } from './scheduler.ts';

/** Ağ üretimini tek bir worker'da yapan, nesne başına en son isteği çalıştıran istemci. */
export class MeshClient {
  private readonly worker = new Worker(new URL('./mesh.worker.ts', import.meta.url), {
    type: 'module',
  });
  private readonly remote: Remote<MeshWorkerApi> = wrap<MeshWorkerApi>(this.worker);
  private readonly scheduler = new LatestScheduler<MeshJob, MeshResult>((job) =>
    this.remote.build(job),
  );

  request(
    id: string,
    job: MeshJob,
    onDone: (r: MeshResult) => void,
    onError?: (e: unknown) => void,
  ) {
    this.scheduler.request(id, job, onDone, onError);
  }

  cancel(id: string) {
    this.scheduler.cancel(id);
  }

  dispose() {
    this.worker.terminate();
  }
}

let shared: MeshClient | null = null;

/** Uygulama boyunca tek worker; ilk ihtiyaçta açılır. */
export function getMeshClient(): MeshClient {
  shared ??= new MeshClient();
  return shared;
}
