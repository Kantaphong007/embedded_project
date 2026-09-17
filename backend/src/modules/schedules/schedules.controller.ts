import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SchedulesService } from './schedules.service';
import { CreateScheduleDto } from './dto/create-schedule.dto';
import { UpdateScheduleDto } from './dto/update-schedule.dto';
import { QueryScheduleDto } from './dto/query-schedule.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('api/schedules')
export class SchedulesController {
  constructor(private readonly schedulesService: SchedulesService) {}

  /** ตารางการจ่ายยาทั้งหมด (รายการแบน) */
  @Get()
  findAll(@Query() query: QueryScheduleDto) {
    if (query.medication_id && Object.keys(query).length === 1) {
      return this.schedulesService.findByMedication(query.medication_id);
    }
    return this.schedulesService.findAll(query);
  }

  /** ตารางการจ่ายยารายสัปดาห์ (เวลา x วัน) สำหรับหน้าตารางการจ่ายยา */
  @Get('timetable')
  getTimetable(@Query() query: QueryScheduleDto) {
    return this.schedulesService.getTimetable(query);
  }

  /** แผนการจ่ายยาของวันนี้ พร้อมสถานะรายมื้อ */
  @Get('today')
  getToday(@Query() query: QueryScheduleDto) {
    return this.schedulesService.getDailyPlan(undefined, query);
  }

  /** แผนการจ่ายยาของวันที่ระบุ เช่น /api/schedules/day/2026-09-14 */
  @Get('day/:date')
  getDay(@Param('date') date: string, @Query() query: QueryScheduleDto) {
    return this.schedulesService.getDailyPlan(date, query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.schedulesService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateScheduleDto) {
    return this.schedulesService.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateScheduleDto) {
    return this.schedulesService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.schedulesService.remove(id);
  }
}
