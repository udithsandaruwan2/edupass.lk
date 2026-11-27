import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Query,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { StaffRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { OrgScopeGuard } from '../common/guards/org-scope.guard';
import {
  RequireStaffRoles,
  StaffRoleGuard,
} from '../common/guards/staff-role.guard';
import { CounterService } from './counter.service';
import {
  CreateCounterSaleDto,
  CreateCounterStudentDto,
  EnrolCounterStudentDto,
  VoidCounterSaleDto,
} from './dto/counter.dto';

const COUNTER_ROLES = [
  StaffRole.CASHIER,
  StaffRole.OWNER,
  StaffRole.ADMIN,
] as const;

@Controller('counter')
@UseGuards(JwtAuthGuard, OrgScopeGuard, StaffRoleGuard)
@RequireStaffRoles(...COUNTER_ROLES)
export class CounterController {
  constructor(private readonly counter: CounterService) {}

  @Get('students')
  searchStudents(
    @Query('organisationId') organisationId: string,
    @Query('q') q = '',
  ) {
    return this.counter.searchStudents(organisationId, q);
  }

  @Post('students')
  createStudent(@Body() dto: CreateCounterStudentDto) {
    return this.counter.createOrLinkStudent(dto);
  }

  @Post('students/:userId/enrolments')
  enrol(
    @Param('userId') userId: string,
    @Body() dto: EnrolCounterStudentDto,
  ) {
    return this.counter.enrolStudent(userId, dto);
  }

  @Get('catalog')
  async catalog(@Query('organisationId') organisationId: string) {
    const [feePlans, batches, seminars] = await Promise.all([
      this.counter.listFeePlans(organisationId),
      this.counter.listBatches(organisationId),
      this.counter.listPublishedSeminars(organisationId),
    ]);
    return { feePlans, batches, seminars };
  }

  @Get('reports/daily')
  @RequireStaffRoles(StaffRole.OWNER, StaffRole.ADMIN, StaffRole.CASHIER)
  dailyReport(
    @Query('organisationId') organisationId: string,
    @Query('day') day?: string,
  ) {
    return this.counter.dailyReport(organisationId, day);
  }

  @Get('audit')
  @RequireStaffRoles(StaffRole.OWNER, StaffRole.ADMIN)
  listAudit(
    @Query('organisationId') organisationId: string,
    @Query('limit') limit?: string,
  ) {
    return this.counter.listAudit(organisationId, Number(limit) || 50);
  }

  @Post('sales')
  createSale(@CurrentUser() user: AuthUser, @Body() dto: CreateCounterSaleDto) {
    return this.counter.createSale(user, dto);
  }

  @Get('sales')
  listSales(
    @CurrentUser() user: AuthUser,
    @Query('organisationId') organisationId: string,
    @Query('mine') mine?: string,
  ) {
    // Cashier Activity defaults to own sales via mine=1; owners omit for org-wide.
    const ownOnly = mine === '1' || mine === 'true';
    return this.counter.listSales(organisationId, {
      cashierUserId: ownOnly ? user.userId : undefined,
      limit: 50,
    });
  }

  @Get('sales/:id')
  getSale(
    @Query('organisationId') organisationId: string,
    @Param('id') id: string,
  ) {
    return this.counter.getSale(organisationId, id);
  }

  @Get('sales/:id/receipt.pdf')
  @Header('Content-Type', 'application/pdf')
  async receiptPdf(
    @Query('organisationId') organisationId: string,
    @Param('id') id: string,
  ) {
    const { filename, buffer } = await this.counter.receiptPdfForOrg(
      organisationId,
      id,
    );
    return new StreamableFile(buffer, {
      type: 'application/pdf',
      disposition: `attachment; filename="${filename}"`,
    });
  }

  @Post('sales/:id/void')
  @RequireStaffRoles(StaffRole.OWNER, StaffRole.ADMIN)
  voidSale(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: VoidCounterSaleDto,
  ) {
    return this.counter.voidSale(user, id, dto);
  }
}
