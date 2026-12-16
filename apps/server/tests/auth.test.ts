import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import request from 'supertest';

const ADMIN_EMAIL = 'test-admin@amkabintech.co.ke';
const ADMIN_PASSWORD = 'TestPass12345';

beforeAll(async () => {
  const { prisma } = await import('../src/lib/prisma.js');
  const { hashPassword } = await import('../src/lib/auth.js');
  await prisma.admin.deleteMany({ where: { email: ADMIN_EMAIL } });
  await prisma.admin.deleteMany({ where: { email: 'new-admin@amkabintech.co.ke' } });
  await prisma.admin.create({
    data: {
      email: ADMIN_EMAIL,
      passwordHash: await hashPassword(ADMIN_PASSWORD),
      fullName: 'Test Admin',
    },
  });
});

afterEach(async () => {
  const { prisma } = await import('../src/lib/prisma.js');
  await prisma.session.deleteMany();
});

describe('Auth', () => {
  it('rejects public admin registration', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'new-admin@amkabintech.co.ke', password: 'NewPass12345' });
    expect(res.status).toBe(404);
  });

  it('logs in and sets a session cookie', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.headers['set-cookie']).toBeDefined();
    expect(res.headers['set-cookie'][0]).toContain('amkabin_session=');
  });

  it('rejects login with wrong password', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: ADMIN_EMAIL, password: 'WrongPassword!' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('returns current admin from session cookie', async () => {
    const { default: app } = await import('../src/index.js');
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    const cookie = login.headers['set-cookie'];

    const res = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.admin.email).toBe(ADMIN_EMAIL);
  });

  it('returns 401 for /api/auth/me without a session', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('logs out and clears the session cookie', async () => {
    const { default: app } = await import('../src/index.js');
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    const cookie = login.headers['set-cookie'];
    const csrfRes = await request(app).get('/api/auth/csrf').set('Cookie', cookie);
    const csrfToken = csrfRes.body.data.csrfToken;
    const csrfCookie = csrfRes.headers['set-cookie'];

    const res = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [...cookie, ...csrfCookie])
      .set('X-CSRF-Token', csrfToken);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
