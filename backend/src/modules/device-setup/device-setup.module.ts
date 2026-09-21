import { Module } from '@nestjs/common';
import { DeviceSetupController, HardwareSetupController } from './device-setup.controller';
import { DeviceSetupService } from './device-setup.service';
import { DeviceAuthGuard } from '../device/device-auth.guard';

@Module({ controllers: [DeviceSetupController, HardwareSetupController], providers: [DeviceSetupService, DeviceAuthGuard] })
export class DeviceSetupModule {}
