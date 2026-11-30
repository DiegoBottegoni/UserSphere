import { accessCookie, clearCookieOptions, refreshCookie } from '@/infrastructure/auth/cookies';

describe('auth cookies', () => {
  const original = process.env.COOKIE_SECURE;

  afterEach(() => {
    if (original === undefined) delete process.env.COOKIE_SECURE;
    else process.env.COOKIE_SECURE = original;
  });

  it('keeps a lax cookie for the local proxy', () => {
    delete process.env.COOKIE_SECURE;

    expect(accessCookie()).toMatchObject({ secure: false, sameSite: 'lax' });
  });

  it('sends a secure cross-site cookie when the API is on HTTPS', () => {
    process.env.COOKIE_SECURE = 'true';

    expect(refreshCookie()).toMatchObject({ secure: true, sameSite: 'none', partitioned: true });
    expect(clearCookieOptions()).toMatchObject({
      secure: true,
      sameSite: 'none',
      partitioned: true,
    });
  });
});
