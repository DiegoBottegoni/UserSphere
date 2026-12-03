# UserSphere

API para publicar un animal en adopción, en tránsito o perdido, y coordinarlo por chat.

Alguien se registra, publica, y otra persona lo ve en el listado. Desde la publicación se abre la conversación con quien publicó. Escribir no exige ser contactos. El autor edita la ficha y cambia el estado. Reservado sigue en el listado. Adoptado sale.

En el código la relación se llama `friendship`. En la pantalla se llama Contactos.

Una publicación lleva hasta tres fotos. Una es la principal y es la que se muestra en el listado. Los bytes van a un almacenamiento de objetos compatible con S3. Postgres guarda la referencia, el orden y cuál es la principal. Entran JPEG, PNG y WebP, de hasta 2 MB cada una.

Las denuncias no forman parte de esta versión. Corre en local. Hay un entorno privado para probarla. No es un deploy público.

Node.js, Express, Prisma, PostgreSQL, Socket.IO y TypeScript.

El código se parte en tres lugares. `features` resuelve cada caso. `domain` define los contratos y no importa infraestructura. `infrastructure` habla con Postgres, el almacenamiento de fotos, las cookies y el socket.

## Requisitos

Node.js y Docker. Para guardar fotos de verdad hacen falta las variables de almacenamiento de `.env.example`. Sin ellas la API arranca igual y responde que el almacenamiento no está configurado.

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

`docker compose down` borra el contenedor. Para crearlo de nuevo hace falta `docker compose up -d`. `down -v` borra también los datos.

La API escucha en `http://localhost:3000`. Las rutas cuelgan de `/api/v1`. El front de desarrollo está en `http://localhost:5173`, y el CORS acepta ese origen.

El alta y el ingreso:

```bash
curl -i -X POST http://localhost:3000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada","email":"ada@example.com","password":"unaClave123"}'

curl -i -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","password":"unaClave123"}'
```

La sesión viaja en las cookies `accessToken` (15 minutos) y `refreshToken` (7 días). Son `httpOnly`. En local, `sameSite` es `lax` y `secure` es `false`, porque el sitio es HTTP. `POST /api/v1/auth/refresh` renueva la corta. `GET /api/v1/auth/me` devuelve la sesión. `POST /api/v1/auth/logout` la cierra.

Con sesión: publicaciones en `/api/v1/posts`, contactos en `/api/v1/friendships` y mensajes en `/api/v1/messages`. El socket escucha en el mismo puerto y usa la cookie `accessToken`.

`http://localhost:3000/` sirve el mapa de rutas. Las rutas de ese archivo incluyen el prefijo `/api/v1`.

Google está en el código y queda afuera de este recorrido. Las variables están comentadas en `.env.example`.

## Tests

Los tests vacían las tablas de la base a la que se conectan. Usan `prisma/.env.test`, no el `.env` de desarrollo. Las fotos de prueba quedan en memoria y no usan el almacenamiento real.

Ese archivo lleva la misma `DATABASE_URL`, con el nombre de base `usersphere_test`, y los dos JWT.

```bash
docker exec usersphere-db psql -U usersphere -d usersphere -c "CREATE DATABASE usersphere_test OWNER usersphere;"
set -a && source prisma/.env.test && set +a && npx prisma migrate deploy
npm test
```

La salida de `migrate deploy` tiene que decir `usersphere_test`. Si dice `usersphere`, las migraciones fueron a la base de desarrollo.
