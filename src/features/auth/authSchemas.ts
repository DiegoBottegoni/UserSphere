import { z } from 'zod';
import { email, newPassword, personName } from '@/infrastructure/validation/fields';

export const registerBody = z.object({
  name: personName,
  email,
  password: newPassword,
});

// Older accounts may have short passwords, so login only bounds the size.
export const googleTicketBody = z.object({
  ticket: z.uuid(),
});

export const loginBody = z.object({
  email: z.string().trim().min(1, 'Required').max(254),
  password: z.string().min(1, 'Required').max(128),
});
