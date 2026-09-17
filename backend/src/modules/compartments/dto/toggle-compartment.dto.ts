import { IsBoolean } from 'class-validator';

export class ToggleCompartmentDto {
  @IsBoolean()
  is_active: boolean;
}
