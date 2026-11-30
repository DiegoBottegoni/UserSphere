const ACCESS_MAX_AGE = 1000 * 60 * 15;
const REFRESH_MAX_AGE = 1000 * 60 * 60 * 24 * 7;

const baseCookie = () => ({
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === 'true',
  sameSite: process.env.COOKIE_SECURE === 'true' ? 'none' : 'lax',
});

export const accessCookie = () => ({ ...baseCookie(), maxAge: ACCESS_MAX_AGE });
export const refreshCookie = () => ({ ...baseCookie(), maxAge: REFRESH_MAX_AGE });
export const clearCookieOptions = () => baseCookie();
