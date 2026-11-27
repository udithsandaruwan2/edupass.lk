import { Global, Module } from '@nestjs/common';
import { LmsAccessService } from './lms-access.service';

/** Batch-level role resolution shared by LMS, institute and billing modules. */
@Global()
@Module({
  providers: [LmsAccessService],
  exports: [LmsAccessService],
})
export class AccessModule {}
