import { Module } from '@nestjs/common';
import { DeviceController } from './device.controller';
import { DeviceService } from './device.service';
import { DeviceAuthGuard } from './device-auth.guard';

@Module({
  controllers: [DeviceController],
  providers: [DeviceService, DeviceAuthGuard],
  exports: [DeviceService],
})
export class DeviceModule {}
