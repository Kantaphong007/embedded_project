import { IsNotEmpty, IsString } from 'class-validator';

export class CreateScheduleDto {
  @IsString()
  @IsNotEmpty()
  medication_id: string;

  @IsString()
  @IsNotEmpty()
  scheduled_time: string; // e.g. "08:00"

  @IsString()
  @IsNotEmpty()
  days_of_week: string; // e.g. "MON,TUE,WED,THU,FRI,SAT,SUN"
}
