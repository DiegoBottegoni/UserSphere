import { Router } from 'express';
import { verifyUserSession } from '@/infrastructure/middleware/authMiddleware';
import {
  publishPost,
  getSeekingPosts,
  getMyPosts,
  changePostStatus,
} from '@/features/posts/postController';

const router = Router();

router.post('/', verifyUserSession, publishPost);
router.get('/mine', verifyUserSession, getMyPosts);
router.get('/', verifyUserSession, getSeekingPosts);
router.patch('/:id', verifyUserSession, changePostStatus);

export default router;
