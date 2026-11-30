import type { CookieOptions } from 'express';

const ACCESS_MAX_AGE = 1000 * 60 * 15;
const REFRESH_MAX_AGE = 1000 * 60 * 60 * 24 * 7;

const sameSite = (): CookieOptions['sameSite'] =>
  process.env.COOKIE_SECURE === 'true' ? 'none' : 'lax';

const baseCookie = (): CookieOptions => ({
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === 'true',
  sameSite: sameSite(),
});

export const accessCookie = () => ({ ...baseCookie(), maxAge: ACCESS_MAX_AGE });
export const refreshCookie = () => ({ ...baseCookie(), maxAge: REFRESH_MAX_AGE });
export const clearCookieOptions = () => baseCookie();
