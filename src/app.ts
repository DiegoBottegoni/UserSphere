import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'path';

import authRoutes from '@/features/auth/authRoutes';
import userRoutes from '@/features/users/userRoutes';
import friendshipRoutes from '@/features/friendships/friendshipRoutes';
import messageRoutes from '@/features/messages/messageRoutes';
import postRoutes from '@/features/posts/postRoutes';

import { errorHandler, notFound } from '@/infrastructure/middleware/errorHandler';

export const createApp = () => {
  const app = express();

  // Render sits in front as one proxy; without this every visitor shares its IP.
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true,
    })
  );

  app.use(express.json());
  app.use(cookieParser());

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', userRoutes);
  app.use('/api/v1/friendships', friendshipRoutes);
  app.use('/api/v1/messages', messageRoutes);
  app.use('/api/v1/posts', postRoutes);

  app.use('/docs', express.static(path.join(__dirname, '../docs')));

  app.get('/', (_req, res) => {
    res.sendFile(path.join(__dirname, '../docs/api-docs.html'));
  });

  app.use(notFound);
  app.use(errorHandler);

  return app;
};
