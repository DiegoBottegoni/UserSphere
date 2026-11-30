import bcrypt from 'bcryptjs';
import { prisma } from '@/infrastructure/prisma/client';

const FAIL_WINDOW_MS = 24 * 60 * 60 * 1000;
const LOCK_AFTER = 5;
const LOCK_MS = 15 * 60 * 1000;

// Compared when the email is missing, so the response takes the same time.
const DUMMY_PASSWORD_HASH = '$2b$10$yHrLoXXIP1kGQq9KI11Nqe13yRyEoTig1L6cA65blI220zT53Uk6a';

export const passwordMatches = (password: string, passwordHash: string | null | undefined) =>
  bcrypt.compare(password, passwordHash || DUMMY_PASSWORD_HASH);

export const isLocked = async (userId: string) => {
  const row = await prisma.loginLock.findUnique({ where: { userId } });
  return Boolean(row?.lockedUntil && row.lockedUntil.getTime() > Date.now());
};

export const registerFailure = async (userId: string) => {
  const now = new Date();
  const existing = await prisma.loginLock.findUnique({ where: { userId } });
  const withinWindow =
    existing !== null && now.getTime() - existing.lastFailedAt.getTime() <= FAIL_WINDOW_MS;
  const failedCount = withinWindow ? existing.failedCount + 1 : 1;
  const lockedUntil = failedCount >= LOCK_AFTER ? new Date(now.getTime() + LOCK_MS) : null;

  await prisma.loginLock.upsert({
    where: { userId },
    create: { userId, failedCount, lastFailedAt: now, lockedUntil },
    update: { failedCount, lastFailedAt: now, lockedUntil },
  });
};

export const clearFailures = async (userId: string) => {
  await prisma.loginLock.deleteMany({ where: { userId } });
};
