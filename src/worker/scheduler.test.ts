import { describe, expect, it } from 'vitest';
import { LatestScheduler } from './scheduler.ts';

/** Elle bitirilebilen sahte yürütücü: hangi işlerin başladığını kaydeder. */
function fakeExecutor() {
  const started: string[] = [];
  const resolvers = new Map<
    string,
    { resolve: (v: string) => void; reject: (e: unknown) => void }
  >();
  const execute = (job: string) =>
    new Promise<string>((resolve, reject) => {
      started.push(job);
      resolvers.set(job, { resolve, reject });
    });
  const finish = async (job: string) => {
    resolvers.get(job)!.resolve(`sonuç:${job}`);
    await flush();
  };
  const fail = async (job: string) => {
    resolvers.get(job)!.reject(new Error(job));
    await flush();
  };
  return { execute, started, finish, fail };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('LatestScheduler', () => {
  it('boştayken işi hemen başlatır ve sonucu teslim eder', async () => {
    const ex = fakeExecutor();
    const s = new LatestScheduler(ex.execute);
    const got: string[] = [];
    s.request('a', 'j1', (r) => got.push(r));
    expect(ex.started).toEqual(['j1']);
    await ex.finish('j1');
    expect(got).toEqual(['sonuç:j1']);
  });

  it('çalışırken gelen isteklerden yalnızca sonuncusu bekler', async () => {
    const ex = fakeExecutor();
    const s = new LatestScheduler(ex.execute);
    const got: string[] = [];
    const done = (r: string) => got.push(r);
    s.request('a', 'j1', done);
    s.request('a', 'j2', done);
    s.request('a', 'j3', done);
    s.request('a', 'j4', done);
    expect(ex.started).toEqual(['j1']);

    await ex.finish('j1');
    // j1'in sonucu ara sonuç olarak teslim edilir, ardından yalnızca j4 başlar.
    expect(got).toEqual(['sonuç:j1']);
    expect(ex.started).toEqual(['j1', 'j4']);

    await ex.finish('j4');
    expect(got).toEqual(['sonuç:j1', 'sonuç:j4']);
  });

  it('anahtarlar birbirini beklemez', () => {
    const ex = fakeExecutor();
    const s = new LatestScheduler(ex.execute);
    s.request('a', 'a1', () => {});
    s.request('b', 'b1', () => {});
    expect(ex.started).toEqual(['a1', 'b1']);
  });

  it('cancel çalışan işin sonucunu yok sayar ve bekleyeni siler', async () => {
    const ex = fakeExecutor();
    const s = new LatestScheduler(ex.execute);
    const got: string[] = [];
    s.request('a', 'j1', (r) => got.push(r));
    s.request('a', 'j2', (r) => got.push(r));
    s.cancel('a');
    await ex.finish('j1');
    expect(got).toEqual([]);
    expect(ex.started).toEqual(['j1']);
  });

  it('cancel sonrası yeni istek, eski iş bitince çalışır ve teslim edilir', async () => {
    const ex = fakeExecutor();
    const s = new LatestScheduler(ex.execute);
    const got: string[] = [];
    s.request('a', 'j1', (r) => got.push(r));
    s.cancel('a');
    s.request('a', 'j2', (r) => got.push(r));
    await ex.finish('j1');
    expect(ex.started).toEqual(['j1', 'j2']);
    await ex.finish('j2');
    expect(got).toEqual(['sonuç:j2']);
  });

  it('hata onError ile bildirilir, sıradaki iş yine çalışır', async () => {
    const ex = fakeExecutor();
    const s = new LatestScheduler(ex.execute);
    const errors: unknown[] = [];
    s.request(
      'a',
      'j1',
      () => {},
      (e) => errors.push(e),
    );
    s.request('a', 'j2', () => {});
    await ex.fail('j1');
    expect(errors).toHaveLength(1);
    expect(ex.started).toEqual(['j1', 'j2']);
  });

  it('idle: bekleyen iş dahil hepsi bitip teslim edilince çözülür', async () => {
    const ex = fakeExecutor();
    const s = new LatestScheduler(ex.execute);
    await s.idle(); // boşta: hemen
    const got: string[] = [];
    let idle = false;
    s.request('a', 'j1', (r) => got.push(r));
    s.request('a', 'j2', (r) => got.push(r));
    s.request('b', 'k1', (r) => got.push(r));
    void s.idle().then(() => (idle = true));
    await ex.finish('j1');
    await ex.finish('k1');
    expect(idle).toBe(false); // j2 hâlâ çalışıyor
    await ex.finish('j2');
    expect(idle).toBe(true);
    expect(got).toEqual(['sonuç:j1', 'sonuç:k1', 'sonuç:j2']);
  });
});
