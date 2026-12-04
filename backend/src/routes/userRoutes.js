import { Router } from 'express';
import * as userCtrl from '../controllers/userController.js';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { requireRole } from '../middlewares/rbacMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/', requireRole(['SUPER_ADMIN']), userCtrl.getAll);
router.get('/stats', requireRole(['SUPER_ADMIN', 'OPERATOR']), userCtrl.getStats);
router.get('/clients', requireRole(['SUPER_ADMIN', 'OPERATOR']), userCtrl.getClients);
router.get('/:id', requireRole(['SUPER_ADMIN']), userCtrl.getById);
router.post('/', requireRole(['SUPER_ADMIN']), userCtrl.create);
router.put('/:id', requireRole(['SUPER_ADMIN']), userCtrl.update);
router.patch('/:id/toggle', requireRole(['SUPER_ADMIN']), userCtrl.toggleActive);
router.patch('/:id/status', requireRole(['SUPER_ADMIN']), userCtrl.toggleActive);
router.patch('/:id/password', requireRole(['SUPER_ADMIN']), userCtrl.changePassword);
router.delete('/:id', requireRole(['SUPER_ADMIN']), userCtrl.remove);

export default router;
