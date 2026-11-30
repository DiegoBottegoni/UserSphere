import { PostStatus, PostType } from '@prisma/client';
import { PostRepositoryPrisma } from '@/infrastructure/posts/PostRepositoryPrisma';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import { ForbiddenError } from '@/infrastructure/errors/ForbiddenError';

const postRepository = new PostRepositoryPrisma();

const STATUSES = [PostStatus.EN_BUSQUEDA, PostStatus.RESERVADO, PostStatus.ADOPTADO];
const TYPES = [PostType.ADOPCION, PostType.PERDIDO];

const clean = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

export const createPost = async (
  publisherId: string,
  input: { name?: unknown; description?: unknown; type?: unknown }
) => {
  const name = clean(input.name);
  const description = clean(input.description);
  const type =
    input.type === undefined || input.type === null || input.type === ''
      ? PostType.ADOPCION
      : input.type;

  if (!name || !description) {
    throw new BadRequestError('Name and description are required');
  }

  if (typeof type !== 'string' || !TYPES.includes(type as PostType)) {
    throw new BadRequestError('Invalid type');
  }

  return postRepository.create(publisherId, name, description, type as PostType);
};

export const listSeekingPosts = async () => {
  return postRepository.findSeeking();
};

export const listMyPosts = async (publisherId: string) => {
  return postRepository.findByPublisher(publisherId);
};

export const updatePostStatus = async (postId: string, actorId: string, status: unknown) => {
  if (typeof status !== 'string' || !STATUSES.includes(status as PostStatus)) {
    throw new BadRequestError('Invalid status');
  }

  const post = await postRepository.findById(postId);
  if (!post) throw new BadRequestError('Post not found');
  if (post.publisherId !== actorId) {
    throw new ForbiddenError('Only the person who published this post can change its status');
  }

  return postRepository.updateStatus(postId, status as PostStatus);
};
