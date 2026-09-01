import { Controller, Get, Put, Param, Body, UseGuards, ParseIntPipe } from '@nestjs/common';
import { CompartmentsService } from './compartments.service';
import { UpdateCompartmentDto } from './dto/update-compartment.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('devices')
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
}
