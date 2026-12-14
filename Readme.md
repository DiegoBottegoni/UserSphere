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

Con sesión: publicaciones en `/api/v1/posts`, contactos en `/api/v1/friendships` y mensajes en `/api/v1/messages`. El socket escucha en el mismo puerto y usa la cookie `accessToken`. Los mensajes se mandan por REST. El socket avisa: mensaje nuevo, leído, pedidos de contacto y quién está en línea.

## Modo invitado

`POST /api/v1/auth/guest` abre una visita de 24 horas sin registrarse. Devuelve las mismas cookies que el login, y `user.role` vale `GUEST`.

El invitado vive en un mundo aparte. Ve tres personas de demo y sus publicaciones, y nada de la gente registrada. La gente registrada tampoco lo ve a él ni a la demo. Lo que no se puede ver responde 404, igual que si no existiera.

Al entrar ya tiene una publicación propia (Luna) para editar, un contacto (Refugio Huellitas) con un mensaje de bienvenida y un pedido de contacto pendiente. Si escribe a una persona de la demo, le responde a los segundos. Si le manda un pedido de contacto, lo acepta.

Límites: hasta 3 publicaciones, puede cambiar el nombre pero no el email ni la clave, 5 visitas por IP por hora y 100 invitados activos a la vez. Cuando vence, la sesión responde 401. Los invitados vencidos se borran, con sus fotos, cada vez que entra uno nuevo.

Las dos entradas conviven en el mismo deploy y la misma base: registrarse sigue igual, y el invitado es una opción más. La demo son filas comunes marcadas con `isDemo`, que las consultas separan.

La API prepara la demo sola al arrancar: crea o actualiza las personas y sus publicaciones, y sube solo las fotos que falten. Si algo falla, lo registra en el log, el modo invitado queda apagado (responde 503) y el resto de la API sigue funcionando.

Las fotos salen de `prisma/demo/photos/` y son ilustraciones de ejemplo. Para cambiarlas por fotos reales, se reemplazan los archivos con el mismo nombre y se fuerza la subida:

```bash
npm run seed:demo
```

En un deploy ya compilado es `node dist/features/demo/seedDemo.cli.js`. Sin almacenamiento configurado, la demo se carga sin fotos. `DEMO_REPLY_DELAY_MS` cambia la demora de las respuestas (1500 por defecto).

La documentación está en `http://localhost:3000/docs`: cada ruta con su body, sus respuestas y sus errores, más la sesión y los eventos del socket. Se puede probar cada ruta desde ahí. La especificación OpenAPI está en `/docs/openapi.json`.

Cada feature documenta sus rutas en su archivo `*Docs.ts`, al lado de las rutas. Los bodies, params y query salen de los mismos schemas de Zod que validan. Un test falla si una ruta no está documentada, si se documenta una que no existe, o si una respuesta trae campos distintos de los documentados.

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

## Deploy

La API corre en Render y el front en Vercel. En Render:

- Build Command: `npm ci --include=dev && npm run build:deploy`. Hacen falta las dependencias de desarrollo: TypeScript y la CLI de Prisma.
- Start Command: `npm start`.
- Variables: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CLIENT_URL` con la URL del front, `COOKIE_SECURE=true` y las de almacenamiento de fotos.

`build:deploy` aplica las migraciones pendientes antes de compilar. Si una falla, el deploy se corta y sigue corriendo la versión anterior. Mientras compila la versión nueva, la anterior ya corre contra la base migrada: cada migración tiene que agregar sin romper lo anterior. Renombrar o borrar una columna se hace en dos deploys.
