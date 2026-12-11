import { Server, Socket } from 'socket.io';
import { Prisma, MessageStatus } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { prisma } from '@/infrastructure/prisma/client';
import { UserRepositoryPrisma } from '@/infrastructure/users/UserRepositoryPrisma';
import { connectedUsers } from '@/infrastructure/socket/connectedUsers';
import { sessionAllows } from '@/infrastructure/auth/refreshSession';
import { z } from 'zod';
import { id, messageContent } from '@/infrastructure/validation/fields';

const socketMessage = z.object({ receiverId: id, content: messageContent });

const userRepository = new UserRepositoryPrisma();

const readCookie = (cookieHeader: string | undefined, name: string) => {
  if (!cookieHeader) return undefined;

  for (const part of cookieHeader.split(';')) {
    const [rawKey, ...rawValue] = part.trim().split('=');
    if (rawKey === name) return decodeURIComponent(rawValue.join('='));
  }

  return undefined;
};

const notify = (io: Server, userId: string, event: string, payload: unknown) => {
  const socketId = connectedUsers.get(userId);
  if (socketId) io.to(socketId).emit(event, payload);
};

const notifyContacts = async (io: Server, userId: string, event: string) => {
  const rows = await prisma.friendship.findMany({
    where: {
      status: 'ACCEPTED',
      OR: [{ requesterId: userId }, { receiverId: userId }],
    },
    select: { requesterId: true, receiverId: true },
  });

  for (const row of rows) {
    const otherId = row.requesterId === userId ? row.receiverId : row.requesterId;
    notify(io, otherId, event, userId);
  }
};

export const setupSocket = (io: Server) => {
  io.use(async (socket, next) => {
    const token = readCookie(socket.handshake.headers.cookie, 'accessToken');
    const secret = process.env.JWT_ACCESS_SECRET;

    if (!token || !secret) {
      next(new Error('Unauthorized'));
      return;
    }

    try {
      const decoded = jwt.verify(token, secret) as { id: string; sid?: string };
      const allowed = await sessionAllows(decoded.sid);
      if (!allowed) {
        next(new Error('Unauthorized'));
        return;
      }
      socket.data.userId = decoded.id;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', async (socket: Socket) => {
    const userId = socket.data.userId as string;
    connectedUsers.set(userId, socket.id);

    socket.on('message:send', async (payload: unknown) => {
      const parsed = socketMessage.safeParse(payload);
      if (!parsed.success) return;
      const { receiverId, content } = parsed.data;
      const senderId = socket.data.userId as string;

      try {
        const receiverSocket = connectedUsers.get(receiverId);
        const initialStatus = receiverSocket ? MessageStatus.DELIVERED : MessageStatus.SENT;

        const message = await prisma.message.create({
          data: {
            senderId,
            receiverId,
            content,
            status: initialStatus,
          },
          include: {
            sender: { select: { id: true, name: true, email: true } },
            receiver: { select: { id: true, name: true, email: true } },
          },
        });

        notify(io, receiverId, 'message:new', message);
        notify(io, senderId, 'message:sent', message);
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
          console.warn('Message send failed: Sender or Receiver not found.');
        } else {
          console.error('Error sending message:', err);
        }
      }
    });

    socket.on('message:read', async (payload: unknown) => {
      const parsed = id.safeParse(payload);
      if (!parsed.success) return;
      const messageId = parsed.data;
      const readerId = socket.data.userId as string;

      try {
        const message = await prisma.message.findUnique({ where: { id: messageId } });
        if (!message || message.receiverId !== readerId) return;

        const updated = await prisma.message.update({
          where: { id: messageId },
          data: { status: MessageStatus.READ },
        });

        const payload = { ...updated, messageId: updated.id, readerId };
        notify(io, updated.senderId, 'message:read', payload);
        notify(io, readerId, 'message:read', payload);
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
          console.warn(`Mark read failed: Message ${messageId} not found.`);
        } else {
          console.error('Error marking message as read:', err);
        }
      }
    });

    socket.on('disconnect', async () => {
      if (connectedUsers.get(userId) === socket.id) {
        connectedUsers.delete(userId);
      }

      try {
        await userRepository.update(userId, {
          isOnline: false,
          lastSeenAt: new Date(),
        });

        await notifyContacts(io, userId, 'user:offline');
      } catch (err) {
        if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025')) {
          console.error('Disconnect error:', err);
        }
      }
    });

    // Listeners go first: events a client emits while this runs would be lost.
    try {
      await userRepository.update(userId, {
        isOnline: true,
        lastSeenAt: new Date(),
      });
      await notifyContacts(io, userId, 'user:online');
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
        socket.disconnect();
        return;
      }
      console.error('Registration error:', err);
    }
  });
};
