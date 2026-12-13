import { registerPerson, testServer } from '../../helpers/testServer';
import { apiRoutes } from '@/routes';
import { openApiDocument } from '@/docs/openapi';

type Parameter = { name: string; in: string };
type Operation = { parameters?: Parameter[]; responses: Record<string, unknown> };
type Schema = { properties?: Record<string, unknown>; required?: string[] };

const paths = openApiDocument.paths as Record<string, Record<string, Operation>>;
const schemas = openApiDocument.components.schemas as Record<string, Schema>;

const toOpenApiPath = (path: string) => path.replace(/:(\w+)/g, '{$1}');

const expressRoutes = () =>
  apiRoutes.flatMap(([prefix, router]) =>
    router.stack.flatMap(layer => {
      const route = layer.route as { path: string; methods: Record<string, boolean> } | undefined;
      if (!route) return [];
      const path = toOpenApiPath(prefix + (route.path === '/' ? '' : route.path));
      return Object.keys(route.methods).map(method => `${method.toUpperCase()} ${path}`);
    })
  );

const documentedRoutes = () =>
  Object.entries(paths).flatMap(([path, operations]) =>
    Object.keys(operations).map(method => `${method.toUpperCase()} ${path}`)
  );

/** The body has exactly the fields the schema documents: none missing, none extra. */
const expectShape = (name: string, body: Record<string, unknown>) => {
  const schema = schemas[name]!;
  const documented = Object.keys(schema.properties ?? {});
  expect(Object.keys(body).filter(key => !documented.includes(key))).toEqual([]);
  expect((schema.required ?? []).filter(key => !(key in body))).toEqual([]);
};

describe('API docs', () => {
  it('documents every route, and nothing that is not a route', () => {
    const routes = expressRoutes();
    const documented = documentedRoutes();

    expect(routes.filter(route => !documented.includes(route))).toEqual([]);
    expect(documented.filter(route => !routes.includes(route))).toEqual([]);
  });

  it('declares every path parameter', () => {
    for (const [path, operations] of Object.entries(paths)) {
      const inPath = [...path.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
      for (const [method, op] of Object.entries(operations)) {
        const declared = (op.parameters ?? [])
          .filter(parameter => parameter.in === 'path')
          .map(parameter => parameter.name)
          .sort();
        expect({ route: `${method} ${path}`, params: declared }).toEqual({
          route: `${method} ${path}`,
          params: inPath,
        });
      }
    }
  });

  it('only references components that exist', () => {
    const refs = [
      ...JSON.stringify(openApiDocument).matchAll(/"\$ref":"#\/components\/(\w+)\/(\w+)"/g),
    ];
    expect(refs.length).toBeGreaterThan(0);
    const components = openApiDocument.components as Record<string, Record<string, unknown>>;
    const missing = refs
      .map(([, group, name]) => `${group}/${name}`)
      .filter(key => {
        const [group, name] = key.split('/') as [string, string];
        return !components[group]?.[name];
      });
    expect([...new Set(missing)]).toEqual([]);
  });

  it('serves the spec, the reference page, and sends the root there', async () => {
    const spec = await testServer().get('/docs/openapi.json').expect(200);
    expect(spec.body.openapi).toBe('3.1.0');
    expect(Object.keys(spec.body.paths)).toEqual(Object.keys(paths));

    const page = await testServer().get('/docs/').expect(200);
    expect(page.headers['content-type']).toContain('text/html');
    expect(page.text).toContain('/docs/openapi.json');

    const root = await testServer().get('/').expect(302);
    expect(root.headers.location).toBe('/docs');
  });

  it('answers with the shapes it documents', async () => {
    const ada = await registerPerson('ada@example.com');
    const bob = await registerPerson('bob@example.com', 'Bob');

    expectShape('Session', (await ada.agent.get('/api/v1/auth/me').expect(200)).body);
    expectShape('AuthUser', (await ada.agent.get('/api/v1/auth/me').expect(200)).body.user);
    expectShape('User', (await ada.agent.get(`/api/v1/users/${bob.id}`).expect(200)).body);

    const post = await ada.agent
      .post('/api/v1/posts')
      .send({ name: 'Luna', description: 'Busca casa' })
      .expect(201);
    expectShape('Post', post.body);

    const message = await ada.agent
      .post('/api/v1/messages')
      .send({ receiverId: bob.id, content: 'Hola' })
      .expect(201);
    expectShape('Message', message.body);
    expectShape('LastMessage', (await bob.agent.get('/api/v1/messages/last').expect(200)).body[0]);

    const request = await ada.agent.post(`/api/v1/friendships/${bob.id}`).expect(201);
    expectShape('Friendship', request.body);
    const accepted = await bob.agent
      .put(`/api/v1/friendships/${request.body.id}/accept`)
      .expect(200);
    expectShape('Friendship', accepted.body);
    expectShape('Contact', accepted.body.requester);

    const error = await ada.agent.get(`/api/v1/posts/${bob.id}`).expect(404);
    expectShape('Error', error.body);
  });
});
