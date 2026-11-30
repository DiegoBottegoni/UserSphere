# UserSphere

API de una red de pares. Cada persona se registra con el mail, busca a otras, envía una solicitud de amistad y conversa en tiempo real.

Node.js, Express, Prisma, PostgreSQL, Socket.IO y TypeScript.

## Requisitos

Node.js y Docker.

## Levantar

En la raíz del repo:

```bash
cp .env.example .env
```

En `.env`, la misma clave va en `POSTGRES_PASSWORD` y dentro de `DATABASE_URL`. Letras y números. `JWT_ACCESS_SECRET` y `JWT_REFRESH_SECRET` son dos textos distintos. El usuario y la base quedan en `usersphere`.

```bash
docker compose up -d
npm install
npx prisma migrate deploy
npm run dev
```

La API escucha en `http://localhost:3000`. Las rutas cuelgan de `/api/v1`.

El alta y el ingreso:

```bash
curl -i -X POST http://localhost:3000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada","email":"ada@example.com","password":"unaClave123"}'

curl -i -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","password":"unaClave123"}'
```

La sesión viaja en las cookies `accessToken` (15 minutos) y `refreshToken` (7 días). `POST /api/v1/auth/refresh` renueva la corta. `GET /api/v1/auth/me` devuelve la sesión. `POST /api/v1/auth/logout` la cierra.

Con sesión: buscar personas (`GET /api/v1/users/search?q=`), solicitudes en `/api/v1/friendships` y mensajes en `/api/v1/messages`. El socket escucha en el mismo puerto y usa la cookie `accessToken`.

`http://localhost:3000/` sirve un HTML de referencia. Las rutas de ese archivo incluyen el prefijo `/api/v1`.

Google está en el código y queda afuera de este recorrido. Las variables están comentadas en `.env.example`.

## Tests

Los tests vacían las tablas de la base a la que se conectan. Usan `prisma/.env.test`, no el `.env` de desarrollo.

Ese archivo lleva la misma `DATABASE_URL`, con el nombre de base `usersphere_test`, y los dos JWT.

```bash
docker exec usersphere-db psql -U usersphere -d usersphere -c "CREATE DATABASE usersphere_test OWNER usersphere;"
set -a && source prisma/.env.test && set +a && npx prisma migrate deploy
npm test
```

La salida de `migrate deploy` tiene que decir `usersphere_test`. Si dice `usersphere`, las migraciones fueron a la base de desarrollo.
