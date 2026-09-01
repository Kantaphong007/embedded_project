import { Module } from '@nestjs/common';
import { IntakeLogsController } from './intake-logs.controller';
import { IntakeLogsService } from './intake-logs.service';

@Module({
  controllers: [IntakeLogsController],
  providers: [IntakeLogsService],
  exports: [IntakeLogsService],
})
export class IntakeLogsModule {}
