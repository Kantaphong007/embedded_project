import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class DeviceSyncMedicationDto {
  @IsString()
  @IsNotEmpty()
  mac_address: string;

  @IsString()
  @IsNotEmpty()
  rfid_code: string;

  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  dosage?: string;
}
