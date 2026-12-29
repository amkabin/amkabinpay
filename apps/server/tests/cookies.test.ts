import { describe, it, expect, afterEach } from 'vitest';

describe('Cross-origin admin cookies', () => {
  afterEach(async () => {
    const { env } = await import('../src/config/env.js');
    env.NODE_ENV = 'test';
  });

  it('uses SameSite=None and Secure in production for session and CSRF cookies', async () => {
    const { env } = await import('../src/config/env.js');
    env.NODE_ENV = 'production';
    const { sessionCookieOptions } = await import('../src/lib/auth.js');
    const { csrfCookieOptions } = await import('../src/lib/csrf.js');
    expect(sessionCookieOptions()).toMatchObject({ httpOnly: true, secure: true, sameSite: 'none' });
    expect(csrfCookieOptions()).toMatchObject({ httpOnly: false, secure: true, sameSite: 'none' });
  });

  it('uses SameSite=Lax without Secure outside production', async () => {
    const { env } = await import('../src/config/env.js');
    env.NODE_ENV = 'development';
    const { sessionCookieOptions } = await import('../src/lib/auth.js');
    const { csrfCookieOptions } = await import('../src/lib/csrf.js');
    expect(sessionCookieOptions()).toMatchObject({ httpOnly: true, secure: false, sameSite: 'lax' });
    expect(csrfCookieOptions()).toMatchObject({ httpOnly: false, secure: false, sameSite: 'lax' });
  });
});
