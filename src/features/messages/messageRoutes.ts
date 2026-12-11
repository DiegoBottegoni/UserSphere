import { Router } from 'express';
import { verifyUserSession } from '@/infrastructure/middleware/authMiddleware';
import { validate } from '@/infrastructure/middleware/validate';
import {
  conversationParams,
  messageParams,
  sendMessageBody,
} from '@/features/messages/messageSchemas';
import {
  sendMessage,
  getConversation,
  getLastMessages,
  markAsRead,
  deleteMessage,
  deleteConversation,
} from '@/features/messages/messageController';

const router = Router();
const byConversation = validate({ params: conversationParams });
const byMessage = validate({ params: messageParams });

router.post('/', verifyUserSession, validate({ body: sendMessageBody }), sendMessage);
router.get('/last', verifyUserSession, getLastMessages);
router.get('/:otherUserId', verifyUserSession, byConversation, getConversation);
router.patch('/:messageId/read', verifyUserSession, byMessage, markAsRead);
router.delete('/with/:otherUserId', verifyUserSession, byConversation, deleteConversation);
router.delete('/:messageId', verifyUserSession, byMessage, deleteMessage);

export default router;
