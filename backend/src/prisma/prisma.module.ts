import { Global, Module } from '@nestjs/common';
import { PlatformSettingsService } from './platform-settings.service';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService, PlatformSettingsService],
  exports: [PrismaService, PlatformSettingsService],
})
export class PrismaModule {}
