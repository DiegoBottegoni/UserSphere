import { Router } from 'express';
import { verifyUserSession } from '@/infrastructure/middleware/authMiddleware';
import { validate } from '@/infrastructure/middleware/validate';
import {
  postImageParams,
  postParams,
  postStatusBody,
  postWriteBody,
} from '@/features/posts/postSchemas';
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
const byPost = validate({ params: postParams });
const byImage = validate({ params: postImageParams });

router.post('/', verifyUserSession, validate({ body: postWriteBody }), publishPost);
router.get('/mine', verifyUserSession, getMyPosts);
router.get('/', verifyUserSession, getSeekingPosts);
router.post('/:id/images', verifyUserSession, byPost, receivePhotos, addPostImages);
router.delete('/:id/images/:imageId', verifyUserSession, byImage, removePostImage);
router.patch('/:id/images/:imageId/primary', verifyUserSession, byImage, makePostImagePrimary);
router.get('/:id/images/:imageId', verifyUserSession, byImage, readPostImage);
router.get('/:id', verifyUserSession, byPost, getOnePost);
router.put(
  '/:id',
  verifyUserSession,
  validate({ params: postParams, body: postWriteBody }),
  editPost
);
router.patch(
  '/:id',
  verifyUserSession,
  validate({ params: postParams, body: postStatusBody }),
  changePostStatus
);

export default router;
