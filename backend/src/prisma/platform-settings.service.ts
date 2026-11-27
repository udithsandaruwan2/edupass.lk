import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/** Single-row platform configuration (id `default`), created on first read. */
@Injectable()
export class PlatformSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  get() {
    return this.prisma.platformSettings.upsert({
      where: { id: 'default' },
      update: {},
      create: { id: 'default' },
    });
  }
}
