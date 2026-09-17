import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const DEVICE_EVENT_STATUSES = [
  'DISPENSED',
  'TAKEN_LATE',
  'MISSED',
  'SKIPPED',
  'FAILED',
  // ACK = ปิดคำสั่งที่ไม่ใช่การจ่ายยา (BUZZ, CANCEL) โดยไม่สร้างประวัติการจ่ายยา
  'ACK',
] as const;

export type DeviceEventStatus = (typeof DEVICE_EVENT_STATUSES)[number];

export class DeviceEventDto {
  /** กุญแจกันซ้ำที่ firmware สร้างเอง ส่งซ้ำได้ไม่จำกัดโดยไม่เกิด log ซ้ำ */
  @IsString()
  @MaxLength(64)
  event_id: string;

  @IsIn([...DEVICE_EVENT_STATUSES], {
    message: `status ต้องเป็นหนึ่งใน ${DEVICE_EVENT_STATUSES.join(', ')}`,
  })
  status: DeviceEventStatus;

  /** มื้อยาที่อ้างถึง (ไม่มีก็ได้ กรณีสั่งจ่ายเองจากเว็บหรือจากปุ่ม) */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  schedule_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  medication_id?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3)
  slot_number?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  command_id?: string;

  @IsOptional()
  @IsISO8601()
  timestamp?: string;

  @IsOptional()
  @IsString()
  @MaxLength(140)
  note?: string;
}

export class DeviceEventBatchDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => DeviceEventDto)
  events: DeviceEventDto[];
}
