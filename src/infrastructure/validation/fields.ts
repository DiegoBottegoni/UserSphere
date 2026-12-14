import { z } from 'zod';

export const id = z.guid('Invalid id');

export const messageContent = z.string().trim().min(1, 'Required').max(2000);

export const personName = z.string().trim().min(1, 'Required').max(80);

export const email = z.string().trim().max(254).pipe(z.email('Invalid email'));

// bcrypt only reads the first 72 bytes of a password.
export const newPassword = z.string().min(8, 'At least 8 characters').max(72);

/** Optional form field: the front sends '' or null for an empty input. */
export const blankable = <T extends z.ZodType>(schema: T) =>
  z.union([schema, z.literal(''), z.null()]).optional();
