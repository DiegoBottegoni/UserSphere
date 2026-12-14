import { z } from 'zod';

export type Schema = Record<string, unknown>;

/** The JSON Schema of what a client sends, straight from the schema that validates it. */
export const jsonSchema = (schema: z.ZodType): Schema => {
  const { $schema: _dialect, ...rest } = z.toJSONSchema(schema, {
    io: 'input',
    unrepresentable: 'any',
  }) as Schema;
  return rest;
};

export const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

export const listOf = (name: string) => ({ type: 'array', items: ref(name) });

const errorResponses = {
  400: 'BadRequest',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'NotFound',
  409: 'Conflict',
  429: 'TooManyRequests',
  503: 'ServiceUnavailable',
} as const;

export type ErrorStatus = keyof typeof errorResponses;

type Reply = { description: string; schema?: Schema; content?: Record<string, unknown> };

export type Operation = {
  tag: string;
  summary: string;
  description?: string;
  /** Reachable without a session. */
  public?: boolean;
  params?: z.ZodObject;
  query?: z.ZodObject;
  body?: z.ZodType;
  /** A multipart body, already as JSON Schema. */
  form?: Schema;
  responses: Record<number, Reply>;
  errors?: ErrorStatus[];
};

const parametersIn = (where: 'path' | 'query', schema?: z.ZodObject) => {
  if (!schema) return [];
  const json = jsonSchema(schema) as { properties: Record<string, Schema>; required?: string[] };
  return Object.entries(json.properties).map(([name, property]) => ({
    name,
    in: where,
    required: where === 'path' || (json.required ?? []).includes(name),
    schema: property,
  }));
};

const requestBody = (op: Operation) => {
  if (op.body) {
    return { required: true, content: { 'application/json': { schema: jsonSchema(op.body) } } };
  }
  if (op.form) return { required: true, content: { 'multipart/form-data': { schema: op.form } } };
  return undefined;
};

export const operation = (op: Operation) => {
  const errors = new Set<ErrorStatus>(op.errors);
  if (op.params || op.query || op.body || op.form) errors.add(400);
  if (!op.public) errors.add(401);

  const responses: Record<string, unknown> = {};
  for (const [status, reply] of Object.entries(op.responses)) {
    const content =
      reply.content ?? (reply.schema && { 'application/json': { schema: reply.schema } });
    responses[status] = { description: reply.description, ...(content && { content }) };
  }
  for (const status of [...errors].sort()) {
    responses[status] = { $ref: `#/components/responses/${errorResponses[status]}` };
  }

  const parameters = [...parametersIn('path', op.params), ...parametersIn('query', op.query)];
  const body = requestBody(op);

  return {
    tags: [op.tag],
    summary: op.summary,
    ...(op.description && { description: op.description }),
    security: op.public ? [] : [{ cookieAuth: [] }],
    ...(parameters.length > 0 && { parameters }),
    ...(body && { requestBody: body }),
    responses,
  };
};

export type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

export type Paths = Record<string, Partial<Record<Method, ReturnType<typeof operation>>>>;

export const errorStatuses = Object.keys(errorResponses).map(Number) as ErrorStatus[];
export const errorResponseName = (status: ErrorStatus) => errorResponses[status];
