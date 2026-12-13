import { io as Client, Socket } from 'socket.io-client';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { Role } from '@prisma/client';
import { server } from '@/server';
import { createUser } from '@/features/users/userService';
import { prisma } from '@/infrastructure/prisma/client';

const sessionCookie = (userId: string) => {
  const token = jwt.sign({ id: userId }, process.env.JWT_ACCESS_SECRET!, { expiresIn: '15m' });
  return `accessToken=${token}`;
};

describe('Socket Integration Tests', () => {
  let aliceId: string;
  let bobId: string;
  let aliceSocket: Socket;
  let bobSocket: Socket;
  let serverUrl = '';

  beforeAll(async () => {
    await new Promise<void>(resolve => {
      server.listen(0, () => resolve());
    });
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Test server did not bind a port');
    }
    serverUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    // Cleanup sockets
    if (aliceSocket) aliceSocket.close();
    if (bobSocket) bobSocket.close();

    // Close server
    await new Promise<void>(resolve => server.close(() => resolve()));
  });

  test('should exchange messages between Alice and Bob', async () => {
    // 1. Create Users (Must be done inside test because beforeEach wipes DB)
    const alice = await createUser({
      name: 'Alice Socket',
      email: `alice-${Date.now()}@test.com`,
      password: 'password123',
    });
    aliceId = alice.id;

    const bob = await createUser({
      name: 'Bob Socket',
      email: `bob-${Date.now()}@test.com`,
      password: 'password123',
    });
    bobId = bob.id;

    aliceSocket = Client(serverUrl, {
      extraHeaders: { Cookie: sessionCookie(aliceId) },
      reconnection: false,
    });
    bobSocket = Client(serverUrl, {
      extraHeaders: { Cookie: sessionCookie(bobId) },
      reconnection: false,
    });

    await new Promise<void>(resolve => {
      let connectedCount = 0;
      const onConnect = () => {
        connectedCount++;
        if (connectedCount === 2) resolve();
      };
      aliceSocket.on('connect', onConnect);
      bobSocket.on('connect', onConnect);
    });

    const messageContent = 'Hello Bob from test!';

    // Setup listener on Bob BEFORE sending
    const receivePromise = new Promise<{ id: string; content: string; senderId: string }>(
      resolve => {
        bobSocket.on('message:new', msg => {
          resolve(msg);
        });
      }
    );

    await request(server)
      .post('/api/v1/messages')
      .set('Cookie', sessionCookie(aliceId))
      .send({ receiverId: bobId, content: messageContent })
      .expect(201);

    const receivedMsg = await receivePromise;

    expect(receivedMsg).toBeDefined();
    expect(receivedMsg.content).toBe(messageContent);
    expect(receivedMsg.senderId).toBe(aliceId);

    // 5. Send Read Receipt Bob -> Alice
    const readPromise = new Promise<{ id: string; content: string; senderId: string }>(resolve => {
      aliceSocket.on('message:read', msg => {
        resolve(msg);
      });
    });

    bobSocket.emit('message:read', receivedMsg.id);

    const readMsg = await readPromise;
    expect(readMsg.id).toBe(receivedMsg.id);
  }, 10000);

  test('ignores the old message:send event: messages go through REST', async () => {
    const carol = await createUser({
      name: 'Carol',
      email: 'carol@test.com',
      password: 'password123',
    });
    const dave = await createUser({
      name: 'Dave',
      email: 'dave@test.com',
      password: 'password123',
    });
    const socket = Client(serverUrl, {
      extraHeaders: { Cookie: sessionCookie(carol.id) },
      reconnection: false,
    });
    await new Promise<void>(resolve => socket.on('connect', () => resolve()));

    socket.emit('message:send', { receiverId: dave.id, content: 'por atrás' });
    await new Promise(resolve => setTimeout(resolve, 200));
    socket.close();

    const sent = await prisma.message.count({ where: { senderId: carol.id } });
    expect(sent).toBe(0);
  });

  test('profile changes only reach people in the same world', async () => {
    const ada = await createUser({ name: 'Ada', email: 'ada@test.com', password: 'password123' });
    const bob = await createUser({ name: 'Bob', email: 'bob@test.com', password: 'password123' });
    const guest = await prisma.user.create({
      data: {
        name: 'Invitado',
        email: 'invitado@guest.invalid',
        role: Role.GUEST,
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    const connect = async (userId: string) => {
      const socket = Client(serverUrl, {
        extraHeaders: { Cookie: sessionCookie(userId) },
        reconnection: false,
      });
      await new Promise<void>(resolve => socket.on('connect', () => resolve()));
      const updates: { id: string }[] = [];
      socket.on('user:updated', update => updates.push(update));
      return { socket, updates };
    };
    const bobSide = await connect(bob.id);
    const guestSide = await connect(guest.id);

    await request(server)
      .put(`/api/v1/users/${ada.id}`)
      .set('Cookie', sessionCookie(ada.id))
      .send({ name: 'Ada Lovelace' })
      .expect(200);
    await request(server)
      .put(`/api/v1/users/${guest.id}`)
      .set('Cookie', sessionCookie(guest.id))
      .send({ name: 'Diego' })
      .expect(200);
    await new Promise(resolve => setTimeout(resolve, 200));
    bobSide.socket.close();
    guestSide.socket.close();

    expect(bobSide.updates.map(update => update.id)).toEqual([ada.id]);
    expect(guestSide.updates).toEqual([]);
  });

  test('rejects a socket without a session cookie', async () => {
    const anonymous = Client(serverUrl, { reconnection: false });

    await expect(
      new Promise((_resolve, reject) => {
        anonymous.on('connect', () => reject(new Error('connected without a cookie')));
        anonymous.on('connect_error', () => _resolve(undefined));
      })
    ).resolves.toBeUndefined();

    anonymous.close();
  });
});
