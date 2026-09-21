import { Body, Controller, Delete, Get, HttpCode, Param, Post, Req, UseGuards, Header } from '@nestjs/common';
import { IsString, Matches } from 'class-validator';
import { DeviceSetupService } from './device-setup.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DeviceAuthGuard } from '../device/device-auth.guard';

class CompleteSetupDto {
  @IsString()
  @Matches(/^[a-fA-F0-9\s-]{20,40}$/)
  token: string;
}

type AccountRequest = { user: { id: string; role: string } };

@Controller('api/devices')
@UseGuards(JwtAuthGuard)
export class DeviceSetupController {
  constructor(private readonly setup: DeviceSetupService) {}

  @Get(':id/setup')
  @Header('Cache-Control', 'no-store')
  info(@Param('id') id: string, @Req() req: AccountRequest) { return this.setup.info(id, req.user.id); }

  @Get(':id/setup-label')
  @Header('Cache-Control', 'no-store')
  label(@Param('id') id: string, @Req() req: AccountRequest) { return this.setup.label(id, req.user.id, req.user.role); }

  @Post(':id/setup-session')
  @Header('Cache-Control', 'no-store')
  issue(@Param('id') id: string, @Req() req: AccountRequest) { return this.setup.issue(id, req.user.id); }

  @Get(':id/setup-session/:sessionId')
  @Header('Cache-Control', 'no-store')
  status(@Param('id') id: string, @Param('sessionId') sessionId: string, @Req() req: AccountRequest) {
    return this.setup.sessionStatus(id, req.user.id, sessionId);
  }

  @Delete(':id/pairing')
  unpair(@Param('id') id: string, @Req() req: AccountRequest) { return this.setup.unpair(id, req.user.id, req.user.role); }
}

@Controller('api/device/setup')
@UseGuards(DeviceAuthGuard)
export class HardwareSetupController {
  constructor(private readonly setup: DeviceSetupService) {}

  @Post('complete')
  @HttpCode(200)
  complete(@Body() dto: CompleteSetupDto, @Req() req: { device: { id: string } }) {
    return this.setup.complete(req.device.id, dto.token);
  }
}
