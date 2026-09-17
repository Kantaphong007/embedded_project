import { Controller, Get, Post, Put, Delete, Body, Param, Req, UseGuards } from '@nestjs/common';
import { MedicationsService } from './medications.service';
import { CreateMedicationDto } from './dto/create-medication.dto';
import { DeviceSyncMedicationDto } from './dto/device-sync.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ApiKeyGuard } from '../auth/api-key.guard';

@Controller('api/medications')
export class MedicationsController {
  constructor(private readonly medicationsService: MedicationsService) {}

  /**
   * ESP32 สแกน RFID/Barcode ที่ซองยาแล้วส่งมาผูกกับเครื่อง
   * ถ้ายังไม่มียานี้ในระบบจะสร้างรายการร่างไว้ให้ผู้ใช้ไปกรอกรายละเอียดบนเว็บต่อ
   */
  @Post('device-sync')
  @UseGuards(ApiKeyGuard)
  deviceSync(@Body() dto: DeviceSyncMedicationDto, @Req() req: { device?: { id: string } }) {
    return this.medicationsService.deviceSync(dto, req.device?.id);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  findAll() {
    return this.medicationsService.findAll();
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@Param('id') id: string) {
    return this.medicationsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() dto: CreateMedicationDto) {
    return this.medicationsService.create(dto);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  update(@Param('id') id: string, @Body() dto: CreateMedicationDto) {
    return this.medicationsService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Param('id') id: string) {
    return this.medicationsService.remove(id);
  }
}
