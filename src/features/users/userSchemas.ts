import { z } from 'zod';
import { email, id, newPassword, personName } from '@/infrastructure/validation/fields';

export const userParams = z.object({ id });

export const updateUserBody = z.object({
  name: personName.optional(),
  email: email.optional(),
  password: newPassword.optional(),
});

export const searchUsersQuery = z.object({
  q: z.string().trim().min(2, 'At least 2 characters').max(100),
});
