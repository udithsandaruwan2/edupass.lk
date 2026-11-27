import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { EntitlementCode, StaffRole } from '@prisma/client';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import {
  RequireStaffRoles,
  StaffRoleGuard,
} from '../common/guards/staff-role.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  EntitlementGuard,
  RequireEntitlement,
} from '../common/guards/entitlement.guard';
import { OrgScopeGuard } from '../common/guards/org-scope.guard';
import {
  CreateBatchDto,
  CreateEnrollmentDto,
  PlatformSlipDto,
  UpgradeDto,
} from './dto/billing.dto';
import { InstituteBillingService } from './institute-billing.service';

@Controller('institute')
@UseGuards(JwtAuthGuard, OrgScopeGuard, EntitlementGuard)
@RequireEntitlement(EntitlementCode.INSTITUTE)
export class InstituteBillingController {
  constructor(private readonly billing: InstituteBillingService) {}

  @Get('billing/usage')
  usage(@Query('organisationId') organisationId: string) {
    return this.billing.getUsage(organisationId);
  }

  @Get('billing/subscription')
  subscription(@Query('organisationId') organisationId: string) {
    return this.billing.getSubscription(organisationId);
  }

  @Post('billing/upgrade')
  upgrade(@Body() dto: UpgradeDto) {
    return this.billing.upgrade(dto);
  }

  @Post('billing/slips')
  uploadSlip(@Body() dto: PlatformSlipDto) {
    return this.billing.uploadPlatformSlip(dto);
  }

  @Get('batches')
  listBatches(
    @CurrentUser() user: AuthUser,
    @Query('organisationId') organisationId: string,
  ) {
    return this.billing.listBatches(user, organisationId);
  }

  @Post('batches')
  @UseGuards(StaffRoleGuard)
  @RequireStaffRoles(StaffRole.OWNER, StaffRole.ADMIN, StaffRole.TEACHER)
  createBatch(@CurrentUser() user: AuthUser, @Body() dto: CreateBatchDto) {
    return this.billing.createBatch(user, dto);
  }

  @Post('enrollments')
  @UseGuards(StaffRoleGuard)
  @RequireStaffRoles(StaffRole.OWNER, StaffRole.ADMIN)
  createEnrollment(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateEnrollmentDto,
  ) {
    return this.billing.createEnrollment(user, dto);
  }
}
