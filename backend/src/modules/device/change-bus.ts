/**
 * กระดิ่งบอกกล่องยาว่า "มีบางอย่างเปลี่ยนแล้ว"
 *
 * กล่องอยู่หลังเราเตอร์บ้าน server เปิดการเชื่อมต่อไปหาเองไม่ได้
 * กล่องจึงเปิด GET /api/device/wait ค้างไว้ แล้ว server ตอบทันทีที่กระดิ่งนี้ดัง
 *
 * ใช้ตัวนับรุ่น (generation) แทนการฟังเหตุการณ์เฉยๆ เพื่อไม่ให้พลาดการเปลี่ยนแปลง
 * ที่เกิดระหว่าง "ตรวจสถานะ" กับ "เริ่มรอ" ผู้รอจดรุ่นไว้ก่อนตรวจ ถ้ารุ่นขยับไปแล้ว
 * waitForChange() คืนทันทีโดยไม่รอ
 *
 * อยู่ในหน่วยความจำของ process เดียว ใช้ได้เพราะ deploy เป็น backend ตัวเดียวบน VPS
 * ถ้าวันหนึ่งขยายเป็นหลาย instance ต้องเปลี่ยนเป็น pub/sub (เช่น Postgres LISTEN/NOTIFY)
 * ระหว่างนั้นกล่องยังถูกต้องเสมอ เพราะมี sync เต็มเป็นรอบๆ อยู่แล้ว แค่ช้าลง
 */
export class ChangeBus {
  private gen = 0;
  private waiters = new Set<() => void>();
  private pending: ReturnType<typeof setTimeout> | null = null;

  /**
   * @param debounceMs รวมการเขียนหลายครั้งติดกัน (เช่นแก้ยาแล้วลบ/สร้างเวลาใหม่หลายแถว)
   *                   ให้กล่องตื่นครั้งเดียวหลังเขียนเสร็จ ไม่ใช่ตื่นกลางทางแล้วได้ข้อมูลครึ่งเดียว
   */
  constructor(private readonly debounceMs = 300) {}

  get generation(): number {
    return this.gen;
  }

  /** มีการเขียนข้อมูลที่อาจกระทบกล่อง */
  notify(): void {
    if (this.pending) clearTimeout(this.pending);
    this.pending = setTimeout(() => {
      this.pending = null;
      this.gen++;
      const waiters = [...this.waiters];
      this.waiters.clear();
      for (const wake of waiters) wake();
    }, this.debounceMs);
    // อย่าให้ timer นี้กัน process ไม่ให้ปิดตอน shutdown
    this.pending.unref?.();
  }

  /** รอจนรุ่นขยับเลย `since`, หมดเวลา, หรือถูกยกเลิก (กล่องตัดสาย) แล้วแต่อะไรถึงก่อน */
  waitForChange(since: number, timeoutMs: number, signal?: AbortSignal): Promise<void> {
    if (this.gen !== since || timeoutMs <= 0 || signal?.aborted) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        this.waiters.delete(done);
        signal?.removeEventListener('abort', done);
        resolve();
      };
      const timer = setTimeout(done, timeoutMs);
      this.waiters.add(done);
      signal?.addEventListener('abort', done, { once: true });
    });
  }

  /** จำนวนกล่องที่กำลังรออยู่ ใช้ตรวจว่าไม่มีตัวรอค้างรั่ว */
  get waiting(): number {
    return this.waiters.size;
  }
}

/** ตารางไหนที่เขียนแล้วอาจทำให้สิ่งที่กล่องเห็นเปลี่ยน */
const AFFECTS_DEVICES = new Set(['Medication', 'Schedule', 'Compartment', 'DeviceCommand', 'IntakeLog']);
const WRITES = new Set(['create', 'createMany', 'update', 'updateMany', 'upsert', 'delete', 'deleteMany']);
/** field ของ Device ที่กล่องใช้จริง (ไม่นับ last_seen/status ที่กล่องเขียนเองทุกครั้งที่ถาม) */
const DEVICE_FIELDS_THAT_MATTER = ['user_id', 'timezone_offset', 'name'];

/** ตัดสินจาก query ของ Prisma ว่าควรเคาะกระดิ่งไหม */
export function affectsDevices(params: { model?: string; action: string; args?: any }): boolean {
  if (!params.model || !WRITES.has(params.action)) return false;
  if (AFFECTS_DEVICES.has(params.model)) return true;
  if (params.model !== 'Device') return false;
  if (params.action === 'delete' || params.action === 'deleteMany') return true;
  const data = params.args?.data ?? params.args?.update ?? {};
  return DEVICE_FIELDS_THAT_MATTER.some((field) => field in data);
}

/** ตัวเดียวทั้ง process: Prisma เคาะ ส่วน DeviceService รอ */
export const changeBus = new ChangeBus();
