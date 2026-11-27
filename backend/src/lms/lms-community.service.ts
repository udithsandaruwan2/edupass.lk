import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StaffRole } from '@prisma/client';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateAnnouncementDto,
  CreatePostDto,
  CreateThreadDto,
  ModeratePostDto,
  ModerateThreadDto,
  UpdateAnnouncementDto,
} from './dto/lms.dto';
import { LmsAccessService } from '../common/lms-access.service';

type Viewer =
  | { kind: 'student'; userId: string }
  | { kind: 'staff'; user: AuthUser; organisationId: string };

/** Batch announcements and discussion threads, shared by student and staff controllers. */
@Injectable()
export class LmsCommunityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: LmsAccessService,
  ) {}

  // ---------- Announcements (staff) ----------

  async listAnnouncements(
    user: AuthUser,
    organisationId: string,
    batchId: string,
  ) {
    await this.access.assertBatch(user, organisationId, batchId, 'view');
    return this.announcementRows(batchId);
  }

  async createAnnouncement(
    user: AuthUser,
    batchId: string,
    dto: CreateAnnouncementDto,
  ) {
    await this.access.assertBatch(
      user,
      dto.organisationId,
      batchId,
      'moderate',
    );
    const row = await this.prisma.batchAnnouncement.create({
      data: {
        organisationId: dto.organisationId,
        batchId,
        authorUserId: user.userId,
        title: dto.title,
        body: dto.body,
        pinned: dto.pinned ?? false,
      },
    });
    return (await this.announcementRows(batchId, row.id))[0];
  }

  async updateAnnouncement(
    user: AuthUser,
    id: string,
    dto: UpdateAnnouncementDto,
  ) {
    const row = await this.requireAnnouncement(id, dto.organisationId);
    await this.access.assertBatch(
      user,
      dto.organisationId,
      row.batchId,
      'moderate',
    );
    await this.prisma.batchAnnouncement.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.body !== undefined ? { body: dto.body } : {}),
        ...(dto.pinned !== undefined ? { pinned: dto.pinned } : {}),
      },
    });
    return (await this.announcementRows(row.batchId, id))[0];
  }

  async deleteAnnouncement(user: AuthUser, organisationId: string, id: string) {
    const row = await this.requireAnnouncement(id, organisationId);
    await this.access.assertBatch(
      user,
      organisationId,
      row.batchId,
      'moderate',
    );
    await this.prisma.batchAnnouncement.delete({ where: { id } });
    return { ok: true };
  }

  private async requireAnnouncement(id: string, organisationId: string) {
    const row = await this.prisma.batchAnnouncement.findUnique({
      where: { id },
    });
    if (!row || row.organisationId !== organisationId) {
      throw new NotFoundException('Announcement not found');
    }
    return row;
  }

  private async announcementRows(batchId: string, onlyId?: string) {
    const rows = await this.prisma.batchAnnouncement.findMany({
      where: { batchId, ...(onlyId ? { id: onlyId } : {}) },
      orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
    });
    const names = await this.names(rows.map((r) => r.authorUserId));
    return rows.map((a) => ({
      id: a.id,
      title: a.title,
      body: a.body,
      pinned: a.pinned,
      authorName: names.get(a.authorUserId) ?? 'Staff',
      createdAt: a.createdAt.toISOString(),
    }));
  }

  // ---------- Discussions ----------

  /** Resolve the batch for a viewer and whether they may see hidden items. */
  private async authorise(viewer: Viewer, batchId: string) {
    if (viewer.kind === 'student') {
      await this.access.assertEnrolled(viewer.userId, batchId);
      return { userId: viewer.userId, moderator: false };
    }
    await this.access.assertBatch(
      viewer.user,
      viewer.organisationId,
      batchId,
      'view',
    );
    return { userId: viewer.user.userId, moderator: true };
  }

  async listThreads(viewer: Viewer, batchId: string) {
    const { moderator } = await this.authorise(viewer, batchId);
    const rows = await this.prisma.discussionThread.findMany({
      where: { batchId, ...(moderator ? {} : { hidden: false }) },
      orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }],
      include: {
        posts: {
          where: moderator ? {} : { hidden: false },
          select: { id: true, isAnswer: true, createdAt: true },
        },
      },
    });
    const [names, staffIds] = await Promise.all([
      this.names(rows.map((r) => r.authorUserId)),
      this.staffIds(batchId),
    ]);
    return rows.map((t) => ({
      id: t.id,
      title: t.title,
      body: t.body,
      pinned: t.pinned,
      locked: t.locked,
      hidden: t.hidden,
      authorName: names.get(t.authorUserId) ?? 'Student',
      authorIsStaff: staffIds.has(t.authorUserId),
      replyCount: t.posts.length,
      answered: t.posts.some((p) => p.isAnswer),
      createdAt: t.createdAt.toISOString(),
      lastActivityAt: (t.posts.at(-1)?.createdAt ?? t.createdAt).toISOString(),
    }));
  }

  async getThread(viewer: Viewer, threadId: string) {
    const thread = await this.requireThread(threadId);
    const { moderator } = await this.authorise(viewer, thread.batchId);
    if (thread.hidden && !moderator)
      throw new NotFoundException('Thread not found');
    const posts = await this.prisma.discussionPost.findMany({
      where: { threadId, ...(moderator ? {} : { hidden: false }) },
      orderBy: { createdAt: 'asc' },
    });
    const [names, staffIds] = await Promise.all([
      this.names([thread.authorUserId, ...posts.map((p) => p.authorUserId)]),
      this.staffIds(thread.batchId),
    ]);
    return {
      id: thread.id,
      batchId: thread.batchId,
      title: thread.title,
      body: thread.body,
      pinned: thread.pinned,
      locked: thread.locked,
      hidden: thread.hidden,
      authorName: names.get(thread.authorUserId) ?? 'Student',
      authorIsStaff: staffIds.has(thread.authorUserId),
      createdAt: thread.createdAt.toISOString(),
      posts: posts.map((p) => ({
        id: p.id,
        body: p.body,
        hidden: p.hidden,
        isAnswer: p.isAnswer,
        authorName: names.get(p.authorUserId) ?? 'Student',
        authorIsStaff: staffIds.has(p.authorUserId),
        createdAt: p.createdAt.toISOString(),
      })),
    };
  }

  async createThread(viewer: Viewer, batchId: string, dto: CreateThreadDto) {
    const { userId } = await this.authorise(viewer, batchId);
    const batch = await this.prisma.batch.findUniqueOrThrow({
      where: { id: batchId },
    });
    const row = await this.prisma.discussionThread.create({
      data: {
        organisationId: batch.organisationId,
        batchId,
        authorUserId: userId,
        title: dto.title,
        body: dto.body,
      },
    });
    return this.getThread(viewer, row.id);
  }

  async reply(viewer: Viewer, threadId: string, dto: CreatePostDto) {
    const thread = await this.requireThread(threadId);
    const { userId, moderator } = await this.authorise(viewer, thread.batchId);
    if (thread.hidden && !moderator)
      throw new NotFoundException('Thread not found');
    if (thread.locked && !moderator) {
      throw new ForbiddenException('This thread is locked');
    }
    await this.prisma.$transaction([
      this.prisma.discussionPost.create({
        data: { threadId, authorUserId: userId, body: dto.body },
      }),
      this.prisma.discussionThread.update({
        where: { id: threadId },
        data: { updatedAt: new Date() },
      }),
    ]);
    return this.getThread(viewer, threadId);
  }

  async moderateThread(
    user: AuthUser,
    threadId: string,
    dto: ModerateThreadDto,
  ) {
    const thread = await this.requireThread(threadId);
    if (thread.organisationId !== dto.organisationId) {
      throw new NotFoundException('Thread not found');
    }
    await this.access.assertBatch(
      user,
      dto.organisationId,
      thread.batchId,
      'moderate',
    );
    await this.prisma.discussionThread.update({
      where: { id: threadId },
      data: {
        ...(dto.pinned !== undefined ? { pinned: dto.pinned } : {}),
        ...(dto.locked !== undefined ? { locked: dto.locked } : {}),
        ...(dto.hidden !== undefined ? { hidden: dto.hidden } : {}),
      },
    });
    return this.getThread(
      { kind: 'staff', user, organisationId: dto.organisationId },
      threadId,
    );
  }

  async moderatePost(user: AuthUser, postId: string, dto: ModeratePostDto) {
    const post = await this.prisma.discussionPost.findUnique({
      where: { id: postId },
      include: { thread: true },
    });
    if (!post || post.thread.organisationId !== dto.organisationId) {
      throw new NotFoundException('Post not found');
    }
    await this.access.assertBatch(
      user,
      dto.organisationId,
      post.thread.batchId,
      'moderate',
    );
    await this.prisma.discussionPost.update({
      where: { id: postId },
      data: {
        ...(dto.hidden !== undefined ? { hidden: dto.hidden } : {}),
        ...(dto.isAnswer !== undefined ? { isAnswer: dto.isAnswer } : {}),
      },
    });
    return this.getThread(
      { kind: 'staff', user, organisationId: dto.organisationId },
      post.threadId,
    );
  }

  private async requireThread(id: string) {
    const t = await this.prisma.discussionThread.findUnique({ where: { id } });
    if (!t) throw new NotFoundException('Thread not found');
    return t;
  }

  private async names(userIds: string[]) {
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(userIds)] } },
      select: { id: true, name: true },
    });
    return new Map(users.map((u) => [u.id, u.name]));
  }

  /** Lecturers/moderators on the batch plus the institute's owners and admins. */
  private async staffIds(batchId: string) {
    const batch = await this.prisma.batch.findUnique({
      where: { id: batchId },
      select: { organisationId: true },
    });
    const [assigned, coordinators] = await Promise.all([
      this.prisma.batchStaff.findMany({
        where: { batchId },
        select: { userId: true },
      }),
      this.prisma.staffMembership.findMany({
        where: {
          organisationId: batch?.organisationId,
          role: { in: [StaffRole.OWNER, StaffRole.ADMIN] },
        },
        select: { userId: true },
      }),
    ]);
    return new Set([...assigned, ...coordinators].map((r) => r.userId));
  }
}
