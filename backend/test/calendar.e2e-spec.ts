import { ValidationPipe } from '@nestjs/common';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from './../src/app.module';

describe('Calendar (e2e)', () => {
  let app: NestFastifyApplication;
  let token = '';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    const login = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'student@edupass.lk', password: 'Password123!' },
    });
    expect(login.statusCode).toBe(201);
    token = (JSON.parse(login.payload) as { accessToken: string }).accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists unified events, creates personal, and serves ICS', async () => {
    const from = new Date();
    from.setMonth(from.getMonth() - 1);
    const to = new Date();
    to.setMonth(to.getMonth() + 3);

    const list = await app.inject({
      method: 'GET',
      url: `/api/calendar/events?from=${from.toISOString()}&to=${to.toISOString()}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(list.statusCode).toBe(200);
    expect(Array.isArray(JSON.parse(list.payload))).toBe(true);

    const created = await app.inject({
      method: 'POST',
      url: '/api/calendar/events',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        title: 'E2E study block',
        startsAt: new Date(Date.now() + 3 * 3600_000).toISOString(),
        endsAt: new Date(Date.now() + 4 * 3600_000).toISOString(),
      },
    });
    expect(created.statusCode).toBe(201);
    const event = JSON.parse(created.payload) as { id: string; source: string };
    expect(event.source).toBe('PERSONAL');

    const feed = await app.inject({
      method: 'GET',
      url: '/api/calendar/feed-token',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(feed.statusCode).toBe(200);
    const { token: icsToken } = JSON.parse(feed.payload) as { token: string };

    const ics = await app.inject({
      method: 'GET',
      url: `/api/calendar/ics/${icsToken}`,
    });
    expect(ics.statusCode).toBe(200);
    expect(ics.payload).toContain('BEGIN:VCALENDAR');
    expect(ics.payload).toContain('E2E study block');

    await app.inject({
      method: 'DELETE',
      url: `/api/calendar/events/${event.id}`,
      headers: { authorization: `Bearer ${token}` },
    });
  });
});
