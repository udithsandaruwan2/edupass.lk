import { Injectable } from '@nestjs/common';
import { PlatformSettingsService } from '../prisma/platform-settings.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CmsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: PlatformSettingsService,
  ) {}

  async publicSettings() {
    const s = await this.settings.get();
    return {
      platformName: s.platformName,
      supportEmail: s.supportEmail,
      maxTicketsPerOrder: s.maxTicketsPerOrder,
      maintenanceMode: s.maintenanceMode,
    };
  }

  listBanners() {
    return this.prisma.banner
      .findMany({
        where: { active: true },
        orderBy: { sortOrder: 'asc' },
        select: {
          id: true,
          title: true,
          body: true,
          imageUrl: true,
          href: true,
          sortOrder: true,
          createdAt: true,
        },
      })
      .then((rows) =>
        rows.map((b) => ({
          ...b,
          createdAt: b.createdAt.toISOString(),
        })),
      );
  }

  listFaqs() {
    return this.prisma.faq
      .findMany({
        where: { active: true },
        orderBy: { sortOrder: 'asc' },
        select: {
          id: true,
          question: true,
          answer: true,
          category: true,
          sortOrder: true,
          createdAt: true,
        },
      })
      .then((rows) =>
        rows.map((f) => ({
          ...f,
          createdAt: f.createdAt.toISOString(),
        })),
      );
  }
}
