import { Role, User } from '@prisma/client';

export type Member = Pick<User, 'id' | 'role' | 'isDemo'>;

export const isGuest = (user: Pick<User, 'role'>) => user.role === Role.GUEST;

/**
 * Two separate worlds share the database. Registered people see each other
 * and never the demo. A guest sees only the demo personas and themself, so
 * nothing a stranger writes reaches a guest, and nothing a guest writes
 * reaches anyone else.
 */
export const canSee = (viewer: Member, other: Member) => {
  if (viewer.id === other.id) return true;
  if (isGuest(viewer)) return other.isDemo;
  return !other.isDemo && !isGuest(other);
};

export const hasExpired = (user: Pick<User, 'role' | 'expiresAt'>, now = new Date()) =>
  isGuest(user) && user.expiresAt !== null && user.expiresAt <= now;
