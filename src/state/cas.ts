import { wrap, type Remote } from 'comlink';
import type { CasRequest, CasResult } from '../core/cas.ts';
import type { CasWorkerApi } from '../worker/cas.worker.ts';

/** Uzun süren sembolik işlem (ör. çözülemeyen integral) bu süre sonunda kesilir. */
const TIMEOUT_MS = 10_000;

let worker: Worker | null = null;
let remote: Remote<CasWorkerApi> | null = null;

function connect(): Remote<CasWorkerApi> {
  if (!remote) {
    worker = new Worker(new URL('../worker/cas.worker.ts', import.meta.url), { type: 'module' });
    remote = wrap<CasWorkerApi>(worker);
  }
  return remote;
}

/** İsteği CAS worker'ında çalıştırır (worker ve Compute Engine ilk çağrıda yüklenir). */
export async function runCas(req: CasRequest): Promise<CasResult> {
  const api = connect();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<CasResult>((resolve) => {
    timer = setTimeout(() => {
      // Takılan worker'ı at: sonraki istek yenisiyle başlar
      worker?.terminate();
      worker = null;
      remote = null;
      resolve({ ok: false, reason: 'timeout' });
    }, TIMEOUT_MS);
  });
  try {
    return await Promise.race([api.run(req), timeout]);
  } catch {
    return { ok: false, reason: 'failed' };
  } finally {
    clearTimeout(timer);
  }
}
