# Tests

Se corren todos con:

```bash
npm test
```

Con cobertura, que falla si baja del umbral de `jest.config.js`:

```bash
npm run test:coverage
```

Leen `prisma/.env.test`. Esa base tiene que ser `usersphere_test`. Antes de cada prueba se vacían las tablas, así que no se apunta al `.env` de desarrollo. Las variables que ya estén definidas en el entorno ganan sobre el archivo; así corre GitHub Actions, con su propia base descartable (`.github/workflows/ci.yml`).

`npm run dev` no hace falta. Los tests HTTP usan la app en memoria con supertest, y el archivo de sockets levanta el server solo para ese caso.

## Qué hay

- `unit/`: piezas sueltas, sin base (cookies, middlewares, manejador de errores).
- `integration/<feature>/`: servicios contra la base y controladores con servicios simulados.
- `integration/http/`: la API de punta a punta por HTTP.
  - `session`: cookies, login, refresh con rotación, logout y cuenta borrada.
  - `permissions`: cada ruta sin sesión y cada acción hecha por quien no corresponde.
  - `uploads`: límites de fotos y almacenamiento sin configurar.
  - `validation`: datos inválidos por ruta, con el detalle por campo.
  - `errorContract`: la forma `{ error: { code, message, details? } }`.
  - `docs`: la especificación OpenAPI contra las rutas reales, en los dos sentidos, y las respuestas contra los campos documentados.
  - `guest`: el modo invitado. Los dos mundos sin cruzarse, los límites, las respuestas de la demo, el vencimiento con su purga y el seed que se puede repetir.

`helpers/testServer.ts` tiene `registerPerson`, que registra a alguien y devuelve un agente que guarda sus cookies.
