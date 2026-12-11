import { Router } from 'express';
import {
  register,
  login,
  logout,
  me,
  refresh,
  googleLogin,
  googleCallback,
} from './authController';
import { verifyUserSession } from '@/infrastructure/middleware/authMiddleware';
import { validate } from '@/infrastructure/middleware/validate';
import { loginBody, registerBody } from './authSchemas';

const router = Router();

router.post('/register', validate({ body: registerBody }), register);
router.post('/login', validate({ body: loginBody }), login);
router.post('/refresh', refresh);

router.get('/google', googleLogin);
router.get('/google/callback', googleCallback);

router.get('/me', verifyUserSession, me);
router.post('/logout', verifyUserSession, logout);

export default router;
