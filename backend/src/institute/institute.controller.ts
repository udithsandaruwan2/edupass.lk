import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { EntitlementCode, StaffRole } from '@prisma/client';
import {
  RequireStaffRoles,
  StaffRoleGuard,
} from '../common/guards/staff-role.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import {
  EntitlementGuard,
  RequireEntitlement,
} from '../common/guards/entitlement.guard';
import { OrgScopeGuard } from '../common/guards/org-scope.guard';
import {
  CreateSessionDto,
  InviteStaffDto,
  MarkAttendanceDto,
  UpdateInstituteSettingsDto,
  UpdateSessionDto,
} from './dto/institute.dto';
import { InstituteService } from './institute.service';

@Controller('institute')
@UseGuards(JwtAuthGuard, OrgScopeGuard, EntitlementGuard)
@RequireEntitlement(EntitlementCode.INSTITUTE)
export class InstituteController {
  constructor(private readonly institute: InstituteService) {}

  @Get('settings')
  getSettings(@Query('organisationId') organisationId: string) {
    return this.institute.getSettings(organisationId);
  }

  @Patch('settings')
  @UseGuards(StaffRoleGuard)
  @RequireStaffRoles(StaffRole.OWNER, StaffRole.ADMIN)
  updateSettings(@Body() dto: UpdateInstituteSettingsDto) {
    return this.institute.updateSettings(dto);
  }

  @Get('staff')
  listStaff(@Query('organisationId') organisationId: string) {
    return this.institute.listStaff(organisationId);
  }

  @Post('staff')
  @UseGuards(StaffRoleGuard)
  @RequireStaffRoles(StaffRole.OWNER, StaffRole.ADMIN)
  inviteStaff(@Body() dto: InviteStaffDto) {
    return this.institute.inviteStaff(dto);
  }

  @Get('enrollments')
  listEnrollments(
    @CurrentUser() user: AuthUser,
    @Query('organisationId') organisationId: string,
    @Query('batchId') batchId?: string,
  ) {
    return this.institute.listEnrollments(user, organisationId, batchId);
  }

  @Get('sessions')
  listSessions(
    @CurrentUser() user: AuthUser,
    @Query('organisationId') organisationId: string,
    @Query('batchId') batchId?: string,
  ) {
    return this.institute.listSessions(user, organisationId, batchId);
  }

  @Post('sessions')
  createSession(@CurrentUser() user: AuthUser, @Body() dto: CreateSessionDto) {
    return this.institute.createSession(user, dto);
  }

  @Patch('sessions/:id')
  updateSession(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateSessionDto,
  ) {
    return this.institute.updateSession(user, id, dto);
  }

  @Delete('sessions/:id')
  deleteSession(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.institute.deleteSession(user, organisationId, id);
  }

  @Get('sessions/:id/attendance')
  getAttendance(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.institute.getSessionAttendance(user, id, organisationId);
  }

  @Post('sessions/:id/attendance')
  markAttendance(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: MarkAttendanceDto,
  ) {
    return this.institute.markAttendance(id, user, dto);
  }
}
