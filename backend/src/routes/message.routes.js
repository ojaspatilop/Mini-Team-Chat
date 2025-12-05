import express from 'express';
import { getMessages, createMessage, updateMessage, deleteMessage, searchMessages } from '../controllers/message.controller.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// All message routes require authentication
router.use(authenticateToken);

router.get('/search', searchMessages); // Must be before /:channelId
router.get('/:channelId', getMessages);
router.post('/:channelId', createMessage);
router.patch('/:messageId', updateMessage);
router.delete('/:messageId', deleteMessage);

export default router;
