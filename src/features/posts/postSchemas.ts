import { z } from 'zod';
import { Neutered, PostSex, PostSize, PostStatus, PostType } from '@prisma/client';
import { blankable, id } from '@/infrastructure/validation/fields';

const shortText = blankable(z.string().trim().max(80));

export const postParams = z.object({ id });

export const postImageParams = z.object({ id, imageId: id });

export const postWriteBody = z.object({
  name: z.string().trim().min(1, 'Required').max(80),
  description: z.string().trim().min(1, 'Required').max(2000),
  type: blankable(z.enum(PostType)),
  zone: shortText,
  color: shortText,
  size: blankable(z.enum(PostSize)),
  sex: blankable(z.enum(PostSex)),
  age: shortText,
  breed: shortText,
  neutered: blankable(z.enum(Neutered)),
  lostAt: blankable(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')),
  marks: blankable(z.string().trim().max(500)),
});

export const postStatusBody = z.object({
  status: z.enum(PostStatus),
});
