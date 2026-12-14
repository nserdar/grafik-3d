/**
 * Sembolik işlemler worker'ı: CortexJS Compute Engine (sürümü package.json'da sabit) yalnızca
 * bu worker ilk açıldığında yüklenir; ana paket ve ağ worker'ı etkilenmez.
 */
import { expose } from 'comlink';
import { runCasSync as run } from '../core/casEngine.ts';

const api = { run };
export type CasWorkerApi = typeof api;
expose(api);
