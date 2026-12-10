/**
 * End-to-end tests: the real AppModule + the exact global pipes/filter from main.ts
 * (via configureGlobalApp) against the database in DATABASE_URL.
 *
 * Prerequisites: migrations applied and `npx prisma db seed` run (needs the seeded admin + tour packages).
 * Every record this file creates is removed in afterAll.
 * Note: POST /api/auth/login is rate-limited to 5/minute per IP and this suite logs in 3 times,
 * so wait ~60 seconds before running it again.
 */
import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureGlobalApp } from '../src/common/app-setup';
import { PrismaService } from '../src/prisma/prisma.service';

jest.setTimeout(60_000);

const RUN_ID = Date.now().toString(36);
const PASSWORD = 'E2eTest123';
const ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL ?? 'admin@lakbaycaraga.test').toLowerCase();
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe123!';

const touristA = { name: 'E2E Tourist A', email: `e2e-${RUN_ID}-a@example.test`, password: PASSWORD };
const touristB = { name: 'E2E Tourist B', email: `e2e-${RUN_ID}-b@example.test`, password: PASSWORD };
const inquiryEmail = `e2e-${RUN_ID}-inquiry@example.test`;

/** YYYY-MM-DD, `days` from today (UTC). */
function dateFromToday(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

function expectErrorEnvelope(body: Record<string, unknown>, statusCode: number, path: string): void {
  expect(body).toMatchObject({ statusCode, path });
  expect(typeof body.error).toBe('string');
  expect(typeof body.message).toBe('string');
  expect(new Date(body.timestamp as string).toISOString()).toBe(body.timestamp);
  expect(JSON.stringify(body)).not.toMatch(/prisma|stack|SELECT |node_modules/i); // nothing internal leaks
}

describe('Lakbay Caraga API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let http: ReturnType<typeof request>;

  const createdUserIds: number[] = [];
  let scheduleId: number | undefined;

  let tokenA = '';
  let refreshA = '';
  let tokenB = '';
  let adminToken = '';
  let packageId = 0;
  let bookingId = '';
  let visitDate = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureGlobalApp(app); // exactly what main.ts uses: /api prefix, ValidationPipe, HttpExceptionFilter
    await app.init();

    prisma = app.get(PrismaService);
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    if (!app) return;
    // Children first: bookings (RESTRICT) -> schedule -> inquiries -> users (sessions cascade)
    if (createdUserIds.length > 0) {
      await prisma.booking.deleteMany({ where: { userId: { in: createdUserIds } } });
    }
    if (scheduleId !== undefined) {
      await prisma.tourSchedule.deleteMany({ where: { scheduleId } });
    }
    await prisma.inquiry.deleteMany({ where: { email: inquiryEmail } });
    await prisma.user.deleteMany({ where: { email: { in: [touristA.email, touristB.email] } } });
    await app.close();
  });

  // ------------------------------------------------------------------ 1. public endpoints

  describe('1. public endpoints', () => {
    it('GET /api/health -> 200 with database connected', async () => {
      const res = await http.get('/api/health').expect(200);
      expect(res.body).toMatchObject({ status: 'ok', database: 'connected' });
      expect(new Date(res.body.timestamp).toString()).not.toBe('Invalid Date');
    });

    it('GET /api/destinations -> 200 with a paginated list', async () => {
      const res = await http.get('/api/destinations').expect(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.meta).toMatchObject({ page: 1, limit: 10 });
      expect(res.body.meta.total).toBeGreaterThan(0);
    });

    it('GET /api/tour-packages -> 200 with at least one seeded package', async () => {
      const res = await http.get('/api/tour-packages').expect(200);
      expect(res.body.data.length).toBeGreaterThan(0);
      packageId = res.body.data[0].id;
      expect(res.body.data[0].pricing).toEqual(
        expect.objectContaining({ basePrice: expect.any(Number), foodIncludedPrice: expect.any(Number) }),
      );
    });
  });

  // ------------------------------------------------------------------ 2. auth lifecycle

  describe('2. register, login, profile, refresh, logout', () => {
    it('POST /api/auth/register -> 201 with sanitized user data', async () => {
      const res = await http.post('/api/auth/register').send(touristA).expect(201);
      expect(res.body).toMatchObject({ email: touristA.email, role: 'Registered User', isActive: true });
      expect(JSON.stringify(res.body)).not.toMatch(/password/i);
      createdUserIds.push(res.body.id);
    });

    it('rejects a duplicate registration with 409 in the error envelope', async () => {
      const res = await http.post('/api/auth/register').send(touristA).expect(409);
      expectErrorEnvelope(res.body, 409, '/api/auth/register');
    });

    it('POST /api/auth/login -> 200 with tokens', async () => {
      const res = await http
        .post('/api/auth/login')
        .send({ email: touristA.email, password: touristA.password })
        .expect(200);
      expect(res.body).toMatchObject({ expiresIn: 900, user: { email: touristA.email, role: 'Registered User' } });
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.refreshToken).toMatch(/^[0-9a-f-]{36}\.[0-9a-f]{64}$/);
      tokenA = res.body.accessToken;
      refreshA = res.body.refreshToken;
    });

    it('GET /api/users/me -> 200 and 401 without a token', async () => {
      const res = await http.get('/api/users/me').set('Authorization', `Bearer ${tokenA}`).expect(200);
      expect(res.body.email).toBe(touristA.email);
      expect(res.body.sessions.length).toBeGreaterThanOrEqual(1);
      expect(JSON.stringify(res.body)).not.toMatch(/tokenHash|token_hash|passwordHash/);

      const anon = await http.get('/api/users/me').expect(401);
      expectErrorEnvelope(anon.body, 401, '/api/users/me');
    });

    it('POST /api/auth/refresh -> 200 with a rotated token pair', async () => {
      const res = await http.post('/api/auth/refresh').send({ refreshToken: refreshA }).expect(200);
      expect(res.body.refreshToken).not.toBe(refreshA);
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.expiresIn).toBe(900);
      tokenA = res.body.accessToken;
      refreshA = res.body.refreshToken;
    });

    it('POST /api/auth/logout -> 204, then the revoked refresh token is rejected', async () => {
      await http.post('/api/auth/logout').set('Authorization', `Bearer ${tokenA}`).send({ refreshToken: refreshA }).expect(204);
      await http.post('/api/auth/refresh').send({ refreshToken: refreshA }).expect(401);
      // Access tokens are stateless (15 min), so tokenA keeps working for the booking tests below.
    });
  });

  // ------------------------------------------------------------------ 3. RBAC

  describe('3. role-based access control', () => {
    it('a tourist token is forbidden from admin-only GET /api/users (403)', async () => {
      const res = await http.get('/api/users').set('Authorization', `Bearer ${tokenA}`).expect(403);
      expectErrorEnvelope(res.body, 403, '/api/users');
    });

    it('a tourist is forbidden from staff routes such as creating a destination', async () => {
      await http.post('/api/destinations').set('Authorization', `Bearer ${tokenA}`).send({}).expect(403);
    });
  });

  // ------------------------------------------------------------------ 4. bookings

  describe('4. Joiner tour booking, ownership isolation, cancellation', () => {
    beforeAll(async () => {
      // Admin logs in and creates a dedicated far-future departure, so the test never depends on seed dates
      const adminLogin = await http.post('/api/auth/login').send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
      if (adminLogin.status !== 200) {
        throw new Error(`Admin login failed (${adminLogin.status}). Run "npx prisma db seed" and check SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD in .env.`);
      }
      adminToken = adminLogin.body.accessToken;

      for (let offset = 400; offset < 410 && scheduleId === undefined; offset++) {
        const date = dateFromToday(offset);
        const res = await http
          .post(`/api/tour-packages/${packageId}/schedules`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ departureDate: date, maxSlots: 20, openForJoiners: true });
        if (res.status === 201) {
          scheduleId = res.body.id;
          visitDate = date;
        }
      }
      if (scheduleId === undefined) throw new Error('Could not create a test departure schedule.');

      // A second tourist for the isolation check
      const reg = await http.post('/api/auth/register').send(touristB).expect(201);
      createdUserIds.push(reg.body.id);
      const login = await http.post('/api/auth/login').send({ email: touristB.email, password: touristB.password }).expect(200);
      tokenB = login.body.accessToken;
    });

    it('POST /api/bookings (Joiner, with food) -> 201 Pending with pricing and deadline', async () => {
      const detail = await http.get(`/api/tour-packages/${packageId}`).expect(200);
      const foodPrice: number = detail.body.pricing.foodIncludedPrice;

      const res = await http
        .post('/api/bookings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ tourPackageId: packageId, bookingType: 'Joiner', visitDate, guests: 2, includeFood: true, allergies: 'Shrimp / Seafood' })
        .expect(201);

      expect(res.body).toMatchObject({
        bookingType: 'Joiner',
        status: 'Pending',
        guests: 2,
        includeFood: true,
        allergies: 'Shrimp / Seafood',
        tourScheduleId: scheduleId,
        canCancel: true,
      });
      expect(res.body.pricing.totalAmount).toBeCloseTo(foodPrice * 2, 2);
      expect(res.body.pricing.downPaymentPaid).toBe(false);
      expect(res.body.pricing.downPaymentAmount).toBeGreaterThan(0);
      expect(new Date(res.body.cancellationDeadline).getTime()).toBeGreaterThan(Date.now());
      bookingId = res.body.id;
    });

    it('rejects an over-capacity request with 400', async () => {
      const res = await http
        .post('/api/bookings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ tourPackageId: packageId, bookingType: 'Joiner', visitDate, guests: 19 })
        .expect(400);
      expectErrorEnvelope(res.body, 400, '/api/bookings');
      expect(res.body.message).toBe('Remaining daily capacity exceeded for this date');
    });

    it('a second tourist gets 403 on someone else\'s booking, the owner gets 200', async () => {
      const forbidden = await http.get(`/api/bookings/${bookingId}`).set('Authorization', `Bearer ${tokenB}`).expect(403);
      expectErrorEnvelope(forbidden.body, 403, `/api/bookings/${bookingId}`);

      await http.get(`/api/bookings/${bookingId}`).set('Authorization', `Bearer ${tokenA}`).expect(200);

      const list = await http.get('/api/bookings').set('Authorization', `Bearer ${tokenB}`).expect(200);
      expect(list.body.data.find((b: { id: string }) => b.id === bookingId)).toBeUndefined();
    });

    it('PATCH /api/bookings/:id/status cancels before the deadline -> 200', async () => {
      const res = await http
        .patch(`/api/bookings/${bookingId}/status`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ status: 'Cancelled' })
        .expect(200);
      expect(res.body).toMatchObject({ id: bookingId, status: 'Cancelled', canCancel: false });
      expect(res.body.cancelledAt).toEqual(expect.any(String));
    });
  });

  // ------------------------------------------------------------------ 5. inquiries

  describe('5. inquiries', () => {
    const valid = {
      senderName: 'E2E Sender',
      senderEmail: inquiryEmail,
      topic: 'Group rates',
      message: 'Do you offer group rates for fifteen people?',
    };

    it('POST /api/inquiries rejects a message shorter than 10 characters -> 400', async () => {
      const res = await http.post('/api/inquiries').send({ ...valid, message: 'too short' }).expect(400);
      expectErrorEnvelope(res.body, 400, '/api/inquiries');
      expect(res.body.message).toBe('Validation failed');
      expect(JSON.stringify(res.body.details)).toMatch(/message/);
    });

    it('POST /api/inquiries accepts a valid 10-500 character inquiry (guest) -> 201 Pending', async () => {
      const res = await http.post('/api/inquiries').send(valid).expect(201);
      expect(res.body).toMatchObject({ senderEmail: inquiryEmail, topic: 'Group rates', status: 'Pending' });
      expect(res.body.id).toMatch(/^[0-9a-f-]{36}$/);
    });
  });
});
