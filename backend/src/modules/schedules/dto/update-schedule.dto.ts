import { IsOptional, IsString, Matches } from 'class-validator';

export class UpdateScheduleDto {
  @IsOptional()
  @IsString()
  label?: string;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'scheduled_time ต้องอยู่ในรูปแบบ HH:mm (00:00 - 23:59)',
  })
  scheduled_time?: string;

  @IsOptional()
  @IsString()
  @Matches(/^(MON|TUE|WED|THU|FRI|SAT|SUN)(,(MON|TUE|WED|THU|FRI|SAT|SUN))*$/, {
    message: 'days_of_week ต้องเป็นรหัสวันคั่นด้วย comma เช่น MON,TUE,WED',
  })
  days_of_week?: string;
}
