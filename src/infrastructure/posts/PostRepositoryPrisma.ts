import { PostStatus } from '@prisma/client';
import { prisma } from '@/infrastructure/prisma/client';
import { NewPost, PostRepository, PostWithPublisher } from '@/domain/posts/PostRepository';
import { Member } from '@/domain/users/audience';
import { visibleTo } from '@/infrastructure/users/audienceFilter';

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

  async findSeeking(viewer: Member): Promise<PostWithPublisher[]> {
    return prisma.post.findMany({
      where: {
        status: { in: [PostStatus.EN_BUSQUEDA, PostStatus.RESERVADO] },
        publisher: visibleTo(viewer),
      },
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

  async findVisibleById(id: string, viewer: Member): Promise<PostWithPublisher | null> {
    return prisma.post.findFirst({
      where: { id, publisher: visibleTo(viewer) },
      include: includePublisher,
    });
  }

  async countByPublisher(publisherId: string): Promise<number> {
    return prisma.post.count({ where: { publisherId } });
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
