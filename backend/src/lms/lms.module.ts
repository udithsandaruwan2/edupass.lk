import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { StaffRoleGuard } from '../common/guards/staff-role.guard';
import { InstituteLmsController } from './institute-lms.controller';
import { LmsCommunityService } from './lms-community.service';
import { LmsCourseService } from './lms-course.service';
import { LmsProgressService } from './lms-progress.service';
import { LmsStudentService } from './lms-student.service';
import { LmsService } from './lms.service';
import { StorageService } from './storage.service';
import { StudentLmsController } from './student-lms.controller';

@Module({
  imports: [BillingModule],
  controllers: [InstituteLmsController, StudentLmsController],
  providers: [
    LmsService,
    LmsStudentService,
    LmsCourseService,
    LmsCommunityService,
    LmsProgressService,
    StorageService,
    StaffRoleGuard,
  ],
  exports: [LmsService],
})
export class LmsModule {}
