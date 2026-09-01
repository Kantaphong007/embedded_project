import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateScheduleDto } from './dto/create-schedule.dto';

@Injectable()
export class SchedulesService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.schedule.findMany({
      include: { medication: true },
      orderBy: { scheduled_time: 'asc' },
    });
  }

  async findByMedication(medication_id: string) {
    return this.prisma.schedule.findMany({
      where: { medication_id },
      orderBy: { scheduled_time: 'asc' },
    });
  }

  async create(dto: CreateScheduleDto) {
    return this.prisma.schedule.create({
      data: {
        medication_id: dto.medication_id,
        scheduled_time: dto.scheduled_time,
        days_of_week: dto.days_of_week,
      },
    });
  }

  async update(id: string, dto: Partial<CreateScheduleDto>) {
    return this.prisma.schedule.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string) {
    return this.prisma.schedule.delete({ where: { id } });
  }
}
