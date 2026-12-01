import { Router } from 'express';
import * as quotCtrl from '../controllers/quotationController.js';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { requireRole } from '../middlewares/rbacMiddleware.js';
import { enforceClientIsolation } from '../middlewares/abacMiddleware.js';

const router = Router();

// Descarga de PDF oficial protegida por Bearer JWT o token criptográfico dl_token
router.get('/:id/pdf', quotCtrl.downloadPDF);

router.use(requireAuth);
router.use(enforceClientIsolation);

router.get('/', requireRole(['SUPER_ADMIN', 'OPERATOR', 'CLIENT']), quotCtrl.getAll);
router.get('/stats', requireRole(['SUPER_ADMIN', 'OPERATOR']), quotCtrl.getStats);
router.get('/:id', requireRole(['SUPER_ADMIN', 'OPERATOR', 'CLIENT']), quotCtrl.getById);
router.post('/', requireRole(['SUPER_ADMIN', 'OPERATOR']), quotCtrl.create);
router.put('/:id', requireRole(['SUPER_ADMIN', 'OPERATOR']), quotCtrl.update);
router.patch('/:id/status', requireRole(['SUPER_ADMIN', 'OPERATOR', 'CLIENT']), quotCtrl.updateStatus);
router.delete('/:id', requireRole(['SUPER_ADMIN']), quotCtrl.remove);

export default router;
