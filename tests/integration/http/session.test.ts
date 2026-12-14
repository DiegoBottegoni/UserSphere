import request from 'supertest';
import { app, cookieFrom, registerPerson } from '../../helpers/testServer';

const onlyValue = (cookie: string | undefined) => cookie?.split(';')[0] ?? '';

describe('HTTP sessions and cookies', () => {
  it('sets both session cookies as httpOnly and lax on register', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Ada', email: 'ada@example.com', password: 'unaClave123' })
      .expect(201);

    for (const name of ['accessToken', 'refreshToken']) {
      const cookie = cookieFrom(response, name);
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/SameSite=Lax/);
    }
    expect(response.body.user).not.toHaveProperty('passwordHash');
  });

  it('opens a session on login that /me recognises', async () => {
    await registerPerson('ada@example.com');
    const agent = request.agent(app);

    await agent
      .post('/api/v1/auth/login')
      .send({ email: 'ada@example.com', password: 'wrong-password' })
      .expect(401);
    await agent
      .post('/api/v1/auth/login')
      .send({ email: 'ada@example.com', password: 'unaClave123' })
      .expect(200);

    const me = await agent.get('/api/v1/auth/me').expect(200);
    expect(me.body.user.email).toBe('ada@example.com');
  });

  it('rejects /me without a cookie or with a forged token', async () => {
    await request(app).get('/api/v1/auth/me').expect(401);
    await request(app).get('/api/v1/auth/me').set('Cookie', 'accessToken=forged').expect(401);
  });

  it('rotates the refresh cookie and revokes every session when an old one comes back', async () => {
    const { agent } = await registerPerson('ada@example.com');
    const first = await agent.post('/api/v1/auth/refresh').expect(200);
    const stolen = onlyValue(cookieFrom(first, 'refreshToken'));

    const second = await agent.post('/api/v1/auth/refresh').expect(200);
    expect(onlyValue(cookieFrom(second, 'refreshToken'))).not.toBe(stolen);

    await request(app).post('/api/v1/auth/refresh').set('Cookie', stolen).expect(401);

    await agent.post('/api/v1/auth/refresh').expect(401);
  });

  it('closes the session on logout, even for a copied access cookie', async () => {
    const register = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Ada', email: 'ada@example.com', password: 'unaClave123' })
      .expect(201);
    const cookies = ['accessToken', 'refreshToken'].map(name =>
      onlyValue(cookieFrom(register, name))
    );

    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookies)
      .expect(200);
    expect(cookieFrom(logout, 'accessToken')).toMatch(/Expires=Thu, 01 Jan 1970/);

    await request(app).get('/api/v1/auth/me').set('Cookie', cookies).expect(401);
    await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies).expect(401);
  });

  it('ends the session when the account is deleted', async () => {
    const { agent, id } = await registerPerson('ada@example.com');

    await agent.delete(`/api/v1/users/${id}`).expect(204);

    await agent.get('/api/v1/auth/me').expect(401);
    await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ada@example.com', password: 'unaClave123' })
      .expect(401);
  });
});
