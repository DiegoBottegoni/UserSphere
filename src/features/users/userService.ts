import { UserRepositoryPrisma } from '@/infrastructure/users/UserRepositoryPrisma';
import { FriendshipRepositoryPrisma } from '@/infrastructure/friendships/FriendshipRepositoryPrisma';
import { UserResponseDTO, CreateUserDTO, UpdateUserDTO } from '@/domain/users/dto';
import bcrypt from 'bcryptjs';
import { revokeAllSessions } from '@/infrastructure/auth/refreshSession';
import { NotFoundError } from '@/infrastructure/errors/NotFoundError';
import { ForbiddenError } from '@/infrastructure/errors/ForbiddenError';
import { canSee, isGuest } from '@/domain/users/audience';
import { loadViewer } from '@/features/users/audienceService';
import { deletePhotosOf } from '@/features/posts/postImageService';

const userRepository = new UserRepositoryPrisma();
const friendshipRepository = new FriendshipRepositoryPrisma();

const canSeePresence = async (viewerId: string | undefined, userId: string) => {
  if (!viewerId || viewerId === userId) return true;
  return friendshipRepository.isAcceptedContact(viewerId, userId);
};

export const getUserById = async (id: string, viewerId?: string): Promise<UserResponseDTO> => {
  const user = await userRepository.findById(id);
  if (!user) throw new NotFoundError('User not found');
  if (viewerId && !canSee(await loadViewer(viewerId), user)) {
    throw new NotFoundError('User not found');
  }
  const showPresence = await canSeePresence(viewerId, id);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isOnline: showPresence ? user.isOnline : false,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    profileUpdatedAt: user.profileUpdatedAt,
    lastLoginAt: showPresence ? user.lastLoginAt : null,
    lastSeenAt: showPresence ? user.lastSeenAt : null,
  };
};

export const getAllUsers = async (): Promise<UserResponseDTO[]> => {
  const users = await userRepository.findAll();
  return users.map(user => ({
    id: user.id,
    name: user.name,
    email: user.email,
    isOnline: user.isOnline,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    profileUpdatedAt: user.profileUpdatedAt,
    lastLoginAt: user.lastLoginAt,
    lastSeenAt: user.lastSeenAt,
  }));
};

export const createUser = async (data: CreateUserDTO): Promise<UserResponseDTO> => {
  const { name, email, password } = data;
  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await userRepository.create({
    name,
    email,
    passwordHash: hashedPassword,
  });

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isOnline: user.isOnline,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    profileUpdatedAt: user.profileUpdatedAt,
    lastLoginAt: user.lastLoginAt,
    lastSeenAt: user.lastSeenAt,
  };
};

export const updateUser = async (id: string, data: UpdateUserDTO): Promise<UserResponseDTO> => {
  const { name, email, password } = data;
  const current = await userRepository.findById(id);
  if (!current) throw new NotFoundError('User not found');
  if (isGuest(current) && (email !== undefined || password !== undefined)) {
    throw new ForbiddenError('A guest can only change their name');
  }
  const updateData: { name?: string; email?: string; passwordHash?: string } = {};

  if (name !== undefined) updateData.name = name;
  if (email !== undefined) updateData.email = email;
  if (password) {
    updateData.passwordHash = await bcrypt.hash(password, 10);
  }

  const user = await userRepository.update(id, {
    ...updateData,
    profileUpdatedAt: new Date(),
  });

  if (password) await revokeAllSessions(id);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isOnline: user.isOnline,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    profileUpdatedAt: user.profileUpdatedAt,
    lastLoginAt: user.lastLoginAt,
    lastSeenAt: user.lastSeenAt,
  };
};

export const deleteUser = async (id: string): Promise<void> => {
  await deletePhotosOf([id]);
  await userRepository.delete(id);
};

export const searchUsers = async (query: string, viewerId: string): Promise<UserResponseDTO[]> => {
  const users = await userRepository.searchByNameOrEmail(query, await loadViewer(viewerId));
  return users.map(user => ({
    id: user.id,
    name: user.name,
    email: user.email,
    isOnline: false,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    profileUpdatedAt: user.profileUpdatedAt,
    lastLoginAt: null,
    lastSeenAt: null,
  }));
};
