import type { CookieOptions } from 'express';

const ACCESS_MAX_AGE = 1000 * 60 * 15;
const REFRESH_MAX_AGE = 1000 * 60 * 60 * 24 * 7;

const secureCookie = () => process.env.COOKIE_SECURE === 'true';

const baseCookie = (): CookieOptions => {
  const secure = secureCookie();

  return {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    // Chrome drops a cross-site cookie in incognito unless it is partitioned to the site.
    ...(secure ? { partitioned: true } : {}),
  };
};

export const accessCookie = () => ({ ...baseCookie(), maxAge: ACCESS_MAX_AGE });
export const refreshCookie = () => ({ ...baseCookie(), maxAge: REFRESH_MAX_AGE });
export const clearCookieOptions = () => baseCookie();
