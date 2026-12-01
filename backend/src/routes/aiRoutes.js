import express from 'express';
import multer from 'multer';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { requireRole } from '../middlewares/rbacMiddleware.js';
import { trainAI, getTrainedDocs, trainFromFile, getTrainingJobs, deleteTrainedDoc, deleteJob } from '../controllers/aiController.js';

const router = express.Router();

// Límite estricto de 20 MB alineado con Nginx para evitar agotamiento de memoria
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }
});

router.post('/train', requireAuth, requireRole(['SUPER_ADMIN']), trainAI);
router.post('/train-file', requireAuth, requireRole(['SUPER_ADMIN']), upload.single('file'), trainFromFile);
router.get('/trained-docs', requireAuth, requireRole(['SUPER_ADMIN']), getTrainedDocs);
router.get('/jobs', requireAuth, requireRole(['SUPER_ADMIN']), getTrainingJobs);
router.delete('/trained-docs/:id', requireAuth, requireRole(['SUPER_ADMIN']), deleteTrainedDoc);
router.delete('/jobs/:id', requireAuth, requireRole(['SUPER_ADMIN']), deleteJob);

export default router;
