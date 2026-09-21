import { AccountRequest } from '../auth/account-scope';
import { Controller, Get, Post, Put, Delete, Body, Param, Req, UseGuards } from '@nestjs/common';
import { MedicationsService } from './medications.service';
import { CreateMedicationDto } from './dto/create-medication.dto';
import { DeviceSyncMedicationDto } from './dto/device-sync.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DeviceAuthGuard } from '../device/device-auth.guard';

@Controller('api/medications')
export class MedicationsController {
  constructor(private readonly medicationsService: MedicationsService) {}

  /**
   * ESP32 สแกน RFID/Barcode ที่ซองยาแล้วส่งมาผูกกับเครื่อง
   * ถ้ายังไม่มียานี้ในระบบจะสร้างรายการร่างไว้ให้ผู้ใช้ไปกรอกรายละเอียดบนเว็บต่อ
   */
  @Post('device-sync')
  @UseGuards(DeviceAuthGuard)
  deviceSync(@Body() dto: DeviceSyncMedicationDto, @Req() req: { device?: { id: string } }) {
    return this.medicationsService.deviceSync(dto, req.device?.id);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  findAll(@Req() req: AccountRequest) {
    return this.medicationsService.findAll(req.user);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@Param('id') id: string, @Req() req: AccountRequest) {
    return this.medicationsService.findOne(id, req.user);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() dto: CreateMedicationDto, @Req() req: AccountRequest) {
    return this.medicationsService.create(dto, req.user);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  update(@Param('id') id: string, @Body() dto: CreateMedicationDto, @Req() req: AccountRequest) {
    return this.medicationsService.update(id, dto, req.user);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Param('id') id: string, @Req() req: AccountRequest) {
    return this.medicationsService.remove(id, req.user);
  }
}
