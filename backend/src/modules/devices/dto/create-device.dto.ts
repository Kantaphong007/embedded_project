import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateDeviceDto {
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @Matches(/^(?:[A-F\d]{2}:){5}[A-F\d]{2}$/, { message: 'MAC ต้องอยู่ในรูปแบบ AA:BB:CC:DD:EE:FF' })
  mac_address: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  status?: string;
}
