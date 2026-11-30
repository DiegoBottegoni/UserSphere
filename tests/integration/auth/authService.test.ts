import {
  registerUser,
  loginUser,
  refreshAccessToken,
  logoutUser,
} from '@/features/auth/authService';
import { prisma } from '@/infrastructure/prisma/client';
import { UnauthorizedError } from '@/infrastructure/errors/UnauthorizedError';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import jwt from 'jsonwebtoken';

describe('AuthService Integration Tests', () => {
  const testEmail = `auth-test-${Date.now()}@example.com`;
  const testPassword = 'Password123!';
  let createdUserId: string;

  // Since global setup resets DB before each test, we need to create data per test or in beforeEach
  // However, for the register test we want a clean slate.

  describe('registerUser', () => {
    it('should register a new user and return tokens', async () => {
      const email = `reg-${Date.now()}@test.com`;
      const { user, accessToken, refreshToken } = await registerUser(
        'Auth Tester',
        email,
        testPassword
      );

      expect(user).toHaveProperty('id');
      expect(user.email).toBe(email);
      expect(accessToken).toBeDefined();
      expect(refreshToken).toBeDefined();

      const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
      expect(dbUser).toBeDefined();
    });

    it('should fail if email already exists', async () => {
      const email = `dup-${Date.now()}@test.com`;
      // Create first user
      await registerUser('User 1', email, testPassword);

      // Try duplicate
      await expect(registerUser('User 2', email, testPassword)).rejects.toThrow(
        new BadRequestError('Could not create the account')
      );
    });
  });

  describe('loginUser', () => {
    beforeEach(async () => {
      const user = await prisma.user.create({
        data: {
          name: 'Login User',
          email: testEmail,
          passwordHash: await import('bcryptjs').then(b => b.hash(testPassword, 10)),
        },
      });
      createdUserId = user.id;
    });

    it('should login successfully with correct credentials', async () => {
      const { user, accessToken, refreshToken } = await loginUser(testEmail, testPassword);

      expect(user.id).toBe(createdUserId);
      expect(accessToken).toBeDefined();
      expect(refreshToken).toBeDefined();
    });

    it('should throw the same error when the user does not exist or the password is wrong', async () => {
      const missing = loginUser('nonexistent@example.com', 'password');
      const wrong = loginUser(testEmail, 'wrong-password');

      await expect(missing).rejects.toThrow(new UnauthorizedError('Invalid email or password'));
      await expect(wrong).rejects.toThrow(new UnauthorizedError('Invalid email or password'));
    });

    it('should reject the right password after five failures, until the lock passes', async () => {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        await expect(loginUser(testEmail, 'wrong-password')).rejects.toThrow(
          new UnauthorizedError('Invalid email or password')
        );
      }

      await expect(loginUser(testEmail, testPassword)).rejects.toThrow(
        new UnauthorizedError('Invalid email or password')
      );

      await prisma.loginLock.update({
        where: { userId: createdUserId },
        data: { lockedUntil: new Date(Date.now() - 1000) },
      });

      const { user } = await loginUser(testEmail, testPassword);
      expect(user.id).toBe(createdUserId);
    });
  });

  describe('refreshAccessToken', () => {
    beforeEach(async () => {
      const user = await prisma.user.create({
        data: {
          name: 'Refresh User',
          email: testEmail,
          passwordHash: await import('bcryptjs').then(b => b.hash(testPassword, 10)),
        },
      });
      createdUserId = user.id;
    });

    it('should rotate a stored refresh token and reject the previous one', async () => {
      const { refreshToken } = await loginUser(testEmail, testPassword);

      const tokens = await refreshAccessToken(refreshToken);

      expect(tokens.accessToken).toBeDefined();
      expect(tokens.refreshToken).not.toBe(refreshToken);
      const decoded = jwt.decode(tokens.accessToken) as { id: string };
      expect(decoded.id).toBe(createdUserId);

      await expect(refreshAccessToken(refreshToken)).rejects.toThrow(
        new UnauthorizedError('Invalid refresh token')
      );
    });

    it('should reject a refresh token idle for more than an hour', async () => {
      const { refreshToken } = await loginUser(testEmail, testPassword);
      const decoded = jwt.decode(refreshToken) as { sid: string };

      await prisma.refreshSession.update({
        where: { id: decoded.sid },
        data: { lastUsedAt: new Date(Date.now() - 61 * 60 * 1000) },
      });

      await expect(refreshAccessToken(refreshToken)).rejects.toThrow(
        new UnauthorizedError('Invalid refresh token')
      );
    });
  });

  describe('logoutUser', () => {
    beforeEach(async () => {
      const user = await prisma.user.create({
        data: {
          name: 'Logout User',
          email: testEmail,
          passwordHash: 'hash',
          isOnline: true,
        },
      });
      createdUserId = user.id;
    });

    it('should set user to offline', async () => {
      await logoutUser(createdUserId);

      const dbUser = await prisma.user.findUnique({ where: { id: createdUserId } });
      expect(dbUser?.isOnline).toBe(false);
    });
  });
});
