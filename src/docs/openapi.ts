import { components } from '@/docs/components';
import { authPaths } from '@/features/auth/authDocs';
import { userPaths } from '@/features/users/userDocs';
import { friendshipPaths } from '@/features/friendships/friendshipDocs';
import { messagePaths } from '@/features/messages/messageDocs';
import { postPaths } from '@/features/posts/postDocs';

const description = `
API to publish an animal for adoption, in transit or lost, and coordinate it in a realtime chat.

## Session

Register, log in or start a guest visit: the API sets two \`httpOnly\` cookies. \`accessToken\` lasts 15 minutes and goes with every request. \`refreshToken\` lasts 7 days and renews the session through \`POST /api/v1/auth/refresh\`. Send requests with credentials (\`withCredentials\` in Axios, \`credentials: 'include'\` in fetch).

## Errors

Every error has the same shape: \`{ "error": { "code", "message", "details?" } }\`. Validation errors list each failing field in \`details.fields\`, as \`"body.name": "Required"\`. Something the session is not allowed to see answers 404, as if it did not exist.

## Guest mode

\`POST /api/v1/auth/guest\` opens a 24 hour visit in a separate world: the guest sees only the demo personas and their own things, and nobody registered sees them.

## Realtime

Socket.IO on the same host and port. It authenticates with the same \`accessToken\` cookie. Messages are sent through REST; the socket only notifies.

| Event the server sends | When |
|---|---|
| \`message:new\` | You received a message. |
| \`message:sent\` | A message you sent was saved. |
| \`message:read\` | A message was read. |
| \`message:deleted\` | A message was deleted. |
| \`conversation:deleted\` | You cleared a conversation. |
| \`friend:request:received\` / \`friend:request:sent\` | A contact request was created. |
| \`friend:accepted\` / \`friend:rejected\` / \`friend:blocked\` / \`friend:removed\` | A contact request or contact changed. |
| \`user:online\` / \`user:offline\` | A contact connected or left. |
| \`user:updated\` | Someone changed their profile. |

| Event the client sends | Payload |
|---|---|
| \`message:read\` | The id of a message you received. |
`.trim();

export const openApiDocument = {
  openapi: '3.1.0',
  info: { title: 'UserSphere API', version: '1.0.0', description },
  tags: [
    { name: 'Auth', description: 'Accounts, sessions and guest visits.' },
    { name: 'Posts', description: 'Animals for adoption, in transit or lost, with photos.' },
    { name: 'Messages', description: 'One to one chat.' },
    { name: 'Contacts', description: 'Contact requests. In the code they are friendships.' },
    { name: 'Users', description: 'Profiles and search.' },
  ],
  paths: { ...authPaths, ...postPaths, ...messagePaths, ...friendshipPaths, ...userPaths },
  components,
};
