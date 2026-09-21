import { AccountRequest } from '../auth/account-scope';
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { DevicesService } from './devices.service';
import { CreateDeviceDto } from './dto/create-device.dto';
import { DeviceService } from '../device/device.service';
import { CreateDispenseCommandDto } from '../device/dto/dispense-command.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DeviceOwnerGuard } from './device-owner.guard';

@UseGuards(JwtAuthGuard)
@Controller('api/devices')
export class DevicesController {
  constructor(
    private readonly devicesService: DevicesService,
    private readonly deviceService: DeviceService,
  ) {}

  @Get()
  findAll(@Req() req: { user: { id: string; role: string } }) {
    return this.devicesService.findAll(req.user.id, req.user.role);
  }

  @Get(':id')
  @UseGuards(DeviceOwnerGuard)
  findOne(@Param('id') id: string, @Req() req: AccountRequest) {
    return this.devicesService.findOne(id, req.user.id);
  }

  @Post()
  create(@Body() dto: CreateDeviceDto, @Req() req: { user: { id: string; role: string } }) {
    return this.devicesService.create(dto, req.user.id, req.user.role);
  }

  @Patch(':id/status')
  @UseGuards(DeviceOwnerGuard)
  updateStatus(@Param('id') id: string, @Body('status') status: string, @Req() req: AccountRequest) {
    return this.devicesService.updateStatus(id, status, req.user.id);
  }

  /**
   * สั่งจ่ายยาทันทีจากเว็บ
   * ESP32 อยู่หลัง NAT จึง push ตรงไม่ได้ ระบบจึงเก็บคำสั่งไว้ให้เครื่องมารับตอน sync รอบถัดไป
   */
  @Post(':id/dispense')
  @UseGuards(DeviceOwnerGuard)
  dispense(@Param('id') id: string, @Body() dto: CreateDispenseCommandDto, @Req() req: { user: { id: string } }) {
    return this.deviceService.queueCommand(id, dto, req.user.id);
  }

  /** ประวัติคำสั่งและสถานะว่าเครื่องรับไปทำหรือยัง */
  @Get(':id/commands')
  @UseGuards(DeviceOwnerGuard)
  commands(@Param('id') id: string, @Req() req: AccountRequest, @Query('limit') limit?: string) {
    const parsed = limit ? parseInt(limit, 10) : 20;
    return this.deviceService.listCommands(id, req.user.id, isNaN(parsed) ? 20 : Math.max(1, Math.min(parsed, 100)));
  }
}
