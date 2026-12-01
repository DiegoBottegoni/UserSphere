import { PostWithPublisher } from '@/domain/posts/PostRepository';
import { PostResponseDTO } from '@/domain/posts/dto';

export const toPostResponseDTO = (post: PostWithPublisher): PostResponseDTO => ({
  id: post.id,
  name: post.name,
  description: post.description,
  type: post.type,
  status: post.status,
  zone: post.zone,
  color: post.color,
  size: post.size,
  sex: post.sex,
  age: post.age,
  breed: post.breed,
  neutered: post.neutered,
  lostAt: post.lostAt,
  marks: post.marks,
  publisherId: post.publisherId,
  createdAt: post.createdAt,
  updatedAt: post.updatedAt,
  publisher: {
    id: post.publisher.id,
    name: post.publisher.name,
  },
  images: post.images.map(image => ({
    id: image.id,
    isPrimary: image.isPrimary,
  })),
});
