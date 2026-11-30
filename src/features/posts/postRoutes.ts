import { Router } from 'express';
import { verifyUserSession } from '@/infrastructure/middleware/authMiddleware';
import {
  publishPost,
  getSeekingPosts,
  getMyPosts,
  getOnePost,
  editPost,
  changePostStatus,
} from '@/features/posts/postController';

const router = Router();

router.post('/', verifyUserSession, publishPost);
router.get('/mine', verifyUserSession, getMyPosts);
router.get('/', verifyUserSession, getSeekingPosts);
router.get('/:id', verifyUserSession, getOnePost);
router.put('/:id', verifyUserSession, editPost);
router.patch('/:id', verifyUserSession, changePostStatus);

export default router;
