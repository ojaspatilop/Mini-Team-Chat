import express from 'express';
import {
    getAllChannels,
    createChannel,
    getChannelById,
    joinChannel,
    leaveChannel,
    getChannelMembers,
    deleteChannel
} from '../controllers/channel.controller.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// All channel routes require authentication
router.use(authenticateToken);

router.get('/', getAllChannels);
router.post('/', createChannel);
router.get('/:channelId', getChannelById);
router.post('/:channelId/join', joinChannel);
router.delete('/:channelId/leave', leaveChannel);
router.get('/:channelId/members', getChannelMembers);
router.delete('/:channelId', deleteChannel);

export default router;
