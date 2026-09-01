import { IsArray, IsBoolean, IsDateString, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class ScheduleItemDto {
  @IsString()
  scheduled_time: string;

  @IsString()
  @IsOptional()
  days_of_week?: string;
}

export class CreateMedicationDto {
  @IsString()
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  dosage?: string;

  @IsNumber()
  @IsOptional()
  amount_per_dose?: number;

  @IsNumber()
  @IsOptional()
  frequency_per_day?: number;

  @IsString()
  @IsOptional()
  meal_timing?: string;

  @IsBoolean()
  @IsOptional()
  take_morning?: boolean;

  @IsBoolean()
  @IsOptional()
  take_noon?: boolean;

  @IsBoolean()
  @IsOptional()
  take_evening?: boolean;

  @IsBoolean()
  @IsOptional()
  take_bedtime?: boolean;

  @IsNumber()
  @IsOptional()
  every_hours?: number;

  @IsBoolean()
  @IsOptional()
  take_immediately_after?: boolean;

  @IsBoolean()
  @IsOptional()
  before_meal_30_60_min?: boolean;

  @IsBoolean()
  @IsOptional()
  take_until_finished?: boolean;

  @IsBoolean()
  @IsOptional()
  drink_plenty_water?: boolean;

  @IsBoolean()
  @IsOptional()
  causes_drowsiness?: boolean;

  @IsBoolean()
  @IsOptional()
  avoid_milk_antacids?: boolean;

  @IsBoolean()
  @IsOptional()
  take_as_needed?: boolean;

  @IsDateString()
  @IsOptional()
  do_not_use_after?: string;

  @IsString()
  @IsOptional()
  rfid_code?: string;

  @IsString()
  @IsOptional()
  source?: string;

  @IsString()
  @IsOptional()
  device_id?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScheduleItemDto)
  @IsOptional()
  schedules?: ScheduleItemDto[];
}

