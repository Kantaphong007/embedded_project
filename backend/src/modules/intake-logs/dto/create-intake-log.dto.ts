import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { INTAKE_STATUSES, toUpper } from './update-intake-log.dto';

export class CreateIntakeLogDto {
  /** device id หรือ MAC address ของ ESP32 */
  @IsString()
  @IsNotEmpty()
  device_id: string;

  /** medication id หรือ rfid_code */
  @IsString()
  @IsNotEmpty()
  medication_id: string;

  @toUpper()
  @IsIn([...INTAKE_STATUSES], {
    message: `status ต้องเป็นหนึ่งใน ${INTAKE_STATUSES.join(', ')}`,
  })
  status: string;

  @IsString()
  @IsOptional()
  timestamp?: string;

  @IsString()
  @IsOptional()
  schedule_id?: string;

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
  @IsIn(['DEVICE', 'WEB', 'AUTO'])
  source?: string;
}
