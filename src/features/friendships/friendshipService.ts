import { FriendshipStatus } from '@prisma/client';
import { FriendshipRepositoryPrisma } from '@/infrastructure/friendships/FriendshipRepositoryPrisma';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import { ForbiddenError } from '@/infrastructure/errors/ForbiddenError';
import { NotFoundError } from '@/infrastructure/errors/NotFoundError';
import { reachablePerson } from '@/features/users/audienceService';

const friendshipRepository = new FriendshipRepositoryPrisma();

const loadFriendship = async (friendshipId: string) => {
  const friendship = await friendshipRepository.findById(friendshipId);
  if (!friendship) throw new NotFoundError('Friendship not found');
  return friendship;
};

export const sendRequest = async (requesterId: string, receiverId: string) => {
  if (requesterId === receiverId) {
    throw new BadRequestError('You cannot send a friendship request to yourself.');
  }
  await reachablePerson(requesterId, receiverId);
  return friendshipRepository.sendRequest(requesterId, receiverId);
};

export const acceptRequest = async (friendshipId: string, actorId: string) => {
  const friendship = await loadFriendship(friendshipId);
  if (friendship.receiverId !== actorId) {
    throw new ForbiddenError('Only the invited user can accept this request');
  }
  return friendshipRepository.acceptRequest(friendshipId);
};

export const rejectFriendRequest = async (friendshipId: string, actorId: string) => {
  const friendship = await loadFriendship(friendshipId);
  if (friendship.receiverId !== actorId) {
    throw new ForbiddenError('Only the invited user can reject this request');
  }
  return friendshipRepository.rejectRequest(friendshipId);
};

export const removeContact = async (friendshipId: string, actorId: string) => {
  const friendship = await loadFriendship(friendshipId);
  if (friendship.requesterId !== actorId && friendship.receiverId !== actorId) {
    throw new ForbiddenError('Only the people in this friendship can remove it');
  }
  if (friendship.status !== FriendshipStatus.ACCEPTED) {
    throw new BadRequestError('Only a contact can be removed');
  }
  await friendshipRepository.removeContact(friendshipId);
  return { requesterId: friendship.requesterId, receiverId: friendship.receiverId };
};

export const blockUser = async (friendshipId: string, actorId: string) => {
  const friendship = await loadFriendship(friendshipId);
  if (friendship.requesterId !== actorId && friendship.receiverId !== actorId) {
    throw new ForbiddenError('Only the people in this friendship can block');
  }
  return friendshipRepository.blockUser(friendshipId);
};

export const getPendingRequests = async (userId: string) => {
  return friendshipRepository.getPendingRequests(userId);
};

export const getSentRequests = async (userId: string) => {
  return friendshipRepository.getSentRequests(userId);
};

export const getAllFriends = async (userId: string) => {
  return friendshipRepository.getAllFriends(userId);
};
