import { Controller, Get, Put, Param, Body, UseGuards, ParseIntPipe } from '@nestjs/common';
import { CompartmentsService } from './compartments.service';
import { UpdateCompartmentDto } from './dto/update-compartment.dto';
import { ToggleCompartmentDto } from './dto/toggle-compartment.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

// prefix ต้องเป็น api/devices ให้ตรงกับ baseURL ของ frontend (http://localhost:3000/api)
@Controller('api/devices')
@UseGuards(JwtAuthGuard)
export class CompartmentsController {
  constructor(private readonly compartmentsService: CompartmentsService) {}

  @Get(':deviceId/compartments')
  async getCompartments(@Param('deviceId') deviceId: string) {
    return this.compartmentsService.findByDevice(deviceId);
  }

  @Put(':deviceId/compartments/:slotNumber')
  async updateCompartment(
    @Param('deviceId') deviceId: string,
    @Param('slotNumber', ParseIntPipe) slotNumber: number,
    @Body() dto: UpdateCompartmentDto,
  ) {
    return this.compartmentsService.updateSlot(deviceId, slotNumber, dto.medication_id || null);
  }

  /** ปิด/เปิดช่องชั่วคราวโดยไม่ต้องเอายาออก ช่องที่ปิดอยู่ ESP32 จะไม่ปลุกและไม่จ่าย */
  @Put(':deviceId/compartments/:slotNumber/toggle')
  async toggleCompartment(
    @Param('deviceId') deviceId: string,
    @Param('slotNumber', ParseIntPipe) slotNumber: number,
    @Body() dto: ToggleCompartmentDto,
  ) {
    return this.compartmentsService.toggleActive(deviceId, slotNumber, dto.is_active);
  }
}
