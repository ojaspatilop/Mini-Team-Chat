import express from 'express';
import { signup, login, verifyToken } from '../controllers/auth.controller.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

router.post('/signup', signup);
router.post('/login', login);
router.get('/verify', authenticateToken, verifyToken);

export default router;
