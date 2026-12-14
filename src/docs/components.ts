import { z } from 'zod';
import {
  FriendshipStatus,
  MessageStatus,
  Neutered,
  PostSex,
  PostSize,
  PostStatus,
  PostType,
  Role,
} from '@prisma/client';
import { ErrorStatus, errorResponseName, errorStatuses, jsonSchema } from '@/docs/operation';

const uuid = z.uuid();
const date = z.iso.datetime();
const optionalDate = date.nullable();

const Person = z.object({ id: uuid, name: z.string(), email: z.string() });

const Contact = Person.extend({ isOnline: z.boolean(), lastSeenAt: optionalDate });

const User = Person.extend({
  isOnline: z.boolean(),
  createdAt: date,
  updatedAt: date,
  profileUpdatedAt: optionalDate,
  lastLoginAt: optionalDate,
  lastSeenAt: optionalDate,
});

const AuthUser = User.extend({
  googleId: z.string().meta({ description: 'Empty when the account does not use Google.' }),
  role: z.enum(Role),
  expiresAt: optionalDate.meta({ description: 'When a guest visit ends. Null for accounts.' }),
});

const Session = z.object({ user: AuthUser });

const Post = z.object({
  id: uuid,
  name: z.string(),
  description: z.string(),
  type: z.enum(PostType),
  status: z.enum(PostStatus),
  zone: z.string().nullable(),
  color: z.string().nullable(),
  size: z.enum(PostSize).nullable(),
  sex: z.enum(PostSex).nullable(),
  age: z.string().nullable(),
  breed: z.string().nullable(),
  neutered: z.enum(Neutered).nullable().meta({ description: 'Only for adoptions.' }),
  lostAt: optionalDate.meta({ description: 'Only for lost animals.' }),
  marks: z
    .string()
    .nullable()
    .meta({ description: 'Collar, tag or marks. Only for lost animals.' }),
  publisherId: uuid,
  createdAt: date,
  updatedAt: date,
  publisher: z.object({ id: uuid, name: z.string() }),
  images: z
    .array(z.object({ id: uuid, isPrimary: z.boolean() }))
    .meta({ description: 'Up to three. The primary one is the thumbnail.' }),
});

const messageFields = {
  id: uuid,
  senderId: uuid,
  receiverId: uuid,
  content: z.string(),
  status: z.enum(MessageStatus),
  createdAt: date,
  updatedAt: date,
};

const Message = z.object({ ...messageFields, sender: Person, receiver: Person });

const LastMessage = z.object({
  ...messageFields,
  otherUserId: uuid,
  otherUser: Person.optional(),
});

const Friendship = z.object({
  id: uuid,
  requesterId: uuid,
  receiverId: uuid,
  status: z.enum(FriendshipStatus),
  createdAt: date,
  updatedAt: date,
  requester: Contact.optional().meta({
    description: 'Present in lists where it is the other side.',
  }),
  receiver: Contact.optional().meta({
    description: 'Present in lists where it is the other side.',
  }),
});

const Notice = z.object({ message: z.string() });

const ApiError = z.object({
  error: z.object({
    code: z.string().meta({ examples: ['NOT_FOUND'] }),
    message: z.string().meta({ examples: ['Post not found'] }),
    details: z
      .object({ fields: z.record(z.string(), z.string()) })
      .optional()
      .meta({
        description: 'Validation errors, by field.',
        examples: [{ fields: { 'body.name': 'Required' } }],
      }),
  }),
});

const schemas = {
  Person,
  Contact,
  User,
  AuthUser,
  Session,
  Post,
  Message,
  LastMessage,
  Friendship,
  Notice,
  Error: ApiError,
};

const errorMeanings: Record<ErrorStatus, [code: string, description: string]> = {
  400: ['BAD_REQUEST', 'Invalid data. `details.fields` says what failed, field by field.'],
  401: ['UNAUTHORIZED', 'No session, an expired one, or a guest visit that ended.'],
  403: ['FORBIDDEN', 'The session is valid but this action belongs to someone else.'],
  404: ['NOT_FOUND', 'It does not exist, or this session is not allowed to see it.'],
  409: ['CONFLICT', 'It already exists.'],
  429: ['TOO_MANY_REQUESTS', 'Too many requests. `Retry-After` says how many seconds to wait.'],
  503: ['SERVICE_UNAVAILABLE', 'A dependency is not available right now.'],
};

const responses = Object.fromEntries(
  errorStatuses.map(status => {
    const [code, description] = errorMeanings[status];
    return [
      errorResponseName(status),
      {
        description,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/Error' },
            example: { error: { code, message: description } },
          },
        },
      },
    ];
  })
);

export const components = {
  schemas: Object.fromEntries(
    Object.entries(schemas).map(([name, schema]) => [name, jsonSchema(schema)])
  ),
  responses,
  securitySchemes: {
    cookieAuth: {
      type: 'apiKey',
      in: 'cookie',
      name: 'accessToken',
      description:
        'Set by register, login, guest and refresh. Lasts 15 minutes; `POST /api/v1/auth/refresh` renews it with the `refreshToken` cookie.',
    },
  },
};
