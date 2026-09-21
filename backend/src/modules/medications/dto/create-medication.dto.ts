import { IsArray, IsBoolean, IsDateString, IsInt, IsOptional, IsString, IsIn, Min, ValidateNested } from 'class-validator';
import { Transform, Type } from 'class-transformer';

class ScheduleItemDto {
  @IsString()
  @IsOptional()
  label?: string;

  @IsString()
  scheduled_time: string;

  @IsString()
  @IsOptional()
  days_of_week?: string;
}

export class CreateMedicationDto {
  @IsString()
  name: string;

  @Transform(({ value }) => value === '' ? null : value)
  @IsIn([8, 13, 15, 25], { message: 'กรุณาเลือกทรงกลมไม่เกิน 8, 13, 15 mm หรือทรงรีไม่เกิน 25 mm' })
  @IsOptional()
  pill_size_mm?: number | null;

  @IsString()
  @IsOptional()
  description?: string;

  @IsInt()
  @Min(1)
  @IsOptional()
  amount_per_dose?: number;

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

  @Transform(({ value }) => value === '' ? null : value)
  @IsDateString()
  @IsOptional()
  do_not_use_after?: string | null;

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
