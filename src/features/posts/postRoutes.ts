import { Router } from 'express';
import { verifyUserSession } from '@/infrastructure/middleware/authMiddleware';
import {
  publishPost,
  getSeekingPosts,
  getMyPosts,
  getOnePost,
  editPost,
  changePostStatus,
  receivePhotos,
  addPostImages,
  removePostImage,
  makePostImagePrimary,
  readPostImage,
} from '@/features/posts/postController';

const router = Router();

router.post('/', verifyUserSession, publishPost);
router.get('/mine', verifyUserSession, getMyPosts);
router.get('/', verifyUserSession, getSeekingPosts);
router.post('/:id/images', verifyUserSession, receivePhotos, addPostImages);
router.delete('/:id/images/:imageId', verifyUserSession, removePostImage);
router.patch('/:id/images/:imageId/primary', verifyUserSession, makePostImagePrimary);
router.get('/:id/images/:imageId', verifyUserSession, readPostImage);
router.get('/:id', verifyUserSession, getOnePost);
router.put('/:id', verifyUserSession, editPost);
router.patch('/:id', verifyUserSession, changePostStatus);

export default router;
