import { Neutered, PostSex, PostSize, PostStatus, PostType } from '@prisma/client';
import { PostWriteDTO, UpdatePostStatusDTO } from '@/domain/posts/dto';
import { NewPost } from '@/domain/posts/PostRepository';
import { toPostResponseDTO } from '@/domain/posts/mapper/toPostResponseDTO';
import { PostRepositoryPrisma } from '@/infrastructure/posts/PostRepositoryPrisma';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import { NotFoundError } from '@/infrastructure/errors/NotFoundError';
import { ForbiddenError } from '@/infrastructure/errors/ForbiddenError';
import { isGuest } from '@/domain/users/audience';
import { loadViewer } from '@/features/users/audienceService';

const postRepository = new PostRepositoryPrisma();

export const GUEST_POST_LIMIT = 3;

const STATUSES = [PostStatus.EN_BUSQUEDA, PostStatus.RESERVADO, PostStatus.ADOPTADO];
const TYPES = [PostType.ADOPCION, PostType.PERDIDO, PostType.TRANSITO];
const SIZES = [PostSize.CHICO, PostSize.MEDIANO, PostSize.GRANDE];
const SEXES = [PostSex.HEMBRA, PostSex.MACHO, PostSex.NO_SE];
const NEUTERED = [Neutered.SI, Neutered.NO, Neutered.NO_SE];

const clean = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const optionalText = (value: unknown) => clean(value) || null;

const oneOf = <T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string
): T | null => {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new BadRequestError(`Invalid ${label}`);
  }
  return value as T;
};

const lostDate = (value: unknown): Date | null => {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new BadRequestError('Invalid lost date');
  }
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new BadRequestError('Invalid lost date');
  }
  return date;
};

const readPost = (input: PostWriteDTO): NewPost => {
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

  const postType = type as PostType;
  return {
    name,
    description,
    type: postType,
    zone: optionalText(input.zone),
    color: optionalText(input.color),
    size: oneOf(input.size, SIZES, 'size'),
    sex: oneOf(input.sex, SEXES, 'sex'),
    age: optionalText(input.age),
    breed: optionalText(input.breed),
    neutered:
      postType === PostType.ADOPCION || postType === PostType.TRANSITO
        ? oneOf(input.neutered, NEUTERED, 'neutered')
        : null,
    lostAt: postType === PostType.PERDIDO ? lostDate(input.lostAt) : null,
    marks: postType === PostType.PERDIDO ? optionalText(input.marks) : null,
  };
};

export const createPost = async (publisherId: string, input: PostWriteDTO) => {
  const details = readPost(input);
  const publisher = await loadViewer(publisherId);
  if (
    isGuest(publisher) &&
    (await postRepository.countByPublisher(publisherId)) >= GUEST_POST_LIMIT
  ) {
    throw new ForbiddenError(`A guest can publish up to ${GUEST_POST_LIMIT} posts`);
  }
  return toPostResponseDTO(await postRepository.create(publisherId, details));
};

export const listSeekingPosts = async (viewerId: string) => {
  const posts = await postRepository.findSeeking(await loadViewer(viewerId));
  return posts.map(toPostResponseDTO);
};

export const listMyPosts = async (publisherId: string) => {
  const posts = await postRepository.findByPublisher(publisherId);
  return posts.map(toPostResponseDTO);
};

export const getPost = async (postId: string, viewerId: string) => {
  const post = await postRepository.findVisibleById(postId, await loadViewer(viewerId));
  if (!post) throw new NotFoundError('Post not found');
  return toPostResponseDTO(post);
};

export const updatePost = async (postId: string, actorId: string, input: PostWriteDTO) => {
  const details = readPost(input);
  const post = await postRepository.findById(postId);
  if (!post) throw new NotFoundError('Post not found');
  if (post.publisherId !== actorId) {
    throw new ForbiddenError('Only the person who published this post can edit it');
  }

  return toPostResponseDTO(await postRepository.update(postId, details));
};

export const updatePostStatus = async (
  postId: string,
  actorId: string,
  input: UpdatePostStatusDTO
) => {
  const status = input.status;
  if (typeof status !== 'string' || !STATUSES.includes(status as PostStatus)) {
    throw new BadRequestError('Invalid status');
  }
  const nextStatus = status as PostStatus;

  const post = await postRepository.findById(postId);
  if (!post) throw new NotFoundError('Post not found');
  if (post.publisherId !== actorId) {
    throw new ForbiddenError('Only the person who published this post can change its status');
  }

  return toPostResponseDTO(await postRepository.updateStatus(postId, nextStatus));
};
