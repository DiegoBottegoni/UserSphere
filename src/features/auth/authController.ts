import { Request, Response, NextFunction } from 'express';
import {
  loginUser,
  registerUser,
  logoutUser,
  refreshAccessToken,
  getGoogleAuthURL,
  redeemGoogleTicket,
  startGoogleTicket,
} from './authService';
import { toAuthUserDTO } from '@/domain/auth/mapper/toAuthUserDTO';
import { accessCookie, clearCookieOptions, refreshCookie } from '@/infrastructure/auth/cookies';
import { UnauthorizedError } from '@/infrastructure/errors/UnauthorizedError';
import { startGuestVisit } from '@/features/demo/guestService';

export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, email, password } = req.body;

    const { user, accessToken, refreshToken } = await registerUser(name, email, password);

    res.cookie('accessToken', accessToken, accessCookie());
    res.cookie('refreshToken', refreshToken, refreshCookie());

    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;

    const { user, accessToken, refreshToken } = await loginUser(email, password);

    res.cookie('accessToken', accessToken, accessCookie());
    res.cookie('refreshToken', refreshToken, refreshCookie());

    res.json({ user });
  } catch (err) {
    next(err);
  }
};

export const guest = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { user, accessToken, refreshToken } = await startGuestVisit();

    res.cookie('accessToken', accessToken, accessCookie());
    res.cookie('refreshToken', refreshToken, refreshCookie());

    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
};

export const me = async (req: Request, res: Response) => {
  res.json({ user: toAuthUserDTO(req.user!) });
};

export const refresh = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const refreshToken = req.cookies.refreshToken;
    if (!refreshToken) throw new UnauthorizedError('Missing refresh token');

    const tokens = await refreshAccessToken(refreshToken);

    res.cookie('accessToken', tokens.accessToken, accessCookie());
    res.cookie('refreshToken', tokens.refreshToken, refreshCookie());

    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
};

export const logout = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await logoutUser(req.user!.id, req.cookies.refreshToken);

    res.clearCookie('accessToken', clearCookieOptions());
    res.clearCookie('refreshToken', clearCookieOptions());

    res.json({ message: 'Logout successful' });
  } catch (err) {
    next(err);
  }
};

export const googleLogin = (_req: Request, res: Response) => {
  const url = getGoogleAuthURL();
  res.redirect(url);
};

const frontUrl = () => (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');

export const googleCallback = async (req: Request, res: Response) => {
  const front = frontUrl();
  try {
    const { code } = req.query;
    if (typeof code !== 'string' || !code) {
      res.redirect(`${front}/login?google=error`);
      return;
    }

    // Cookies set on this redirect would be partitioned to the API site, and the
    // front would never send them. The front redeems the ticket from its own page.
    const ticket = await startGoogleTicket(code);
    res.redirect(`${front}/login?ticket=${ticket}`);
  } catch {
    res.redirect(`${front}/login?google=error`);
  }
};

export const googleTicket = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { user, accessToken, refreshToken } = await redeemGoogleTicket(req.body.ticket);

    res.cookie('accessToken', accessToken, accessCookie());
    res.cookie('refreshToken', refreshToken, refreshCookie());

    res.json({ user });
  } catch (err) {
    next(err);
  }
};
