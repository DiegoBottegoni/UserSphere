import { prisma } from '@/infrastructure/prisma/client';
import { consumeLoginTicket, createLoginTicket } from '@/infrastructure/auth/loginTicket';

describe('Google login ticket', () => {
  const makeUser = async () => {
    const user = await prisma.user.create({
      data: { name: 'Ticket', email: `ticket-test-${Date.now()}@example.com` },
    });
    return user.id;
  };

  it('returns the user once and then nothing', async () => {
    const userId = await makeUser();
    const ticket = await createLoginTicket(userId);

    expect(await consumeLoginTicket(ticket)).toBe(userId);
    expect(await consumeLoginTicket(ticket)).toBeNull();
  });

  it('rejects an expired ticket', async () => {
    const userId = await makeUser();
    const ticket = await createLoginTicket(userId);
    await prisma.loginTicket.update({
      where: { id: ticket },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    expect(await consumeLoginTicket(ticket)).toBeNull();
  });
});
