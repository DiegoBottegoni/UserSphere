import { Request, Response } from 'express';
import multer from 'multer';
import { PostWriteDTO, UpdatePostStatusDTO } from '@/domain/posts/dto';
import * as postService from '@/features/posts/postService';
import { MAX_PHOTO_BYTES, MAX_PHOTOS } from '@/features/posts/postImageService';
import * as postImageService from '@/features/posts/postImageService';
import { AppError } from '@/infrastructure/errors/AppError';

const sendError = (res: Response, error: unknown) => {
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ message: error.message });
  }
  return res.status(400).json({ message: (error as Error).message });
};

const actorId = (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ message: 'Unauthorized' });
    return null;
  }
  return req.user.id;
};

export const publishPost = async (req: Request, res: Response) => {
  try {
    const userId = actorId(req, res);
    if (!userId) return;
    const data: PostWriteDTO = req.body;
    const post = await postService.createPost(userId, data);
    return res.status(201).json(post);
  } catch (error) {
    return sendError(res, error);
  }
};

export const getSeekingPosts = async (req: Request, res: Response) => {
  try {
    if (!actorId(req, res)) return;
    const posts = await postService.listSeekingPosts();
    return res.status(200).json(posts);
  } catch (error) {
    return sendError(res, error);
  }
};

export const getMyPosts = async (req: Request, res: Response) => {
  try {
    const userId = actorId(req, res);
    if (!userId) return;
    const posts = await postService.listMyPosts(userId);
    return res.status(200).json(posts);
  } catch (error) {
    return sendError(res, error);
  }
};

export const getOnePost = async (req: Request, res: Response) => {
  try {
    if (!actorId(req, res)) return;
    const { id } = req.params;
    if (!id) return res.status(400).json({ message: 'Missing post id' });
    const post = await postService.getPost(id);
    return res.status(200).json(post);
  } catch (error) {
    return sendError(res, error);
  }
};

export const editPost = async (req: Request, res: Response) => {
  try {
    const userId = actorId(req, res);
    if (!userId) return;
    const { id } = req.params;
    if (!id) return res.status(400).json({ message: 'Missing post id' });
    const data: PostWriteDTO = req.body;
    const post = await postService.updatePost(id, userId, data);
    return res.status(200).json(post);
  } catch (error) {
    return sendError(res, error);
  }
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: MAX_PHOTOS },
}).array('photos', MAX_PHOTOS);

export const receivePhotos = (req: Request, res: Response, next: () => void) => {
  upload(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    const code = (error as { code?: string }).code;
    const message =
      code === 'LIMIT_FILE_SIZE'
        ? 'Each photo can be at most 2 MB'
        : 'A post can have at most 3 photos';
    res.status(400).json({ message });
  });
};

const photoBuffers = (req: Request) => {
  const files = req.files;
  if (!Array.isArray(files)) return [];
  return files.flatMap(file => (Buffer.isBuffer(file.buffer) ? [file.buffer] : []));
};

const primaryIndex = (req: Request) => {
  const raw = req.body?.primaryIndex;
  if (raw === undefined || raw === null || raw === '') return null;
  const index = Number(raw);
  if (!Number.isInteger(index)) throw new Error('Invalid primary photo');
  return index;
};

export const addPostImages = async (req: Request, res: Response) => {
  try {
    const userId = actorId(req, res);
    if (!userId) return;
    const { id } = req.params;
    if (!id) return res.status(400).json({ message: 'Missing post id' });
    const post = await postImageService.addPostImages(
      id,
      userId,
      photoBuffers(req),
      primaryIndex(req)
    );
    return res.status(201).json(post);
  } catch (error) {
    return sendError(res, error);
  }
};

export const removePostImage = async (req: Request, res: Response) => {
  try {
    const userId = actorId(req, res);
    if (!userId) return;
    const { id, imageId } = req.params;
    if (!id || !imageId) return res.status(400).json({ message: 'Missing post id' });
    const post = await postImageService.removePostImage(id, userId, imageId);
    return res.status(200).json(post);
  } catch (error) {
    return sendError(res, error);
  }
};

export const makePostImagePrimary = async (req: Request, res: Response) => {
  try {
    const userId = actorId(req, res);
    if (!userId) return;
    const { id, imageId } = req.params;
    if (!id || !imageId) return res.status(400).json({ message: 'Missing post id' });
    const post = await postImageService.makePostImagePrimary(id, userId, imageId);
    return res.status(200).json(post);
  } catch (error) {
    return sendError(res, error);
  }
};

export const readPostImage = async (req: Request, res: Response) => {
  try {
    if (!actorId(req, res)) return;
    const { id, imageId } = req.params;
    if (!id || !imageId) return res.status(400).json({ message: 'Missing post id' });
    const photo = await postImageService.readPostImage(id, imageId);
    res.setHeader('Content-Type', photo.contentType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.status(200).send(photo.body);
  } catch (error) {
    return sendError(res, error);
  }
};

export const changePostStatus = async (req: Request, res: Response) => {
  try {
    const userId = actorId(req, res);
    if (!userId) return;
    const { id } = req.params;
    if (!id) return res.status(400).json({ message: 'Missing post id' });
    const data: UpdatePostStatusDTO = req.body;
    const post = await postService.updatePostStatus(id, userId, data);
    return res.status(200).json(post);
  } catch (error) {
    return sendError(res, error);
  }
};
