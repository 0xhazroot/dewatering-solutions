import { Router } from 'express';
import * as storeCtrl from '../controllers/storeController.js';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { requireRole } from '../middlewares/rbacMiddleware.js';

const router = Router();

// Consulta pública de sedes operativas
router.get('/', storeCtrl.getAll);

// Gestión administrativa
router.post('/', requireAuth, requireRole(['SUPER_ADMIN', 'OPERATOR']), storeCtrl.create);
router.put('/:id', requireAuth, requireRole(['SUPER_ADMIN', 'OPERATOR']), storeCtrl.update);
router.delete('/:id', requireAuth, requireRole(['SUPER_ADMIN']), storeCtrl.remove);

export default router;
