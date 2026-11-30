import {
  PrismaClient,
  OrgType,
  OrgStatus,
  EntitlementCode,
  EntitlementStatus,
  StaffRole,
  SubscriptionStatus,
  GlobalRole,
  CheckInMode,
  SeminarMode,
  SeminarStatus,
  ExamLevel,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

/** Shared password for all seeded test accounts (local / staging QA only). */
const SEED_PASSWORD = 'Password123!';

async function main() {
  await prisma.platformSettings.upsert({
    where: { id: 'default' },
    update: { ticketCommissionPercent: 5.0, payhereEnabled: false },
    create: {
      id: 'default',
      ticketCommissionPercent: 5.0,
      payhereEnabled: false,
    },
  });

  await prisma.bankAccount.upsert({
    where: { id: 'seed-edupass-platform-bank' },
    update: {
      bankName: 'Bank of Ceylon',
      accountName: 'EduPass Platform (Pvt) Ltd',
      accountNumber: '7009988776',
      branch: 'Head Office',
      isPlatform: true,
      organisationId: null,
    },
    create: {
      id: 'seed-edupass-platform-bank',
      bankName: 'Bank of Ceylon',
      accountName: 'EduPass Platform (Pvt) Ltd',
      accountNumber: '7009988776',
      branch: 'Head Office',
      isPlatform: true,
    },
  });

  const plans = [
    {
      code: 'free',
      name: 'Free',
      description: 'Starter plan with limited institute capacity',
      priceLkr: 0,
      maxBatches: 2,
      maxStudents: 50,
      maxStaff: 5,
      maxSeminarsPerMonth: 5,
      instituteEnabled: true,
      seminarsEnabled: true,
      ticketCommissionPercent: null as number | null,
      sortOrder: 1,
    },
    {
      code: 'premium',
      name: 'Premium',
      description: 'Growing institutes',
      priceLkr: 9900,
      maxBatches: 20,
      maxStudents: 500,
      maxStaff: 25,
      maxSeminarsPerMonth: 50,
      instituteEnabled: true,
      seminarsEnabled: true,
      ticketCommissionPercent: 4.0,
      sortOrder: 2,
    },
    {
      code: 'platinum',
      name: 'Platinum',
      description: 'Large institutes',
      priceLkr: 24900,
      maxBatches: null,
      maxStudents: null,
      maxStaff: null,
      maxSeminarsPerMonth: null,
      instituteEnabled: true,
      seminarsEnabled: true,
      ticketCommissionPercent: 0,
      sortOrder: 3,
    },
  ];

  for (const p of plans) {
    await prisma.subscriptionPlan.upsert({
      where: { code: p.code },
      update: {
        name: p.name,
        description: p.description,
        priceLkr: p.priceLkr,
        maxBatches: p.maxBatches,
        maxStudents: p.maxStudents,
        maxStaff: p.maxStaff,
        maxSeminarsPerMonth: p.maxSeminarsPerMonth,
        instituteEnabled: p.instituteEnabled,
        seminarsEnabled: p.seminarsEnabled,
        ticketCommissionPercent: p.ticketCommissionPercent,
        sortOrder: p.sortOrder,
        active: true,
      },
      create: {
        ...p,
        active: true,
      },
    });
  }

  const free = await prisma.subscriptionPlan.findUniqueOrThrow({
    where: { code: 'free' },
  });

  const categories = [
    {
      slug: 'economics',
      name: 'Economics',
      description: 'A/L Economics revision and model papers',
      icon: 'chart',
    },
    {
      slug: 'science',
      name: 'Science',
      description: 'Physics, Chemistry, Biology',
      icon: 'flask',
    },
    {
      slug: 'mathematics',
      name: 'Mathematics',
      description: 'Combined Maths and Pure Maths',
      icon: 'sigma',
    },
  ];
  for (const c of categories) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: {
        name: c.name,
        description: c.description,
        icon: c.icon,
      },
      create: c,
    });
  }

  // Minimal CMS so public FAQ / home are not empty shells
  const faqCount = await prisma.faq.count();
  if (faqCount === 0) {
    await prisma.faq.createMany({
      data: [
        {
          question: 'How do I pay for a seminar ticket?',
          answer:
            'Choose bank transfer at checkout, transfer to the organiser account shown, then upload your slip. Tickets appear after the organiser approves the slip.',
          category: 'payments',
          active: true,
          sortOrder: 1,
        },
        {
          question: 'Can I use a card?',
          answer:
            'Card payments (PayHere) are not enabled yet. Bank transfer with slip upload is the supported path.',
          category: 'payments',
          active: true,
          sortOrder: 2,
        },
      ],
    });
  }

  const bannerCount = await prisma.banner.count();
  if (bannerCount === 0) {
    await prisma.banner.create({
      data: {
        title: 'O/L & A/L seminars on EduPass',
        body: 'Browse published seminars, pay by bank transfer, and check in with QR.',
        href: '/upcoming',
        active: true,
        sortOrder: 1,
      },
    });
  }

  const seedQa = process.env.SEED_QA !== 'false';
  if (!seedQa) {
    console.log(
      'Seed complete (plans, bank, categories, CMS). SEED_QA=false — skipped test users.',
    );
    return;
  }

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);

  await prisma.user.upsert({
    where: { email: 'admin@edupass.lk' },
    update: {
      passwordHash,
      name: 'Platform Admin',
      isPlatformAdmin: true,
      globalRole: GlobalRole.ADMIN,
    },
    create: {
      email: 'admin@edupass.lk',
      passwordHash,
      name: 'Platform Admin',
      isPlatformAdmin: true,
      globalRole: GlobalRole.ADMIN,
    },
  });

  async function upsertUser(
    email: string,
    name: string,
    extra?: { withStudent?: boolean },
  ) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return prisma.user.update({
        where: { email },
        data: { passwordHash, name },
      });
    }
    return prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        ...(extra?.withStudent
          ? {
              student: {
                create: {
                  district: 'Colombo',
                  school: 'Royal College',
                  stream: 'Commerce',
                  examYear: new Date().getFullYear() + 1,
                },
              },
            }
          : {}),
      },
    });
  }

  async function ensureEntitlements(
    organisationId: string,
    codes: EntitlementCode[],
  ) {
    for (const code of codes) {
      await prisma.organisationEntitlement.upsert({
        where: { organisationId_code: { organisationId, code } },
        update: { status: EntitlementStatus.ACTIVE },
        create: {
          organisationId,
          code,
          status: EntitlementStatus.ACTIVE,
        },
      });
    }
  }

  async function ensureMembership(
    userId: string,
    organisationId: string,
    role: StaffRole,
  ) {
    await prisma.staffMembership.upsert({
      where: { userId_organisationId: { userId, organisationId } },
      update: { role },
      create: { userId, organisationId, role },
    });
  }

  async function ensureFreeSubscription(organisationId: string) {
    const existingSub = await prisma.organisationSubscription.findFirst({
      where: { organisationId },
    });
    if (!existingSub) {
      await prisma.organisationSubscription.create({
        data: {
          organisationId,
          planId: free.id,
          status: SubscriptionStatus.ACTIVE,
        },
      });
    }
  }

  // —— Institute: Horizon Institute (owner + teacher + scanner + cashier) ——
  const owner = await upsertUser('owner@edupass.lk', 'Horizon Owner');
  const orgAdmin = await upsertUser('org-admin@edupass.lk', 'Horizon Org Admin');
  const teacher = await upsertUser('teacher@edupass.lk', 'Horizon Teacher');
  const scanner = await upsertUser('scanner@edupass.lk', 'Horizon Scanner');
  const cashier = await upsertUser('cashier@edupass.lk', 'Horizon Cashier');

  const institute = await prisma.organisation.upsert({
    where: { slug: 'horizon-institute' },
    update: {
      name: 'Horizon Institute',
      type: OrgType.INSTITUTE,
      status: OrgStatus.ACTIVE,
    },
    create: {
      name: 'Horizon Institute',
      slug: 'horizon-institute',
      type: OrgType.INSTITUTE,
      status: OrgStatus.ACTIVE,
    },
  });

  await ensureEntitlements(institute.id, [
    EntitlementCode.SEMINARS,
    EntitlementCode.INSTITUTE,
  ]);
  await ensureMembership(owner.id, institute.id, StaffRole.OWNER);
  await ensureMembership(orgAdmin.id, institute.id, StaffRole.ADMIN);
  await ensureMembership(teacher.id, institute.id, StaffRole.TEACHER);
  await ensureMembership(scanner.id, institute.id, StaffRole.SCANNER);
  await ensureMembership(cashier.id, institute.id, StaffRole.CASHIER);
  await ensureFreeSubscription(institute.id);

  await prisma.bankAccount.upsert({
    where: { id: 'seed-horizon-bank' },
    update: {
      organisationId: institute.id,
      bankName: 'Commercial Bank',
      accountName: 'Horizon Institute',
      accountNumber: '8001234567',
      branch: 'Colombo 07',
      isPlatform: false,
    },
    create: {
      id: 'seed-horizon-bank',
      organisationId: institute.id,
      bankName: 'Commercial Bank',
      accountName: 'Horizon Institute',
      accountNumber: '8001234567',
      branch: 'Colombo 07',
      isPlatform: false,
    },
  });

  // —— Solo lecturer organiser ——
  const lecturer = await upsertUser('lecturer@edupass.lk', 'Nimal Jayasuriya');
  const lecturerOrg = await prisma.organisation.upsert({
    where: { slug: 'nimal-jayasuriya' },
    update: {
      name: 'Nimal Jayasuriya Seminars',
      type: OrgType.INDIVIDUAL_LECTURER,
      status: OrgStatus.ACTIVE,
    },
    create: {
      name: 'Nimal Jayasuriya Seminars',
      slug: 'nimal-jayasuriya',
      type: OrgType.INDIVIDUAL_LECTURER,
      status: OrgStatus.ACTIVE,
    },
  });
  await ensureEntitlements(lecturerOrg.id, [EntitlementCode.SEMINARS]);
  await prisma.organisationEntitlement.deleteMany({
    where: {
      organisationId: lecturerOrg.id,
      code: EntitlementCode.INSTITUTE,
    },
  });
  await ensureMembership(lecturer.id, lecturerOrg.id, StaffRole.OWNER);
  await ensureFreeSubscription(lecturerOrg.id);

  await prisma.bankAccount.upsert({
    where: { id: 'seed-lecturer-bank' },
    update: {
      organisationId: lecturerOrg.id,
      bankName: 'Hatton National Bank',
      accountName: 'Nimal Jayasuriya',
      accountNumber: '9001122334',
      branch: 'Nugegoda',
      isPlatform: false,
    },
    create: {
      id: 'seed-lecturer-bank',
      organisationId: lecturerOrg.id,
      bankName: 'Hatton National Bank',
      accountName: 'Nimal Jayasuriya',
      accountNumber: '9001122334',
      branch: 'Nugegoda',
      isPlatform: false,
    },
  });

  // —— Student ——
  const student = await upsertUser('student@edupass.lk', 'Nethmi Perera', {
    withStudent: true,
  });

  const economics = await prisma.category.findUniqueOrThrow({
    where: { slug: 'economics' },
  });
  const maths = await prisma.category.findUniqueOrThrow({
    where: { slug: 'mathematics' },
  });

  let lecturerProfile = await prisma.lecturerProfile.findFirst({
    where: { organisationId: institute.id, name: 'Ayesha Silva' },
  });
  if (!lecturerProfile) {
    lecturerProfile = await prisma.lecturerProfile.create({
      data: {
        organisationId: institute.id,
        name: 'Ayesha Silva',
        title: 'A/L Economics',
        subjects: ['Economics'],
        bio: 'Senior Economics lecturer at Horizon Institute.',
        status: 'active',
      },
    });
  }

  const startsAt = new Date();
  startsAt.setDate(startsAt.getDate() + 14);
  startsAt.setHours(8, 30, 0, 0);

  const existingSeminar = await prisma.seminar.findUnique({
    where: { slug: 'al-economics-model-paper-day' },
    include: { ticketTypes: true },
  });
  if (!existingSeminar) {
    await prisma.seminar.create({
      data: {
        organisationId: institute.id,
        slug: 'al-economics-model-paper-day',
        title: 'A/L Economics Model Paper Day',
        subject: 'Economics',
        level: ExamLevel.AL,
        categoryId: economics.id,
        lecturerProfileId: lecturerProfile.id,
        mode: SeminarMode.PHYSICAL,
        venue: 'Horizon Hall, Colombo 07',
        district: 'Colombo',
        startsAt,
        durationHours: 4,
        summary:
          'Full timed model paper with mark scheme walkthrough for A/L Economics.',
        description:
          'Students sit a timed paper under exam conditions, then review answers with the lecturer.',
        highlights: [
          'Timed paper',
          'Mark scheme walkthrough',
          'QR gate check-in',
        ],
        agenda: [
          { time: '08:30', title: 'Registration & QR check-in' },
          { time: '09:00', title: 'Model paper' },
          { time: '11:30', title: 'Answer discussion' },
        ],
        status: SeminarStatus.PUBLISHED,
        checkInMode: CheckInMode.QR_GATE,
        featured: true,
        language: 'Sinhala',
        ticketTypes: {
          create: [
            {
              name: 'Standard seat',
              description: 'General admission',
              priceLkr: 1500,
              capacity: 100,
              sold: 0,
            },
          ],
        },
      },
    });
  } else {
    await prisma.seminar.update({
      where: { id: existingSeminar.id },
      data: {
        title: 'A/L Economics Model Paper Day',
        status: SeminarStatus.PUBLISHED,
        checkInMode: CheckInMode.QR_GATE,
        organisationId: institute.id,
        venue: 'Horizon Hall, Colombo 07',
        startsAt,
        featured: true,
      },
    });
  }

  // Solo lecturer published seminar (maths)
  const lectStarts = new Date(startsAt);
  lectStarts.setDate(lectStarts.getDate() + 7);
  const existingLectSeminar = await prisma.seminar.findUnique({
    where: { slug: 'al-combined-maths-revision' },
  });
  if (!existingLectSeminar) {
    await prisma.seminar.create({
      data: {
        organisationId: lecturerOrg.id,
        slug: 'al-combined-maths-revision',
        title: 'A/L Combined Maths Revision Day',
        subject: 'Combined Mathematics',
        level: ExamLevel.AL,
        categoryId: maths.id,
        mode: SeminarMode.PHYSICAL,
        venue: 'Nugegoda Study Centre',
        district: 'Colombo',
        startsAt: lectStarts,
        durationHours: 5,
        summary: 'Focused Pure + Applied revision for A/L Combined Maths.',
        description:
          'Morning Pure Maths drills, afternoon Applied problems with worked solutions.',
        highlights: ['Pure + Applied', 'Worked solutions', 'QR check-in'],
        agenda: [
          { time: '08:00', title: 'Check-in' },
          { time: '08:30', title: 'Pure Maths' },
          { time: '13:00', title: 'Applied Maths' },
        ],
        status: SeminarStatus.PUBLISHED,
        checkInMode: CheckInMode.QR_GATE,
        featured: false,
        language: 'English',
        ticketTypes: {
          create: [
            {
              name: 'Standard',
              description: 'Full day seat',
              priceLkr: 2000,
              capacity: 60,
              sold: 0,
            },
          ],
        },
      },
    });
  }

  // Institute batch + roster + thin LMS module for teacher/student paths
  let batch = await prisma.batch.findFirst({
    where: { organisationId: institute.id, name: 'A/L Commerce 2027' },
  });
  if (!batch) {
    batch = await prisma.batch.create({
      data: {
        organisationId: institute.id,
        name: 'A/L Commerce 2027',
        programme: 'A/L Commerce',
      },
    });
  }

  let enrollment = await prisma.instituteEnrollment.findFirst({
    where: {
      organisationId: institute.id,
      studentUserId: student.id,
    },
  });
  if (!enrollment) {
    enrollment = await prisma.instituteEnrollment.create({
      data: {
        organisationId: institute.id,
        batchId: batch.id,
        studentUserId: student.id,
        displayName: 'Nethmi Perera',
        status: 'active',
      },
    });
  } else if (!enrollment.batchId) {
    await prisma.instituteEnrollment.update({
      where: { id: enrollment.id },
      data: { batchId: batch.id },
    });
  }

  let module = await prisma.courseModule.findFirst({
    where: { organisationId: institute.id, batchId: batch.id },
  });
  if (!module) {
    module = await prisma.courseModule.create({
      data: {
        organisationId: institute.id,
        batchId: batch.id,
        title: 'Term 1 — Microeconomics',
        description: 'Demand, supply, and elasticity basics.',
        sortOrder: 1,
        materials: {
          create: [
            {
              title: 'Week 1 notes',
              kind: 'DOCUMENT',
              body: 'Read chapter 1–2 before class. Focus on demand curves.',
            },
            {
              title: 'Intro lecture recording',
              kind: 'RECORDING',
              url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            },
          ],
        },
        assignments: {
          create: [
            {
              title: 'Elasticity worksheet',
              description: 'Submit answers for Q1–Q5.',
              dueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
              maxScore: 100,
            },
          ],
        },
      },
    });
  }

  const existingSession = await prisma.classSession.findFirst({
    where: { organisationId: institute.id, batchId: batch.id },
  });
  if (!existingSession) {
    await prisma.classSession.create({
      data: {
        organisationId: institute.id,
        batchId: batch.id,
        title: 'Live tutorial — Elasticity',
        startsAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        endsAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 90 * 60 * 1000),
        notes: 'Bring calculator',
        joinUrl: 'https://meet.google.com/edupass-demo',
      },
    });
  }

  // —— Campus LMS demo (FEAT-029): moderator, extra learners, quiz, community ——
  const moderator = await upsertUser('moderator@edupass.lk', 'Horizon Moderator');
  await ensureMembership(moderator.id, institute.id, StaffRole.MODERATOR);
  await prisma.batch.update({
    where: { id: batch.id },
    data: {
      description:
        'Microeconomics, macroeconomics and exam technique for the 2027 A/L Commerce stream.',
      joinCode: 'HORIZON1',
    },
  });
  await prisma.batchStaff.upsert({
    where: { batchId_userId: { batchId: batch.id, userId: teacher.id } },
    update: { role: 'LECTURER' },
    create: {
      organisationId: institute.id,
      batchId: batch.id,
      userId: teacher.id,
      role: 'LECTURER',
    },
  });
  await prisma.batchStaff.upsert({
    where: { batchId_userId: { batchId: batch.id, userId: moderator.id } },
    update: { role: 'MODERATOR' },
    create: {
      organisationId: institute.id,
      batchId: batch.id,
      userId: moderator.id,
      role: 'MODERATOR',
    },
  });
  for (const [email, name] of [
    ['student2@edupass.lk', 'Kavindu Silva'],
    ['student3@edupass.lk', 'Amaya Fernando'],
  ] as const) {
    const learner = await upsertUser(email, name, { withStudent: true });
    const enrolled = await prisma.instituteEnrollment.findFirst({
      where: { batchId: batch.id, studentUserId: learner.id },
    });
    if (!enrolled) {
      await prisma.instituteEnrollment.create({
        data: {
          organisationId: institute.id,
          batchId: batch.id,
          studentUserId: learner.id,
          displayName: name,
        },
      });
    }
  }
  await prisma.courseModule.update({
    where: { id: module.id },
    data: { published: true },
  });
  const quizExists = await prisma.quiz.findFirst({ where: { moduleId: module.id } });
  if (!quizExists) {
    await prisma.quiz.create({
      data: {
        moduleId: module.id,
        title: 'Elasticity check-in',
        description: 'Five minutes, two attempts. Your best score counts.',
        maxAttempts: 2,
        timeLimitMin: 10,
        questions: {
          create: [
            {
              prompt: 'If price rises 10% and quantity demanded falls 20%, demand is…',
              options: ['Inelastic', 'Unit elastic', 'Elastic'],
              correctIndex: 2,
              points: 2,
              sortOrder: 0,
            },
            {
              prompt: 'Which good is typically price inelastic?',
              options: ['Luxury cars', 'Insulin', 'Restaurant meals', 'Holiday packages'],
              correctIndex: 1,
              points: 1,
              sortOrder: 1,
            },
          ],
        },
      },
    });
  }
  const draftExists = await prisma.courseModule.findFirst({
    where: { batchId: batch.id, title: 'Term 1 — Macroeconomics (draft)' },
  });
  if (!draftExists) {
    await prisma.courseModule.create({
      data: {
        organisationId: institute.id,
        batchId: batch.id,
        title: 'Term 1 — Macroeconomics (draft)',
        description: 'National income, inflation and policy. Not visible to students yet.',
        sortOrder: 2,
        published: false,
      },
    });
  }
  const announced = await prisma.batchAnnouncement.findFirst({ where: { batchId: batch.id } });
  if (!announced) {
    await prisma.batchAnnouncement.create({
      data: {
        organisationId: institute.id,
        batchId: batch.id,
        authorUserId: teacher.id,
        title: 'Welcome to A/L Commerce 2027',
        body: 'Start with the Week 1 notes, then try the elasticity check-in. Ask questions in Discussions — we reply daily.',
        pinned: true,
      },
    });
  }
  const threadExists = await prisma.discussionThread.findFirst({ where: { batchId: batch.id } });
  if (!threadExists) {
    const thread = await prisma.discussionThread.create({
      data: {
        organisationId: institute.id,
        batchId: batch.id,
        authorUserId: student.id,
        title: 'How do I tell elastic from inelastic quickly?',
        body: 'Is there a shortcut for the exam besides computing the full formula?',
      },
    });
    await prisma.discussionPost.create({
      data: {
        threadId: thread.id,
        authorUserId: moderator.id,
        body: 'Compare % change in quantity with % change in price: bigger quantity change means elastic.',
        isAnswer: true,
      },
    });
  }

  const personalCal = await prisma.calendarEvent.findFirst({
    where: { userId: student.id, title: 'Revision block — Elasticity' },
  });
  if (!personalCal) {
    await prisma.calendarEvent.create({
      data: {
        userId: student.id,
        title: 'Revision block — Elasticity',
        description: 'Personal study time before the live tutorial.',
        startsAt: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
        endsAt: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000),
        color: '#FF7518',
      },
    });
  }

  // Remove legacy QA orgs from older seeds (keep data tidy)
  for (const legacySlug of ['lumina-academy', 'summit-college', 'solo-lecturer']) {
    const legacy = await prisma.organisation.findUnique({
      where: { slug: legacySlug },
    });
    if (legacy) {
      await prisma.organisation.delete({ where: { id: legacy.id } });
    }
  }
  for (const legacyEmail of [
    'institute-a@edupass.lk',
    'institute-b@edupass.lk',
  ]) {
    const u = await prisma.user.findUnique({ where: { email: legacyEmail } });
    if (u) {
      await prisma.user.delete({ where: { id: u.id } });
    }
  }

  console.log('');
  console.log('=== EduPass seed ready (API mode) ===');
  console.log(`Password for all accounts: ${SEED_PASSWORD}`);
  console.log('');
  console.log('  admin@edupass.lk       → Platform admin');
  console.log('  owner@edupass.lk       → Horizon Institute owner (organiser)');
  console.log('  org-admin@edupass.lk   → Horizon Institute staff ADMIN');
  console.log('  teacher@edupass.lk     → Institute teacher / LMS lecturer');
  console.log('  moderator@edupass.lk   → Course moderator (TA: grade + moderate)');
  console.log('  student2/3@edupass.lk  → Extra learners (join code HORIZON1)');
  console.log('  scanner@edupass.lk     → QR gate scanner');
  console.log('  cashier@edupass.lk     → Institute cashier');
  console.log('  lecturer@edupass.lk    → Solo lecturer organiser');
  console.log('  student@edupass.lk     → Student (tickets, fees, LMS)');
  console.log('');
  console.log('Published: al-economics-model-paper-day, al-combined-maths-revision');
  console.log('Set SEED_QA=false to seed plans/CMS only (no test users).');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
