import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DevicesService } from './devices.service';
import { CreateDeviceDto } from './dto/create-device.dto';
import { DeviceService } from '../device/device.service';
import { CreateDispenseCommandDto } from '../device/dto/dispense-command.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('api/devices')
export class DevicesController {
  constructor(
    private readonly devicesService: DevicesService,
    private readonly deviceService: DeviceService,
  ) {}

  @Get()
  findAll() {
    return this.devicesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.devicesService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateDeviceDto) {
    return this.devicesService.create(dto);
  }

  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body('status') status: string) {
    return this.devicesService.updateStatus(id, status);
  }

  /**
   * สั่งจ่ายยาทันทีจากเว็บ
   * ESP32 อยู่หลัง NAT จึง push ตรงไม่ได้ ระบบจึงเก็บคำสั่งไว้ให้เครื่องมารับตอน sync รอบถัดไป
   */
  @Post(':id/dispense')
  dispense(@Param('id') id: string, @Body() dto: CreateDispenseCommandDto) {
    return this.deviceService.queueCommand(id, dto);
  }

  /** ประวัติคำสั่งและสถานะว่าเครื่องรับไปทำหรือยัง */
  @Get(':id/commands')
  commands(@Param('id') id: string, @Query('limit') limit?: string) {
    const parsed = limit ? parseInt(limit, 10) : 20;
    return this.deviceService.listCommands(id, isNaN(parsed) ? 20 : Math.min(parsed, 100));
  }
}
