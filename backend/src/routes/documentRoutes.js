import { Router } from 'express';
import multer from 'multer';
import * as docCtrl from '../controllers/documentController.js';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { requireRole } from '../middlewares/rbacMiddleware.js';
import { enforceClientIsolation } from '../middlewares/abacMiddleware.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }
});

// Rutas públicas (compatible con Express 5 sin mutar req.query)
router.get('/public', docCtrl.getPublic);
router.get('/:id/pdf', docCtrl.downloadPDF);

// Rutas protegidas
router.use(requireAuth);
router.use(enforceClientIsolation);

router.get('/', requireRole(['SUPER_ADMIN', 'OPERATOR', 'CLIENT']), docCtrl.getAll);
router.get('/:id', requireRole(['SUPER_ADMIN', 'OPERATOR', 'CLIENT']), docCtrl.getById);
router.post('/', requireRole(['SUPER_ADMIN', 'OPERATOR']), docCtrl.create);
router.post('/upload', requireRole(['SUPER_ADMIN', 'OPERATOR']), upload.single('file'), docCtrl.uploadDocumentFile);
router.get('/:id/download', requireRole(['SUPER_ADMIN', 'OPERATOR', 'CLIENT']), docCtrl.download);
router.post('/:id/download', requireRole(['SUPER_ADMIN', 'OPERATOR', 'CLIENT']), docCtrl.download);
router.put('/:id', requireRole(['SUPER_ADMIN', 'OPERATOR']), docCtrl.update);
router.delete('/:id', requireRole(['SUPER_ADMIN']), docCtrl.remove);

export default router;
