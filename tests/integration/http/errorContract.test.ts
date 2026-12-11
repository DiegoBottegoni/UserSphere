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

const expectError = (body: unknown, code: string) => {
  expect(body).toEqual({ error: { code, message: expect.any(String) } });
};

describe('HTTP error contract', () => {
  it('answers malformed JSON with 400', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":')
      .expect(400);

    expectError(response.body, 'INVALID_JSON');
  });

  it('answers an unknown route with a JSON 404', async () => {
    const response = await request(app).get('/api/v1/nothing-here').expect(404);

    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Route not found: GET /api/v1/nothing-here' },
    });
  });

  it('answers a request without a session with 401', async () => {
    const response = await request(app).get('/api/v1/posts').expect(401);

    expectError(response.body, 'UNAUTHORIZED');
  });

  it('answers a missing post with 404', async () => {
    const { agent } = await register('ada@example.com');

    const response = await agent
      .get('/api/v1/posts/00000000-0000-0000-0000-000000000000')
      .expect(404);

    expectError(response.body, 'NOT_FOUND');
  });

  it('answers editing another person with 403', async () => {
    const other = await register('other@example.com');
    const { agent } = await register('ada@example.com');

    const response = await agent.put(`/api/v1/users/${other.id}`).send({ name: 'X' }).expect(403);

    expectError(response.body, 'FORBIDDEN');
  });

  it('answers a duplicated friendship request with 409', async () => {
    const other = await register('other@example.com');
    const { agent } = await register('ada@example.com');

    await agent.post(`/api/v1/friendships/${other.id}`).expect(201);
    const response = await agent.post(`/api/v1/friendships/${other.id}`).expect(409);

    expectError(response.body, 'CONFLICT');
  });

  it('answers an invalid post with 400', async () => {
    const { agent } = await register('ada@example.com');

    const response = await agent
      .post('/api/v1/posts')
      .send({ name: '', description: '' })
      .expect(400);

    expect(response.body).toEqual({
      error: {
        code: 'BAD_REQUEST',
        message: 'Invalid input',
        details: { fields: { 'body.name': 'Required', 'body.description': 'Required' } },
      },
    });
  });
});
