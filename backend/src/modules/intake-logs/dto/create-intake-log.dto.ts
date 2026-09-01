import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateIntakeLogDto {
  @IsString()
  @IsNotEmpty()
  device_id: string;

  @IsString()
  @IsNotEmpty()
  medication_id: string;

  @IsString()
  @IsNotEmpty()
  status: string; // DISPENSED, MISSED, TAKEN_LATE

  @IsString()
  @IsOptional()
  timestamp?: string;
}
