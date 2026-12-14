import http from 'http';
import dotenv from 'dotenv';
import { Server as SocketIOServer } from 'socket.io';

import { createApp } from './app';
import { setupSocket } from '@/infrastructure/socket/socketHandler';
import { ensureDemo } from '@/features/demo/demoSeed';

dotenv.config();

const app = createApp();
const server = http.createServer(app);

export const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
  },
});

setupSocket(io);

const PORT = Number(process.env.PORT) || 3000;

if (process.env.NODE_ENV !== 'test') {
  server.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
  });
  void ensureDemo();
}

export { app, server };
