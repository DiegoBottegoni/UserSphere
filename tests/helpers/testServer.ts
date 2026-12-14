import request from 'supertest';
// The app is loaded through the server: the controllers import `io` from it.
import { app } from '@/server';

export { app };

export const testServer = () => request(app);

export type Person = { agent: ReturnType<typeof request.agent>; id: string; email: string };

/** Registers a person and returns an agent that keeps their session cookies. */
export const registerPerson = async (email: string, name = 'Ada'): Promise<Person> => {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/v1/auth/register')
    .send({ name, email, password: 'unaClave123' })
    .expect(201);
  return { agent, id: response.body.user.id, email };
};

/** Reads one cookie from a Set-Cookie header. */
export const cookieFrom = (response: request.Response, name: string) => {
  const header = response.headers['set-cookie'] as unknown as string[] | undefined;
  return header?.find(cookie => cookie.startsWith(`${name}=`));
};
