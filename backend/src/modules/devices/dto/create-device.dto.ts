import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateDeviceDto {
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @Matches(/^(?:[A-F\d]{2}:){5}[A-F\d]{2}$/, { message: 'MAC ต้องอยู่ในรูปแบบ AA:BB:CC:DD:EE:FF' })
  mac_address: string;

  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MaxLength(100)
  name: string;

  @IsString()
  @IsOptional()
  status?: string;
}
