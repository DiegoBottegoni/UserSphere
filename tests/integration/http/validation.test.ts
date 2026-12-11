import request from 'supertest';
import { app } from '@/server';

const register = async (email: string) => {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/v1/auth/register')
    .send({ name: 'Ada', email, password: 'unaClave123' })
    .expect(201);
  return { agent, id: response.body.user.id as string };
};

const fieldsOf = (response: request.Response) => {
  expect(response.status).toBe(400);
  expect(response.body.error).toMatchObject({ code: 'BAD_REQUEST', message: 'Invalid input' });
  return Object.keys(response.body.error.details.fields).sort();
};

const longText = (length: number) => 'a'.repeat(length);

describe('Input validation', () => {
  describe('auth', () => {
    it('rejects a register with a bad email and a short password', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({ name: 'Ada', email: 'not-an-email', password: 'short' });

      expect(fieldsOf(response)).toEqual(['body.email', 'body.password']);
    });

    it('rejects a register with fields of the wrong type', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({ name: 42, email: ['a@b.com'], password: true });

      expect(fieldsOf(response)).toEqual(['body.email', 'body.name', 'body.password']);
    });

    it('rejects a login without credentials', async () => {
      const response = await request(app).post('/api/v1/auth/login').send({});

      expect(fieldsOf(response)).toEqual(['body.email', 'body.password']);
    });
  });

  describe('users', () => {
    it('rejects a name that is too long', async () => {
      const { agent, id } = await register('ada@example.com');

      const response = await agent.put(`/api/v1/users/${id}`).send({ name: longText(81) });

      expect(fieldsOf(response)).toEqual(['body.name']);
    });

    it('rejects an id that is not an id', async () => {
      const { agent } = await register('ada@example.com');

      const response = await agent.get('/api/v1/users/not-an-id');

      expect(fieldsOf(response)).toEqual(['params.id']);
    });

    it('rejects a search shorter than 2 characters', async () => {
      const { agent } = await register('ada@example.com');

      const response = await agent.get('/api/v1/users/search').query({ q: ' a ' });

      expect(fieldsOf(response)).toEqual(['query.q']);
    });
  });

  describe('posts', () => {
    const validPost = { name: 'Luna', description: 'Busca casa', type: 'ADOPCION' };

    it('accepts the empty values the form sends', async () => {
      const { agent } = await register('ada@example.com');

      await agent
        .post('/api/v1/posts')
        .send({ ...validPost, size: '', sex: null, neutered: '', lostAt: '', zone: '' })
        .expect(201);
    });

    it('rejects unknown options, long texts and a malformed date', async () => {
      const { agent } = await register('ada@example.com');

      const response = await agent.post('/api/v1/posts').send({
        ...validPost,
        type: 'VENTA',
        size: 'ENORME',
        description: longText(2001),
        lostAt: '01/02/2026',
      });

      expect(fieldsOf(response)).toEqual([
        'body.description',
        'body.lostAt',
        'body.size',
        'body.type',
      ]);
    });

    it('rejects an unknown status', async () => {
      const { agent } = await register('ada@example.com');
      const created = await agent.post('/api/v1/posts').send(validPost).expect(201);

      const response = await agent
        .patch(`/api/v1/posts/${created.body.id}`)
        .send({ status: 'VENDIDO' });

      expect(fieldsOf(response)).toEqual(['body.status']);
    });
  });

  describe('messages', () => {
    it('rejects an empty message and a receiver that is not an id', async () => {
      const { agent } = await register('ada@example.com');

      const response = await agent
        .post('/api/v1/messages')
        .send({ receiverId: 'bob', content: '   ' });

      expect(fieldsOf(response)).toEqual(['body.content', 'body.receiverId']);
    });

    it('rejects a message that is too long', async () => {
      const other = await register('other@example.com');
      const { agent } = await register('ada@example.com');

      const response = await agent
        .post('/api/v1/messages')
        .send({ receiverId: other.id, content: longText(2001) });

      expect(fieldsOf(response)).toEqual(['body.content']);
    });
  });

  describe('friendships', () => {
    it('rejects a friendship id that is not an id', async () => {
      const { agent } = await register('ada@example.com');

      const response = await agent.put('/api/v1/friendships/nope/accept');

      expect(fieldsOf(response)).toEqual(['params.friendshipId']);
    });
  });
});
