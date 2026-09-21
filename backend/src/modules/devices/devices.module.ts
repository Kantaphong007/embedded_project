import { AdminGuard } from '../auth/admin.guard';
import { AdminDevicesController } from './admin-devices.controller';
import { DeviceOwnerGuard } from './device-owner.guard';
import { Module } from '@nestjs/common';
import { DevicesController } from './devices.controller';
import { DevicesService } from './devices.service';
import { DeviceModule } from '../device/device.module';

@Module({
  imports: [DeviceModule],
  controllers: [DevicesController, AdminDevicesController],
  providers: [DeviceOwnerGuard, AdminGuard, DevicesService],
  exports: [DevicesService],
})
export class DevicesModule {}
