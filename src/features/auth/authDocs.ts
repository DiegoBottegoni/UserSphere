import { operation, Paths, ref } from '@/docs/operation';
import { googleTicketBody, loginBody, registerBody } from '@/features/auth/authSchemas';

const tag = 'Auth';
const withCookies = 'Sets the `accessToken` and `refreshToken` cookies.';

export const authPaths: Paths = {
  '/api/v1/auth/register': {
    post: operation({
      tag,
      summary: 'Create an account',
      description: `${withCookies} A taken email answers the same 400 as any other failure, so nobody can learn which emails are registered.`,
      public: true,
      body: registerBody,
      responses: { 201: { description: 'Account created and signed in.', schema: ref('Session') } },
    }),
  },
  '/api/v1/auth/login': {
    post: operation({
      tag,
      summary: 'Sign in with email and password',
      description: `${withCookies} An unknown email, a wrong password and an account locked after five failures all answer the same 401.`,
      public: true,
      body: loginBody,
      responses: { 200: { description: 'Signed in.', schema: ref('Session') } },
    }),
  },
  '/api/v1/auth/guest': {
    post: operation({
      tag,
      summary: 'Start a 24 hour guest visit',
      description: [
        `${withCookies} No account needed.`,
        'A guest lives apart: they see three demo personas and their own things, and nobody registered sees them. Personas answer messages and accept contact requests.',
        'The visit starts with one post of their own, a contact with a welcome message and a pending request. Up to 3 posts; the name can change, the email and password cannot.',
        'Limits: 5 visits per address per hour, and 100 guests at a time. When the visit ends every route answers 401.',
      ].join('\n\n'),
      public: true,
      responses: { 201: { description: 'Visit started.', schema: ref('Session') } },
      errors: [429, 503],
    }),
  },
  '/api/v1/auth/refresh': {
    post: operation({
      tag,
      summary: 'Renew the session',
      description:
        'Reads the `refreshToken` cookie, rotates it and sets both cookies again. A refresh token works once.',
      public: true,
      responses: {
        200: {
          description: 'Session renewed.',
          schema: { type: 'object', properties: { ok: { type: 'boolean', const: true } } },
        },
      },
      errors: [401],
    }),
  },
  '/api/v1/auth/me': {
    get: operation({
      tag,
      summary: 'Who is signed in',
      responses: { 200: { description: 'The session.', schema: ref('Session') } },
    }),
  },
  '/api/v1/auth/logout': {
    post: operation({
      tag,
      summary: 'Sign out',
      description: 'Revokes this session and clears both cookies.',
      responses: { 200: { description: 'Signed out.', schema: ref('Notice') } },
    }),
  },
  '/api/v1/auth/google': {
    get: operation({
      tag,
      summary: 'Start the Google sign in',
      description: 'Redirects to Google. Needs the Google variables configured.',
      public: true,
      responses: { 302: { description: 'Redirect to Google.' } },
    }),
  },
  '/api/v1/auth/google/callback': {
    get: operation({
      tag,
      summary: 'Finish the Google sign in',
      description:
        'Google redirects here. Sends the browser back to the front with a one-time ticket. The cookies are set by the ticket exchange, from the front.',
      public: true,
      responses: {
        302: { description: 'Redirect to the front login, with a ticket or an error.' },
      },
    }),
  },
  '/api/v1/auth/google/ticket': {
    post: operation({
      tag,
      summary: 'Exchange the Google ticket',
      description: `${withCookies} The ticket works once and lasts two minutes.`,
      public: true,
      body: googleTicketBody,
      responses: { 200: { description: 'Signed in.', schema: ref('Session') } },
      errors: [401],
    }),
  },
};
