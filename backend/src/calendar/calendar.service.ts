import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import {
  SeminarStatus,
  TicketLifecycle,
} from '@prisma/client';
import { LmsAccessService } from '../common/lms-access.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCalendarEventDto,
  UpdateCalendarEventDto,
} from './dto/calendar.dto';

export type CalendarSource =
  | 'PERSONAL'
  | 'TICKET'
  | 'SEMINAR'
  | 'CLASS_SESSION'
  | 'ASSIGNMENT_DUE';

export type CalendarFeedItem = {
  id: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  color: string | null;
  source: CalendarSource;
  sourceId: string;
  href: string | null;
  readOnly: boolean;
};

@Injectable()
export class CalendarService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: LmsAccessService,
  ) {}

  async listEvents(userId: string, from: Date, to: Date): Promise<CalendarFeedItem[]> {
    const [personal, system] = await Promise.all([
      this.listPersonal(userId, from, to),
      this.listSystem(userId, from, to),
    ]);
    return [...personal, ...system].sort(
      (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
    );
  }

  async createEvent(userId: string, dto: CreateCalendarEventDto) {
    const row = await this.prisma.calendarEvent.create({
      data: {
        userId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        startsAt: new Date(dto.startsAt),
        endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
        allDay: dto.allDay ?? false,
        color: dto.color ?? null,
      },
    });
    return this.mapPersonal(row);
  }

  async updateEvent(userId: string, id: string, dto: UpdateCalendarEventDto) {
    const existing = await this.prisma.calendarEvent.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Event not found');
    if (existing.userId !== userId) throw new ForbiddenException('Not your event');

    const row = await this.prisma.calendarEvent.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.startsAt !== undefined ? { startsAt: new Date(dto.startsAt) } : {}),
        ...(dto.endsAt !== undefined
          ? { endsAt: dto.endsAt ? new Date(dto.endsAt) : null }
          : {}),
        ...(dto.allDay !== undefined ? { allDay: dto.allDay } : {}),
        ...(dto.color !== undefined ? { color: dto.color || null } : {}),
      },
    });
    return this.mapPersonal(row);
  }

  async deleteEvent(userId: string, id: string) {
    const existing = await this.prisma.calendarEvent.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Event not found');
    if (existing.userId !== userId) throw new ForbiddenException('Not your event');
    await this.prisma.calendarEvent.delete({ where: { id } });
    return { ok: true };
  }

  async getOrCreateFeedToken(userId: string) {
    const existing = await this.prisma.calendarFeedToken.findUnique({
      where: { userId },
    });
    if (existing) {
      return { token: existing.token, createdAt: existing.createdAt.toISOString() };
    }
    const token = randomBytes(24).toString('hex');
    const row = await this.prisma.calendarFeedToken.create({
      data: { userId, token },
    });
    return { token: row.token, createdAt: row.createdAt.toISOString() };
  }

  async rotateFeedToken(userId: string) {
    const token = randomBytes(24).toString('hex');
    const row = await this.prisma.calendarFeedToken.upsert({
      where: { userId },
      create: { userId, token },
      update: { token },
    });
    return { token: row.token, createdAt: row.createdAt.toISOString() };
  }

  async buildIcsForToken(token: string): Promise<string> {
    const feed = await this.prisma.calendarFeedToken.findUnique({
      where: { token },
    });
    if (!feed) throw new NotFoundException('Calendar feed not found');

    const from = new Date();
    from.setMonth(from.getMonth() - 1);
    const to = new Date();
    to.setMonth(to.getMonth() + 6);

    const events = await this.listEvents(feed.userId, from, to);
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//EduPass//Calendar//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:EduPass',
    ];
    for (const ev of events) {
      lines.push(...this.toVevent(ev));
    }
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }

  private async listPersonal(userId: string, from: Date, to: Date) {
    const rows = await this.prisma.calendarEvent.findMany({
      where: {
        userId,
        startsAt: { gte: from, lte: to },
      },
      orderBy: { startsAt: 'asc' },
    });
    return rows.map((r) => this.mapPersonal(r));
  }

  private async listSystem(userId: string, from: Date, to: Date): Promise<CalendarFeedItem[]> {
    const items: CalendarFeedItem[] = [];

    const tickets = await this.prisma.ticket.findMany({
      where: {
        studentUserId: userId,
        status: { in: [TicketLifecycle.VALID, TicketLifecycle.CHECKED_IN] },
        seminar: { startsAt: { gte: from, lte: to } },
      },
      include: { seminar: true },
    });
    for (const t of tickets) {
      items.push({
        id: `ticket:${t.id}`,
        title: t.seminar.title,
        description: `Ticket ${t.code}`,
        startsAt: t.seminar.startsAt.toISOString(),
        endsAt: null,
        allDay: false,
        color: '#3987e5',
        source: 'TICKET',
        sourceId: t.id,
        href: `/student/tickets/${t.id}`,
        readOnly: true,
      });
    }

    const enrollments = await this.prisma.instituteEnrollment.findMany({
      where: {
        studentUserId: userId,
        status: 'active',
        batch: { archivedAt: null },
      },
      select: { batchId: true },
    });
    const batchIds = enrollments
      .map((e) => e.batchId)
      .filter((id): id is string => Boolean(id));
    if (batchIds.length) {
      const sessions = await this.prisma.classSession.findMany({
        where: {
          batchId: { in: batchIds },
          startsAt: { gte: from, lte: to },
        },
      });
      for (const s of sessions) {
        items.push({
          id: `session:${s.id}`,
          title: s.title,
          description: s.notes,
          startsAt: s.startsAt.toISOString(),
          endsAt: s.endsAt?.toISOString() ?? null,
          allDay: false,
          color: '#199e70',
          source: 'CLASS_SESSION',
          sourceId: s.id,
          href: `/student/learning/${s.batchId}`,
          readOnly: true,
        });
      }

      const due = await this.prisma.assignment.findMany({
        where: {
          dueAt: { gte: from, lte: to },
          module: { batchId: { in: batchIds }, published: true },
          submissions: { none: { studentUserId: userId } },
        },
        include: { module: { select: { batchId: true } } },
      });
      for (const a of due) {
        items.push({
          id: `assignment:${a.id}`,
          title: `Due: ${a.title}`,
          description: null,
          startsAt: a.dueAt!.toISOString(),
          endsAt: null,
          allDay: false,
          color: '#c98500',
          source: 'ASSIGNMENT_DUE',
          sourceId: a.id,
          href: `/student/learning/${a.module.batchId}`,
          readOnly: true,
        });
      }
    }

    const memberships = await this.prisma.staffMembership.findMany({
      where: { userId },
      select: { organisationId: true, role: true },
    });
    if (memberships.length) {
      const orgIds = memberships.map((m) => m.organisationId);
      const seminars = await this.prisma.seminar.findMany({
        where: {
          organisationId: { in: orgIds },
          startsAt: { gte: from, lte: to },
          status: {
            in: [
              SeminarStatus.PUBLISHED,
              SeminarStatus.DRAFT,
              SeminarStatus.CANCELLED,
            ],
          },
        },
      });
      for (const s of seminars) {
        items.push({
          id: `seminar:${s.id}`,
          title: s.title,
          description: s.status === SeminarStatus.DRAFT ? 'Draft seminar' : null,
          startsAt: s.startsAt.toISOString(),
          endsAt: null,
          allDay: false,
          color: '#d95926',
          source: 'SEMINAR',
          sourceId: s.id,
          href: `/organiser/seminars/${s.id}/edit`,
          readOnly: true,
        });
      }

      const teaching = memberships.filter(
        (m) => m.role === 'TEACHER' || m.role === 'MODERATOR',
      ).length;
      const base = teaching === memberships.length ? '/lecturer' : '/organiser';
      for (const m of memberships) {
        const scope = await this.access.accessibleBatchIds(
          { userId, email: '', isPlatformAdmin: false },
          m.organisationId,
        );
        const staffSessions = await this.prisma.classSession.findMany({
          where: {
            organisationId: m.organisationId,
            ...(scope ? { batchId: { in: scope } } : {}),
            startsAt: { gte: from, lte: to },
          },
        });
        for (const s of staffSessions) {
          // Avoid duplicating sessions already added as student enrollment
          if (items.some((i) => i.id === `session:${s.id}`)) continue;
          items.push({
            id: `session:${s.id}`,
            title: s.title,
            description: s.notes,
            startsAt: s.startsAt.toISOString(),
            endsAt: s.endsAt?.toISOString() ?? null,
            allDay: false,
            color: '#199e70',
            source: 'CLASS_SESSION',
            sourceId: s.id,
            href: `${base}/classes/${s.batchId}`,
            readOnly: true,
          });
        }
      }
    }

    return items;
  }

  private mapPersonal(row: {
    id: string;
    title: string;
    description: string | null;
    startsAt: Date;
    endsAt: Date | null;
    allDay: boolean;
    color: string | null;
  }): CalendarFeedItem {
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt?.toISOString() ?? null,
      allDay: row.allDay,
      color: row.color ?? '#FF7518',
      source: 'PERSONAL',
      sourceId: row.id,
      href: null,
      readOnly: false,
    };
  }

  private toVevent(ev: CalendarFeedItem): string[] {
    const uid = `${ev.id}@edupass.lk`;
    const stamp = this.icsDate(new Date());
    const start = this.icsDate(new Date(ev.startsAt), ev.allDay);
    const end = ev.endsAt
      ? this.icsDate(new Date(ev.endsAt), ev.allDay)
      : this.icsDate(
          new Date(new Date(ev.startsAt).getTime() + 60 * 60 * 1000),
          ev.allDay,
        );
    const desc = (ev.description ?? '').replace(/\n/g, '\\n').replace(/,/g, '\\,');
    const summary = ev.title.replace(/,/g, '\\,');
    return [
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      ev.allDay ? `DTSTART;VALUE=DATE:${start}` : `DTSTART:${start}`,
      ev.allDay ? `DTEND;VALUE=DATE:${end}` : `DTEND:${end}`,
      `SUMMARY:${summary}`,
      desc ? `DESCRIPTION:${desc}` : 'DESCRIPTION:',
      `CATEGORIES:${ev.source}`,
      'END:VEVENT',
    ];
  }

  private icsDate(d: Date, allDay = false): string {
    if (allDay) {
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      return `${y}${m}${day}`;
    }
    return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  }
}
