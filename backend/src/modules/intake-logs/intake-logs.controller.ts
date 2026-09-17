import { Body, Controller, Get, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { IntakeLogsService } from './intake-logs.service';
import { CreateIntakeLogDto } from './dto/create-intake-log.dto';
import { UpdateIntakeLogDto } from './dto/update-intake-log.dto';
import { ApiKeyGuard } from '../auth/api-key.guard';

@Controller('api/intake-logs')
export class IntakeLogsController {
  constructor(private readonly intakeLogsService: IntakeLogsService) {}

  /**
   * ช่องทางเดิมสำหรับ ESP32 และตัวจำลองบนเว็บ
   * firmware ปัจจุบันใช้ POST /api/device/events แทน เพราะกันบันทึกซ้ำได้ด้วย event_id
   */
  @Post()
  @UseGuards(ApiKeyGuard)
  create(@Body() dto: CreateIntakeLogDto, @Req() req: { device?: { id: string } }) {
    return this.intakeLogsService.create(dto, req.device?.id);
  }

  // Frontend Calendar & History Endpoint: GET /api/intake-logs (with optional date filters)
  @Get()
  findAll(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('medicationId') medicationId?: string,
  ) {
    return this.intakeLogsService.findAll(startDate, endDate, medicationId);
  }

  @Get('today-summary')
  getTodaySummary() {
    return this.intakeLogsService.getSummaryToday();
  }

  /** แก้สถานะย้อนหลังจากหน้าเว็บ เช่น ผู้ดูแลยืนยันว่าทานแล้ว */
  @Put(':id')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateIntakeLogDto) {
    return this.intakeLogsService.updateStatus(id, dto.status);
  }
}
