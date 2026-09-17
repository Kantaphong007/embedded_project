import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** คำสั่งจ่ายยาที่เว็บฝากไว้ให้ ESP32 มารับตอน sync ครั้งถัดไป */
export class CreateDispenseCommandDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3)
  slot_number: number;

  /** จำนวนเม็ด; firmware จะปัดขึ้นเป็นจำนวนรอบหมุน Servo */
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(9)
  amount?: number;

  @IsOptional()
  @IsIn(['DISPENSE', 'BUZZ', 'CANCEL'])
  type?: 'DISPENSE' | 'BUZZ' | 'CANCEL';

  @IsOptional()
  @IsString()
  @MaxLength(64)
  schedule_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(140)
  note?: string;
}
