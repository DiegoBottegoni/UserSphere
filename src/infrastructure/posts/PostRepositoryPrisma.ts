import { PostStatus } from '@prisma/client';
import { prisma } from '@/infrastructure/prisma/client';
import { NewPost, PostRepository, PostWithPublisher } from '@/domain/posts/PostRepository';

const includePublisher = {
  publisher: {
    select: {
      id: true,
      name: true,
    },
  },
  images: {
    orderBy: { position: 'asc' as const },
  },
} as const;

export class PostRepositoryPrisma implements PostRepository {
  async create(publisherId: string, post: NewPost): Promise<PostWithPublisher> {
    return prisma.post.create({
      data: {
        publisherId,
        ...post,
        status: PostStatus.EN_BUSQUEDA,
      },
      include: includePublisher,
    });
  }

  async findSeeking(): Promise<PostWithPublisher[]> {
    return prisma.post.findMany({
      where: { status: { in: [PostStatus.EN_BUSQUEDA, PostStatus.RESERVADO] } },
      include: includePublisher,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByPublisher(publisherId: string): Promise<PostWithPublisher[]> {
    return prisma.post.findMany({
      where: { publisherId },
      include: includePublisher,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string): Promise<PostWithPublisher | null> {
    return prisma.post.findUnique({
      where: { id },
      include: includePublisher,
    });
  }

  async update(id: string, post: NewPost): Promise<PostWithPublisher> {
    return prisma.post.update({
      where: { id },
      data: post,
      include: includePublisher,
    });
  }

  async updateStatus(id: string, status: PostStatus): Promise<PostWithPublisher> {
    return prisma.post.update({
      where: { id },
      data: { status },
      include: includePublisher,
    });
  }
}
