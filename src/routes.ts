import { Router } from 'express';
import authRoutes from '@/features/auth/authRoutes';
import userRoutes from '@/features/users/userRoutes';
import friendshipRoutes from '@/features/friendships/friendshipRoutes';
import messageRoutes from '@/features/messages/messageRoutes';
import postRoutes from '@/features/posts/postRoutes';

/** Where each feature is mounted. The docs test reads this same table. */
export const apiRoutes: [prefix: string, router: Router][] = [
  ['/api/v1/auth', authRoutes],
  ['/api/v1/users', userRoutes],
  ['/api/v1/friendships', friendshipRoutes],
  ['/api/v1/messages', messageRoutes],
  ['/api/v1/posts', postRoutes],
];
