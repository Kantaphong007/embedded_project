import { DeviceOwnerGuard } from './device-owner.guard';
import { Module } from '@nestjs/common';
import { DevicesController } from './devices.controller';
import { DevicesService } from './devices.service';
import { DeviceModule } from '../device/device.module';

@Module({
  imports: [DeviceModule],
  controllers: [DevicesController],
  providers: [DeviceOwnerGuard, DevicesService],
  exports: [DevicesService],
})
export class DevicesModule {}
