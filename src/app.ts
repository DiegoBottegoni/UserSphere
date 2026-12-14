import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'path';

import { apiRoutes } from '@/routes';
import { openApiDocument } from '@/docs/openapi';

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

  for (const [prefix, router] of apiRoutes) app.use(prefix, router);

  app.get('/docs/openapi.json', (_req, res) => {
    res.json(openApiDocument);
  });
  app.use('/docs', express.static(path.join(__dirname, '../docs')));
  app.get('/', (_req, res) => res.redirect('/docs'));

  app.use(notFound);
  app.use(errorHandler);

  return app;
};
