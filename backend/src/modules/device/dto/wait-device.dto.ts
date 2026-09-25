import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

/** GET /api/device/wait: กล่องเปิดค้างไว้รอให้ server บอกว่ามีอะไรเปลี่ยน */
export class WaitDeviceDto {
  /** state_version ล่าสุดที่กล่องได้จาก sync ถ้าไม่ตรงกับปัจจุบัน server ตอบทันที */
  @IsOptional()
  @IsString()
  @MaxLength(16)
  state?: string;

  /**
   * ถือสายไว้นานสุดกี่วินาที ต้องน้อยกว่า timeout ของ HTTP ฝั่งกล่องและของ reverse proxy
   * ครบแล้วยังไม่มีอะไรเปลี่ยน ตอบ changed:false แล้วกล่องเปิดสายใหม่
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(25)
  timeout_sec?: number;

  /** ต้องตรงกับที่ใช้ตอน sync ไม่งั้นประวัติทดสอบจะทำให้ state_version ไม่ตรงกันตลอด */
  @IsOptional()
  @IsIn(['true', 'false'])
  dry_run?: string;
}
