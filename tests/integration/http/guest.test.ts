import request from 'supertest';
import { Role } from '@prisma/client';
import { app, Person, registerPerson } from '../../helpers/testServer';
import { prisma } from '@/infrastructure/prisma/client';
import {
  memoryObjectStorage,
  ObjectStorage,
  setObjectStorage,
  unconfiguredObjectStorage,
} from '@/infrastructure/storage/objectStorage';
import { clearRateLimits } from '@/infrastructure/middleware/rateLimit';
import { ensureDemo, seedDemo } from '@/features/demo/demoSeed';
import { demoPosts, guestPostPhotos, personas } from '@/features/demo/demoContent';
import { GUEST_TTL_MS, MAX_ACTIVE_GUESTS } from '@/features/demo/guestService';
import { GUEST_POST_LIMIT } from '@/features/posts/postService';

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
const toto = demoPosts[0]!;

const startGuest = async (): Promise<Person> => {
  const agent = request.agent(app);
  const response = await agent.post('/api/v1/auth/guest').expect(201);
  return { agent, id: response.body.user.id, email: response.body.user.email };
};

const eventually = async <T>(read: () => Promise<T>, done: (value: T) => boolean) => {
  for (let attempt = 0; attempt < 50; attempt++) {
    const value = await read();
    if (done(value)) return value;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  throw new Error('Condition not met in time');
};

describe('guest mode', () => {
  let storage: ObjectStorage;
  const previousDelay = process.env.DEMO_REPLY_DELAY_MS;

  beforeAll(() => {
    process.env.DEMO_REPLY_DELAY_MS = '0';
  });

  afterAll(() => {
    if (previousDelay === undefined) delete process.env.DEMO_REPLY_DELAY_MS;
    else process.env.DEMO_REPLY_DELAY_MS = previousDelay;
    setObjectStorage(memoryObjectStorage());
  });

  beforeEach(async () => {
    clearRateLimits();
    storage = memoryObjectStorage();
    setObjectStorage(storage);
    await seedDemo();
  });

  it('seeds the demo again without duplicating anything', async () => {
    const put = jest.spyOn(storage, 'put');
    await seedDemo();
    expect(put).not.toHaveBeenCalled();

    await seedDemo({ replacePhotos: true });
    expect(put).toHaveBeenCalledTimes(demoPosts.length + guestPostPhotos.length);

    expect(await prisma.user.count({ where: { isDemo: true } })).toBe(3);
    expect(await prisma.post.count()).toBe(demoPosts.length);
    expect(await prisma.postImage.count()).toBe(demoPosts.length);
    expect(await storage.get(guestPostPhotos[0]!.storageKey)).not.toBeNull();
  });

  it('still seeds the personas and posts when photos cannot be stored', async () => {
    await prisma.user.deleteMany({ where: { isDemo: true } });
    setObjectStorage(unconfiguredObjectStorage());
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    const result = await seedDemo();

    expect(result.photosSkipped).toBe(true);
    expect(await prisma.post.count()).toBe(demoPosts.length);
    expect(await prisma.postImage.count()).toBe(0);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('a failed preparation leaves guest mode off without stopping the API', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const upsert = jest.spyOn(prisma.user, 'upsert').mockRejectedValueOnce(new Error('db down'));

    await expect(ensureDemo()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledTimes(1);

    upsert.mockRestore();
    error.mockRestore();
  });

  it('is unavailable until the demo is seeded', async () => {
    await prisma.user.deleteMany({ where: { isDemo: true } });

    const response = await request(app).post('/api/v1/auth/guest').expect(503);
    expect(response.body.error.code).toBe('SERVICE_UNAVAILABLE');
  });

  it('opens a 24 hour visit with its own post, a contact and a welcome message', async () => {
    const before = Date.now();
    const response = await request(app).post('/api/v1/auth/guest').expect(201);
    const { user } = response.body;

    expect(user.role).toBe(Role.GUEST);
    const expiresAt = new Date(user.expiresAt).getTime();
    expect(expiresAt).toBeGreaterThanOrEqual(before + GUEST_TTL_MS);
    expect(expiresAt).toBeLessThanOrEqual(Date.now() + GUEST_TTL_MS);
    expect(String(response.headers['set-cookie'])).toContain('accessToken=');

    const guest = await startGuest();
    const mine = await guest.agent.get('/api/v1/posts/mine').expect(200);
    expect(mine.body).toHaveLength(1);
    const [luna] = mine.body;
    expect(luna.name).toBe('Luna');
    expect(luna.images).toHaveLength(guestPostPhotos.length);
    await guest.agent.get(`/api/v1/posts/${luna.id}/images/${luna.images[0].id}`).expect(200);

    const friends = await guest.agent.get('/api/v1/friendships').expect(200);
    expect(JSON.stringify(friends.body)).toContain(personas.refugio.id);
    const pending = await guest.agent.get('/api/v1/friendships/pending').expect(200);
    expect(JSON.stringify(pending.body)).toContain(personas.martin.id);
    const conversation = await guest.agent
      .get(`/api/v1/messages/${personas.refugio.id}`)
      .expect(200);
    expect(JSON.stringify(conversation.body)).toContain('modo invitado');
  });

  describe('two separate worlds', () => {
    let ada: Person;
    let guest: Person;
    let adaPostId: string;
    let adaImageId: string;

    beforeEach(async () => {
      ada = await registerPerson('ada@example.com', 'Ada Méndez');
      const post = await ada.agent
        .post('/api/v1/posts')
        .send({ name: 'Firulais', description: 'Busca casa' })
        .expect(201);
      adaPostId = post.body.id;
      const photos = await ada.agent
        .post(`/api/v1/posts/${adaPostId}/images`)
        .attach('photos', jpeg, 'a.jpg')
        .expect(201);
      adaImageId = photos.body.images[0].id;
      guest = await startGuest();
    });

    it('a guest sees the demo and themself, never registered people', async () => {
      const listed = await guest.agent.get('/api/v1/posts').expect(200);
      const ids = listed.body.map((post: { id: string }) => post.id);
      expect(ids).toEqual(expect.arrayContaining(demoPosts.map(post => post.id)));
      expect(ids).not.toContain(adaPostId);

      await guest.agent.get(`/api/v1/posts/${adaPostId}`).expect(404);
      await guest.agent.get(`/api/v1/posts/${adaPostId}/images/${adaImageId}`).expect(404);
      await guest.agent.get(`/api/v1/users/${ada.id}`).expect(404);
      await guest.agent.get(`/api/v1/users/${personas.caro.id}`).expect(200);

      const search = await guest.agent
        .get('/api/v1/users/search')
        .query({ q: 'Méndez' })
        .expect(200);
      const found = search.body.map((user: { id: string }) => user.id);
      expect(found).toContain(personas.caro.id);
      expect(found).not.toContain(ada.id);
    });

    it('a guest cannot write to registered people', async () => {
      await guest.agent
        .post('/api/v1/messages')
        .send({ receiverId: ada.id, content: 'hola' })
        .expect(404);
      await guest.agent.post(`/api/v1/friendships/${ada.id}`).expect(404);
      expect(await prisma.message.count({ where: { receiverId: ada.id } })).toBe(0);
    });

    it('registered people never see the demo or guests', async () => {
      const listed = await ada.agent.get('/api/v1/posts').expect(200);
      expect(listed.body.map((post: { id: string }) => post.id)).toEqual([adaPostId]);

      await ada.agent.get(`/api/v1/posts/${toto.id}`).expect(404);
      await ada.agent.get(`/api/v1/posts/${toto.id}/images/${toto.photos[0]!.id}`).expect(404);
      await ada.agent.get(`/api/v1/users/${guest.id}`).expect(404);
      await ada.agent.get(`/api/v1/users/${personas.refugio.id}`).expect(404);

      for (const q of ['Invitado', 'Refugio', 'demo.invalid', 'guest.invalid']) {
        const search = await ada.agent.get(`/api/v1/users/search?q=${q}`).expect(200);
        expect(search.body).toEqual([]);
      }

      await ada.agent
        .post('/api/v1/messages')
        .send({ receiverId: guest.id, content: 'hola' })
        .expect(404);
      await ada.agent
        .post('/api/v1/messages')
        .send({ receiverId: personas.refugio.id, content: 'hola' })
        .expect(404);
      await ada.agent.post(`/api/v1/friendships/${personas.caro.id}`).expect(404);
    });

    it('two guests do not see each other', async () => {
      const other = await startGuest();
      const [luna] = (await guest.agent.get('/api/v1/posts/mine').expect(200)).body;

      await other.agent.get(`/api/v1/posts/${luna.id}`).expect(404);
      await other.agent.get(`/api/v1/users/${guest.id}`).expect(404);
      await other.agent
        .post('/api/v1/messages')
        .send({ receiverId: guest.id, content: 'hola' })
        .expect(404);
    });
  });

  it('a guest can rename themself but not change email or password', async () => {
    const guest = await startGuest();

    await guest.agent.put(`/api/v1/users/${guest.id}`).send({ name: 'Diego' }).expect(200);
    const email = await guest.agent
      .put(`/api/v1/users/${guest.id}`)
      .send({ email: 'yo@example.com' })
      .expect(403);
    expect(email.body.error.code).toBe('FORBIDDEN');
    await guest.agent
      .put(`/api/v1/users/${guest.id}`)
      .send({ password: 'otraClave123' })
      .expect(403);
  });

  it(`a guest can keep up to ${GUEST_POST_LIMIT} posts`, async () => {
    const guest = await startGuest();
    const publish = () =>
      guest.agent.post('/api/v1/posts').send({ name: 'Otro', description: 'Prueba' });

    for (let posts = 1; posts < GUEST_POST_LIMIT; posts++) await publish().expect(201);
    const refused = await publish().expect(403);
    expect(refused.body.error.message).toContain(String(GUEST_POST_LIMIT));
  });

  it('personas answer messages and accept friendship requests', async () => {
    const guest = await startGuest();

    await guest.agent
      .post('/api/v1/messages')
      .send({ receiverId: personas.caro.id, content: '¿Apareció Coco?' })
      .expect(201);
    const replies = await eventually(
      () =>
        prisma.message.findMany({ where: { senderId: personas.caro.id, receiverId: guest.id } }),
      found => found.length > 0
    );
    expect(replies[0]?.content).toBe(personas.caro.replies[0]);

    await guest.agent.post(`/api/v1/friendships/${personas.caro.id}`).expect(201);
    await eventually(
      () =>
        prisma.friendship.findFirst({
          where: { requesterId: guest.id, receiverId: personas.caro.id },
        }),
      friendship => friendship?.status === 'ACCEPTED'
    );
  });

  it('ends the visit when it expires and purges it with its photos', async () => {
    const guest = await startGuest();
    const keys = (
      await prisma.postImage.findMany({ where: { post: { publisherId: guest.id } } })
    ).map(image => image.storageKey);
    expect(keys).toHaveLength(guestPostPhotos.length);

    await prisma.user.update({
      where: { id: guest.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const me = await guest.agent.get('/api/v1/auth/me').expect(401);
    expect(me.body.error.message).toBe('Guest session expired');
    await guest.agent.post('/api/v1/auth/refresh').expect(401);

    await startGuest();

    expect(await prisma.user.findUnique({ where: { id: guest.id } })).toBeNull();
    for (const key of keys) expect(await storage.get(key)).toBeNull();
    expect(await storage.get(guestPostPhotos[0]!.storageKey)).not.toBeNull();
  });

  it('limits how many visits one address can open', async () => {
    for (let visit = 0; visit < 5; visit++) await startGuest();

    const refused = await request(app).post('/api/v1/auth/guest').expect(429);
    expect(refused.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('refuses new visits while the guest area is full', async () => {
    const expiresAt = new Date(Date.now() + GUEST_TTL_MS);
    await prisma.user.createMany({
      data: Array.from({ length: MAX_ACTIVE_GUESTS }, (_, n) => ({
        name: 'Invitado',
        email: `lleno-${n}@guest.invalid`,
        role: Role.GUEST,
        expiresAt,
      })),
    });

    const full = await request(app).post('/api/v1/auth/guest').expect(503);
    expect(full.body.error.message).toContain('full');
  });

  it('deleting an account also deletes its stored photos', async () => {
    const ada = await registerPerson('ada@example.com');
    const post = await ada.agent
      .post('/api/v1/posts')
      .send({ name: 'Firulais', description: 'Busca casa' })
      .expect(201);
    await ada.agent
      .post(`/api/v1/posts/${post.body.id}/images`)
      .attach('photos', jpeg, 'a.jpg')
      .expect(201);
    const [image] = await prisma.postImage.findMany({ where: { postId: post.body.id } });

    await ada.agent.delete(`/api/v1/users/${ada.id}`).expect(204);

    expect(await storage.get(image!.storageKey)).toBeNull();
  });
});
