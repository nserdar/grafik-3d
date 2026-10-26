export type Executor<J, R> = (job: J) => Promise<R>;

interface Task<J, R> {
  job: J;
  epoch: number;
  onDone: (result: R) => void;
  onError?: (error: unknown) => void;
}

interface Slot<J, R> {
  running: boolean;
  pending: Task<J, R> | null;
  /** cancel() her çağrıldığında artar; eski dönemin sonuçları teslim edilmez. */
  epoch: number;
}

/**
 * Anahtar (ör. nesne kimliği) başına "en son istek kazanır" zamanlayıcı.
 *
 * - Bir anahtar için aynı anda en fazla bir iş çalışır ve bir iş bekler; yeni istek
 *   bekleyenin yerine geçer. Hızlı yazarken iş kuyruğu birikmez.
 * - Çalışan iş bitince sonucu teslim edilir (yazarken ara sonuçlar da görünsün),
 *   ardından bekleyen iş başlar.
 * - cancel() bekleyeni siler ve çalışan işin sonucunu yok sayar.
 */
export class LatestScheduler<J, R> {
  private readonly slots = new Map<string, Slot<J, R>>();

  constructor(private readonly execute: Executor<J, R>) {}

  request(key: string, job: J, onDone: (r: R) => void, onError?: (e: unknown) => void) {
    const slot = this.slot(key);
    const task = { job, epoch: slot.epoch, onDone, onError };
    if (slot.running) slot.pending = task;
    else void this.run(key, slot, task);
  }

  cancel(key: string) {
    const slot = this.slots.get(key);
    if (!slot) return;
    slot.epoch++;
    slot.pending = null;
  }

  private slot(key: string): Slot<J, R> {
    let slot = this.slots.get(key);
    if (!slot) {
      slot = { running: false, pending: null, epoch: 0 };
      this.slots.set(key, slot);
    }
    return slot;
  }

  private async run(key: string, slot: Slot<J, R>, task: Task<J, R>) {
    slot.running = true;
    try {
      const result = await this.execute(task.job);
      if (task.epoch === slot.epoch) task.onDone(result);
    } catch (e) {
      if (task.epoch === slot.epoch) task.onError?.(e);
    } finally {
      slot.running = false;
      const next = slot.pending;
      slot.pending = null;
      if (next) void this.run(key, slot, next);
      else if (slot.epoch === task.epoch) this.slots.delete(key);
    }
  }
}
