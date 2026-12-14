import 'dotenv/config';
import { UserRepositoryPrisma } from '@/infrastructure/users/UserRepositoryPrisma';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { AuthUserDTO } from '@/domain/auth/dto';
import { Prisma } from '@prisma/client';
import { UnauthorizedError } from '@/infrastructure/errors/UnauthorizedError';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import { toAuthUserDTO } from '@/domain/auth/mapper/toAuthUserDTO';
import {
  clearFailures,
  isLocked,
  passwordMatches,
  registerFailure,
} from '@/infrastructure/auth/loginLock';
import {
  createSession,
  revokePresentedSession,
  rotateSession,
} from '@/infrastructure/auth/refreshSession';
import { consumeLoginTicket, createLoginTicket } from '@/infrastructure/auth/loginTicket';
import { hasExpired } from '@/domain/users/audience';

const userRepository = new UserRepositoryPrisma();
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_CALLBACK_URL = process.env.GOOGLE_CALLBACK_URL;

const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL);

const INVALID_CREDENTIALS = 'Invalid email or password';

export const loginUser = async (
  email: string,
  password: string
): Promise<{ user: AuthUserDTO; accessToken: string; refreshToken: string }> => {
  const user = await userRepository.findByEmail(email);
  const passwordOk = await passwordMatches(password, user?.passwordHash);

  if (user?.passwordHash && (await isLocked(user.id))) {
    throw new UnauthorizedError(INVALID_CREDENTIALS);
  }

  if (!user || !user.passwordHash || !passwordOk) {
    if (user?.passwordHash) await registerFailure(user.id);
    throw new UnauthorizedError(INVALID_CREDENTIALS);
  }

  await clearFailures(user.id);

  const updatedUser = await userRepository.update(user.id, {
    isOnline: true,
    lastLoginAt: new Date(),
    lastSeenAt: new Date(),
  });

  const { accessToken, refreshToken } = await createSession(updatedUser.id);

  return {
    accessToken,
    refreshToken,
    user: toAuthUserDTO(updatedUser),
  };
};

export const registerUser = async (
  name: string,
  email: string,
  password: string
): Promise<{ user: AuthUserDTO; accessToken: string; refreshToken: string }> => {
  const hashed = await bcrypt.hash(password, 10);

  try {
    const user = await userRepository.create({
      name,
      email,
      passwordHash: hashed,
    });

    const updated = await userRepository.update(user.id, {
      isOnline: true,
      lastLoginAt: new Date(),
      lastSeenAt: new Date(),
    });

    const { accessToken, refreshToken } = await createSession(updated.id);

    return {
      user: toAuthUserDTO(updated),
      accessToken,
      refreshToken,
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new BadRequestError('Could not create the account');
    }
    throw error;
  }
};

export const refreshAccessToken = async (token: string) => {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new UnauthorizedError('Invalid refresh token');

  let userId: string | undefined;
  try {
    const decoded = jwt.verify(token, secret) as { id?: string };
    userId = decoded.id;
  } catch {
    throw new UnauthorizedError('Invalid refresh token');
  }

  const user = userId ? await userRepository.findById(userId) : null;
  if (!user) throw new UnauthorizedError('User no longer exists');
  if (hasExpired(user)) throw new UnauthorizedError('Guest session expired');

  try {
    return await rotateSession(token);
  } catch (error) {
    if (error instanceof UnauthorizedError) throw error;
    throw new UnauthorizedError('Invalid refresh token');
  }
};

export const logoutUser = async (userId: string, refreshToken?: string) => {
  await userRepository.update(userId, {
    isOnline: false,
    lastSeenAt: new Date(),
  });
  await revokePresentedSession(userId, refreshToken);
};

export const getGoogleAuthURL = () => {
  return googleClient.generateAuthUrl({
    access_type: 'offline',
    scope: ['profile', 'email'],
    prompt: 'select_account', // Force Google to show account picker
  });
};

const acceptGoogleUser = async (code: string) => {
  try {
    const { tokens } = await googleClient.getToken(code);
    const ticket = await googleClient.verifyIdToken({
      idToken: tokens.id_token!,
      audience: GOOGLE_CLIENT_ID!,
    });
    const payload = ticket.getPayload();

    if (!payload || !payload.email) {
      throw new UnauthorizedError('Invalid Google token');
    }

    const { email, name, sub: googleId } = payload;

    let user = await userRepository.findByEmail(email);

    if (!user) {
      user = await userRepository.create({
        name: name || 'Google User',
        email,
        googleId,
      });
    }

    // Link googleId if not present
    if (user && !user.googleId) {
      user = await userRepository.update(user.id, {
        googleId: googleId,
      });
    }

    return userRepository.update(user.id, {
      isOnline: true,
      lastLoginAt: new Date(),
      lastSeenAt: new Date(),
    });
  } catch (error) {
    console.error('Google Auth Error:', error);
    throw new UnauthorizedError('Google authentication failed');
  }
};

export const loginWithGoogle = async (
  code: string
): Promise<{ user: AuthUserDTO; accessToken: string; refreshToken: string }> => {
  const user = await acceptGoogleUser(code);
  const { accessToken, refreshToken } = await createSession(user.id);

  return {
    accessToken,
    refreshToken,
    user: toAuthUserDTO(user),
  };
};

/** Remembers the Google user. The front redeems the ticket and that response sets the cookies. */
export const startGoogleTicket = async (code: string) => {
  const user = await acceptGoogleUser(code);
  return createLoginTicket(user.id);
};

export const redeemGoogleTicket = async (ticket: string) => {
  const userId = await consumeLoginTicket(ticket);
  if (!userId) throw new UnauthorizedError('Google sign in expired');

  const user = await userRepository.findById(userId);
  if (!user) throw new UnauthorizedError('Google sign in expired');

  const { accessToken, refreshToken } = await createSession(user.id);
  return { user: toAuthUserDTO(user), accessToken, refreshToken };
};
