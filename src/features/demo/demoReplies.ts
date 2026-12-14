import { Server } from 'socket.io';
import { prisma } from '@/infrastructure/prisma/client';
import { connectedUsers } from '@/infrastructure/socket/connectedUsers';
import { MessageRepositoryPrisma } from '@/infrastructure/messages/MessageRepositoryPrisma';
import { FriendshipRepositoryPrisma } from '@/infrastructure/friendships/FriendshipRepositoryPrisma';
import { personaList } from '@/features/demo/demoContent';

const messageRepo = new MessageRepositoryPrisma();
const friendshipRepo = new FriendshipRepositoryPrisma();
const personaById = new Map(personaList.map(persona => [persona.id, persona]));

const replyDelay = () => Number(process.env.DEMO_REPLY_DELAY_MS ?? 1500);

const later = (task: () => Promise<void>) => {
  setTimeout(() => {
    task().catch(error => console.warn('Demo reaction skipped:', error));
  }, replyDelay()).unref();
};

/** A persona answers the guest, a little later, as a person would. */
export const scheduleDemoReply = (io: Server, guestId: string, personaId: string) => {
  const persona = personaById.get(personaId);
  if (!persona) return;

  later(async () => {
    const asked = await prisma.message.count({
      where: { senderId: guestId, receiverId: personaId },
    });
    const content = persona.replies[Math.min(asked, persona.replies.length) - 1];
    if (!content) return;

    let message = await messageRepo.sendMessage(personaId, guestId, content);
    const socketId = connectedUsers.get(guestId);
    if (socketId) {
      message = await messageRepo.markAsDelivered(message.id);
      io.to(socketId).emit('message:new', message);
    }
  });
};

/** A persona accepts the guest's friendship request. */
export const scheduleDemoAccept = (
  io: Server,
  friendship: { id: string; requesterId: string; receiverId: string }
) => {
  if (!personaById.has(friendship.receiverId)) return;

  later(async () => {
    const accepted = await friendshipRepo.acceptRequest(friendship.id);
    const socketId = connectedUsers.get(friendship.requesterId);
    if (socketId) io.to(socketId).emit('friend:accepted', accepted);
  });
};
