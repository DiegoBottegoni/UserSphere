import {
  sendRequest,
  acceptRequest,
  rejectFriendRequest,
  blockUser,
  removeContact,
  getPendingRequests,
  getSentRequests,
  getAllFriends,
} from '@/features/friendships/friendshipService';
import { prisma } from '@/infrastructure/prisma/client';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import { ForbiddenError } from '@/infrastructure/errors/ForbiddenError';

describe('FriendshipService Integration Tests', () => {
  let aliceId: string;
  let bobId: string;

  beforeEach(async () => {
    const alice = await prisma.user.create({
      data: {
        name: 'Alice',
        email: `alice-friend-${Date.now()}@test.com`,
        passwordHash: 'hash',
      },
    });
    aliceId = alice.id;

    const bob = await prisma.user.create({
      data: {
        name: 'Bob',
        email: `bob-friend-${Date.now()}@test.com`,
        passwordHash: 'hash',
      },
    });
    bobId = bob.id;
  });

  describe('sendRequest', () => {
    it('should send a friendship request', async () => {
      const friendship = await sendRequest(aliceId, bobId);

      expect(friendship).toHaveProperty('id');
      expect(friendship.requesterId).toBe(aliceId);
      expect(friendship.receiverId).toBe(bobId);
      expect(friendship.status).toBe('PENDING');
      expect(friendship.receiver?.name).toBe('Bob');
      expect(friendship.receiver).not.toHaveProperty('isOnline');
    });

    it('should throw BadRequestError if sending request to self', async () => {
      await expect(sendRequest(aliceId, aliceId)).rejects.toThrow(BadRequestError);
    });
  });

  describe('acceptRequest', () => {
    it('should accept a pending friendship request', async () => {
      const friendship = await sendRequest(aliceId, bobId);

      const accepted = await acceptRequest(friendship.id, bobId);

      expect(accepted.status).toBe('ACCEPTED');
    });
  });

  describe('rejectFriendRequest', () => {
    it('should reject and delete a friendship request', async () => {
      const friendship = await sendRequest(aliceId, bobId);

      const result = await rejectFriendRequest(friendship.id, bobId);

      expect(result.requesterId).toBe(aliceId);
      expect(result.receiverId).toBe(bobId);

      // Verify it was deleted
      const found = await prisma.friendship.findUnique({
        where: { id: friendship.id },
      });
      expect(found).toBeNull();
    });
  });

  describe('removeContact', () => {
    it('removes the contact and leaves the messages', async () => {
      const friendship = await sendRequest(aliceId, bobId);
      await acceptRequest(friendship.id, bobId);
      const message = await prisma.message.create({
        data: { senderId: aliceId, receiverId: bobId, content: 'Nos vemos en el parque' },
      });

      await removeContact(friendship.id, aliceId);

      expect(await prisma.friendship.findUnique({ where: { id: friendship.id } })).toBeNull();
      expect(await prisma.message.findUnique({ where: { id: message.id } })).not.toBeNull();
    });

    it('refuses to remove a request that is not a contact yet', async () => {
      const friendship = await sendRequest(aliceId, bobId);

      await expect(removeContact(friendship.id, aliceId)).rejects.toThrow(BadRequestError);
    });
  });

  describe('blockUser', () => {
    it('should block a user', async () => {
      const friendship = await sendRequest(aliceId, bobId);

      const blocked = await blockUser(friendship.id, aliceId);

      expect(blocked.status).toBe('BLOCKED');
    });
  });

  describe('getPendingRequests', () => {
    it('should return pending requests for a user', async () => {
      await sendRequest(aliceId, bobId);

      const pending = await getPendingRequests(bobId);

      expect(pending.length).toBeGreaterThanOrEqual(1);
      expect(pending[0]).toBeDefined();
      expect(pending[0]!.status).toBe('PENDING');
      expect(pending[0]!.requester?.id).toBe(aliceId);
      expect(pending[0]!.requester).not.toHaveProperty('isOnline');
    });
  });

  describe('getSentRequests', () => {
    it('should return sent requests for a user', async () => {
      await sendRequest(aliceId, bobId);

      const sent = await getSentRequests(aliceId);

      expect(sent.length).toBeGreaterThanOrEqual(1);
      expect(sent[0]).toBeDefined();
      expect(sent[0]!.status).toBe('PENDING');
      expect(sent[0]!.receiver?.id).toBe(bobId);
      expect(sent[0]!.receiver?.name).toBe('Bob');
      expect(sent[0]!.receiver).not.toHaveProperty('isOnline');
    });
  });

  describe('getAllFriends', () => {
    it('should return accepted friendships', async () => {
      const friendship = await sendRequest(aliceId, bobId);
      await acceptRequest(friendship.id, bobId);

      const friends = await getAllFriends(aliceId);

      expect(friends.length).toBeGreaterThanOrEqual(1);
      expect(friends[0]).toBeDefined();
      expect(friends[0]!.status).toBe('ACCEPTED');
      const bob = friends[0]!.requesterId === bobId ? friends[0]!.requester : friends[0]!.receiver;
      expect(bob).toHaveProperty('isOnline');
    });

    it('should reject a third person changing the friendship', async () => {
      const friendship = await sendRequest(aliceId, bobId);
      const charlie = await prisma.user.create({
        data: {
          name: 'Charlie',
          email: `charlie-friend-${Date.now()}@test.com`,
          passwordHash: 'hash',
        },
      });

      await expect(acceptRequest(friendship.id, charlie.id)).rejects.toThrow(ForbiddenError);
      await expect(rejectFriendRequest(friendship.id, aliceId)).rejects.toThrow(ForbiddenError);
      await expect(blockUser(friendship.id, charlie.id)).rejects.toThrow(ForbiddenError);
    });

    it('should return empty array if no friends', async () => {
      const friends = await getAllFriends(aliceId);
      expect(friends).toEqual([]);
    });
  });
});
