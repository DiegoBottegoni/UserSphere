import { Router } from 'express';
import { verifyUserSession } from '@/infrastructure/middleware/authMiddleware';
import { validate } from '@/infrastructure/middleware/validate';
import { friendshipParams, receiverParams } from '@/features/friendships/friendshipSchemas';
import {
  sendRequest,
  acceptRequest,
  rejectFriendRequest,
  blockUser,
  removeContact,
  getPendingRequests,
  getSentRequests,
  getAllFriends,
} from '@/features/friendships/friendshipController';

const router = Router();
const byFriendship = validate({ params: friendshipParams });

router.post('/:receiverId', verifyUserSession, validate({ params: receiverParams }), sendRequest);
router.put('/:friendshipId/accept', verifyUserSession, byFriendship, acceptRequest);
router.patch('/:friendshipId/reject', verifyUserSession, byFriendship, rejectFriendRequest);
router.patch('/:friendshipId/block', verifyUserSession, byFriendship, blockUser);
router.delete('/:friendshipId', verifyUserSession, byFriendship, removeContact);
router.get('/pending', verifyUserSession, getPendingRequests);
router.get('/pending/sent', verifyUserSession, getSentRequests);
router.get('/', verifyUserSession, getAllFriends);

export default router;
