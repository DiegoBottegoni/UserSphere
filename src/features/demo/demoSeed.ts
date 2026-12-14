import { readFile } from 'fs/promises';
import path from 'path';
import { prisma } from '@/infrastructure/prisma/client';
import { getObjectStorage } from '@/infrastructure/storage/objectStorage';
import { demoPhotoKey, demoPosts, guestPostPhotos, personaList } from '@/features/demo/demoContent';

export const DEFAULT_PHOTOS_DIR = path.resolve(process.cwd(), 'prisma/demo/photos');

const DAY_MS = 24 * 60 * 60 * 1000;

type SeedOptions = { photosDir?: string; replacePhotos?: boolean };

/**
 * Creates or refreshes the demo personas and their posts. Safe to run again.
 * Photos already stored are kept unless `replacePhotos` is set.
 */
export const seedDemo = async ({
  photosDir = DEFAULT_PHOTOS_DIR,
  replacePhotos = false,
}: SeedOptions = {}) => {
  const storage = getObjectStorage();
  let photosSkipped = false;
  const upload = async (file: string, storageKey: string) => {
    try {
      await storage.put(storageKey, await readFile(path.join(photosDir, file)), 'image/jpeg');
      return true;
    } catch (error) {
      if (!photosSkipped) console.warn('Demo photos skipped:', (error as Error).message);
      photosSkipped = true;
      return false;
    }
  };

  for (const persona of personaList) {
    const profile = { name: persona.name, email: persona.email, isDemo: true, passwordHash: null };
    await prisma.user.upsert({
      where: { id: persona.id },
      create: { id: persona.id, ...profile },
      update: profile,
    });
  }

  for (const { id, photos, lostDaysAgo, publisherId, ...details } of demoPosts) {
    const data = {
      ...details,
      marks: details.marks ?? null,
      lostAt: lostDaysAgo === undefined ? null : new Date(Date.now() - lostDaysAgo * DAY_MS),
    };
    await prisma.post.upsert({
      where: { id },
      create: { id, publisherId, ...data },
      update: data,
    });

    for (const [position, photo] of photos.entries()) {
      const storageKey = demoPhotoKey(id, photo.file);
      const stored = await prisma.postImage.count({ where: { id: photo.id, storageKey } });
      if (stored && !replacePhotos) continue;
      if (!(await upload(photo.file, storageKey))) continue;
      const image = { storageKey, contentType: 'image/jpeg', position, isPrimary: position === 0 };
      await prisma.postImage.upsert({
        where: { id: photo.id },
        create: { id: photo.id, postId: id, ...image },
        update: image,
      });
    }
  }

  for (const photo of guestPostPhotos) {
    const stored = await storage.get(photo.storageKey).catch(() => null);
    if (!stored || replacePhotos) await upload(photo.file, photo.storageKey);
  }

  return { personas: personaList.length, posts: demoPosts.length, photosSkipped };
};

/** Runs on every start: guests need the demo, but its failure must not stop the API. */
export const ensureDemo = async () => {
  try {
    await seedDemo();
  } catch (error) {
    console.error('Demo could not be prepared; guest mode stays off:', error);
  }
};
