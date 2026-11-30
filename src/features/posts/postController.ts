import { Request, Response } from 'express';
import { PostWriteDTO, UpdatePostStatusDTO } from '@/domain/posts/dto';
import * as postService from '@/features/posts/postService';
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
