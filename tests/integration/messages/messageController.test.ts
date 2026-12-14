import { User } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import {
  sendMessage,
  getConversation,
  getLastMessages,
  markAsRead,
  deleteMessage,
} from '@/features/messages/messageController';
import * as messageService from '@/features/messages/messageService';

// Mock dependencies
jest.mock('@/features/messages/messageService');
jest.mock('@/server', () => ({
  io: {
    to: jest.fn().mockReturnThis(),
    emit: jest.fn(),
  },
}));
jest.mock('@/infrastructure/socket/connectedUsers', () => ({
  connectedUsers: new Map(),
}));

describe('MessageController Unit Tests', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: jest.MockedFunction<NextFunction>;

  beforeEach(() => {
    req = {
      user: { id: 'user-1' } as User,
      body: {},
      params: {},
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    next = jest.fn();
    jest.clearAllMocks();
  });

  describe('sendMessage', () => {
    it('should send message and return 201', async () => {
      req.body = { receiverId: 'user-2', content: 'Hello' };
      const mockMessage = {
        id: 'msg-1',
        senderId: 'user-1',
        receiverId: 'user-2',
        content: 'Hello',
      };
      (messageService.sendMessage as jest.Mock).mockResolvedValue(mockMessage);

      await sendMessage(req as Request, res as Response, next);

      expect(messageService.sendMessage).toHaveBeenCalledWith('user-1', 'user-2', 'Hello');
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(mockMessage);
    });

    it('should pass a 400 to the error handler if fields are missing', async () => {
      req.body = { receiverId: 'user-2' }; // missing content

      await sendMessage(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 400, message: 'Missing required fields' })
      );
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe('getConversation', () => {
    it('should return conversation messages', async () => {
      req.params = { otherUserId: 'user-2' };
      const mockMessages = [{ id: 'msg-1', content: 'Hi' }];
      (messageService.getConversation as jest.Mock).mockResolvedValue(mockMessages);

      await getConversation(req as Request, res as Response, next);

      expect(messageService.getConversation).toHaveBeenCalledWith('user-1', 'user-2');
      expect(res.json).toHaveBeenCalledWith(mockMessages);
    });
  });

  describe('getLastMessages', () => {
    it('should return last messages for user', async () => {
      const mockLastMessages = [{ id: 'msg-1' }];
      (messageService.getLastMessages as jest.Mock).mockResolvedValue(mockLastMessages);

      await getLastMessages(req as Request, res as Response, next);

      expect(messageService.getLastMessages).toHaveBeenCalledWith('user-1');
      expect(res.json).toHaveBeenCalledWith(mockLastMessages);
    });

    it('should pass a 401 to the error handler if user is missing', async () => {
      delete req.user;

      await getLastMessages(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
    });
  });

  describe('markAsRead', () => {
    it('should mark message as read', async () => {
      req.params = { messageId: 'msg-1' };
      const mockMessage = { id: 'msg-1', isRead: true, senderId: 'user-2' };
      (messageService.markAsRead as jest.Mock).mockResolvedValue(mockMessage);

      await markAsRead(req as Request, res as Response, next);

      expect(messageService.markAsRead).toHaveBeenCalledWith('msg-1', 'user-1');
      expect(res.json).toHaveBeenCalledWith(mockMessage);
    });
  });

  describe('deleteMessage', () => {
    it('should delete message', async () => {
      req.params = { messageId: 'msg-1' };
      (messageService.deleteMessage as jest.Mock).mockResolvedValue({
        id: 'msg-1',
        senderId: 'user-1',
        receiverId: 'user-2',
      });

      await deleteMessage(req as Request, res as Response, next);

      expect(messageService.deleteMessage).toHaveBeenCalledWith('msg-1', 'user-1');
      expect(res.json).toHaveBeenCalledWith({ message: 'Message deleted' });
    });
  });
});
