import request from 'supertest';
import { app, Person, registerPerson } from '../../helpers/testServer';
import { getPrisma } from '../../helpers/testDb';
import { memoryObjectStorage, setObjectStorage } from '@/infrastructure/storage/objectStorage';

const ID = '00000000-0000-4000-8000-000000000000';
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

const protectedRoutes: [Method, string][] = [
  ['get', '/api/v1/auth/me'],
  ['post', '/api/v1/auth/logout'],
  ['get', '/api/v1/users'],
  ['get', '/api/v1/users/search?q=ada'],
  ['get', `/api/v1/users/${ID}`],
  ['put', `/api/v1/users/${ID}`],
  ['delete', `/api/v1/users/${ID}`],
  ['get', '/api/v1/posts'],
  ['get', '/api/v1/posts/mine'],
  ['post', '/api/v1/posts'],
  ['get', `/api/v1/posts/${ID}`],
  ['put', `/api/v1/posts/${ID}`],
  ['patch', `/api/v1/posts/${ID}`],
  ['post', `/api/v1/posts/${ID}/images`],
  ['get', `/api/v1/posts/${ID}/images/${ID}`],
  ['delete', `/api/v1/posts/${ID}/images/${ID}`],
  ['patch', `/api/v1/posts/${ID}/images/${ID}/primary`],
  ['get', '/api/v1/friendships'],
  ['get', '/api/v1/friendships/pending'],
  ['get', '/api/v1/friendships/pending/sent'],
  ['post', `/api/v1/friendships/${ID}`],
  ['put', `/api/v1/friendships/${ID}/accept`],
  ['patch', `/api/v1/friendships/${ID}/reject`],
  ['patch', `/api/v1/friendships/${ID}/block`],
  ['delete', `/api/v1/friendships/${ID}`],
  ['get', '/api/v1/messages/last'],
  ['post', '/api/v1/messages'],
  ['get', `/api/v1/messages/${ID}`],
  ['patch', `/api/v1/messages/${ID}/read`],
  ['delete', `/api/v1/messages/with/${ID}`],
  ['delete', `/api/v1/messages/${ID}`],
];

describe('HTTP permissions', () => {
  it.each(protectedRoutes)('%s %s answers 401 without a session', async (method, path) => {
    const response = await request(app)[method](path).expect(401);

    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  describe('with three people', () => {
    let ada: Person;
    let bob: Person;
    let carol: Person;

    beforeEach(async () => {
      setObjectStorage(memoryObjectStorage());
      ada = await registerPerson('ada@example.com', 'Ada');
      bob = await registerPerson('bob@example.com', 'Bob');
      carol = await registerPerson('carol@example.com', 'Carol');
    });

    it('lets only the admin list every account', async () => {
      await ada.agent.get('/api/v1/users').expect(403);

      await getPrisma().user.update({ where: { id: ada.id }, data: { role: 'ADMIN' } });

      await ada.agent.get('/api/v1/users').expect(200);
    });

    it('lets only the account owner change or delete it', async () => {
      await bob.agent.put(`/api/v1/users/${ada.id}`).send({ name: 'X' }).expect(403);
      await bob.agent.delete(`/api/v1/users/${ada.id}`).expect(403);

      await ada.agent.put(`/api/v1/users/${ada.id}`).send({ name: 'Ada L.' }).expect(200);
    });

    it('lets anyone read a post but only its publisher change it', async () => {
      const post = await ada.agent
        .post('/api/v1/posts')
        .send({ name: 'Luna', description: 'Busca casa' })
        .expect(201);
      const postPath = `/api/v1/posts/${post.body.id}`;
      const withPhoto = await ada.agent
        .post(`${postPath}/images`)
        .attach('photos', jpeg, 'luna.jpg')
        .expect(201);
      const imagePath = `${postPath}/images/${withPhoto.body.images[0].id}`;

      await bob.agent.get(postPath).expect(200);
      await bob.agent.get(imagePath).expect(200);

      await bob.agent.put(postPath).send({ name: 'Mía', description: 'Robada' }).expect(403);
      await bob.agent.patch(postPath).send({ status: 'ADOPTADO' }).expect(403);
      await bob.agent.post(`${postPath}/images`).attach('photos', jpeg, 'x.jpg').expect(403);
      await bob.agent.patch(`${imagePath}/primary`).expect(403);
      await bob.agent.delete(imagePath).expect(403);

      await ada.agent.patch(postPath).send({ status: 'RESERVADO' }).expect(200);
      await ada.agent.delete(imagePath).expect(200);
    });

    it('lets only the invited person answer a request, and only members end it', async () => {
      const sent = await ada.agent.post(`/api/v1/friendships/${bob.id}`).expect(201);
      const path = `/api/v1/friendships/${sent.body.id}`;

      await ada.agent.put(`${path}/accept`).expect(403);
      await carol.agent.put(`${path}/accept`).expect(403);
      await carol.agent.patch(`${path}/reject`).expect(403);
      await carol.agent.patch(`${path}/block`).expect(403);

      await bob.agent.put(`${path}/accept`).expect(200);

      await carol.agent.delete(path).expect(403);
      await ada.agent.delete(path).expect(200);
    });

    it('lets only the receiver mark a message as read, and only the sender delete it', async () => {
      const sent = await ada.agent
        .post('/api/v1/messages')
        .send({ receiverId: bob.id, content: 'Hola Bob' })
        .expect(201);
      const path = `/api/v1/messages/${sent.body.id}`;

      await ada.agent.patch(`${path}/read`).expect(400);
      await carol.agent.patch(`${path}/read`).expect(403);
      await bob.agent.patch(`${path}/read`).expect(200);

      await bob.agent.delete(path).expect(403);
      await carol.agent.delete(path).expect(403);
      await ada.agent.delete(path).expect(200);
    });

    it('keeps a conversation private to its two people', async () => {
      await ada.agent
        .post('/api/v1/messages')
        .send({ receiverId: bob.id, content: 'Solo para Bob' })
        .expect(201);

      const fromCarol = await carol.agent.get(`/api/v1/messages/${bob.id}`).expect(200);
      expect(fromCarol.body).toEqual([]);

      const fromBob = await bob.agent.get(`/api/v1/messages/${ada.id}`).expect(200);
      expect(fromBob.body).toHaveLength(1);
    });
  });
});
