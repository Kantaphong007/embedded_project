import { IsOptional, IsString } from 'class-validator';

export class UpdateCompartmentDto {
  @IsString()
  @IsOptional()
  medication_id?: string | null;
}
