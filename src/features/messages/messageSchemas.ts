import { z } from 'zod';
import { id, messageContent } from '@/infrastructure/validation/fields';

export const sendMessageBody = z.object({
  receiverId: id,
  content: messageContent,
});

export const messageParams = z.object({ messageId: id });

export const conversationParams = z.object({ otherUserId: id });
