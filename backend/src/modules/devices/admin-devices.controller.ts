import { Body, Controller, Get, Header, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AdminGuard } from '../auth/admin.guard';
import { DevicesService } from './devices.service';

export class RenameDeviceDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;
}

@Controller('api/admin/devices')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminDevicesController {
  constructor(private readonly devices: DevicesService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Req() req: { user: { role: string } }) {
    return this.devices.findAllForAdmin(req.user.role);
  }

  @Patch(':id')
  rename(@Param('id') id: string, @Body() dto: RenameDeviceDto, @Req() req: { user: { role: string } }) {
    return this.devices.renameForAdmin(id, dto.name, req.user.role);
  }
}
