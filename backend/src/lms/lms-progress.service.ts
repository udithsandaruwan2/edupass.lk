import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type ProgressSummary = {
  total: number;
  done: number;
  percent: number;
  lastActiveAt: string | null;
};

/**
 * Progress = completed (materials + submitted assignments + attempted quizzes)
 * over everything published in the batch. Drafts never count.
 */
@Injectable()
export class LmsProgressService {
  constructor(private readonly prisma: PrismaService) {}

  async batchItems(batchId: string) {
    const modules = await this.prisma.courseModule.findMany({
      where: { batchId, published: true },
      select: {
        materials: { select: { id: true } },
        assignments: { select: { id: true } },
        quizzes: { where: { published: true }, select: { id: true } },
      },
    });
    return {
      materialIds: modules.flatMap((m) => m.materials.map((x) => x.id)),
      assignmentIds: modules.flatMap((m) => m.assignments.map((x) => x.id)),
      quizIds: modules.flatMap((m) => m.quizzes.map((x) => x.id)),
    };
  }

  /** Progress for many students of one batch with 3 queries. */
  async forStudents(
    batchId: string,
    studentUserIds: string[],
  ): Promise<Map<string, ProgressSummary>> {
    const items = await this.batchItems(batchId);
    const total =
      items.materialIds.length +
      items.assignmentIds.length +
      items.quizIds.length;
    const [mats, subs, atts] = await Promise.all([
      this.prisma.materialProgress.findMany({
        where: {
          studentUserId: { in: studentUserIds },
          materialId: { in: items.materialIds },
        },
        select: { studentUserId: true, completedAt: true },
      }),
      this.prisma.submission.findMany({
        where: {
          studentUserId: { in: studentUserIds },
          assignmentId: { in: items.assignmentIds },
        },
        select: { studentUserId: true, submittedAt: true },
      }),
      this.prisma.quizAttempt.findMany({
        where: {
          studentUserId: { in: studentUserIds },
          quizId: { in: items.quizIds },
        },
        select: { studentUserId: true, quizId: true, submittedAt: true },
      }),
    ]);

    const out = new Map<string, ProgressSummary>();
    for (const id of studentUserIds) {
      out.set(id, { total, done: 0, percent: 0, lastActiveAt: null });
    }
    const touch = (id: string, at: Date) => {
      const p = out.get(id);
      if (!p) return;
      const iso = at.toISOString();
      if (!p.lastActiveAt || iso > p.lastActiveAt) p.lastActiveAt = iso;
    };
    for (const m of mats) {
      out.get(m.studentUserId)!.done += 1;
      touch(m.studentUserId, m.completedAt);
    }
    for (const s of subs) {
      out.get(s.studentUserId)!.done += 1;
      touch(s.studentUserId, s.submittedAt);
    }
    const seenQuiz = new Set<string>();
    for (const a of atts) {
      touch(a.studentUserId, a.submittedAt);
      const key = `${a.studentUserId}:${a.quizId}`;
      if (seenQuiz.has(key)) continue;
      seenQuiz.add(key);
      out.get(a.studentUserId)!.done += 1;
    }
    for (const p of out.values()) {
      p.percent = total === 0 ? 0 : Math.round((p.done / total) * 100);
    }
    return out;
  }
}
