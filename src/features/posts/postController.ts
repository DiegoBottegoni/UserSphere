import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { PostWriteDTO, UpdatePostStatusDTO } from '@/domain/posts/dto';
import * as postService from '@/features/posts/postService';
import { MAX_PHOTO_BYTES, MAX_PHOTOS } from '@/features/posts/postImageService';
import * as postImageService from '@/features/posts/postImageService';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import { UnauthorizedError } from '@/infrastructure/errors/UnauthorizedError';

const actorId = (req: Request) => {
  if (!req.user) throw new UnauthorizedError('Unauthorized');
  return req.user.id;
};

const postId = (req: Request) => {
  const { id } = req.params;
  if (!id) throw new BadRequestError('Missing post id');
  return id;
};

const imageId = (req: Request) => {
  const { imageId: id } = req.params;
  if (!id) throw new BadRequestError('Missing photo id');
  return id;
};

export const publishPost = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const data: PostWriteDTO = req.body;
    const post = await postService.createPost(userId, data);
    return res.status(201).json(post);
  } catch (error) {
    return next(error);
  }
};

export const getSeekingPosts = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const posts = await postService.listSeekingPosts(actorId(req));
    return res.status(200).json(posts);
  } catch (error) {
    return next(error);
  }
};

export const getMyPosts = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const posts = await postService.listMyPosts(userId);
    return res.status(200).json(posts);
  } catch (error) {
    return next(error);
  }
};

export const getOnePost = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const post = await postService.getPost(postId(req), userId);
    return res.status(200).json(post);
  } catch (error) {
    return next(error);
  }
};

export const editPost = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const id = postId(req);
    const data: PostWriteDTO = req.body;
    const post = await postService.updatePost(id, userId, data);
    return res.status(200).json(post);
  } catch (error) {
    return next(error);
  }
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: MAX_PHOTOS },
}).array('photos', MAX_PHOTOS);

export const receivePhotos = (req: Request, res: Response, next: NextFunction) => {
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
    next(new BadRequestError(message));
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
  if (!Number.isInteger(index)) throw new BadRequestError('Invalid primary photo');
  return index;
};

export const addPostImages = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const id = postId(req);
    const post = await postImageService.addPostImages(
      id,
      userId,
      photoBuffers(req),
      primaryIndex(req)
    );
    return res.status(201).json(post);
  } catch (error) {
    return next(error);
  }
};

export const removePostImage = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const id = postId(req);
    const post = await postImageService.removePostImage(id, userId, imageId(req));
    return res.status(200).json(post);
  } catch (error) {
    return next(error);
  }
};

export const makePostImagePrimary = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const id = postId(req);
    const post = await postImageService.makePostImagePrimary(id, userId, imageId(req));
    return res.status(200).json(post);
  } catch (error) {
    return next(error);
  }
};

export const readPostImage = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const photo = await postImageService.readPostImage(postId(req), imageId(req), userId);
    res.setHeader('Content-Type', photo.contentType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.status(200).send(photo.body);
  } catch (error) {
    return next(error);
  }
};

export const changePostStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const id = postId(req);
    const data: UpdatePostStatusDTO = req.body;
    const post = await postService.updatePostStatus(id, userId, data);
    return res.status(200).json(post);
  } catch (error) {
    return next(error);
  }
};
