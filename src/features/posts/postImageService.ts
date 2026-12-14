import { randomUUID } from 'crypto';
import { prisma } from '@/infrastructure/prisma/client';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import { NotFoundError } from '@/infrastructure/errors/NotFoundError';
import { ForbiddenError } from '@/infrastructure/errors/ForbiddenError';
import { getObjectStorage } from '@/infrastructure/storage/objectStorage';
import { PostRepositoryPrisma } from '@/infrastructure/posts/PostRepositoryPrisma';
import { toPostResponseDTO } from '@/domain/posts/mapper/toPostResponseDTO';
import { visibleTo } from '@/infrastructure/users/audienceFilter';
import { loadViewer } from '@/features/users/audienceService';

const postRepository = new PostRepositoryPrisma();

export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

type PhotoType = 'image/jpeg' | 'image/png' | 'image/webp';

const startsWith = (body: Buffer, bytes: number[]) =>
  body.length >= bytes.length && bytes.every((byte, index) => body[index] === byte);

const photoType = (body: Buffer): PhotoType | null => {
  if (startsWith(body, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(body, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (
    body.length >= 12 &&
    body.subarray(0, 4).toString('ascii') === 'RIFF' &&
    body.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
};

const ownedPost = async (postId: string, actorId: string) => {
  const post = await postRepository.findById(postId);
  if (!post) throw new NotFoundError('Post not found');
  if (post.publisherId !== actorId) {
    throw new ForbiddenError('Only the person who published this post can change its photos');
  }
  return post;
};

const reload = async (postId: string) => {
  const post = await postRepository.findById(postId);
  if (!post) throw new NotFoundError('Post not found');
  return toPostResponseDTO(post);
};

export const addPostImages = async (
  postId: string,
  actorId: string,
  files: Buffer[],
  primaryIndex: number | null
) => {
  if (files.length === 0) throw new BadRequestError('Choose a photo');

  const post = await ownedPost(postId, actorId);
  if (post.images.length + files.length > MAX_PHOTOS) {
    throw new BadRequestError('A post can have at most 3 photos');
  }
  if (
    primaryIndex !== null &&
    (!Number.isInteger(primaryIndex) || primaryIndex < 0 || primaryIndex >= files.length)
  ) {
    throw new BadRequestError('Invalid primary photo');
  }

  const prepared = files.map(buffer => {
    if (buffer.length > MAX_PHOTO_BYTES) {
      throw new BadRequestError('Each photo can be at most 2 MB');
    }
    const contentType = photoType(buffer);
    if (!contentType) throw new BadRequestError('Photos must be JPEG, PNG, or WebP');
    const id = randomUUID();
    return { id, buffer, contentType, key: `posts/${postId}/${id}` };
  });

  const chosen = primaryIndex === null ? prepared[0] : prepared[primaryIndex];
  const makePrimary = primaryIndex !== null || !post.images.some(image => image.isPrimary);
  const primaryId = makePrimary ? chosen?.id : null;

  const storage = getObjectStorage();
  const stored: string[] = [];
  try {
    for (const photo of prepared) {
      await storage.put(photo.key, photo.buffer, photo.contentType);
      stored.push(photo.key);
    }

    const start = post.images.reduce((max, image) => Math.max(max, image.position), -1) + 1;
    await prisma.$transaction(async tx => {
      if (primaryId) {
        await tx.postImage.updateMany({ where: { postId }, data: { isPrimary: false } });
      }
      await tx.postImage.createMany({
        data: prepared.map((photo, index) => ({
          id: photo.id,
          postId,
          storageKey: photo.key,
          contentType: photo.contentType,
          position: start + index,
          isPrimary: photo.id === primaryId,
        })),
      });
    });
  } catch (error) {
    await Promise.all(stored.map(key => storage.delete(key).catch(() => undefined)));
    throw error;
  }

  return reload(postId);
};

export const removePostImage = async (postId: string, actorId: string, imageId: string) => {
  const post = await ownedPost(postId, actorId);
  const image = post.images.find(item => item.id === imageId);
  if (!image) throw new NotFoundError('Photo not found');

  await getObjectStorage().delete(image.storageKey);
  await prisma.postImage.delete({ where: { id: image.id } });

  if (image.isPrimary) {
    const next = await prisma.postImage.findFirst({
      where: { postId },
      orderBy: { position: 'asc' },
    });
    if (next) {
      await prisma.postImage.update({ where: { id: next.id }, data: { isPrimary: true } });
    }
  }

  return reload(postId);
};

export const makePostImagePrimary = async (postId: string, actorId: string, imageId: string) => {
  const post = await ownedPost(postId, actorId);
  const image = post.images.find(item => item.id === imageId);
  if (!image) throw new NotFoundError('Photo not found');

  await prisma.$transaction([
    prisma.postImage.updateMany({ where: { postId }, data: { isPrimary: false } }),
    prisma.postImage.update({ where: { id: image.id }, data: { isPrimary: true } }),
  ]);

  return reload(postId);
};

export const readPostImage = async (postId: string, imageId: string, viewerId: string) => {
  const viewer = await loadViewer(viewerId);
  const image = await prisma.postImage.findFirst({
    where: { id: imageId, postId, post: { publisher: visibleTo(viewer) } },
  });
  if (!image) throw new NotFoundError('Photo not found');

  const stored = await getObjectStorage().get(image.storageKey);
  if (!stored) throw new NotFoundError('Photo not found');
  return stored;
};

/** Deletes the stored files behind every photo of these people. The rows go with the cascade. */
export const deletePhotosOf = async (publisherIds: string[]) => {
  if (publisherIds.length === 0) return;
  const images = await prisma.postImage.findMany({
    where: { post: { publisherId: { in: publisherIds } } },
    select: { storageKey: true },
  });
  const storage = getObjectStorage();
  await Promise.all(images.map(image => storage.delete(image.storageKey).catch(() => undefined)));
};
