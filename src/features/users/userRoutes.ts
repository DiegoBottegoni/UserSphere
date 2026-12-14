import { Router } from 'express';
import { verifyUserSession } from '@/infrastructure/middleware/authMiddleware';
import {
  getUser,
  getUsers,
  updateExistingUser,
  removeUser,
  searchUsers,
} from '@/features/users/userController';

import { verifyRole } from '@/infrastructure/middleware/roleMiddleware';
import { validate } from '@/infrastructure/middleware/validate';
import { searchUsersQuery, updateUserBody, userParams } from '@/features/users/userSchemas';
import { Role } from '@prisma/client';

const router = Router();
const byUser = validate({ params: userParams });

router.get('/search', verifyUserSession, validate({ query: searchUsersQuery }), searchUsers);
router.get('/', verifyUserSession, verifyRole([Role.ADMIN]), getUsers);
router.get('/:id', verifyUserSession, byUser, getUser);
router.put(
  '/:id',
  verifyUserSession,
  validate({ params: userParams, body: updateUserBody }),
  updateExistingUser
);
router.delete('/:id', verifyUserSession, byUser, removeUser);

export default router;
