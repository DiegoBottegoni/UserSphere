import { Neutered, Post, PostImage, PostSex, PostSize, PostStatus, PostType } from '@prisma/client';
import { Member } from '@/domain/users/audience';

export type PostPublisher = {
  id: string;
  name: string;
};

export type PostWithPublisher = Post & {
  publisher: PostPublisher;
  images: PostImage[];
};

export type NewPost = {
  name: string;
  description: string;
  type: PostType;
  zone: string | null;
  color: string | null;
  size: PostSize | null;
  sex: PostSex | null;
  age: string | null;
  breed: string | null;
  neutered: Neutered | null;
  lostAt: Date | null;
  marks: string | null;
};

export interface PostRepository {
  create(publisherId: string, post: NewPost): Promise<PostWithPublisher>;
  findSeeking(viewer: Member): Promise<PostWithPublisher[]>;
  findByPublisher(publisherId: string): Promise<PostWithPublisher[]>;
  findById(id: string): Promise<PostWithPublisher | null>;
  findVisibleById(id: string, viewer: Member): Promise<PostWithPublisher | null>;
  countByPublisher(publisherId: string): Promise<number>;
  update(id: string, post: NewPost): Promise<PostWithPublisher>;
  updateStatus(id: string, status: PostStatus): Promise<PostWithPublisher>;
}
