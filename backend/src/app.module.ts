import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { DevicesModule } from './modules/devices/devices.module';
import { MedicationsModule } from './modules/medications/medications.module';
import { SchedulesModule } from './modules/schedules/schedules.module';
import { IntakeLogsModule } from './modules/intake-logs/intake-logs.module';
import { CompartmentsModule } from './modules/compartments/compartments.module';
import { DeviceModule } from './modules/device/device.module';
import { HealthModule } from './modules/health/health.module';
import { DeviceSetupModule } from './modules/device-setup/device-setup.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    DevicesModule,
    MedicationsModule,
    SchedulesModule,
    IntakeLogsModule,
    CompartmentsModule,
    DeviceModule,
    HealthModule,
    DeviceSetupModule,
  ],
})
export class AppModule {}
