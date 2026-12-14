import {
  createPost,
  getPost,
  listSeekingPosts,
  updatePost,
  updatePostStatus,
} from '@/features/posts/postService';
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

    const listed = await listSeekingPosts(bobId);
    expect(listed.some(item => item.id === post.id)).toBe(true);
  });

  it('publishes a lost post with the same table', async () => {
    const post = await createPost(aliceId, {
      name: 'Hamster por Callao y Corrientes',
      description: 'Se escapó esta tarde',
      type: 'PERDIDO',
    });

    expect(post.type).toBe('PERDIDO');
    const listed = await listSeekingPosts(bobId);
    expect(listed.some(item => item.id === post.id)).toBe(true);
  });

  it('keeps neutered on an adoption post and drops lost-animal fields', async () => {
    const post = await createPost(aliceId, {
      name: 'Luna',
      description: 'Gata que busca casa',
      type: 'ADOPCION',
      zone: ' Palermo ',
      color: 'Negra',
      size: 'MEDIANO',
      sex: 'HEMBRA',
      age: '2 años',
      breed: 'Cruza',
      neutered: 'SI',
      lostAt: '2026-11-28',
      marks: 'Chapita roja',
    });

    expect(post.zone).toBe('Palermo');
    expect(post.neutered).toBe('SI');
    expect(post.size).toBe('MEDIANO');
    expect(post.lostAt).toBeNull();
    expect(post.marks).toBeNull();
    expect((await getPost(post.id, bobId)).id).toBe(post.id);
  });

  it('keeps the lost date and collar, and drops neutered', async () => {
    const post = await createPost(aliceId, {
      name: 'Hamster por Callao y Corrientes',
      description: 'Se escapó esta tarde',
      type: 'PERDIDO',
      lostAt: '2026-11-28',
      marks: '  Sin collar, mancha blanca  ',
      neutered: 'NO',
    });

    expect(post.neutered).toBeNull();
    expect(post.marks).toBe('Sin collar, mancha blanca');
    expect(post.lostAt?.toISOString()).toBe('2026-11-28T12:00:00.000Z');
  });

  it('rejects an unknown size', async () => {
    await expect(
      createPost(aliceId, { name: 'Loro', description: 'Busca casa', size: 'ENORME' })
    ).rejects.toThrow(BadRequestError);
  });

  it('rejects a post without a name', async () => {
    await expect(createPost(aliceId, { name: '   ', description: 'Busca casa' })).rejects.toThrow(
      BadRequestError
    );
  });

  it('keeps neutered on a transit post and drops lost-animal fields', async () => {
    const post = await createPost(aliceId, {
      name: 'Luna',
      description: 'Busca tránsito',
      type: 'TRANSITO',
      neutered: 'NO',
      lostAt: '2026-11-01',
      marks: 'Chapita',
    });

    expect(post.type).toBe('TRANSITO');
    expect(post.neutered).toBe('NO');
    expect(post.lostAt).toBeNull();
    expect(post.marks).toBeNull();
  });

  it('rejects an unknown type', async () => {
    await expect(
      createPost(aliceId, { name: 'Loro', description: 'Busca casa', type: 'EN_VENTA' })
    ).rejects.toThrow(BadRequestError);
  });

  it('keeps a reserved post on the home list and drops an adopted one', async () => {
    const post = await createPost(aliceId, { name: 'Roco', description: 'Busca casa' });

    const reserved = await updatePostStatus(post.id, aliceId, { status: 'RESERVADO' });
    expect(reserved.status).toBe('RESERVADO');
    expect((await listSeekingPosts(bobId)).some(item => item.id === post.id)).toBe(true);

    const adopted = await updatePostStatus(post.id, aliceId, { status: 'ADOPTADO' });
    expect(adopted.status).toBe('ADOPTADO');
    expect((await listSeekingPosts(bobId)).some(item => item.id === post.id)).toBe(false);
  });

  it('refuses a status change from someone else', async () => {
    const post = await createPost(aliceId, { name: 'Nube', description: 'Busca casa' });

    await expect(updatePostStatus(post.id, bobId, { status: 'ADOPTADO' })).rejects.toThrow(
      ForbiddenError
    );
  });

  it('lets the publisher edit the text and keeps the status and the publication date', async () => {
    const post = await createPost(aliceId, {
      name: 'Luna',
      description: 'Gata que busca casa',
      zone: 'Palermo',
      neutered: 'SI',
    });
    await updatePostStatus(post.id, aliceId, { status: 'RESERVADO' });

    const edited = await updatePost(post.id, aliceId, {
      name: 'Luna negra',
      description: 'Gata que busca casa',
      type: 'ADOPCION',
      zone: 'Belgrano',
      neutered: 'NO',
    });

    expect(edited.name).toBe('Luna negra');
    expect(edited.zone).toBe('Belgrano');
    expect(edited.neutered).toBe('NO');
    expect(edited.status).toBe('RESERVADO');
    expect(edited.publisherId).toBe(aliceId);
    expect(edited.createdAt.toISOString()).toBe(post.createdAt.toISOString());
  });

  it('drops neutered when the publisher turns an adoption post into a lost one', async () => {
    const post = await createPost(aliceId, {
      name: 'Luna',
      description: 'Gata que busca casa',
      neutered: 'SI',
    });

    const edited = await updatePost(post.id, aliceId, {
      name: 'Luna',
      description: 'No la veo',
      type: 'PERDIDO',
      lostAt: '2026-11-28',
      marks: 'Chapita roja',
      neutered: 'SI',
    });

    expect(edited.type).toBe('PERDIDO');
    expect(edited.neutered).toBeNull();
    expect(edited.marks).toBe('Chapita roja');
    expect(edited.lostAt?.toISOString()).toBe('2026-11-28T12:00:00.000Z');
  });

  it('drops the lost date when the publisher turns it back into an adoption', async () => {
    const post = await createPost(aliceId, {
      name: 'Luna',
      description: 'No la veo',
      type: 'PERDIDO',
      lostAt: '2026-11-28',
      marks: 'Chapita roja',
    });

    const edited = await updatePost(post.id, aliceId, {
      name: 'Luna',
      description: 'Busca casa',
      type: 'ADOPCION',
      neutered: 'NO_SE',
      lostAt: '2026-11-28',
      marks: 'Chapita roja',
    });

    expect(edited.type).toBe('ADOPCION');
    expect(edited.neutered).toBe('NO_SE');
    expect(edited.lostAt).toBeNull();
    expect(edited.marks).toBeNull();
  });

  it('refuses an edit from someone else', async () => {
    const post = await createPost(aliceId, { name: 'Nube', description: 'Busca casa' });

    await expect(
      updatePost(post.id, bobId, { name: 'Nube', description: 'Otra cosa' })
    ).rejects.toThrow(ForbiddenError);
    expect((await getPost(post.id, bobId)).description).toBe('Busca casa');
  });
});
