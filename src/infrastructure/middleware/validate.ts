import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';

type Schemas = {
  body?: z.ZodType;
  params?: z.ZodType;
  query?: z.ZodType;
};

const fieldErrors = (issues: z.core.$ZodIssue[], prefix: string) => {
  const fields: Record<string, string> = {};
  for (const issue of issues) {
    const path = [prefix, ...issue.path.map(String)].join('.');
    fields[path] ??= issue.message;
  }
  return fields;
};

/**
 * Validates each part of the request. A valid body replaces req.body, so
 * handlers only see the fields the schema declares.
 */
export const validate = (schemas: Schemas) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    const fields: Record<string, string> = {};

    for (const part of ['params', 'query', 'body'] as const) {
      const schema = schemas[part];
      if (!schema) continue;

      const result = schema.safeParse(req[part] ?? {});
      if (!result.success) {
        Object.assign(fields, fieldErrors(result.error.issues, part));
      } else if (part === 'body') {
        req.body = result.data;
      }
    }

    if (Object.keys(fields).length > 0) {
      next(new BadRequestError('Invalid input', { fields }));
      return;
    }

    next();
  };
};
