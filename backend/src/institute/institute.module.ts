import { Module } from '@nestjs/common';
import { EntitlementGuard } from '../common/guards/entitlement.guard';
import { StaffRoleGuard } from '../common/guards/staff-role.guard';
import { InstituteController } from './institute.controller';
import { InstituteService } from './institute.service';

@Module({
  controllers: [InstituteController],
  providers: [InstituteService, EntitlementGuard, StaffRoleGuard],
  exports: [InstituteService],
})
export class InstituteModule {}
