import { PostStatus, PostType } from '@prisma/client';
import { prisma } from '@/infrastructure/prisma/client';
import { PostRepository, PostWithPublisher } from '@/domain/posts/PostRepository';

const includePublisher = {
  publisher: {
    select: {
      id: true,
      name: true,
    },
  },
} as const;

export class PostRepositoryPrisma implements PostRepository {
  async create(
    publisherId: string,
    name: string,
    description: string,
    type: PostType
  ): Promise<PostWithPublisher> {
    return prisma.post.create({
      data: {
        publisherId,
        name,
        description,
        type,
        status: PostStatus.EN_BUSQUEDA,
      },
      include: includePublisher,
    });
  }

  async findSeeking(): Promise<PostWithPublisher[]> {
    return prisma.post.findMany({
      where: { status: PostStatus.EN_BUSQUEDA },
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

  async updateStatus(id: string, status: PostStatus): Promise<PostWithPublisher> {
    return prisma.post.update({
      where: { id },
      data: { status },
      include: includePublisher,
    });
  }
}
