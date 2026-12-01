import { Router } from 'express';
import * as projCtrl from '../controllers/projectController.js';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { requireRole } from '../middlewares/rbacMiddleware.js';
import { enforceClientIsolation } from '../middlewares/abacMiddleware.js';

const router = Router();
router.use(requireAuth);
router.use(enforceClientIsolation);

router.get('/', requireRole(['SUPER_ADMIN', 'OPERATOR', 'CLIENT']), projCtrl.getAll);
router.get('/stats', requireRole(['SUPER_ADMIN', 'OPERATOR']), projCtrl.getStats);
router.get('/:id', requireRole(['SUPER_ADMIN', 'OPERATOR', 'CLIENT']), projCtrl.getById);
router.post('/', requireRole(['SUPER_ADMIN', 'OPERATOR']), projCtrl.create);
router.put('/:id', requireRole(['SUPER_ADMIN', 'OPERATOR']), projCtrl.update);
router.delete('/:id', requireRole(['SUPER_ADMIN']), projCtrl.remove);

export default router;
