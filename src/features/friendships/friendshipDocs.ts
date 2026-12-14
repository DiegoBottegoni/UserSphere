import { listOf, operation, Paths, ref } from '@/docs/operation';
import { friendshipParams, receiverParams } from '@/features/friendships/friendshipSchemas';

const tag = 'Contacts';

export const friendshipPaths: Paths = {
  '/api/v1/friendships': {
    get: operation({
      tag,
      summary: 'Your contacts',
      description: 'Accepted friendships, with both sides and whether they are online.',
      responses: { 200: { description: 'Contacts.', schema: listOf('Friendship') } },
    }),
  },
  '/api/v1/friendships/pending': {
    get: operation({
      tag,
      summary: 'Requests you received',
      responses: {
        200: { description: 'Pending, with the requester.', schema: listOf('Friendship') },
      },
    }),
  },
  '/api/v1/friendships/pending/sent': {
    get: operation({
      tag,
      summary: 'Requests you sent',
      responses: {
        200: { description: 'Pending, with the receiver.', schema: listOf('Friendship') },
      },
    }),
  },
  '/api/v1/friendships/{receiverId}': {
    post: operation({
      tag,
      summary: 'Ask someone to be a contact',
      description: 'Only to someone this session can see.',
      params: receiverParams,
      responses: { 201: { description: 'Request sent.', schema: ref('Friendship') } },
      errors: [404, 409],
    }),
  },
  '/api/v1/friendships/{friendshipId}/accept': {
    put: operation({
      tag,
      summary: 'Accept a request',
      description: 'Only who received it.',
      params: friendshipParams,
      responses: { 200: { description: 'Now contacts.', schema: ref('Friendship') } },
      errors: [403, 404],
    }),
  },
  '/api/v1/friendships/{friendshipId}/reject': {
    patch: operation({
      tag,
      summary: 'Reject a request',
      description: 'Only who received it. Also deletes the messages between both.',
      params: friendshipParams,
      responses: { 200: { description: 'Rejected.', schema: ref('Notice') } },
      errors: [403, 404],
    }),
  },
  '/api/v1/friendships/{friendshipId}/block': {
    patch: operation({
      tag,
      summary: 'Block',
      description: 'Either side can.',
      params: friendshipParams,
      responses: { 200: { description: 'Blocked.', schema: ref('Friendship') } },
      errors: [403, 404],
    }),
  },
  '/api/v1/friendships/{friendshipId}': {
    delete: operation({
      tag,
      summary: 'Remove a contact',
      description: 'Either side can, once accepted.',
      params: friendshipParams,
      responses: { 200: { description: 'Removed.', schema: ref('Notice') } },
      errors: [403, 404],
    }),
  },
};
