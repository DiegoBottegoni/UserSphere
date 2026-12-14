import { prisma } from '@/infrastructure/prisma/client';
import { Friendship, FriendshipStatus } from '@prisma/client';
import {
  FriendshipRepository,
  FriendshipWithRelations,
} from '@/domain/friendships/FriendshipRepository';
import { ConflictError } from '@/infrastructure/errors/ConflictError';
import { NotFoundError } from '@/infrastructure/errors/NotFoundError';

const person = {
  id: true,
  name: true,
  email: true,
} as const;

const contact = {
  ...person,
  isOnline: true,
  lastSeenAt: true,
} as const;

export class FriendshipRepositoryPrisma implements FriendshipRepository {
  async isAcceptedContact(userId: string, otherUserId: string): Promise<boolean> {
    const row = await prisma.friendship.findFirst({
      where: {
        status: FriendshipStatus.ACCEPTED,
        OR: [
          { requesterId: userId, receiverId: otherUserId },
          { requesterId: otherUserId, receiverId: userId },
        ],
      },
      select: { id: true },
    });
    return Boolean(row);
  }

  async sendRequest(requesterId: string, receiverId: string): Promise<FriendshipWithRelations> {
    const existing = await prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId, receiverId },
          { requesterId: receiverId, receiverId: requesterId },
        ],
      },
    });

    if (existing) {
      throw new ConflictError('Friendship or pending request already exists');
    }

    const created = await prisma.friendship.create({
      data: {
        requesterId,
        receiverId,
        status: FriendshipStatus.PENDING,
      },
    });

    return prisma.friendship.findUniqueOrThrow({
      where: { id: created.id },
      include: {
        requester: { select: person },
        receiver: { select: person },
      },
    });
  }

  async findById(friendshipId: string): Promise<Friendship | null> {
    return prisma.friendship.findUnique({ where: { id: friendshipId } });
  }

  async acceptRequest(friendshipId: string): Promise<FriendshipWithRelations> {
    return prisma.friendship.update({
      where: { id: friendshipId },
      data: { status: FriendshipStatus.ACCEPTED },
      include: {
        requester: { select: contact },
        receiver: { select: contact },
      },
    });
  }

  async rejectRequest(friendshipId: string): Promise<{ requesterId: string; receiverId: string }> {
    const friendship = await prisma.friendship.findUnique({
      where: { id: friendshipId },
    });

    if (!friendship) {
      throw new NotFoundError('Friendship not found');
    }

    const { requesterId, receiverId } = friendship;

    await prisma.message.deleteMany({
      where: {
        OR: [
          { senderId: requesterId, receiverId: receiverId },
          { senderId: receiverId, receiverId: requesterId },
        ],
      },
    });

    await prisma.friendship.delete({
      where: { id: friendshipId },
    });

    return { requesterId, receiverId };
  }

  async removeContact(friendshipId: string): Promise<void> {
    await prisma.friendship.delete({ where: { id: friendshipId } });
  }

  async blockUser(friendshipId: string): Promise<Friendship> {
    return prisma.friendship.update({
      where: { id: friendshipId },
      data: { status: FriendshipStatus.BLOCKED },
    });
  }

  async getPendingRequests(userId: string): Promise<FriendshipWithRelations[]> {
    return prisma.friendship.findMany({
      where: {
        receiverId: userId,
        status: FriendshipStatus.PENDING,
      },
      include: {
        requester: { select: person },
      },
    });
  }

  async getSentRequests(userId: string): Promise<FriendshipWithRelations[]> {
    return prisma.friendship.findMany({
      where: {
        requesterId: userId,
        status: FriendshipStatus.PENDING,
      },
      include: {
        receiver: { select: person },
      },
    });
  }

  async getAllFriends(userId: string): Promise<FriendshipWithRelations[]> {
    return prisma.friendship.findMany({
      where: {
        OR: [
          { requesterId: userId, status: FriendshipStatus.ACCEPTED },
          { receiverId: userId, status: FriendshipStatus.ACCEPTED },
        ],
      },
      include: {
        requester: { select: contact },
        receiver: { select: contact },
      },
    });
  }
}
