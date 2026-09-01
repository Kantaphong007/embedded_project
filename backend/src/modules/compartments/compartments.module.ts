import { Module } from '@nestjs/common';
import { CompartmentsController } from './compartments.controller';
import { CompartmentsService } from './compartments.service';

@Module({
  controllers: [CompartmentsController],
  providers: [CompartmentsService],
  exports: [CompartmentsService],
})
export class CompartmentsModule {}
