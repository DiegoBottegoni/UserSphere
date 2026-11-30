import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '@/infrastructure/prisma/client';

const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET!;
const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET!;

export const IDLE_MS = 60 * 60 * 1000;
const REFRESH_MS = 7 * 24 * 60 * 60 * 1000;
const TOUCH_MS = 60 * 1000;
const ACCESS_EXPIRES = '15m';
const REFRESH_EXPIRES = '7d';

export type TokenPair = { accessToken: string; refreshToken: string };

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export const createSession = async (userId: string): Promise<TokenPair> => {
  const sid = crypto.randomUUID();
  const refreshToken = jwt.sign({ id: userId, sid }, REFRESH_SECRET, {
    expiresIn: REFRESH_EXPIRES,
  });
  const accessToken = jwt.sign({ id: userId, sid }, ACCESS_SECRET, { expiresIn: ACCESS_EXPIRES });

  await prisma.refreshSession.create({
    data: {
      id: sid,
      userId,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_MS),
    },
  });

  return { accessToken, refreshToken };
};

export const revokeSession = async (sessionId: string) => {
  await prisma.refreshSession.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
};

export const revokeAllSessions = async (userId: string) => {
  await prisma.refreshSession.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
};

const stillActive = (expiresAt: Date, lastUsedAt: Date, now: number) =>
  expiresAt.getTime() > now && lastUsedAt.getTime() > now - IDLE_MS;

export const touchSession = async (sessionId: string | undefined): Promise<boolean> => {
  if (!sessionId) return true;

  const session = await prisma.refreshSession.findUnique({ where: { id: sessionId } });
  if (!session || session.revokedAt) return false;

  const now = Date.now();
  if (!stillActive(session.expiresAt, session.lastUsedAt, now)) {
    await revokeSession(session.id);
    return false;
  }

  if (now - session.lastUsedAt.getTime() >= TOUCH_MS) {
    await prisma.refreshSession.update({
      where: { id: session.id },
      data: { lastUsedAt: new Date(now) },
    });
  }

  return true;
};

export const sessionAllows = async (sessionId: string | undefined): Promise<boolean> => {
  if (!sessionId) return true;

  const session = await prisma.refreshSession.findUnique({ where: { id: sessionId } });
  if (!session || session.revokedAt) return false;

  return stillActive(session.expiresAt, session.lastUsedAt, Date.now());
};

export const rotateSession = async (refreshToken: string): Promise<TokenPair> => {
  let decoded: { id?: string; sid?: string };
  try {
    decoded = jwt.verify(refreshToken, REFRESH_SECRET) as { id?: string; sid?: string };
  } catch {
    throw new Error('INVALID_REFRESH');
  }

  if (!decoded.id || !decoded.sid) throw new Error('INVALID_REFRESH');

  const session = await prisma.refreshSession.findUnique({ where: { id: decoded.sid } });
  if (!session || session.userId !== decoded.id || session.tokenHash !== hashToken(refreshToken)) {
    throw new Error('INVALID_REFRESH');
  }

  // A revoked refresh presented again means the previous one was copied.
  if (session.revokedAt) {
    await revokeAllSessions(session.userId);
    throw new Error('INVALID_REFRESH');
  }

  const now = Date.now();
  if (!stillActive(session.expiresAt, session.lastUsedAt, now)) {
    await revokeSession(session.id);
    throw new Error('INVALID_REFRESH');
  }

  const claimed = await prisma.refreshSession.updateMany({
    where: { id: session.id, revokedAt: null },
    data: { revokedAt: new Date(now) },
  });
  if (claimed.count !== 1) throw new Error('INVALID_REFRESH');

  return createSession(decoded.id);
};

export const revokePresentedSession = async (userId: string, refreshToken?: string) => {
  if (!refreshToken) {
    await revokeAllSessions(userId);
    return;
  }

  try {
    const decoded = jwt.verify(refreshToken, REFRESH_SECRET) as { id?: string; sid?: string };
    if (decoded.sid && decoded.id === userId) {
      await revokeSession(decoded.sid);
      return;
    }
  } catch {
    // An expired cookie still has to end the sessions of this account.
  }

  await revokeAllSessions(userId);
};
