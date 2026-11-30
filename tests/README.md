# Tests

Se corren todos con:

```bash
npm test
```

Leen `prisma/.env.test`. Esa base tiene que ser `usersphere_test`. Antes de cada prueba se vacían las tablas, así que no se apunta al `.env` de desarrollo.

`npm run dev` no hace falta. El archivo de sockets levanta el server solo para ese caso.
