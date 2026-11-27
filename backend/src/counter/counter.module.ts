import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { CommerceModule } from '../commerce/commerce.module';
import { StaffRoleGuard } from '../common/guards/staff-role.guard';
import { TuitionModule } from '../tuition/tuition.module';
import { CounterController } from './counter.controller';
import { CounterService } from './counter.service';
import { StudentReceiptsController } from './student-receipts.controller';

@Module({
  imports: [TuitionModule, BillingModule, CommerceModule],
  controllers: [CounterController, StudentReceiptsController],
  providers: [CounterService, StaffRoleGuard],
  exports: [CounterService],
})
export class CounterModule {}
