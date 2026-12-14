import { prisma } from '@/infrastructure/prisma/client';

const TICKET_TTL_MS = 2 * 60 * 1000;

export const createLoginTicket = async (userId: string) => {
  const ticket = await prisma.loginTicket.create({
    data: { userId, expiresAt: new Date(Date.now() + TICKET_TTL_MS) },
  });
  return ticket.id;
};

/** Returns the user id once. A second read, or an expired ticket, returns null. */
export const consumeLoginTicket = async (id: string) => {
  return prisma.$transaction(async tx => {
    const ticket = await tx.loginTicket.findUnique({ where: { id } });
    if (!ticket) return null;
    await tx.loginTicket.delete({ where: { id } });
    if (ticket.expiresAt.getTime() <= Date.now()) return null;
    return ticket.userId;
  });
};
