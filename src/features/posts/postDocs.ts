import { listOf, operation, Paths, ref } from '@/docs/operation';
import {
  postImageParams,
  postParams,
  postStatusBody,
  postWriteBody,
} from '@/features/posts/postSchemas';
import { MAX_PHOTO_BYTES, MAX_PHOTOS } from '@/features/posts/postImageService';

const tag = 'Posts';
const onlyPublisher = 'Only who published it.';

export const postPaths: Paths = {
  '/api/v1/posts': {
    get: operation({
      tag,
      summary: 'The feed',
      description:
        'Posts searching or reserved, newest first, among the people this session can see.',
      responses: { 200: { description: 'Posts.', schema: listOf('Post') } },
    }),
    post: operation({
      tag,
      summary: 'Publish',
      description:
        'Starts as `EN_BUSQUEDA`; without `type` it is an adoption. Neutered is kept only for adoptions; lost date and marks only for lost animals. A guest can keep up to 3 posts.',
      body: postWriteBody,
      responses: { 201: { description: 'Published.', schema: ref('Post') } },
      errors: [403],
    }),
  },
  '/api/v1/posts/mine': {
    get: operation({
      tag,
      summary: 'Your posts',
      description: 'In every status.',
      responses: { 200: { description: 'Posts.', schema: listOf('Post') } },
    }),
  },
  '/api/v1/posts/{id}': {
    get: operation({
      tag,
      summary: 'One post',
      params: postParams,
      responses: { 200: { description: 'The post.', schema: ref('Post') } },
      errors: [404],
    }),
    put: operation({
      tag,
      summary: 'Edit',
      description: `${onlyPublisher} The status, date and publisher do not change here.`,
      params: postParams,
      body: postWriteBody,
      responses: { 200: { description: 'Edited.', schema: ref('Post') } },
      errors: [403, 404],
    }),
    patch: operation({
      tag,
      summary: 'Change the status',
      description: `${onlyPublisher} \`ADOPTADO\` leaves the feed.`,
      params: postParams,
      body: postStatusBody,
      responses: { 200: { description: 'Updated.', schema: ref('Post') } },
      errors: [403, 404],
    }),
  },
  '/api/v1/posts/{id}/images': {
    post: operation({
      tag,
      summary: 'Add photos',
      description: `${onlyPublisher} Up to ${MAX_PHOTOS} per post, JPEG, PNG or WebP, ${MAX_PHOTO_BYTES / 1024 / 1024} MB each.`,
      params: postParams,
      form: {
        type: 'object',
        properties: {
          photos: { type: 'array', items: { type: 'string', format: 'binary' } },
          primaryIndex: {
            type: 'integer',
            minimum: 0,
            description: 'Which of these photos becomes the primary one. Optional.',
          },
        },
        required: ['photos'],
      },
      responses: { 201: { description: 'The post with its photos.', schema: ref('Post') } },
      errors: [403, 404, 503],
    }),
  },
  '/api/v1/posts/{id}/images/{imageId}': {
    get: operation({
      tag,
      summary: 'A photo',
      params: postImageParams,
      responses: {
        200: {
          description: 'The image bytes.',
          content: {
            'image/jpeg': { schema: { type: 'string', format: 'binary' } },
            'image/png': { schema: { type: 'string', format: 'binary' } },
            'image/webp': { schema: { type: 'string', format: 'binary' } },
          },
        },
      },
      errors: [404, 503],
    }),
    delete: operation({
      tag,
      summary: 'Remove a photo',
      description: `${onlyPublisher} If it was the primary one, the next becomes primary.`,
      params: postImageParams,
      responses: { 200: { description: 'The post with its photos.', schema: ref('Post') } },
      errors: [403, 404],
    }),
  },
  '/api/v1/posts/{id}/images/{imageId}/primary': {
    patch: operation({
      tag,
      summary: 'Make a photo the primary one',
      description: onlyPublisher,
      params: postImageParams,
      responses: { 200: { description: 'The post with its photos.', schema: ref('Post') } },
      errors: [403, 404],
    }),
  },
};
