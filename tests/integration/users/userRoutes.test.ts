import request from 'supertest';
import { app } from '@/server';
import { getPrisma } from '../../helpers/testDb';

const register = async (email: string) => {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/v1/auth/register')
    .send({ name: 'Ada', email, password: 'unaClave123' })
    .expect(201);
  return { agent, id: response.body.user.id as string };
};

describe('PUT /api/v1/users/:id', () => {
  it('changes the name but ignores the role and the other account fields', async () => {
    const { agent, id } = await register('ada@example.com');

    await agent
      .put(`/api/v1/users/${id}`)
      .send({
        name: 'Ada Lovelace',
        role: 'ADMIN',
        googleId: 'someone-else',
        isOnline: false,
        passwordHash: 'not-a-hash',
      })
      .expect(200);

    const stored = await getPrisma().user.findUniqueOrThrow({ where: { id } });
    expect(stored.name).toBe('Ada Lovelace');
    expect(stored.role).toBe('USER');
    expect(stored.googleId).toBeNull();
    expect(stored.passwordHash).not.toBe('not-a-hash');
  });

  it('keeps the admin list closed after trying to become an admin', async () => {
    const { agent, id } = await register('ada@example.com');

    await agent.put(`/api/v1/users/${id}`).send({ role: 'ADMIN' }).expect(200);

    await agent.get('/api/v1/users').expect(403);
  });

  it('answers 409 when the email belongs to another account', async () => {
    await register('taken@example.com');
    const { agent, id } = await register('ada@example.com');

    await agent.put(`/api/v1/users/${id}`).send({ email: 'taken@example.com' }).expect(409);
  });
});
