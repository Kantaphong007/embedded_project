import { Transform } from 'class-transformer';
import { IsIn } from 'class-validator';

/**
 * DISPENSING = สถานะชั่วคราวระหว่างรอผลจากเครื่อง (เว็บสร้างไว้ก่อน แล้วอัปเดตเป็น DISPENSED ทีหลัง)
 * สถานะที่เหลือเป็นผลสุดท้าย
 */
export const INTAKE_STATUSES = [
  'DISPENSING',
  'DISPENSED',
  'TAKEN_LATE',
  'MISSED',
  'SKIPPED',
  'FAILED',
] as const;

const toUpper = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.toUpperCase() : value));

export class UpdateIntakeLogDto {
  @toUpper()
  @IsIn([...INTAKE_STATUSES], {
    message: `status ต้องเป็นหนึ่งใน ${INTAKE_STATUSES.join(', ')}`,
  })
  status: string;
}

export { toUpper };
