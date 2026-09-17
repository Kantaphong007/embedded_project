import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Device } from '@prisma/client';
import { DeviceService } from './device.service';
import { DeviceAuthGuard } from './device-auth.guard';
import { SyncDeviceDto } from './dto/sync-device.dto';
import { DeviceEventBatchDto } from './dto/device-event.dto';

/**
 * Endpoint กลุ่มเดียวที่ ESP32 เรียกใช้ ยืนยันตัวตนด้วย X-API-Key ของอุปกรณ์เท่านั้น
 * (ฝั่งเว็บใช้ JWT ผ่าน controller อื่น)
 */
@UseGuards(DeviceAuthGuard)
@Controller('api/device')
export class DeviceController {
  constructor(private readonly deviceService: DeviceService) {}

  /** นาฬิกาอย่างเดียว สำหรับตั้ง RTC ตอนบูตโดยไม่ต้องดึงตารางทั้งชุด */
  @Get('time')
  time(@Req() req: { device: Device }) {
    const now = new Date();
    const tz = req.device.timezone_offset ?? 420;
    return {
      ok: true,
      server_time: now.toISOString(),
      utc_epoch: Math.floor(now.getTime() / 1000),
      local_epoch: Math.floor(now.getTime() / 1000) + tz * 60,
      tz_offset_minutes: tz,
    };
  }

  /** ตารางยาของวันนี้ + เวลา + คำสั่งค้าง (ESP32 เรียกซ้ำทุก next_poll_sec) */
  @Get('sync')
  syncViaGet(@Req() req: { device: Device }, @Query() query: SyncDeviceDto) {
    return this.deviceService.sync(req.device, query);
  }

  /** เหมือน GET /sync แต่ส่ง telemetry มาใน body ได้ */
  @Post('sync')
  @HttpCode(200)
  syncViaPost(@Req() req: { device: Device }, @Body() dto: SyncDeviceDto) {
    return this.deviceService.sync(req.device, dto);
  }

  /** ผลการจ่ายยาเป็นชุด ส่งซ้ำได้เพราะกันซ้ำด้วย event_id */
  @Post('events')
  @HttpCode(200)
  events(@Req() req: { device: Device }, @Body() batch: DeviceEventBatchDto) {
    return this.deviceService.ingestEvents(req.device, batch);
  }
}
