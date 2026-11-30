export interface FriendshipUserPreview {
  id: string;
  name: string;
  email: string;
  isOnline?: boolean;
  lastSeenAt?: Date | null;
}
