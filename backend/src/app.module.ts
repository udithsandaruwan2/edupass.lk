import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AccessModule } from './common/access.module';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { OrganisationsModule } from './organisations/organisations.module';
import { SeminarsModule } from './seminars/seminars.module';
import { CommerceModule } from './commerce/commerce.module';
import { CheckInModule } from './check-in/check-in.module';
import { BillingModule } from './billing/billing.module';
import { InstituteModule } from './institute/institute.module';
import { TuitionModule } from './tuition/tuition.module';
import { MailModule } from './mail/mail.module';
import { NotifyModule } from './notify/notify.module';
import { LecturersModule } from './lecturers/lecturers.module';
import { CmsModule } from './cms/cms.module';
import { LmsModule } from './lms/lms.module';
import { CalendarModule } from './calendar/calendar.module';
import { CounterModule } from './counter/counter.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AccessModule,
    MailModule,
    NotifyModule,
    AuthModule,
    OrganisationsModule,
    SeminarsModule,
    CommerceModule,
    CheckInModule,
    BillingModule,
    InstituteModule,
    TuitionModule,
    LecturersModule,
    CmsModule,
    LmsModule,
    CalendarModule,
    CounterModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
