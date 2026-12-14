import { MessageRepositoryPrisma } from '@/infrastructure/messages/MessageRepositoryPrisma';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import { ForbiddenError } from '@/infrastructure/errors/ForbiddenError';
import { NotFoundError } from '@/infrastructure/errors/NotFoundError';
import { reachablePerson } from '@/features/users/audienceService';

const messageRepo = new MessageRepositoryPrisma();

export const sendMessage = async (senderId: string, receiverId: string, content: string) => {
  await reachablePerson(senderId, receiverId);
  return await messageRepo.sendMessage(senderId, receiverId, content);
};

export const markAsDelivered = async (messageId: string) => {
  return await messageRepo.markAsDelivered(messageId);
};

export const getConversation = async (userId: string, otherUserId: string) => {
  return await messageRepo.getConversation(userId, otherUserId);
};

export const getLastMessages = async (userId: string) => {
  return await messageRepo.getLastMessages(userId);
};

export const markAsRead = async (messageId: string, userId: string) => {
  const message = await messageRepo.findById(messageId);

  if (!message) {
    throw new NotFoundError('Message not found');
  }

  if (message.senderId === userId) {
    throw new BadRequestError('Sender cannot mark own message as read');
  }

  if (message.receiverId !== userId) {
    throw new ForbiddenError('User not authorized to mark this message as read');
  }

  return await messageRepo.markAsRead(messageId);
};

export const deleteConversation = async (actorId: string, otherUserId: string) => {
  if (!otherUserId || actorId === otherUserId) {
    throw new BadRequestError('Invalid conversation');
  }
  await messageRepo.deleteConversation(actorId, otherUserId);
};

export const deleteMessage = async (messageId: string, actorId: string) => {
  const message = await messageRepo.findById(messageId);

  if (!message) {
    throw new NotFoundError('Message not found');
  }

  if (message.senderId !== actorId) {
    throw new ForbiddenError('Only the sender can delete this message');
  }

  await messageRepo.deleteMessage(messageId);
  return message;
};
