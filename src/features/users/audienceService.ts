import { User } from '@prisma/client';
import { canSee, Member } from '@/domain/users/audience';
import { UserRepositoryPrisma } from '@/infrastructure/users/UserRepositoryPrisma';
import { NotFoundError } from '@/infrastructure/errors/NotFoundError';
import { UnauthorizedError } from '@/infrastructure/errors/UnauthorizedError';

const userRepository = new UserRepositoryPrisma();

export const loadViewer = async (viewerId: string): Promise<User> => {
  const viewer = await userRepository.findById(viewerId);
  if (!viewer) throw new UnauthorizedError('User no longer exists');
  return viewer;
};

/** The other person, if the viewer is allowed to see them. Otherwise it does not exist. */
export const reachablePerson = async (viewerId: string, otherId: string) => {
  const [viewer, other] = await Promise.all([
    loadViewer(viewerId),
    userRepository.findById(otherId),
  ]);
  if (!other || !canSee(viewer, other)) throw new NotFoundError('User not found');
  return { viewer, other };
};

/** The people among `ids` who are allowed to see `person`. */
export const audienceOf = (person: Member, ids: string[]) =>
  userRepository.idsVisibleTo(
    person,
    ids.filter(id => id !== person.id)
  );
