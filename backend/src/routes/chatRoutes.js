import { Router } from 'express';
import { chatWithBot, getPrivateChatHistory, requireChatAccount, submitChatFeedback } from '../controllers/chatController.js';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { requireRole } from '../middlewares/rbacMiddleware.js';

const router = Router();
const privateAccess = [requireAuth, requireRole(['SUPER_ADMIN', 'OPERATOR', 'CLIENT']), requireChatAccount];

router.post('/', chatWithBot);
router.post('/private', ...privateAccess, chatWithBot);
router.get('/private/history', ...privateAccess, getPrivateChatHistory);
router.post('/private/feedback', ...privateAccess, submitChatFeedback);

export default router;
