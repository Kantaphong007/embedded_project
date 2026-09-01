import { Controller, Get, Post, Body, Query } from '@nestjs/common';
import { IntakeLogsService } from './intake-logs.service';
import { CreateIntakeLogDto } from './dto/create-intake-log.dto';

@Controller('api/intake-logs')
export class IntakeLogsController {
  constructor(private readonly intakeLogsService: IntakeLogsService) {}

  // 1. ESP32 Payload Ingestion Endpoint: POST /api/intake-logs
  @Post()
  create(@Body() dto: CreateIntakeLogDto) {
    return this.intakeLogsService.create(dto);
  }

  // 2. Frontend Calendar & History Endpoint: GET /api/intake-logs (with optional date filters)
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
}
