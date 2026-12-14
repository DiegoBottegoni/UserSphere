import { listOf, operation, Paths, ref } from '@/docs/operation';
import { searchUsersQuery, updateUserBody, userParams } from '@/features/users/userSchemas';

const tag = 'Users';

export const userPaths: Paths = {
  '/api/v1/users': {
    get: operation({
      tag,
      summary: 'List every account',
      description: 'Only for `ADMIN`.',
      responses: { 200: { description: 'Every account.', schema: listOf('User') } },
      errors: [403],
    }),
  },
  '/api/v1/users/search': {
    get: operation({
      tag,
      summary: 'Find people by name or email',
      description: 'Only among the people this session can see.',
      query: searchUsersQuery,
      responses: { 200: { description: 'Matches.', schema: listOf('User') } },
    }),
  },
  '/api/v1/users/{id}': {
    get: operation({
      tag,
      summary: 'One person',
      params: userParams,
      responses: { 200: { description: 'The person.', schema: ref('User') } },
      errors: [404],
    }),
    put: operation({
      tag,
      summary: 'Edit your own profile',
      description:
        'Only `name`, `email` and `password`; anything else is ignored. A guest can change only the name.',
      params: userParams,
      body: updateUserBody,
      responses: { 200: { description: 'The updated profile.', schema: ref('User') } },
      errors: [403, 404],
    }),
    delete: operation({
      tag,
      summary: 'Delete your own account',
      description:
        'Deletes the account with its posts, photos, messages and contacts, and clears the cookies.',
      params: userParams,
      responses: { 204: { description: 'Deleted.' } },
      errors: [403],
    }),
  },
};
