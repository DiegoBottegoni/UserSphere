import { randomUUID } from 'crypto';
import { FriendshipStatus, Role } from '@prisma/client';
import { prisma } from '@/infrastructure/prisma/client';
import { getObjectStorage } from '@/infrastructure/storage/objectStorage';
import { createSession } from '@/infrastructure/auth/refreshSession';
import { ServiceUnavailableError } from '@/infrastructure/errors/ServiceUnavailableError';
import { toAuthUserDTO } from '@/domain/auth/mapper/toAuthUserDTO';
import { deletePhotosOf } from '@/features/posts/postImageService';
import { guestPost, guestPostPhotos, personas, welcomeMessage } from '@/features/demo/demoContent';

export const GUEST_TTL_MS = 24 * 60 * 60 * 1000;
export const MAX_ACTIVE_GUESTS = 100;

/** Removes guests whose visit is over, files first so the bucket keeps no orphans. */
export const purgeExpiredGuests = async (now = new Date()) => {
  const expired = await prisma.user.findMany({
    where: { role: Role.GUEST, expiresAt: { lte: now } },
    select: { id: true },
  });
  const ids = expired.map(guest => guest.id);
  if (ids.length === 0) return 0;

  await deletePhotosOf(ids);
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  return ids.length;
};

const copyTemplatePhotos = async (postId: string) => {
  const storage = getObjectStorage();
  try {
    for (const [position, photo] of guestPostPhotos.entries()) {
      const template = await storage.get(photo.storageKey);
      if (!template) return;
      const storageKey = `posts/${postId}/${randomUUID()}`;
      await storage.put(storageKey, template.body, template.contentType);
      await prisma.postImage.create({
        data: {
          postId,
          storageKey,
          contentType: template.contentType,
          position,
          isPrimary: position === 0,
        },
      });
    }
  } catch (error) {
    console.warn('Guest photos could not be copied:', error);
  }
};

const seedGuestWorld = async (guestId: string) => {
  const post = await prisma.post.create({ data: { ...guestPost, publisherId: guestId } });
  await copyTemplatePhotos(post.id);

  await prisma.friendship.createMany({
    data: [
      { requesterId: personas.refugio.id, receiverId: guestId, status: FriendshipStatus.ACCEPTED },
      { requesterId: personas.martin.id, receiverId: guestId, status: FriendshipStatus.PENDING },
    ],
  });
  await prisma.message.create({
    data: { senderId: personas.refugio.id, receiverId: guestId, content: welcomeMessage },
  });
};

export const startGuestVisit = async () => {
  const now = new Date();
  await purgeExpiredGuests(now);

  const demoReady = await prisma.user.count({ where: { id: personas.refugio.id, isDemo: true } });
  if (!demoReady) throw new ServiceUnavailableError('Guest mode is not available right now');

  const activeGuests = await prisma.user.count({ where: { role: Role.GUEST } });
  if (activeGuests >= MAX_ACTIVE_GUESTS) {
    throw new ServiceUnavailableError('Guest mode is full right now. Please try again later.');
  }

  const guest = await prisma.user.create({
    data: {
      name: 'Invitado',
      email: `invitado-${randomUUID()}@guest.invalid`,
      role: Role.GUEST,
      expiresAt: new Date(now.getTime() + GUEST_TTL_MS),
      lastLoginAt: now,
    },
  });

  try {
    await seedGuestWorld(guest.id);
  } catch (error) {
    await deletePhotosOf([guest.id]);
    await prisma.user.delete({ where: { id: guest.id } });
    throw error;
  }

  const tokens = await createSession(guest.id);
  return { user: toAuthUserDTO(guest), ...tokens };
};
