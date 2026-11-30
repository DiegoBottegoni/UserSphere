import { Friendship } from '@prisma/client';
import { FriendshipUserPreview } from './dtos/FriendshipUserPreview';

export type FriendshipWithRelations = Friendship & {
  requester?: FriendshipUserPreview;
  receiver?: FriendshipUserPreview;
};

export interface FriendshipRepository {
  isAcceptedContact(userId: string, otherUserId: string): Promise<boolean>;
  sendRequest(requesterId: string, receiverId: string): Promise<FriendshipWithRelations>;
  findById(friendshipId: string): Promise<Friendship | null>;
  acceptRequest(friendshipId: string): Promise<FriendshipWithRelations>;
  rejectRequest(friendshipId: string): Promise<{ requesterId: string; receiverId: string }>;
  blockUser(friendshipId: string): Promise<Friendship>;
  removeContact(friendshipId: string): Promise<void>;
  getPendingRequests(userId: string): Promise<FriendshipWithRelations[]>;
  getSentRequests(userId: string): Promise<FriendshipWithRelations[]>;
  getAllFriends(userId: string): Promise<FriendshipWithRelations[]>;
}
