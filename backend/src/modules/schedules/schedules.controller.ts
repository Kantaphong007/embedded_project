import { AccountRequest } from '../auth/account-scope';
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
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
  findAll(@Query() query: QueryScheduleDto, @Req() req: AccountRequest) {
    if (query.medication_id && Object.keys(query).length === 1) {
      return this.schedulesService.findByMedication(query.medication_id, req.user);
    }
    return this.schedulesService.findAll(query, req.user);
  }

  /** ตารางการจ่ายยารายสัปดาห์ (เวลา x วัน) สำหรับหน้าตารางการจ่ายยา */
  @Get('timetable')
  getTimetable(@Query() query: QueryScheduleDto, @Req() req: AccountRequest) {
    return this.schedulesService.getTimetable(query, req.user);
  }

  /** แผนการจ่ายยาของวันนี้ พร้อมสถานะรายมื้อ */
  @Get('today')
  getToday(@Query() query: QueryScheduleDto, @Req() req: AccountRequest) {
    return this.schedulesService.getDailyPlan(undefined, query, req.user);
  }

  /** แผนการจ่ายยาของวันที่ระบุ เช่น /api/schedules/day/2026-09-14 */
  @Get('day/:date')
  getDay(@Param('date') date: string, @Query() query: QueryScheduleDto, @Req() req: AccountRequest) {
    return this.schedulesService.getDailyPlan(date, query, req.user);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: AccountRequest) {
    return this.schedulesService.findOne(id, req.user);
  }

  @Post()
  create(@Body() dto: CreateScheduleDto, @Req() req: AccountRequest) {
    return this.schedulesService.create(dto, req.user);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateScheduleDto, @Req() req: AccountRequest) {
    return this.schedulesService.update(id, dto, req.user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: AccountRequest) {
    return this.schedulesService.remove(id, req.user);
  }
}
