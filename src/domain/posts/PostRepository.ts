import { Post, PostStatus, PostType } from '@prisma/client';

export type PostPublisher = {
  id: string;
  name: string;
};

export type PostWithPublisher = Post & {
  publisher: PostPublisher;
};

export interface PostRepository {
  create(
    publisherId: string,
    name: string,
    description: string,
    type: PostType
  ): Promise<PostWithPublisher>;
  findSeeking(): Promise<PostWithPublisher[]>;
  findByPublisher(publisherId: string): Promise<PostWithPublisher[]>;
  findById(id: string): Promise<PostWithPublisher | null>;
  updateStatus(id: string, status: PostStatus): Promise<PostWithPublisher>;
}
