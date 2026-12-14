import { Router } from 'express';
import {
  register,
  login,
  logout,
  me,
  refresh,
  googleLogin,
  googleCallback,
  googleTicket,
  guest,
} from './authController';
import { verifyUserSession } from '@/infrastructure/middleware/authMiddleware';
import { validate } from '@/infrastructure/middleware/validate';
import { rateLimit } from '@/infrastructure/middleware/rateLimit';
import { googleTicketBody, loginBody, registerBody } from './authSchemas';

const router = Router();

router.post('/register', validate({ body: registerBody }), register);
router.post('/login', validate({ body: loginBody }), login);
router.post('/refresh', refresh);
router.post(
  '/guest',
  rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 5,
    message: 'Too many guest visits. Try again later.',
  }),
  guest
);

router.get('/google', googleLogin);
router.get('/google/callback', googleCallback);
router.post('/google/ticket', validate({ body: googleTicketBody }), googleTicket);

router.get('/me', verifyUserSession, me);
router.post('/logout', verifyUserSession, logout);

export default router;
