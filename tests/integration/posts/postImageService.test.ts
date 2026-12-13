import { createPost } from '@/features/posts/postService';
import {
  addPostImages,
  makePostImagePrimary,
  readPostImage,
  removePostImage,
} from '@/features/posts/postImageService';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import { ForbiddenError } from '@/infrastructure/errors/ForbiddenError';
import { prisma } from '@/infrastructure/prisma/client';
import { memoryObjectStorage, setObjectStorage } from '@/infrastructure/storage/objectStorage';

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

describe('post photos', () => {
  let aliceId: string;
  let bobId: string;

  beforeEach(async () => {
    setObjectStorage(memoryObjectStorage());
    const alice = await prisma.user.create({
      data: { name: 'Alice', email: `alice-photo-${Date.now()}@test.com`, passwordHash: 'hash' },
    });
    const bob = await prisma.user.create({
      data: { name: 'Bob', email: `bob-photo-${Date.now()}@test.com`, passwordHash: 'hash' },
    });
    aliceId = alice.id;
    bobId = bob.id;
  });

  const publish = () => createPost(aliceId, { name: 'Luna', description: 'Gata que busca casa' });

  it('stores up to three photos and keeps one primary', async () => {
    const post = await publish();

    const withFirst = await addPostImages(post.id, aliceId, [jpeg], null);
    expect(withFirst.images).toHaveLength(1);
    expect(withFirst.images[0]?.isPrimary).toBe(true);

    const withSecond = await addPostImages(post.id, aliceId, [jpeg, png], 1);
    expect(withSecond.images).toHaveLength(3);
    expect(withSecond.images.filter(image => image.isPrimary)).toHaveLength(1);
    expect(withSecond.images[2]?.isPrimary).toBe(true);

    const primary = withSecond.images.find(image => image.isPrimary);
    const stored = await readPostImage(post.id, primary!.id, aliceId);
    expect(stored.contentType).toBe('image/png');

    await expect(addPostImages(post.id, aliceId, [jpeg], null)).rejects.toBeInstanceOf(
      BadRequestError
    );
  });

  it('rejects a file that is not a photo and a photo from someone else', async () => {
    const post = await publish();
    await expect(addPostImages(post.id, aliceId, [Buffer.from('hola')], null)).rejects.toThrow(
      'Photos must be JPEG, PNG, or WebP'
    );
    await expect(addPostImages(post.id, bobId, [jpeg], null)).rejects.toBeInstanceOf(
      ForbiddenError
    );
  });

  it('promotes another photo when the primary one is removed', async () => {
    const post = await publish();
    const saved = await addPostImages(post.id, aliceId, [jpeg, png], 0);
    const primary = saved.images.find(image => image.isPrimary);
    const other = saved.images.find(image => !image.isPrimary);

    const remaining = await removePostImage(post.id, aliceId, primary!.id);
    expect(remaining.images).toHaveLength(1);
    expect(remaining.images[0]?.id).toBe(other?.id);
    expect(remaining.images[0]?.isPrimary).toBe(true);

    const switched = await addPostImages(post.id, aliceId, [jpeg], null);
    const next = switched.images.find(image => image.id !== other?.id);
    const chosen = await makePostImagePrimary(post.id, aliceId, next!.id);
    expect(chosen.images.find(image => image.isPrimary)?.id).toBe(next?.id);
  });
});
