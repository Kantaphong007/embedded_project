import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

/** Telemetry ที่ ESP32 แนบมาตอนขอ sync (ทุก field เป็น optional เพื่อให้ firmware รุ่นเก่ายังเรียกได้) */
export class SyncDeviceDto {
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
