import { listOf, operation, Paths, ref } from '@/docs/operation';
import {
  conversationParams,
  messageParams,
  sendMessageBody,
} from '@/features/messages/messageSchemas';

const tag = 'Messages';

export const messagePaths: Paths = {
  '/api/v1/messages': {
    post: operation({
      tag,
      summary: 'Send a message',
      description:
        'No need to be contacts. Only to someone this session can see. The receiver gets `message:new` and the sender `message:sent` on the socket.',
      body: sendMessageBody,
      responses: { 201: { description: 'Sent.', schema: ref('Message') } },
      errors: [404],
    }),
  },
  '/api/v1/messages/last': {
    get: operation({
      tag,
      summary: 'Your conversations',
      description: 'The latest message of each conversation, with the other person.',
      responses: { 200: { description: 'One per conversation.', schema: listOf('LastMessage') } },
    }),
  },
  '/api/v1/messages/{otherUserId}': {
    get: operation({
      tag,
      summary: 'A conversation',
      description: 'Oldest first. Skips what you cleared with "delete conversation".',
      params: conversationParams,
      responses: { 200: { description: 'Messages.', schema: listOf('Message') } },
    }),
  },
  '/api/v1/messages/{messageId}/read': {
    patch: operation({
      tag,
      summary: 'Mark a message as read',
      description: 'Only the receiver. The sender gets `message:read`.',
      params: messageParams,
      responses: { 200: { description: 'Read.', schema: ref('Message') } },
      errors: [403, 404],
    }),
  },
  '/api/v1/messages/with/{otherUserId}': {
    delete: operation({
      tag,
      summary: 'Clear a conversation for yourself',
      description: 'The other person keeps it.',
      params: conversationParams,
      responses: { 200: { description: 'Cleared.', schema: ref('Notice') } },
    }),
  },
  '/api/v1/messages/{messageId}': {
    delete: operation({
      tag,
      summary: 'Delete a message',
      description: 'Only the sender. Both get `message:deleted`.',
      params: messageParams,
      responses: { 200: { description: 'Deleted.', schema: ref('Notice') } },
      errors: [403, 404],
    }),
  },
};
