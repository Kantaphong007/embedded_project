import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

/** Telemetry ที่ ESP32 แนบมาตอนขอ sync (ทุก field เป็น optional เพื่อให้ firmware รุ่นเก่ายังเรียกได้) */
export class SyncDeviceDto {
  /**
   * รูปแบบข้อมูลที่ firmware เข้าใจ
   *   "1" (หรือไม่ส่ง) = ตารางของวันนี้เท่านั้น แบบเดิม ให้กล่องรุ่นเก่าที่ใช้งานอยู่ทำงานต่อได้
   *   "2"             = ตารางทั้งสัปดาห์ แต่ละมื้อมี `days` กล่องเก็บไว้ในเครื่องแล้วเลือกมื้อของวันเอง
   *                     เน็ตหลุดข้ามวันก็ยังเตือนถูกวัน
   */
  @IsOptional()
  @IsIn(['1', '2'])
  schema?: string;

  /** Test history only completes schedules on devices explicitly running simulation. */
  @IsOptional()
  @IsIn(['true', 'false'])
  dry_run?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  firmware_version?: string;

  @IsOptional()
  @IsString()
  @MaxLength(45)
  ip_address?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(-120)
  @Max(0)
  rssi?: number;

  /** เวลาท้องถิ่นที่ RTC ของเครื่องอ่านได้ (epoch วินาที) ใช้ตรวจว่านาฬิกาเพี้ยนไหม */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  rtc_epoch?: number;
}
