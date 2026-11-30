import { createPost, listSeekingPosts, updatePostStatus } from '@/features/posts/postService';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import { ForbiddenError } from '@/infrastructure/errors/ForbiddenError';
import { prisma } from '@/infrastructure/prisma/client';

describe('PostService Integration Tests', () => {
  let aliceId: string;
  let bobId: string;

  beforeEach(async () => {
    const alice = await prisma.user.create({
      data: {
        name: 'Alice',
        email: `alice-post-${Date.now()}@test.com`,
        passwordHash: 'hash',
      },
    });
    aliceId = alice.id;

    const bob = await prisma.user.create({
      data: {
        name: 'Bob',
        email: `bob-post-${Date.now()}-b@test.com`,
        passwordHash: 'hash',
      },
    });
    bobId = bob.id;
  });

  it('publishes an adoption post and lists it', async () => {
    const post = await createPost(aliceId, {
      name: '  Luna  ',
      description: '  Gata que busca casa  ',
    });

    expect(post.publisherId).toBe(aliceId);
    expect(post.name).toBe('Luna');
    expect(post.description).toBe('Gata que busca casa');
    expect(post.type).toBe('ADOPCION');
    expect(post.status).toBe('EN_BUSQUEDA');
    expect(post.publisher.name).toBe('Alice');

    const listed = await listSeekingPosts();
    expect(listed.some((item) => item.id === post.id)).toBe(true);
  });

  it('publishes a lost post with the same table', async () => {
    const post = await createPost(aliceId, {
      name: 'Hamster por Callao y Corrientes',
      description: 'Se escapó esta tarde',
      type: 'PERDIDO',
    });

    expect(post.type).toBe('PERDIDO');
    const listed = await listSeekingPosts();
    expect(listed.some((item) => item.id === post.id)).toBe(true);
  });

  it('rejects a post without a name', async () => {
    await expect(
      createPost(aliceId, { name: '   ', description: 'Busca casa' })
    ).rejects.toThrow(BadRequestError);
  });

  it('rejects an unknown type', async () => {
    await expect(
      createPost(aliceId, { name: 'Loro', description: 'Busca casa', type: 'EN_VENTA' })
    ).rejects.toThrow(BadRequestError);
  });

  it('lets the publisher change the status and drops it from the seeking list', async () => {
    const post = await createPost(aliceId, { name: 'Roco', description: 'Busca casa' });

    const updated = await updatePostStatus(post.id, aliceId, 'RESERVADO');

    expect(updated.status).toBe('RESERVADO');
    const listed = await listSeekingPosts();
    expect(listed.some((item) => item.id === post.id)).toBe(false);
  });

  it('refuses a status change from someone else', async () => {
    const post = await createPost(aliceId, { name: 'Nube', description: 'Busca casa' });

    await expect(updatePostStatus(post.id, bobId, 'ADOPTADO')).rejects.toThrow(ForbiddenError);
  });
});
