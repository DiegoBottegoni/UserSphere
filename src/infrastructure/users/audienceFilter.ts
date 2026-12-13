import { Prisma, Role } from '@prisma/client';
import { isGuest, Member } from '@/domain/users/audience';

/** The Prisma side of `canSee`: the people a viewer may see. */
export const visibleTo = (viewer: Member): Prisma.UserWhereInput =>
  isGuest(viewer)
    ? { OR: [{ isDemo: true }, { id: viewer.id }] }
    : { isDemo: false, role: { not: Role.GUEST } };
