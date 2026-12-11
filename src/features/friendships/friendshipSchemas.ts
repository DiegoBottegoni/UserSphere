import { z } from 'zod';
import { id } from '@/infrastructure/validation/fields';

export const receiverParams = z.object({ receiverId: id });

export const friendshipParams = z.object({ friendshipId: id });
