import { IsIn, IsOptional, IsString } from 'class-validator';

export const DAY_CODES = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
export type DayCode = (typeof DAY_CODES)[number];

export class QueryScheduleDto {
  @IsOptional()
  @IsString()
  medication_id?: string;

  @IsOptional()
  @IsString()
  device_id?: string;

  @IsOptional()
  @IsIn([...DAY_CODES])
  day?: DayCode; // กรองเฉพาะมื้อยาของวันนั้น

  @IsOptional()
  @IsString()
  search?: string; // ค้นหาจากชื่อยา หรือชื่อป้ายมื้อยา

  @IsOptional()
  @IsIn(['ALL', 'IN_BOX', 'STORAGE'])
  placement?: 'ALL' | 'IN_BOX' | 'STORAGE'; // อยู่ในช่องจ่ายยา / อยู่ในคลัง
}
